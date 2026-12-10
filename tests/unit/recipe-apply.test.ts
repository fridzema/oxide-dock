import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { editJsonFile, formatJson, writeFileIfMissing } from '../../recipes/_lib/apply'

// Regression guard for a data-loss bug: `formatJson` used to return whatever
// the formatter printed and the caller wrote that straight to a tracked file.
// A binary that exits 0 and prints nothing therefore truncated package.json and
// capabilities/default.json to zero bytes, with the recipe still exiting 0.
// `formatJson` must only ever return a string it has confirmed parses as JSON.

const VALUE = { name: 'my-app', dependencies: { vue: '^3.5.41' } }

const BROKEN_FORMATTERS: Record<string, (filePath: string, input: string) => string> = {
  'prints nothing': () => '',
  'prints whitespace': () => '\n',
  'prints non-JSON': () => 'Version: 0.3.3\n',
  'prints truncated JSON': () => '{"name": "oxide',
  throws: () => {
    throw new Error('biome not found')
  },
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('formatJson', () => {
  for (const [description, format] of Object.entries(BROKEN_FORMATTERS)) {
    it(`falls back to valid JSON when the formatter ${description}`, () => {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const result = formatJson('package.json', VALUE, format)

      expect(result).not.toBe('')
      expect(JSON.parse(result)).toEqual(VALUE)
    })

    it(`tells the user to run the formatter when the formatter ${description}`, () => {
      const logged = vi.spyOn(console, 'log').mockImplementation(() => {})
      formatJson('package.json', VALUE, format)

      expect(logged.mock.calls.flat().join('\n')).toContain('bun run format')
    })
  }

  it('keeps formatter output that is valid JSON', () => {
    const formatted = '{ "name": "my-app", "dependencies": { "vue": "^3.5.41" } }\n'
    expect(formatJson('package.json', VALUE, () => formatted)).toBe(formatted)
  })

  it('returns parseable JSON through the real Biome formatter', () => {
    const result = formatJson('package.json', VALUE)

    expect(result).not.toBe('')
    expect(JSON.parse(result)).toEqual(VALUE)
  })
})

// Recipes are re-run on checkouts people have already changed. The CI
// idempotency check cannot catch an overwrite (a re-run writes identical
// content), so these pin the guarantee that edits survive a second run.
describe('re-running a recipe keeps your changes', () => {
  let dir: string

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('writeFileIfMissing creates the file and its folders once, then never overwrites it', () => {
    dir = mkdtempSync(join(tmpdir(), 'recipe-'))
    const file = join(dir, 'src', 'locales', 'en.json')

    writeFileIfMissing(file, '{ "greeting": "Hello" }\n')
    expect(readFileSync(file, 'utf8')).toBe('{ "greeting": "Hello" }\n')

    writeFileSync(file, '{ "greeting": "Hi there" }\n')
    writeFileIfMissing(file, '{ "greeting": "Hello" }\n')
    expect(readFileSync(file, 'utf8')).toBe('{ "greeting": "Hi there" }\n')
  })

  it('editJsonFile leaves the file byte-for-byte alone when the edit changes nothing', () => {
    dir = mkdtempSync(join(tmpdir(), 'recipe-'))
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'tsconfig.json')
    const handFormatted = '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}'
    writeFileSync(file, handFormatted)

    editJsonFile(file, (config) => {
      const options = config.compilerOptions as Record<string, unknown>
      options.paths = { '@/*': ['./src/*'] }
    })

    expect(readFileSync(file, 'utf8')).toBe(handFormatted)
  })

  it('editJsonFile writes valid JSON when the edit changes something', () => {
    dir = mkdtempSync(join(tmpdir(), 'recipe-'))
    const file = join(dir, 'tauri.conf.json')
    writeFileSync(file, '{ "plugins": {} }\n')

    editJsonFile(file, (config) => {
      config.plugins = { sql: { preload: ['sqlite:app.db'] } }
    })

    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      plugins: { sql: { preload: ['sqlite:app.db'] } },
    })
  })
})
