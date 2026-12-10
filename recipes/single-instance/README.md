# Recipe: single-instance

Keeps one copy of the app running. Launching it again (from the dock, the Start menu, a file
association or a deep link) focuses the existing window instead of starting a second process.

```bash
make add-single-instance
```

## What it changes

| File | Change |
| --- | --- |
| `src-tauri/Cargo.toml` | Adds `tauri-plugin-single-instance` |
| `src-tauri/src/lib.rs` | Registers the plugin at `// oxide:plugins-first` |

No capability is needed: the plugin has no frontend API.

## Why it goes first

The plugin decides at startup whether this process should exit and hand over to the running one.
Tauri runs plugins in registration order, so it must be registered before every other plugin,
otherwise they initialize (open log files, register handlers) in a process that is about to exit.
That is what the `// oxide:plugins-first` anchor directly after `tauri::Builder::default()` is for.

## The callback

The recipe focuses the `main` window. The callback also receives the second launch's arguments
and working directory, which is how you would open a file passed on the command line:

```rust
.plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
    // argv[0] is the executable; argv[1..] are the arguments of the second launch.
    let _ = app.emit("second-instance", (argv, cwd));
}))
```

`app.emit` needs `use tauri::Emitter;`. Listen in the frontend with `listen('second-instance', ...)`
from `@tauri-apps/api/event`.

## Notes

- Desktop only. On Linux the plugin uses D-Bus; without a session bus it logs a warning and the
  app runs as if the plugin were absent.
- Using deep links? `make add-deep-link` applies this recipe for you and enables its `deep-link`
  feature, so a link that launches a second copy is delivered to the first.
