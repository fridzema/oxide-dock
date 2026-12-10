/**
 * Measures the Tauri app against the Electron reference app: download and
 * install size, and idle memory of the whole process tree. Linux only, because
 * it reads /proc. Run it through bench/run.sh, which builds both apps first.
 *
 * Memory is the sum over every process the app starts (WebKit's web and
 * network processes, Electron's zygote, GPU, renderer and utility processes),
 * measured as PSS from /proc/<pid>/smaps_rollup: shared pages are split across
 * the processes that share them, so a shared library counts once, not once per
 * process. RSS is reported as an upper bound. Runs alternate between the apps
 * and the median is reported.
 */

import { execFileSync, spawn } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'

const RUNS = Number(process.env.BENCH_RUNS ?? 5)
const IDLE_MS = Number(process.env.BENCH_IDLE_SECONDS ?? 20) * 1000
const OUT = 'bench/results'

const crate = readFileSync('src-tauri/Cargo.toml', 'utf8').match(/^name = "([^"]+)"/m)?.[1]
if (!crate) throw new Error('No package name in src-tauri/Cargo.toml')
const arch = process.arch === 'arm64' ? 'arm64' : 'x64'

const tauri = {
  binary: resolve('src-tauri/target/release', crate),
  bundleDir: resolve('src-tauri/target/release/bundle'),
}
const electron = {
  folder: resolve(`bench/out/oxidedock-electron-linux-${arch}`),
  binary: resolve(`bench/out/oxidedock-electron-linux-${arch}/oxidedock-electron`),
}

type Sample = { pssMiB: number; rssMiB: number; processes: number }

function mib(bytes: number): number {
  return Math.round((bytes / 1024 / 1024) * 10) / 10
}

function folderBytes(path: string): number {
  const stat = statSync(path)
  if (!stat.isDirectory()) return stat.size
  return readdirSync(path).reduce((sum, entry) => sum + folderBytes(join(path, entry)), 0)
}

function firstFile(folder: string, suffix: string): string | undefined {
  if (!existsSync(folder)) return undefined
  const name = readdirSync(folder).find((entry) => entry.endsWith(suffix))
  return name ? join(folder, name) : undefined
}

type Sizes = {
  tauriBinaryMiB: number
  tauriDebMiB: number | null
  tauriAppImageMiB: number | null
  electronFolderMiB: number
  electronTarGzMiB: number
}

function sizes(): Sizes {
  const deb = firstFile(join(tauri.bundleDir, 'deb'), '.deb')
  const appImage = firstFile(join(tauri.bundleDir, 'appimage'), '.AppImage')
  const tarball = resolve(OUT, 'oxidedock-electron.tar.gz')
  execFileSync('tar', [
    '-czf',
    tarball,
    '-C',
    resolve('bench/out'),
    `oxidedock-electron-linux-${arch}`,
  ])
  return {
    tauriBinaryMiB: mib(statSync(tauri.binary).size),
    tauriDebMiB: deb ? mib(statSync(deb).size) : null,
    tauriAppImageMiB: appImage ? mib(statSync(appImage).size) : null,
    electronFolderMiB: mib(folderBytes(electron.folder)),
    electronTarGzMiB: mib(statSync(tarball).size),
  }
}

function children(): Map<number, number[]> {
  const tree = new Map<number, number[]>()
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue
    try {
      // Field 4 of /proc/<pid>/stat is the parent pid; the command name in
      // field 2 may contain spaces, so split after its closing parenthesis.
      const stat = readFileSync(`/proc/${entry}/stat`, 'utf8')
      const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
      tree.set(parent, [...(tree.get(parent) ?? []), Number(entry)])
    } catch {
      // The process exited while we were reading.
    }
  }
  return tree
}

function processTree(root: number): number[] {
  const tree = children()
  const all = [root]
  for (let i = 0; i < all.length; i++) all.push(...(tree.get(all[i] as number) ?? []))
  return all
}

function memory(root: number): Sample {
  let pss = 0
  let rss = 0
  const pids = processTree(root)
  for (const pid of pids) {
    try {
      const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8')
      pss += Number(rollup.match(/^Pss:\s+(\d+) kB/m)?.[1] ?? 0) * 1024
      rss += Number(rollup.match(/^Rss:\s+(\d+) kB/m)?.[1] ?? 0) * 1024
    } catch {
      // Exited, or a kernel thread without smaps.
    }
  }
  return { pssMiB: mib(pss), rssMiB: mib(rss), processes: pids.length }
}

async function measure(binary: string, args: string[]): Promise<Sample> {
  const app = spawn(binary, args, { stdio: 'ignore' })
  if (!app.pid) throw new Error(`Could not start ${binary}`)
  await new Promise((done) => setTimeout(done, IDLE_MS))
  if (app.exitCode !== null) throw new Error(`${binary} exited early with code ${app.exitCode}`)
  const sample = memory(app.pid)
  for (const pid of processTree(app.pid).reverse()) {
    try {
      process.kill(pid, 'SIGKILL')
    } catch {
      // Already gone.
    }
  }
  await new Promise((done) => setTimeout(done, 1000))
  return sample
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] as number
}

function versions(): Record<string, string> {
  const lock = readFileSync('src-tauri/Cargo.lock', 'utf8')
  const tauriVersion = lock.match(/name = "tauri"\nversion = "([^"]+)"/)?.[1] ?? 'unknown'
  const electronVersion = (
    JSON.parse(readFileSync('bench/node_modules/electron/package.json', 'utf8')) as {
      version: string
    }
  ).version
  let webkitGtk = 'unknown'
  try {
    webkitGtk = execFileSync('pkg-config', ['--modversion', 'webkit2gtk-4.1'], {
      encoding: 'utf8',
    }).trim()
  } catch {
    // pkg-config or the -dev package is missing; the numbers are still valid.
  }
  return { tauri: tauriVersion, webkitGtk, electron: electronVersion, arch: process.arch }
}

async function main(): Promise<void> {
  if (process.platform !== 'linux') throw new Error('bench/measure.ts reads /proc: Linux only')
  for (const path of [tauri.binary, electron.binary]) {
    if (!existsSync(path)) throw new Error(`${path} not found. Build both apps with bench/run.sh`)
  }
  mkdirSync(OUT, { recursive: true })

  const runs: { tauri: Sample[]; electron: Sample[] } = { tauri: [], electron: [] }
  for (let run = 1; run <= RUNS; run++) {
    runs.tauri.push(await measure(tauri.binary, []))
    // The packaged chrome-sandbox helper is not setuid root, so Chromium's
    // sandbox cannot start; --no-sandbox is how unprivileged runs launch it.
    runs.electron.push(await measure(electron.binary, ['--no-sandbox']))
    console.log(
      `run ${run}/${RUNS}: tauri ${runs.tauri.at(-1)?.pssMiB} MiB, electron ${runs.electron.at(-1)?.pssMiB} MiB (PSS)`,
    )
  }

  const summarize = (samples: Sample[]) => ({
    pssMiB: median(samples.map((s) => s.pssMiB)),
    rssMiB: median(samples.map((s) => s.rssMiB)),
    processes: median(samples.map((s) => s.processes)),
  })
  const result = {
    date: new Date().toISOString(),
    versions: versions(),
    runs: RUNS,
    idleSeconds: IDLE_MS / 1000,
    size: sizes(),
    memory: { tauri: summarize(runs.tauri), electron: summarize(runs.electron) },
    samples: runs,
  }
  writeFileSync(join(OUT, 'results.json'), `${JSON.stringify(result, null, 2)}\n`)

  const { size, memory: mem, versions: v } = result
  const cell = (value: number | null) => (value === null ? 'not built' : `${value} MiB`)
  const markdown = `## Tauri vs Electron

${result.date.slice(0, 10)} · Tauri ${v.tauri} (WebKitGTK ${v.webkitGtk}) · Electron ${v.electron} · ${v.arch} · median of ${RUNS} runs, ${result.idleSeconds} s idle

| | Tauri | Electron |
| --- | --- | --- |
| Self-contained download | ${cell(size.tauriAppImageMiB)} (AppImage) | ${size.electronTarGzMiB} MiB (.tar.gz) |
| System package | ${cell(size.tauriDebMiB)} (.deb, uses the system WebKitGTK) | n/a |
| Installed app | ${size.tauriBinaryMiB} MiB (binary) | ${size.electronFolderMiB} MiB (folder) |
| Idle memory, PSS | ${mem.tauri.pssMiB} MiB | ${mem.electron.pssMiB} MiB |
| Idle memory, RSS (upper bound) | ${mem.tauri.rssMiB} MiB | ${mem.electron.rssMiB} MiB |
| Processes | ${mem.tauri.processes} | ${mem.electron.processes} |
`
  writeFileSync(join(OUT, 'summary.md'), markdown)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
  console.log(`\n${markdown}`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
