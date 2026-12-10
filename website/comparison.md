# Comparison

How OxideDock compares with the other Vue + Tauri starting points. The snapshot was checked
against each project's repository on **2026-12-10**. If a row is wrong or out of date,
[open an issue](https://github.com/fridzema/oxide-dock/issues) and it will be fixed.

| | OxideDock | [Uninen/tauri-vue-template](https://github.com/Uninen/tauri-vue-template) | [create-tauri-app](https://github.com/tauri-apps/create-tauri-app) (vue-ts) | [yooneskh/vite-tauri-template](https://github.com/yooneskh/vite-tauri-template) |
| --- | --- | --- | --- | --- |
| Tauri version | 2 | 2 | 2 | 1 |
| Last updated | Dec 2026 | Dec 2026 | Dec 2026 | Jul 2023 |
| Package manager | Bun | pnpm | your choice | npm |
| Styling | Tailwind 4 | Tailwind 4 | plain CSS | Vuetify 3 |
| UI component kit | shadcn-vue as a recipe | — | — | **Vuetify 3, preinstalled** |
| Auto-imports | — | **unplugin-auto-import and components** | — | — |
| Vue devtools | browser devtools | **vite-plugin-vue-devtools** | — | — |
| Unit tests | Vitest, 100% coverage gate | Vitest | — | — |
| Rust tests in CI | 3 OSes, 100% line gate | — (CI builds the app on Linux) | — | — |
| Browser e2e | Playwright (Chromium in CI, plus Firefox and WebKit locally) | — | — | — |
| Real-app test | tauri-driver on Linux (Windows experimental) | — | — | — |
| Typed Rust ↔ TS | ts-rs bindings + command-surface test | — | — | — |
| Releases | release-please: merge, then every platform builds | push a tag, draft release | — | — |
| Checksums and provenance | SHA256SUMS + attestation | — | — | — |
| Code signing | macOS and Windows, on when secrets exist | — (macOS users told to run `xattr -c`) | — | — |
| Optional features | 8 CI-tested recipes | — | — | — |
| Rename script | `make bootstrap`, tested in CI | `pnpm bump` (version only) | prompts at creation | — |

**Where the others win:**

- **create-tauri-app** is the official scaffolder: every frontend framework, nothing to remove,
  and the smallest starting point. Pick it if you want to make every choice yourself.
- **Uninen/tauri-vue-template** has auto-imports for components and composables, and Vue devtools
  wired in. It also has a longer track record and more stars.
- **yooneskh/vite-tauri-template** gives you Vuetify's full component set out of the box, but it
  is on Tauri 1 and has not been updated since 2023.

**Where OxideDock is different:** it treats the template itself as a product with tests. The
bootstrap rename, every recipe, the IPC surface, the real binary and every release are verified
in CI, so what you start from is known to work.
