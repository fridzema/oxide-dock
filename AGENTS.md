# AGENTS.md

Guidance for coding agents, and for people, working in this repository. It describes how the
project is put together and the rules CI enforces, so changes land green the first time.

This project started from the [OxideDock template](https://github.com/fridzema/oxide-dock).

## Stack

Tauri 2 (Rust, `src-tauri/`) with a Vue 3 + TypeScript frontend (`src/`), built by Vite and run
with Bun. Tailwind CSS 4, Pinia, Vue Router. Vitest and Playwright for the frontend, `cargo test`
for Rust, a tauri-driver smoke test for the real app.

## Layout

| Path | What lives there |
| --- | --- |
| `src-tauri/src/commands.rs` | Command logic as plain Rust functions. Unit-tested here. |
| `src-tauri/src/handlers.rs` | Thin `#[tauri::command]` wrappers that call into `commands.rs` |
| `src-tauri/src/lib.rs` | Builder: plugins, state, setup, `generate_handler!` |
| `src-tauri/src/error.rs` | `AppError`, serialized to the frontend as `{ code, message }` |
| `src-tauri/capabilities/` | What the frontend may call. Least privilege. |
| `src/shared/ipc.ts` | Typed wrappers for every command, `formatError`, `isAppError` |
| `src/shared/bindings/` | TypeScript types generated from Rust by ts-rs. Never edit. |
| `src/shared/app.ts` | `APP_NAME`, compiled in from `productName` in `tauri.conf.json` |
| `src/components/`, `src/pages/` | Vue components and routed pages |
| `tests/unit/` | Vitest, Tauri APIs mocked |
| `tests/e2e/` | Playwright against the Vite dev server |
| `tests/app/smoke.ts` | WebDriver test of the built binary |
| `recipes/` | Scripted, idempotent feature installs (`make add-<name>`) |
| `.oxidedock.json` | Template version this app came from; read by `make template-update` |

## Commands

Prefer the Make targets; `make help` lists all of them.

| Task | Command |
| --- | --- |
| Run the app | `make dev` |
| Lint (ESLint, Biome, Clippy) | `make lint` |
| Format check | `make format-check` |
| Frontend tests | `make test-unit` |
| End-to-end tests | `make test-e2e` |
| Rust tests (also regenerates bindings) | `make rust-test` |
| Coverage, both sides | `make coverage` |
| Real-app smoke test (Linux) | `make test-app` |
| Everything CI runs | `make ci` |
| Merge a newer template version | `make template-update` |

Use Bun for every JavaScript task (`bun add`, `bun run`, `bunx`). Never npm, yarn or pnpm: the
lockfile is `bun.lock`.

## Rules

1. **A Tauri command lives in three places.** It is defined with `#[tauri::command]` in
   `handlers.rs`, registered in `generate_handler!` in `lib.rs`, and declared in `CommandResults`
   in `src/shared/ipc.ts`, with a typed wrapper in `commands`. `tests/unit/ipc-surface.test.ts`
   fails when the three disagree.
2. **Types that cross the bridge are generated.** Give a Rust type
   `#[cfg_attr(test, derive(ts_rs::TS), ts(export))]`, run `make rust-test`, and commit the
   new file in `src/shared/bindings/`. CI fails when a binding is stale.
3. **Keep logic out of `handlers.rs`, `lib.rs` and `main.rs`.** Those are excluded from the Rust
   coverage gate, which requires 100% of lines everywhere else.
4. **Frontend coverage is 100%** for statements, branches, functions and lines in `src/` (except
   `src/main.ts` and `src/components/ui/`). New components ship with tests.
5. **Keep the `oxide:` anchor comments** in `lib.rs`, `main.ts`, `vite.config.ts` and
   `style.css`. Recipes insert code at them and fail loudly if one is missing.
6. **Grant capabilities narrowly.** Add the specific permission a feature needs to
   `src-tauri/capabilities/default.json`, scoped where the plugin supports scopes.
7. **Commit with Conventional Commits** (`feat:`, `fix:`, `docs:`, ...); commitlint enforces it
   and release-please derives versions and `CHANGELOG.md` from it. Never bump versions or edit
   the changelog by hand.
8. **Generated files are committed, never edited:** `src/shared/bindings/` (by `cargo test`) and
   `src-tauri/gen/schemas/` (by any Tauri build).
9. **Keep `scripts/bootstrap.ts` deterministic and its flags stable.** `make template-update`
   replays it from two template versions with the same arguments, so it must give the same output
   for the same input (no dates, no randomness) and every new flag needs a default.

## Before calling a change done

Run `make lint`, `make format-check`, `bun run typecheck`, `bun run test:unit:coverage`,
`make rust-test` and `make rust-coverage`. Touching the UI or IPC: also `make test-e2e`, and
`make test-app` on Linux.

## Releases

Merging the release-please PR publishes the release and builds every platform automatically
(`release-please.yml` calls `release.yml`). That PR is opened with `GITHUB_TOKEN`, so CI does not
run on it and an admin merges it. Signing turns on when the secrets in `docs/signing.md` exist.
