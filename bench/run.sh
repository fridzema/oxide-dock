#!/usr/bin/env bash
# Builds the Tauri app and the Electron reference app, then measures both.
# Linux only (it reads /proc). Needs a display: run under xvfb-run on a server.
#
#   bench/run.sh                     # results in bench/results/
#   TAURI_BUNDLES=deb bench/run.sh   # build fewer bundles for a quicker run
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(uname -s)" != "Linux" ]; then
  echo "bench/run.sh measures /proc and only runs on Linux." >&2
  exit 1
fi

echo "== Tauri release build"
bun tauri build ${TAURI_BUNDLES:+--bundles "$TAURI_BUNDLES"}

echo "== Electron reference app"
(cd bench && bun install --frozen-lockfile)
/bin/rm -rf bench/electron/dist bench/out
cp -R dist bench/electron/dist
case "$(uname -m)" in
  x86_64) arch=x64 ;;
  aarch64 | arm64) arch=arm64 ;;
  *) echo "unsupported architecture $(uname -m)" >&2; exit 1 ;;
esac
electron_version=$(bun -e 'console.log(require("./bench/node_modules/electron/package.json").version)')
(cd bench && bunx electron-packager electron oxidedock-electron \
  --platform=linux --arch="$arch" --asar --out out --overwrite --quiet \
  --electron-version="$electron_version")

echo "== Measure"
mkdir -p bench/results
bun bench/measure.ts
