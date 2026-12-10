/**
 * Template update: merge a newer version of the OxideDock template into an app
 * that was made from it, keeping the app's own changes.
 *
 *   make template-update                         newest release
 *   make template-update ARGS='--to main'        unreleased changes
 *   make template-update ARGS='--dry-run'        show what would change
 *   make template-update ARGS='--continue'       after resolving conflicts
 *
 * How it works (the algorithm Copier uses): the template is rendered twice with
 * this app's answers, at the version the app came from (base) and at the new
 * version (target), each by that version's own scripts/bootstrap.ts. The change
 * from base to target is then applied to the app as a git 3-way merge, so edits
 * the app made survive and real overlaps become ordinary merge conflicts.
 *
 * This runs the template's own bootstrap code from both versions, much like
 * `copier --trust`: only point it at a template you trust.
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { formatJson } from '../recipes/_lib/apply'

export const ORIGIN_FILE = '.oxidedock.json'
export const TAG_PREFIX = 'oxidedock-v'
/** Regenerated after the merge instead of text-merged. */
export const LOCKFILES = ['bun.lock', 'src-tauri/Cargo.lock']
/** Generated from source: the merge result wins, then they are regenerated. */
export const GENERATED = ['src/shared/bindings/**', 'src-tauri/gen/schemas/**']
const DEFAULT_KEEP = ['README.md', 'CHANGELOG.md', 'src-tauri/icons/**']

export type Answers = { name: string; package: string; identifier: string }
export type Origin = {
  template: string
  version: string
  commit: string | null
  answers: Answers
  keep?: string[]
}

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested in tests/unit/template-update.test.ts)
// ---------------------------------------------------------------------------

/** Drops any prerelease or build suffix: bootstrap accepts plain x.y.z only. */
export function plainVersion(version: string): string {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!match) throw new Error(`"${version}" is not a semver version`)
  return `${match[1]}.${match[2]}.${match[3]}`
}

function versionParts(tag: string): number[] | undefined {
  const match = tag.match(new RegExp(`^${TAG_PREFIX}(\\d+)\\.(\\d+)\\.(\\d+)$`))
  return match ? match.slice(1).map(Number) : undefined
}

function compareParts(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return (a[i] ?? 0) - (b[i] ?? 0)
  }
  return 0
}

/** The highest `oxidedock-vX.Y.Z` release tag; prereleases and other tags are ignored. */
export function newestTag(tags: string[]): string | undefined {
  const releases = tags
    .map((tag) => tag.trim())
    .flatMap((tag) => {
      const parts = versionParts(tag)
      return parts ? [{ tag, parts }] : []
    })
  releases.sort((a, b) => compareParts(b.parts, a.parts))
  return releases[0]?.tag
}

/** Matches a path against exact paths and `dir/**` patterns. */
export function matchesPath(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) =>
    pattern.endsWith('/**') ? path.startsWith(pattern.slice(0, -2)) : path === pattern,
  )
}

/** The first strategy that finds a base wins; later ones are not evaluated. */
export function pickBase(
  strategies: [label: string, find: () => string | undefined][],
): { sha: string; source: string } | undefined {
  for (const [source, find] of strategies) {
    const sha = find()
    if (sha) return { sha, source }
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Git and process plumbing
// ---------------------------------------------------------------------------

type RunOptions = { cwd: string; env?: Record<string, string>; input?: string }

function run(command: string, args: string[], { cwd, env, input }: RunOptions) {
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    input,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  return { code: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

function must(command: string, args: string[], options: RunOptions): string {
  const { code, stdout, stderr } = run(command, args, options)
  if (code !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${(stderr || stdout).trim()}`)
  }
  return stdout.trim()
}

const git = (cwd: string, ...args: string[]) => must('git', args, { cwd })
const gitOk = (cwd: string, ...args: string[]) => run('git', args, { cwd }).code === 0

const SYNTHETIC_IDENTITY = {
  GIT_AUTHOR_NAME: 'template-update',
  GIT_AUTHOR_EMAIL: 'template-update@localhost',
  GIT_COMMITTER_NAME: 'template-update',
  GIT_COMMITTER_EMAIL: 'template-update@localhost',
}

function say(message: string): void {
  console.log(`  ${message}`)
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T
}

// ---------------------------------------------------------------------------
// The app being updated
// ---------------------------------------------------------------------------

function currentAnswers(root: string, recorded?: Answers): Answers {
  const pkg = readJson<{ name?: string }>(join(root, 'package.json'))
  const conf = readJson<{ productName?: string; identifier?: string }>(
    join(root, 'src-tauri/tauri.conf.json'),
  )
  // Read them from the app as it is now, so a later rename does not turn every
  // line that mentions the name into a conflict.
  return {
    name: conf.productName ?? recorded?.name ?? '',
    package: pkg.name ?? recorded?.package ?? '',
    identifier: conf.identifier ?? recorded?.identifier ?? '',
  }
}

function writeOrigin(root: string, origin: Origin): void {
  writeFileSync(join(root, ORIGIN_FILE), formatJson(ORIGIN_FILE, origin))
}

// ---------------------------------------------------------------------------
// Template clone, base and target
// ---------------------------------------------------------------------------

function resolveRef(clone: string, ref: string): string | undefined {
  for (const candidate of [ref, `origin/${ref}`, `refs/tags/${ref}`]) {
    const { code, stdout } = run(
      'git',
      ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`],
      {
        cwd: clone,
      },
    )
    if (code === 0) return stdout.trim()
  }
  return undefined
}

function labelFor(clone: string, sha: string, requested?: string): string {
  const tag = run('git', ['describe', '--tags', '--exact-match', `--match=${TAG_PREFIX}*`, sha], {
    cwd: clone,
  })
  if (tag.code === 0) return tag.stdout.trim()
  return requested && !/^[0-9a-f]{7,40}$/.test(requested)
    ? `${requested} (${sha.slice(0, 7)})`
    : sha.slice(0, 12)
}

/** The newest commit of the app's own history that the template also has (apps made by git clone). */
function sharedHistory(root: string, clone: string): string | undefined {
  const commits = git(root, 'rev-list', '--max-count=2000', 'HEAD').split('\n').filter(Boolean)
  const checked = run('git', ['cat-file', '--batch-check=%(objectname) %(objecttype)'], {
    cwd: clone,
    input: `${commits.join('\n')}\n`,
  }).stdout
  return checked
    .split('\n')
    .find((line) => line.endsWith(' commit'))
    ?.split(' ')[0]
}

/** The template commit whose tree is the app's first commit ("Use this template" apps). */
function rootTreeMatch(root: string, clone: string): string | undefined {
  const roots = git(root, 'rev-list', '--max-parents=0', 'HEAD').split('\n').filter(Boolean)
  const trees = new Set(roots.map((commit) => git(root, 'rev-parse', `${commit}^{tree}`)))
  for (const line of git(clone, 'log', '--all', '--format=%H %T').split('\n')) {
    const [commit, tree] = line.split(' ')
    if (commit && tree && trees.has(tree)) return commit
  }
  return undefined
}

function findBase(root: string, clone: string, from: string | undefined, recorded: string | null) {
  const base = pickBase([
    [
      '--from',
      () => (from ? (resolveRef(clone, from) ?? fail(`--from ${from} not found`)) : undefined),
    ],
    [
      '.oxidedock.json commit',
      () =>
        recorded && gitOk(clone, 'cat-file', '-e', `${recorded}^{commit}`) ? recorded : undefined,
    ],
    ['shared history', () => sharedHistory(root, clone)],
    ["the app's first commit", () => rootTreeMatch(root, clone)],
  ])
  if (!base) {
    fail(
      'could not tell which template version this app came from. Pass it with ' +
        `--from <tag or commit>, e.g. --from ${TAG_PREFIX}1.0.0.`,
    )
  }
  if (git(clone, 'ls-tree', '--name-only', base.sha, 'scripts/bootstrap.ts') === '') {
    fail(
      `the base ${base.sha.slice(0, 12)} predates template updates (no scripts/bootstrap.ts). ` +
        'Pass --from with the first version you are sure the app matches.',
    )
  }
  return base
}

function fail(message: string): never {
  throw new Error(message)
}

// ---------------------------------------------------------------------------
// Rendering a template version with this app's answers
// ---------------------------------------------------------------------------

function render(clone: string, dir: string, sha: string, answers: Answers, version: string): void {
  // LF everywhere: bootstrap matches multi-line strings, and CRLF checkouts
  // (Git for Windows' default) would make both renders differ from the app.
  git(
    clone,
    '-c',
    'core.autocrlf=false',
    '-c',
    'core.eol=lf',
    'worktree',
    'add',
    '--quiet',
    '--detach',
    dir,
    sha,
  )

  // That version's Biome formats the JSON bootstrap writes, exactly as when the app was made.
  const install = run('bun', ['install', '--frozen-lockfile', '--ignore-scripts'], { cwd: dir })
  if (install.code !== 0) must('bun', ['install', '--ignore-scripts'], { cwd: dir })
  const bin = join(dir, 'node_modules', '.bin')
  if (!['biome', 'biome.exe', 'biome.cmd'].some((name) => existsSync(join(bin, name)))) {
    fail(`Biome is missing from the ${sha.slice(0, 12)} render; renders would not match the app`)
  }

  const output = must(
    'bun',
    [
      'scripts/bootstrap.ts',
      '--name',
      answers.name,
      '--package',
      answers.package,
      '--identifier',
      answers.identifier,
      '--version',
      version,
    ],
    { cwd: dir },
  )
  if (/could not format/i.test(output)) {
    fail(`bootstrap could not format JSON in the ${sha.slice(0, 12)} render:\n${output}`)
  }
}

/** Stores a render as a commit in the app's object database, without touching the app's index. */
function storeRender(
  root: string,
  dir: string,
  index: string,
  parent: string | null,
  message: string,
): string {
  // The origin file records where a render came from; the updater writes the app's own.
  rmSync(join(dir, ORIGIN_FILE), { force: true })
  // Stage in the render's own index first: tracked files there stay tracked even
  // when an ignore rule (or a global gitignore) would match them.
  git(dir, 'add', '-A')
  const files = must('git', ['ls-files', '-z'], { cwd: dir })
  rmSync(index, { force: true })
  const env = {
    GIT_DIR: git(root, 'rev-parse', '--absolute-git-dir'),
    GIT_WORK_TREE: dir,
    GIT_INDEX_FILE: index,
  }
  must('git', ['update-index', '--add', '-z', '--stdin'], { cwd: dir, env, input: files })
  const tree = must('git', ['write-tree'], { cwd: dir, env })
  const args = [
    'commit-tree',
    '--no-gpg-sign',
    tree,
    '-m',
    message,
    ...(parent ? ['-p', parent] : []),
  ]
  return must('git', args, { cwd: root, env: SYNTHETIC_IDENTITY })
}

// ---------------------------------------------------------------------------
// Merging into the app
// ---------------------------------------------------------------------------

function unmerged(root: string): string[] {
  return git(root, 'diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)
}

function changedPaths(root: string): string[] {
  const staged = git(root, 'diff', '--cached', '--name-only', 'HEAD').split('\n')
  return [...new Set([...staged, ...unmerged(root)])].filter(Boolean)
}

/** Puts a path back to the app's version, removing it if the app never had it. */
function keepOurs(root: string, path: string): void {
  if (gitOk(root, 'cat-file', '-e', `HEAD:${path}`)) {
    git(root, 'checkout', 'HEAD', '--', path)
  } else {
    git(root, 'rm', '--quiet', '--force', '--', path)
  }
}

/** Takes the template's side of a conflicted generated file; regeneration then corrects it. */
function takeTheirs(root: string, path: string): void {
  if (gitOk(root, 'checkout', '--theirs', '--', path)) {
    git(root, 'add', '--', path)
  } else {
    git(root, 'rm', '--quiet', '--force', '--', path)
  }
}

function applyPathPolicy(root: string, keep: string[]): void {
  const conflicted = new Set(unmerged(root))
  for (const path of changedPaths(root)) {
    if (path === ORIGIN_FILE || matchesPath(path, [...LOCKFILES, ...keep])) {
      keepOurs(root, path)
    } else if (conflicted.has(path) && matchesPath(path, GENERATED)) {
      takeTheirs(root, path)
    }
  }
}

function regenerate(root: string): void {
  say('regenerating lockfiles and generated files')
  must('bun', ['install'], { cwd: root })
  // Run inside src-tauri so its .cargo/config.toml applies (it points ts-rs at
  // src/shared/bindings). Building the tests also refreshes Cargo.lock and runs
  // tauri-build, which rewrites gen/schemas.
  if (existsSync(join(root, 'src-tauri/Cargo.toml'))) {
    must('cargo', ['test', '--lib', 'export_bindings', '--quiet'], { cwd: join(root, 'src-tauri') })
  }
  // Only what was already tracked, plus bindings: a schema for another OS must
  // not appear just because the update ran on this one.
  const tracked = [...LOCKFILES, 'src-tauri/gen/schemas'].filter((path) =>
    existsSync(join(root, path)),
  )
  if (tracked.length > 0) git(root, 'add', '-u', '--', ...tracked)
  if (existsSync(join(root, 'src/shared/bindings')))
    git(root, 'add', '-A', '--', 'src/shared/bindings')
}

function setOutput(values: Record<string, string>): void {
  const file = process.env.GITHUB_OUTPUT
  if (!file) return
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}\n`)
  writeFileSync(file, lines.join(''), { flag: 'a' })
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function parse() {
  const { values } = parseArgs({
    options: {
      to: { type: 'string' },
      from: { type: 'string' },
      template: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      link: { type: 'boolean', default: false },
      continue: { type: 'boolean', default: false },
      'skip-regenerate': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  return values
}

const USAGE = `Usage: bun scripts/template-update.ts [options]

  --to <tag|branch|commit>  template version to update to (default: newest release)
  --from <tag|commit>       version the app is on, when it cannot be detected
  --template <url|path>     template repository (default: from ${ORIGIN_FILE})
  --dry-run                 show what would change, touch nothing
  --link                    create ${ORIGIN_FILE} for an app that has none
  --continue                finish after resolving conflicts
  --skip-regenerate         do not run bun install and cargo after merging`

function finish(root: string, skipRegenerate: boolean, label: string): void {
  if (!skipRegenerate) regenerate(root)
  git(root, 'add', '--', ORIGIN_FILE)
  const stat = git(root, 'diff', '--cached', '--shortstat', 'HEAD')
  console.log('')
  console.log(`Updated to ${label}${stat ? `: ${stat}` : ''}.`)
  say('review with git diff --cached, run make ci, then commit:')
  say(`git commit -m "chore(template): update to ${label}"`)
}

function main(): number {
  const options = parse()
  if (options.help) {
    console.log(USAGE)
    return 0
  }

  const root = git(process.cwd(), 'rev-parse', '--show-toplevel')
  const originPath = join(root, ORIGIN_FILE)
  const hasOrigin = existsSync(originPath)
  const origin = hasOrigin ? readJson<Origin>(originPath) : undefined

  if (options.continue) {
    const left = unmerged(root)
    if (left.length > 0)
      fail(`still unresolved: ${left.join(', ')}. Resolve them, git add, and rerun.`)
    finish(
      root,
      options['skip-regenerate'],
      origin?.version ? `${TAG_PREFIX}${origin.version}` : 'the template',
    )
    return 0
  }

  if (!hasOrigin && !options.link) {
    const product = readJson<{ productName?: string }>(
      join(root, 'src-tauri/tauri.conf.json'),
    ).productName
    if (product === 'OxideDock')
      fail('this is the template itself; template-update is for apps made from it.')
    fail(`no ${ORIGIN_FILE}. Apps made before template updates existed can run with --link once.`)
  }
  // Untracked files are fine (a build leaves some, such as another OS's schema); git
  // refuses to overwrite one if the template adds the same path.
  if (git(root, 'status', '--porcelain', '--untracked-files=no') !== '') {
    fail('commit or stash your changes first: the update must start from a clean tree.')
  }

  const templateUrl =
    options.template ?? origin?.template ?? 'https://github.com/fridzema/oxide-dock'
  const answers = currentAnswers(root, origin?.answers)
  const version = plainVersion(readJson<{ version: string }>(join(root, 'package.json')).version)
  const keep = origin?.keep ?? DEFAULT_KEEP

  const tmp = mkdtempSync(join(tmpdir(), 'template-update-'))
  try {
    console.log(`Template: ${templateUrl}`)
    const clone = join(tmp, 'template')
    must('git', ['clone', '--quiet', '--no-checkout', '--filter=blob:none', templateUrl, clone], {
      cwd: tmp,
    })

    const base = findBase(root, clone, options.from, origin?.commit ?? null)
    say(`app is on ${labelFor(clone, base.sha)} (found via ${base.source})`)

    if (options.link) {
      const templateVersion = JSON.parse(git(clone, 'show', `${base.sha}:package.json`)).version
      writeOrigin(root, {
        template: templateUrl,
        version: templateVersion,
        commit: base.sha,
        answers,
        keep,
      })
      console.log(`Wrote ${ORIGIN_FILE}. Commit it, then run make template-update.`)
      return 0
    }

    const requested = options.to
    const newest = newestTag(git(clone, 'tag', '--list', `${TAG_PREFIX}*`).split('\n'))
    const targetRef =
      requested ?? newest ?? fail(`no ${TAG_PREFIX}* releases found; pass --to <branch or commit>`)
    const target =
      resolveRef(clone, targetRef) ?? fail(`--to ${targetRef} not found in ${templateUrl}`)
    const label = labelFor(clone, target, requested)

    if (gitOk(clone, 'merge-base', '--is-ancestor', target, base.sha)) {
      console.log(`Up to date: the app already includes ${label}.`)
      setOutput({ status: 'up-to-date', target: label })
      return 0
    }
    if (!gitOk(clone, 'merge-base', '--is-ancestor', base.sha, target)) {
      fail(
        `${label} does not contain the app's version ${base.sha.slice(0, 12)}; refusing to go sideways.`,
      )
    }
    say(`updating to ${label}`)

    say("rendering both versions with this app's answers")
    const baseDir = join(tmp, 'base')
    const targetDir = join(tmp, 'target')
    render(clone, baseDir, base.sha, answers, version)
    render(clone, targetDir, target, answers, version)
    const index = join(tmp, 'index')
    const B = storeRender(root, baseDir, index, null, `template base ${base.sha.slice(0, 12)}`)
    const T = storeRender(root, targetDir, index, B, `chore(template): update to ${label}`)

    if (options['dry-run']) {
      console.log('')
      console.log(git(root, 'diff', '--stat', B, T) || '(no changes)')
      const merge = run(
        'git',
        ['merge-tree', '--write-tree', '--name-only', `--merge-base=${B}`, 'HEAD', T],
        {
          cwd: root,
        },
      )
      // Lockfiles, kept and generated paths are resolved automatically, so they are not listed.
      const conflicts = (
        merge.code === 1 ? (merge.stdout.split('\n\n')[0]?.split('\n').slice(1) ?? []) : []
      ).filter((path) => path && !matchesPath(path, [...LOCKFILES, ...GENERATED, ...keep]))
      console.log(
        conflicts.length
          ? `\nWould conflict:\n  ${conflicts.join('\n  ')}`
          : '\nNo conflicts expected.',
      )
      return 0
    }

    run('git', ['cherry-pick', '--no-commit', T], { cwd: root, env: SYNTHETIC_IDENTITY })
    applyPathPolicy(root, keep)

    const targetVersion = JSON.parse(git(clone, 'show', `${target}:package.json`)).version as string
    writeOrigin(root, {
      template: templateUrl,
      version: targetVersion,
      commit: target,
      answers,
      keep,
    })

    const conflicts = unmerged(root)
    if (conflicts.length > 0) {
      git(root, 'add', '--', ORIGIN_FILE)
      console.log('')
      console.log(`Merged ${label} with ${conflicts.length} conflict(s):`)
      for (const path of conflicts) say(path)
      console.log('')
      say('resolve them (git status shows them), git add each file, then:')
      say('make template-update ARGS=--continue')
      say('to abandon the update instead: git reset --merge')
      setOutput({ status: 'conflicts', target: label })
      return 2
    }

    finish(root, options['skip-regenerate'], label)
    setOutput({ status: 'updated', target: label })
    return 0
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  try {
    process.exit(main())
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
