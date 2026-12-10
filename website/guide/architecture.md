# Architecture

```
src/                      Vue 3 frontend
  shared/ipc.ts           typed wrappers for every Rust command
  shared/bindings/        TypeScript generated from Rust types (ts-rs)
  shared/app.ts           APP_NAME, compiled in from tauri.conf.json
src-tauri/                Rust backend
  src/commands.rs         command logic, plain functions, unit-tested
  src/handlers.rs         thin #[tauri::command] wrappers
  src/lib.rs              builder: plugins, state, setup, generate_handler!
  src/error.rs            AppError, sent to the frontend as { code, message }
  capabilities/           what the frontend is allowed to call
recipes/                  scripted feature installs
tests/unit | e2e | app    Vitest | Playwright | real-app WebDriver smoke test
```

## Calling Rust from Vue

A command is plain Rust in `commands.rs`, wrapped by a one-line handler:

```rust
// commands.rs
pub fn greet_checked(name: &str) -> AppResult<String> {
    if name.trim().is_empty() {
        return Err(AppError::Validation("Name cannot be empty".to_string()));
    }
    Ok(format!("Hello, {name}! You've been greeted from Rust!"))
}

// handlers.rs
#[tauri::command]
pub fn greet_checked(name: &str) -> AppResult<String> {
    commands::greet_checked(name)
}
```

The frontend calls it through a typed wrapper and gets either the result or a structured error:

```ts
import { commands, formatError } from '../shared/ipc'

try {
  message.value = await commands.greetChecked({ name: 'Ada' })
} catch (e) {
  error.value = formatError(e) // "Name cannot be empty"
}
```

Keeping logic in `commands.rs` means it is tested without a Tauri runtime, and the Rust
coverage gate (100% of lines outside `main.rs`, `lib.rs` and `handlers.rs`) applies to it.

## Two guards on the bridge

**The command surface.** A command has to be defined in `handlers.rs`, registered in
`generate_handler!` and declared in `CommandResults` in `ipc.ts`. Forget one and Tauri fails at
runtime with "command not found". `tests/unit/ipc-surface.test.ts` reads all three files and fails
the build instead.

**The payload types.** Rust types that cross the bridge derive
[ts-rs](https://github.com/Aleph-Alpha/ts-rs), in tests only:

```rust
#[derive(Serialize)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct AppInfo {
    pub name: String,
    pub visit_count: u32,
}
```

`cargo test` writes `src/shared/bindings/AppInfo.ts`, and CI fails when the committed file is
stale. The release binary carries no ts-rs code. Command *arguments* stay hand-written in
`ipc.ts`, because they are function parameters rather than structs.

## Anchors

`lib.rs`, `main.ts`, `vite.config.ts` and `style.css` carry `oxide:` comments. Recipes insert code
at those anchors and nowhere else, which is what keeps them deterministic and idempotent. See
[How recipes work](/recipes/).

## Security defaults

- A strict Content Security Policy in `tauri.conf.json`
- Capabilities grant only what the demos use; file reads are scoped to the app's own directories
- `cargo audit` and `bun audit` run daily and on every dependency change
