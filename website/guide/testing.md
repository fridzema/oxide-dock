# Testing

| Layer | Tool | Command | Gate |
| --- | --- | --- | --- |
| Vue components, stores, IPC wrappers | Vitest + Vue Test Utils | `make test-unit` | 100% statements, branches, functions, lines |
| Rust command logic | `cargo test` + cargo-llvm-cov | `make rust-test`, `make rust-coverage` | 100% of lines |
| Frontend in real browsers | Playwright: Chromium, Firefox and WebKit locally, Chromium in CI | `make test-e2e` | |
| The built app | tauri-driver (WebDriver) | `make test-app` | Linux (Windows experimental) |
| Docs | Vitest | `make test-unit` | Every documented `make` target exists |

## Unit tests

Tauri APIs are mocked with `vi.mock`, so components run in jsdom:

```ts
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

vi.mocked(invoke).mockResolvedValue("Hello, Ada! You've been greeted from Rust!")
```

## The real-app smoke test

Unit and Playwright tests never load Tauri. `tests/app/smoke.ts` does: it starts the debug binary
through [tauri-driver](https://v2.tauri.app/develop/tests/webdriver/), waits for the window,
types a name into the **Rust Bridge** card and waits for the reply from Rust, then checks that an
empty name comes back as a structured `AppError`. It speaks W3C WebDriver over `fetch`, so it
needs no test framework.

```bash
cargo install tauri-driver --locked
make test-app          # builds the debug binary, then runs the test
```

Linux needs `webkit2gtk-driver` and a display (`xvfb-run -a make test-app` on a server). Windows
needs an `msedgedriver` matching WebView2; CI fetches it with Tauri's `msedgedriver-tool`. The
Windows job runs but does not gate CI yet: msedgedriver currently fails to attach to WebView2
(`DevToolsActivePort file doesn't exist`, tauri-apps/tauri#10670).
macOS is not supported, because Apple ships no WebDriver for WKWebView. On a failure the test
saves `test-results/app-smoke.png`, and CI uploads it.

## What CI runs

Every pull request runs lint and type check, unit tests, Playwright on Chromium, Rust tests on
Linux, macOS and Windows, the real-app smoke test, every recipe applied to a clean checkout, and
the bootstrap rename. Pushes to `main` add the coverage gates and a Linux release build. A nightly
job builds the app with each recipe applied.
