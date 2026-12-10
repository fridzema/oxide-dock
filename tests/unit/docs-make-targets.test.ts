import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Every `make <target>` the docs tell someone to run must exist. A renamed or
// removed target otherwise leaves instructions that fail on the first try.

const root = process.cwd()

function markdownFiles(): string[] {
  const files = ['README.md', 'AGENTS.md', 'CONTRIBUTING.md']
  for (const dir of ['docs', 'recipes']) {
    if (!existsSync(resolve(root, dir))) continue
    for (const entry of readdirSync(resolve(root, dir), { recursive: true })) {
      const file = join(dir, String(entry))
      if (file.endsWith('.md') && !file.includes('superpowers')) files.push(file)
    }
  }
  return files.filter((file) => existsSync(resolve(root, file)))
}

// Targets named in inline code (`make dev`) or at the start of a code-block line.
function documentedTargets(markdown: string): string[] {
  const inline = [...markdown.matchAll(/`make ([a-z][\w<>-]*)/g)]
  const blocks = [...markdown.matchAll(/^\s*make ([a-z][\w<>-]*)/gm)]
  return [...inline, ...blocks]
    .map((match) => match[1] ?? '')
    .filter((target) => !target.includes('<'))
}

const makefile = readFileSync(resolve(root, 'Makefile'), 'utf8')
const targets = new Set([...makefile.matchAll(/^([a-z][\w-]*):/gm)].map((match) => match[1]))

function exists(target: string): boolean {
  if (targets.has(target)) return true
  // `add-%` runs recipes/<name>/apply.ts.
  const recipe = target.match(/^add-(.+)$/)?.[1]
  return recipe !== undefined && existsSync(resolve(root, 'recipes', recipe, 'apply.ts'))
}

describe('documented make targets', () => {
  for (const file of markdownFiles()) {
    it(`${file} only names make targets that exist`, () => {
      const missing = documentedTargets(readFileSync(resolve(root, file), 'utf8')).filter(
        (target) => !exists(target),
      )
      expect(missing).toEqual([])
    })
  }
})
