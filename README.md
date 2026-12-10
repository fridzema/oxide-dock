# OxideDock

[![CI](https://github.com/fridzema/oxide-dock/actions/workflows/ci.yml/badge.svg)](https://github.com/fridzema/oxide-dock/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/fridzema/oxide-dock)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/fridzema/oxide-dock)](https://github.com/fridzema/oxide-dock/stargazers)
[![Release](https://img.shields.io/github/v/release/fridzema/oxide-dock?include_prereleases)](https://github.com/fridzema/oxide-dock/releases)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

Raw speed, refined desktop.

OxideDock is a Rust + Vue 3 desktop starter built on Tauri v2 — native performance, polished DX, ship-ready apps.

**Docs: [fridzema.github.io/oxide-dock](https://fridzema.github.io/oxide-dock/)**

<p align="center">
  <img src=".art/screens/demo.gif" alt="The OxideDock app: a Pinia counter, a typed Rust command answering, and the light and dark themes" width="700" />
</p>

## Why OxideDock?

Starting a Tauri app from scratch means wiring up routing, state management, testing, linting, CI/CD, and release pipelines yourself. OxideDock gives you all of that out of the box so you can skip the boilerplate and start building your app from day one.

- **Production-ready defaults** — linting, formatting, testing, and CI all preconfigured
- **Proven in CI** — the bootstrap rename, every recipe and the real app binary are tested on every pull request
- **Cross-platform releases** — merge the release PR and get Linux, macOS, and Windows builds with checksums and provenance
- **Stays current** — `make template-update` merges new template versions into your app, Copier-style
- **One command** — `make dev` and you're running

## Features

- **Tauri v2** — lightweight, secure desktop runtime
- **Vue 3** — reactive frontend with Composition API
- **Vite** — fast dev server and build tool
- **TypeScript** — type-safe frontend and configuration
- **Guarded IPC** — payload types generated from Rust with ts-rs, and a test fails the build if commands drift apart
- **Tailwind CSS v4** — utility-first styling with Vite plugin
- **Vue Router** — client-side routing
- **Pinia** — type-safe state management
- **VueUse** — essential Vue composables
- **Vitest** — fast unit and component testing
- **Playwright** — e2e testing against the web frontend
- **tauri-driver** — a WebDriver smoke test of the built app, gating CI on Linux
- **Recipes** — tray, updater, deep links, SQLite, i18n, shadcn-vue and more, one command each
- **ESLint** — flat config with Vue 3 rules
- **Biome** — fast formatting and linting
- **Clippy + Rustfmt** — Rust linting and formatting
- **cargo-audit** — Rust dependency security auditing
- **Lefthook** — fast, parallel pre-commit hooks
- **GitHub Actions** — CI (lint + test + build) and release pipelines
- **Makefile** — unified task runner for all operations

## Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) (latest stable)
- [Bun](https://bun.sh/) (v1.0+)
- [Tauri v2 system dependencies](https://v2.tauri.app/start/prerequisites/) for your OS

## Quick Start

```bash
# Clone the template
git clone https://github.com/fridzema/oxide-dock.git
cd oxide-dock

# Verify prerequisites (Rust, Bun)
make check

# Install dependencies
make setup

# (Optional) Rename the project to your own app
make bootstrap

# Start development
make dev
```

## Project Structure

```
oxidedock/
├── .github/workflows/     # CI and release pipelines
├── .vscode/               # Editor settings and extensions
├── recipes/               # Scripted feature installs (make add-<name>)
├── scripts/               # bootstrap.ts (make bootstrap)
├── src/                   # Vue 3 frontend
│   ├── components/        # Reusable components
│   ├── composables/       # Shared composables
│   ├── layouts/           # Layout components
│   ├── pages/             # Route views
│   ├── router/            # Vue Router configuration
│   ├── shared/            # Typed IPC wrappers and generated Rust bindings
│   ├── stores/            # Pinia stores
│   ├── App.vue            # Root component
│   ├── main.ts            # App entry point
│   └── style.css          # Tailwind CSS imports
├── src-tauri/             # Rust backend
│   ├── src/               # Rust source code
│   ├── capabilities/      # Permission capabilities
│   ├── Cargo.toml         # Rust dependencies
│   └── tauri.conf.json    # Tauri configuration
├── tests/
│   ├── unit/              # Vitest unit tests
│   ├── e2e/               # Playwright e2e tests
│   └── app/               # tauri-driver smoke test of the built app
├── AGENTS.md              # Layout and rules, for people and coding agents
├── Makefile               # Task runner
├── lefthook.yml           # Git hooks
└── README.md
```

## Available Commands

### Development

| Command             | Description                     |
| ------------------- | ------------------------------- |
| `make dev`          | Start Tauri dev with hot reload |
| `make dev-frontend` | Start Vite dev server only      |
| `make build`        | Build production binary         |
| `make build-debug`  | Build with debug console        |

### Linting & Formatting

| Command             | Description                                |
| ------------------- | ------------------------------------------ |
| `make lint`         | Run all linters (ESLint + Biome + Clippy)  |
| `make lint-fix`     | Auto-fix linting issues                    |
| `make format`       | Format all files                           |
| `make format-check` | Check formatting                           |

### Testing

| Command           | Description              |
| ----------------- | ------------------------ |
| `make test`       | Run all tests            |
| `make test-unit`  | Run Vitest unit tests    |
| `make test-e2e`   | Run Playwright e2e tests |
| `make test-app`   | Smoke-test the built app (Linux)          |
| `make test-watch` | Run Vitest in watch mode |

### Rust

| Command            | Description               |
| ------------------ | ------------------------- |
| `make rust-lint`   | Run Clippy                |
| `make rust-format` | Run Rustfmt               |
| `make rust-audit`  | Check for vulnerabilities |
| `make rust-test`   | Run Rust tests            |

### CI, Setup & Bootstrap

| Command                | Description                                    |
| ---------------------- | ---------------------------------------------- |
| `make check`           | Verify prerequisites are installed             |
| `make setup`           | Install all dependencies                       |
| `make bootstrap`       | Rename project to your own app                 |
| `make template-update` | Merge a newer template version into your app   |
| `make ci`              | Run full CI pipeline locally                   |
| `make coverage`        | Run all coverage (Rust + Vue)                  |
| `make clean`           | Remove build artifacts                         |

### Docs Site

| Command           | Description                                   |
| ----------------- | --------------------------------------------- |
| `make docs-dev`   | Serve the docs site (`website/`) locally      |
| `make docs-build` | Build the docs site; fails on dead links      |

## Tech Stack

| Technology   | Version | Purpose                   |
| ------------ | ------- | ------------------------- |
| Tauri        | v2      | Desktop runtime           |
| Vue          | v3      | Frontend framework        |
| Vite         | v8      | Build tool                |
| TypeScript   | v6      | Type safety               |
| Tailwind CSS | v4      | Styling                   |
| Vue Router   | v5      | Routing                   |
| Pinia        | v4      | State management          |
| VueUse       | latest  | Composable utilities      |
| Vitest       | latest  | Unit testing              |
| Playwright   | latest  | E2e testing               |
| ESLint       | v10     | Vue linting               |
| Biome        | v2      | Formatting and linting    |
| Lefthook     | latest  | Git hooks                 |

## Type-Safe IPC

Commands cross the Rust/TypeScript boundary through `src/shared/ipc.ts`: every command gets a typed wrapper, and Rust's structured `AppError` gets a matching TypeScript type.

**Payload types are generated.** Rust types that cross the bridge (`AppError`, `AppInfo`) derive [ts-rs](https://github.com/Aleph-Alpha/ts-rs) in tests only, so `cargo test` writes them to `src/shared/bindings/*.ts` and the release binary carries no extra dependency. CI fails if a Rust type changes without its committed binding. To expose a new type, add `#[cfg_attr(test, derive(ts_rs::TS), ts(export))]` and run `make rust-test`.

**The command surface is guarded.** A command must be defined with `#[tauri::command]` in `src-tauri/src/handlers.rs`, registered in `tauri::generate_handler!` in `src-tauri/src/lib.rs`, and declared in `CommandResults` in `src/shared/ipc.ts`. Miss one and the failure shows up at runtime as a confusing "command not found"; `tests/unit/ipc-surface.test.ts` reads all three and fails the build instead.

What is still hand-written: command *arguments* (`GreetRequest` and friends), because they are Rust function parameters rather than structs, and the result type each `CommandResults` entry names.

The **Rust Bridge** card on the home page calls `greet_checked` end to end, and the real-app smoke test (`make test-app`) drives it in the built binary.

## Recipes

Optional features are opt-in, not preinstalled. Each one is a **recipe** — an idempotent script that
wires the feature into your checkout: dependency, plugin registration, capability, config.

```bash
make add-window-state     # remember window size and position
make add-tray             # system tray icon with a menu
make add-updater          # in-app auto-updates (needs signing keys)
make add-single-instance  # a second launch focuses the running app
make add-deep-link        # custom URL scheme (my-app://...)
make add-sqlite           # local SQLite database with migrations
make add-i18n             # translations with vue-i18n
make add-shadcn           # shadcn-vue components setup
```

Each recipe prints what it changed and points at its own README under `recipes/`. Recipes modify
your working tree and are meant to be run once and committed — review the diff like any other
change. `git checkout --` is the undo.

### Verified in CI

`recipes.yml` applies every recipe to a clean checkout on every push and pull request, then runs
ESLint, Biome, the TypeScript type check, the Vitest suite with its 100% coverage gate,
`cargo clippy -- -D warnings` and `cargo test` against the result. It applies the recipe a second time and fails if that produces any
diff, so a recipe that stops being idempotent cannot land.

Pull requests deliberately skip the app build to keep the feedback loop short. `recipes-nightly.yml`
covers it: once a day it runs the full `make ci` — including `bun tauri build` — for every recipe on
Linux.

## CI/CD

### CI Pipeline (`ci.yml`)

Runs on every push to `main` and on pull requests:

1. **Lint** — ESLint, Biome check, TypeScript type check
2. **Rust Lint** — Clippy + Rustfmt (Linux only)
3. **Test** — Vitest unit tests, Playwright e2e (chromium), Rust tests on all platforms with coverage on Linux
4. **Real app** — the debug binary driven through tauri-driver (`tests/app/smoke.ts`); required on Linux, experimental on Windows
5. **Build** — Linux smoke build (main branch only); full cross-platform build happens at release time

Alongside it: `bootstrap.yml` renames the template (`scripts/bootstrap.ts --strict`), runs the
renamed app's checks and proves `make template-update` on it, `recipes.yml` applies every recipe, `pages.yml` builds the docs site, and
`dependency-audit.yml` and `cargo-audit.yml` run daily. `bench.yml` measures Tauri against Electron
monthly. Dependabot patch updates merge themselves once the required checks pass.

### Release Pipeline

Releases are automated with [release-please](https://github.com/googleapis/release-please):

1. Push conventional commits to `main` (`fix:`, `feat:`, `feat!:`)
2. Release-please opens a PR that bumps the version everywhere and updates `CHANGELOG.md`
3. Merging that PR publishes the GitHub Release and its tag
4. `release-please.yml` then calls `release.yml`, which builds every platform and attaches:
   - Linux: `.deb`, `.rpm`, `.AppImage`
   - macOS: `.dmg` and `.app.tar.gz` (Intel + Apple Silicon)
   - Windows: `.msi`, `.exe`
5. A final job publishes `SHA256SUMS` and a signed build provenance attestation for every asset

The release build is called directly because tags created with `GITHUB_TOKEN` cannot start other
workflows. To rebuild the assets of an existing tag, run **Actions → Release → Run workflow** with
the tag name.

Verify a download:

```bash
sha256sum -c SHA256SUMS --ignore-missing
gh attestation verify OxideDock_1.0.0_amd64.deb -R fridzema/oxide-dock
```

Check release status with `make release-status`.

## Customization

### Change App Name and Icon

1. Run `make bootstrap`: it renames the app everywhere, resets the version and changelog, and
   removes what only the template needs
2. Replace the icons in `src-tauri/icons/` with `bun tauri icon /path/to/icon.png`

### Stay Up to Date with the Template

`make bootstrap` records the template version your app came from in `.oxidedock.json`. Later:

```bash
make template-update ARGS=--dry-run   # what would change, and what would conflict
make template-update                  # merge the newest template release into your app
```

It renders the old and the new template version with your app's name and applies the difference
as a git 3-way merge, the way [Copier](https://copier.readthedocs.io/) updates projects: your own
changes stay, and real overlaps become normal merge conflicts (finish with
`make template-update ARGS=--continue`, or abort with `git reset --merge`). Lockfiles and generated
bindings are regenerated rather than merged; `README.md`, `CHANGELOG.md` and your icons are never
touched.

The `Template update` workflow does this weekly and opens a pull request. It needs a
`TEMPLATE_UPDATE_TOKEN` secret: a fine-grained token for the repository with Contents, Pull requests
and Workflows set to read and write, because `GITHUB_TOKEN` cannot change workflow files.

### Add a UI Component Library

```bash
make add-shadcn                      # alias, theme tokens, cn(), components.json
bunx shadcn-vue@latest add button    # then add components as you need them
```

Prefer another library? Install it the usual way, e.g. `bun add primevue`.

### Add Internationalization

```bash
make add-i18n
```

Sets up vue-i18n with an English message file in `src/locales/` and installs it in `src/main.ts`.

### Code Signing

Release builds sign themselves once the secrets exist, and stay unsigned until then:

- **macOS** — Developer ID signing plus notarization: `APPLE_CERTIFICATE`,
  `APPLE_CERTIFICATE_PASSWORD`, and either `APPLE_ID` / `APPLE_PASSWORD` / `APPLE_TEAM_ID` or an
  App Store Connect API key
- **Windows** — Azure Artifact Signing: six `AZURE_*` secrets

[`docs/signing.md`](docs/signing.md) lists every secret and how to create it.

## Built with OxideDock

Apps shipped on top of OxideDock:

- [SoapDuck](https://www.soapduck.com) — a native macOS SOAP client for developers: load WSDLs, build and send SOAP requests, and inspect responses, with WS-Security and certificate signing.

Built something with OxideDock? Open a PR to add it here.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Make your changes
4. Run `make ci` to verify everything passes
5. Commit with a descriptive message
6. Push and open a pull request

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=fridzema/oxide-dock&type=Date)](https://star-history.com/#fridzema/oxide-dock&Date)

## Contributors

<a href="https://github.com/fridzema/oxide-dock/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=fridzema/oxide-dock" />
</a>

## License

[MIT](LICENSE)
