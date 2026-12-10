# Benchmarks: Tauri vs Electron

The same Vue frontend packaged two ways: as this Tauri app, and as a minimal Electron app
(`electron/main.cjs`) that serves the identical `dist/` build over a custom protocol, the way
Tauri serves it. Template-only: `make bootstrap` removes this folder.

```bash
xvfb-run -a bench/run.sh          # Linux; drop xvfb-run on a desktop session
TAURI_BUNDLES=deb bench/run.sh    # skip the AppImage for a quicker run
```

`run.sh` builds the Tauri release (`.deb` and `.AppImage`), packages the Electron app with
`@electron/packager`, then runs `measure.ts`, which writes `results/results.json` and
`results/summary.md`. The `Benchmarks` workflow runs the same thing monthly on `ubuntu-22.04` and
publishes the summary on the run page.

## What is measured

| Metric | How |
| --- | --- |
| Download size | Tauri `.AppImage` (bundles WebKitGTK) vs Electron `.tar.gz` (bundles Chromium) |
| System package | Tauri `.deb`, which uses the system's WebKitGTK, so it is not comparable to Electron |
| Installed size | Tauri binary vs the packaged Electron folder |
| Idle memory | After 20 s idle, the sum over the app's whole process tree of PSS from `/proc/<pid>/smaps_rollup`, with RSS as an upper bound |

Runs alternate between the two apps, five times, and the median is reported.
`BENCH_RUNS` and `BENCH_IDLE_SECONDS` change both.

## Caveats

- The frontend calls Tauri commands on load. In Electron those calls fail and the cards show
  their error states; the page is otherwise the same.
- Electron runs with `--no-sandbox`, because the packaged `chrome-sandbox` helper is not setuid
  root. This removes the sandbox's zygote setup and slightly favours Electron.
- Startup time and CPU are not measured: on shared CI machines they are noise.
