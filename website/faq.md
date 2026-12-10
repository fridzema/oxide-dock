# FAQ

## Why Tauri instead of Electron?

Tauri apps use the operating system's webview instead of bundling Chromium, and the backend is
Rust. The result is a much smaller download and lower memory use; see [Benchmarks](/benchmarks).
The trade-off is that you test against three webviews (WebKit on macOS and Linux, Edge WebView2
on Windows) instead of one Chromium. That is why `make test-e2e` runs Chromium, Firefox and
WebKit, and the real-app smoke test runs on WebKitGTK and WebView2.

## Why Bun?

One fast tool for installing, running scripts and running the recipe scripts directly from
TypeScript. Nothing in the app depends on Bun at runtime.

## Why ts-rs and not tauri-specta?

tauri-specta generates both types and command bindings, which is more than ts-rs does. But its
2.x line is still a release candidate, and a template that sells production-ready defaults
should not put a pre-release crate into every app's IPC layer. ts-rs is stable, runs only in
tests, and adds nothing to the release binary. The command surface is guarded separately by a
test. This gets revisited when tauri-specta 2 is stable.

## Does it support iOS and Android?

Not out of the box. Tauri 2 supports mobile, but signing, provisioning and store pipelines are a
different project. The template stays focused on desktop.

## Why does `make test-app` skip macOS?

tauri-driver needs a WebDriver for the system webview, and Apple does not ship one for WKWebView.
The smoke test runs on Linux and Windows in CI; the macOS build is still compiled and tested by
`cargo test` and the release build.

## Can I remove the demo components?

Yes. Delete the cards in `src/components/` and their tests in `tests/unit/`, and remove them from
`HomePage.vue`. Keep `GreetDemo.vue` until you have your own Rust command for the real-app smoke
test to drive, or point `tests/app/smoke.ts` at your own UI.

## How do I get template updates later?

Your app is a copy, not a dependency. Watch the
[releases](https://github.com/fridzema/oxide-dock/releases) and the
[changelog](https://github.com/fridzema/oxide-dock/blob/main/CHANGELOG.md), and port what you want.
Recipes added after you started can be copied into your `recipes/` folder and run as usual.
