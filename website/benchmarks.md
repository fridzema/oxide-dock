# Benchmarks

The same Vue frontend, packaged two ways: as this Tauri app and as a minimal Electron app that
loads the identical `dist/` build. The numbers come from the `Benchmarks` workflow
(`.github/workflows/bench.yml`), which runs monthly and on demand, on GitHub's `ubuntu-22.04`
runners. Every run's raw results are kept as a workflow artifact.

## Results

::: info Pending
The first run happens after this page ships. Numbers will appear here with the date, the
Tauri, WebKitGTK and Electron versions, and a link to the run.
:::

## Method

**Size.** The release binary, the `.deb` and the `.AppImage` for Tauri; for Electron the
packaged app folder (`@electron/packager`, asar) and its `.tar.gz`. The fair comparison of
self-contained downloads is AppImage against the Electron archive. The `.deb` relies on the
system's WebKitGTK, which is why it is so much smaller, and the table says so.

**Idle memory.** Each app starts under Xvfb and runs untouched for 20 seconds. The script then
walks the app's whole process tree, including WebKit's web and network processes and Electron's
zygote, renderer and GPU processes, and sums the proportional set size (`Pss` in
`/proc/<pid>/smaps_rollup`), which counts shared libraries once instead of once per process. The
resident set size (`Rss`) is reported as an upper bound. Five runs alternate between the two apps,
and the median is reported.

**Not measured:** startup time and CPU use. Both depend heavily on the runner's load, so numbers
from shared CI machines would be noise presented as fact.

Reproduce it locally on Linux with `bench/run.sh` (see `bench/README.md`).
