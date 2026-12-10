/**
 * Bootstrap: turn the OxideDock template into your own app.
 *
 *   bun scripts/bootstrap.ts                  asks for anything not passed
 *   bun scripts/bootstrap.ts --name "Acme Notes" --package acme-notes \
 *     --identifier com.acme.notes --version 0.1.0 [--strict]
 *
 * It renames every place the template's name lives, removes the files that only
 * make sense for the OxideDock project itself (its docs site, benchmarks,
 * planning docs and template-maintenance workflows), and ends by scanning the
 * tree for anything still called OxideDock. With --strict that scan fails the
 * run, which is how CI keeps this script honest.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { formatJson, log, repoRoot } from '../recipes/_lib/apply'

const TEMPLATE = {
  name: 'OxideDock',
  package: 'oxidedock',
  identifier: 'com.oxidedock.desktop',
}

/**
 * Intended mentions, not leftovers: links back to the template, and the origin
 * file that template updates read.
 */
const TEMPLATE_LINKS = [
  'github.com/fridzema/oxide-dock',
  'fridzema.github.io/oxide-dock',
  '.oxidedock.json',
]

/** Where `make template-update` fetches new template versions from. */
const TEMPLATE_URL = 'https://github.com/fridzema/oxide-dock'

/** Records which template version an app came from; read by scripts/template-update.ts. */
const ORIGIN_FILE = '.oxidedock.json'

/** Files and folders that belong to the OxideDock project, not to an app built from it. */
const TEMPLATE_ONLY = [
  '.art',
  'bench',
  'docs/plans',
  'docs/superpowers',
  'website',
  'tests/unit/readme-versions.test.ts',
  'tests/template-update',
  '.github/workflows/bench.yml',
  '.github/workflows/bootstrap.yml',
  '.github/workflows/pages.yml',
  '.github/workflows/recipes.yml',
  '.github/workflows/recipes-nightly.yml',
]

/** Paths the leftover scan skips: tooling that is about the template by design. */
const SCAN_EXEMPT = [
  /^recipes\//,
  /^scripts\/(bootstrap|template-update)\.ts$/,
  /^tests\/unit\/template-update\.test\.ts$/,
  /^\.oxidedock\.json$/,
  /^\.github\/workflows\/template-update\.yml$/,
]

type Answers = { name: string; pkg: string; identifier: string; version: string }

function fail(message: string): never {
  console.error(`Error: ${message}`)
  process.exit(1)
}

function path(file: string): string {
  return join(repoRoot, file)
}

function read(file: string): string {
  return readFileSync(path(file), 'utf8')
}

/** Replaces `from` with `to` in `file`. A missing `from` is a bug in this script, so it throws. */
function replaceIn(file: string, from: string | RegExp, to: string): void {
  const content = read(file)
  const next = content.replace(from, to)
  if (next === content) {
    throw new Error(`Expected to find ${String(from)} in ${file}`)
  }
  writeFileSync(path(file), next)
}

function editJson(file: string, edit: (value: Record<string, unknown>) => void): void {
  const value = JSON.parse(read(file)) as Record<string, unknown>
  edit(value)
  writeFileSync(path(file), formatJson(file, value))
}

/** A string literal safe to drop into Rust or TOML source. */
function quoted(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function ask(question: string, fallback?: string): string {
  if (!process.stdin.isTTY) {
    fail(`missing ${question}. Pass every flag when not running in a terminal (see --help).`)
  }
  const answer = prompt(fallback ? `${question} [${fallback}]:` : `${question}:`)?.trim() ?? ''
  return answer || fallback || ''
}

function parseAnswers(): { answers: Answers; strict: boolean } {
  const { values } = parseArgs({
    options: {
      name: { type: 'string' },
      package: { type: 'string' },
      identifier: { type: 'string' },
      version: { type: 'string' },
      strict: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })

  if (values.help) {
    console.log(
      'Usage: bun scripts/bootstrap.ts --name "My App" --package my-app ' +
        '--identifier com.example.myapp [--version 0.0.1] [--strict]',
    )
    process.exit(0)
  }

  const name = values.name ?? ask('App name (e.g. My App)')
  const pkg = values.package ?? ask('Package name (lowercase, e.g. my-app)')
  const identifier = values.identifier ?? ask('Bundle identifier (e.g. com.example.myapp)')
  const version = values.version ?? ask('Initial version', '0.0.1')

  if (!name.trim()) fail('the app name cannot be empty.')
  if (!/^[a-z][a-z0-9-]*$/.test(pkg)) {
    fail(
      `package name "${pkg}" must be lowercase letters, digits and dashes, starting with a letter.`,
    )
  }
  if (!/^[a-zA-Z][a-zA-Z0-9-]*(\.[a-zA-Z][a-zA-Z0-9-]*)+$/.test(identifier)) {
    fail(`bundle identifier "${identifier}" must look like com.example.myapp.`)
  }
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    fail(`version "${version}" must be plain semver, e.g. 0.0.1.`)
  }

  return { answers: { name: name.trim(), pkg, identifier, version }, strict: values.strict }
}

function ensureTemplate(): void {
  const config = JSON.parse(read('src-tauri/tauri.conf.json')) as { productName?: string }
  if (config.productName !== TEMPLATE.name) {
    fail(
      `this checkout is already bootstrapped (productName is "${config.productName}"). ` +
        'Start again from a fresh copy of the template.',
    )
  }
}

function rename({ name, pkg, identifier, version }: Answers): void {
  const lib = `${pkg.replace(/-/g, '_')}_lib`
  const currentVersion = (JSON.parse(read('package.json')) as { version: string }).version

  editJson('package.json', (value) => {
    value.name = pkg
    value.version = version
  })
  replaceIn(
    'bun.lock',
    `"": {\n      "name": "${TEMPLATE.package}",`,
    `"": {\n      "name": "${pkg}",`,
  )

  replaceIn('src-tauri/Cargo.toml', /^name = "oxidedock"$/m, `name = "${pkg}"`)
  replaceIn('src-tauri/Cargo.toml', /^name = "oxidedock_lib"$/m, `name = "${lib}"`)
  replaceIn('src-tauri/Cargo.toml', /^version = "[^"]*"/m, `version = "${version}"`)
  replaceIn(
    'src-tauri/Cargo.toml',
    /^description = .*$/m,
    `description = ${quoted(`${name}: a Rust + Vue desktop application`)}`,
  )
  replaceIn(
    'src-tauri/Cargo.lock',
    `name = "${TEMPLATE.package}"\nversion = "${currentVersion}"`,
    `name = "${pkg}"\nversion = "${version}"`,
  )
  replaceIn('src-tauri/src/main.rs', `${TEMPLATE.package}_lib::run()`, `${lib}::run()`)
  for (const file of ['src-tauri/src/state.rs', 'src-tauri/src/commands.rs']) {
    writeFileSync(path(file), read(file).replaceAll(quoted(TEMPLATE.name), quoted(name)))
  }

  editJson('src-tauri/tauri.conf.json', (config) => {
    config.productName = name
    config.version = version
    config.identifier = identifier
    const app = config.app as { windows?: { title?: string }[] }
    for (const window of app.windows ?? []) {
      if (window.title === TEMPLATE.name) window.title = name
    }
  })

  replaceIn('index.html', `<title>${TEMPLATE.name}</title>`, `<title>${escapeHtml(name)}</title>`)
  editJson('.github/.release-please-manifest.json', (manifest) => {
    manifest['.'] = version
  })

  replaceIn(
    '.devcontainer/devcontainer.json',
    `"name": "${TEMPLATE.name}"`,
    `"name": ${JSON.stringify(name)}`,
  )
  replaceIn(
    '.env.example',
    `# ${TEMPLATE.name} Environment Variables`,
    `# ${name} Environment Variables`,
  )
  replaceIn(
    '.github/ISSUE_TEMPLATE/bug_report.md',
    `- ${TEMPLATE.name} version:`,
    `- ${name} version:`,
  )
  replaceIn('CONTRIBUTING.md', `# Contributing to ${TEMPLATE.name}`, `# Contributing to ${name}`)
  replaceIn(
    'CONTRIBUTING.md',
    'git clone https://github.com/fridzema/oxide-dock.git\ncd oxide-dock',
    `git clone <repository-url> ${pkg}\ncd ${pkg}`,
  )
  replaceIn(
    'SECURITY.md',
    /use \[GitHub Security Advisories\]\([^)]*\)/,
    "use GitHub's private vulnerability reporting (the repository's Security tab → Report a vulnerability)",
  )

  writeFileSync(path('CHANGELOG.md'), '# Changelog\n')
  writeFileSync(path('README.md'), appReadme(name))
}

/**
 * The template commit this checkout is, or null when it has local changes or no
 * history: template-update then finds the base by other means.
 */
function templateCommit(): string | null {
  try {
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim()
    return git('status', '--porcelain') === '' ? git('rev-parse', 'HEAD') : null
  } catch {
    return null
  }
}

/** Written last-but-one, so a failed rename never leaves an origin file behind. */
function writeOrigin({ name, pkg, identifier }: Answers, version: string, commit: string | null) {
  const origin = {
    template: TEMPLATE_URL,
    version,
    commit,
    answers: { name, package: pkg, identifier },
    // Paths template-update never merges: every app makes these its own.
    keep: ['README.md', 'CHANGELOG.md', 'src-tauri/icons/**'],
  }
  writeFileSync(path(ORIGIN_FILE), formatJson(ORIGIN_FILE, origin))
}

function appReadme(name: string): string {
  return `# ${name}

A desktop app built with [Tauri](https://v2.tauri.app), Vue 3 and Rust, started from the
[OxideDock template](https://github.com/fridzema/oxide-dock).

## Development

\`\`\`bash
make setup   # install dependencies and git hooks
make dev     # run the app with hot reload
make ci      # run everything CI runs
\`\`\`

\`make help\` lists every target. \`AGENTS.md\` describes the layout and conventions, for people
and coding agents alike.

## Adding features

Optional features are scripted recipes, such as \`make add-tray\` or \`make add-updater\`. See
\`recipes/README.md\` for the full list.

## Template updates

\`make template-update\` merges newer versions of the
[template](https://github.com/fridzema/oxide-dock) into this app, keeping your changes; conflicts
show up as normal git conflicts. \`.oxidedock.json\` records which version the app is on. The
\`Template update\` workflow does the same weekly and opens a pull request when a
\`TEMPLATE_UPDATE_TOKEN\` secret is set.
`
}

function removeTemplateOnlyFiles(): void {
  for (const entry of TEMPLATE_ONLY) {
    if (existsSync(path(entry))) {
      rmSync(path(entry), { recursive: true, force: true })
      log(`removed ${entry}`)
    }
  }

  // Dependabot entries for folders that no longer exist would fail every run.
  const file = '.github/dependabot.yml'
  const [head = '', ...blocks] = read(file).split(/(?=^ {2}- package-ecosystem:)/m)
  const kept = blocks.filter((block) => {
    const directory = block.match(/^\s+directory:\s*(\S+)/m)?.[1] ?? '/'
    return directory === '/' || existsSync(path(directory.replace(/^\//, '')))
  })
  writeFileSync(path(file), [head, ...kept].join(''))

  // The ignore rules for those folders' build output go with them.
  const ignore = read('.gitignore').replace(
    /\n# (Docs site \(website\/\)|Benchmark) build output[^\n]*\n(?:[^\n]+\n)*/g,
    '',
  )
  writeFileSync(path('.gitignore'), ignore)
}

/** Tracked text files that still mention the template, outside attribution links. */
function leftovers(): string[] {
  const files = execFileSync('git', ['ls-files'], { cwd: repoRoot, encoding: 'utf8' })
    .split('\n')
    .filter((file) => file !== '' && existsSync(path(file)))
    .filter((file) => !SCAN_EXEMPT.some((pattern) => pattern.test(file)))

  const found: string[] = []
  for (const file of files) {
    const content = readFileSync(path(file))
    if (content.includes(0)) continue
    content
      .toString('utf8')
      .split('\n')
      .forEach((line, index) => {
        if (TEMPLATE_LINKS.some((link) => line.includes(link))) return
        if (/oxide-?dock/i.test(line)) found.push(`${file}:${index + 1}: ${line.trim()}`)
      })
  }
  return found
}

const { answers, strict } = parseAnswers()
ensureTemplate()
const origin = {
  version: (JSON.parse(read('package.json')) as { version: string }).version,
  commit: templateCommit(),
}

console.log(`Bootstrapping ${TEMPLATE.name} → ${answers.name} (${answers.pkg}) v${answers.version}`)
rename(answers)
removeTemplateOnlyFiles()
writeOrigin(answers, origin.version, origin.commit)

const remaining = leftovers()
if (remaining.length > 0) {
  console.log('')
  console.log('Still mentions the template:')
  for (const line of remaining) log(line)
  if (strict) fail(`${remaining.length} leftover mention(s) of ${TEMPLATE.name}.`)
}

console.log('')
console.log('Done. Next:')
log('1. bun install                      (refreshes the lockfile metadata)')
log('2. bun tauri icon path/to/icon.png  (replace the template icons)')
log('3. make ci                          (verify everything still passes)')
log('4. git add -A && git commit         (review the diff first)')
