# Getting started

## Prerequisites

- [Rust](https://www.rust-lang.org/tools/install), latest stable
- [Bun](https://bun.sh/)
- The [Tauri system dependencies](https://v2.tauri.app/start/prerequisites/) for your OS

## Create your app

Click **Use this template** on [GitHub](https://github.com/fridzema/oxide-dock), or clone it:

```bash
git clone https://github.com/fridzema/oxide-dock.git my-app
cd my-app
make check      # verify Rust and Bun are installed
make setup      # install dependencies, browsers and git hooks
```

## Make it yours

```bash
make bootstrap
```

`make bootstrap` asks for a display name, a package name, a bundle identifier and a starting
version, then:

- renames the app everywhere: `package.json`, `Cargo.toml`, `tauri.conf.json`, the lockfiles,
  the window title, the UI and the tests
- resets the version and `CHANGELOG.md`
- removes what only the OxideDock project needs: its docs site, benchmarks, planning docs and
  template CI
- scans what is left and lists anything still named OxideDock

Pass flags to skip the prompts:

```bash
make bootstrap ARGS='--name "Acme Notes" --package acme-notes --identifier com.acme.notes --version 0.1.0'
```

CI runs exactly this on every pull request, with `--strict` so a leftover fails the build,
followed by lint, type check, unit tests and `cargo test` on the renamed app.

Then replace the icons: `bun tauri icon path/to/icon.png`.

## Develop

```bash
make dev        # the app with hot reload, Rust and Vue
make ci         # everything CI runs, locally
```

`make help` lists every target. `AGENTS.md` in the repository root describes the layout and the
rules CI enforces, for people and coding agents alike.
