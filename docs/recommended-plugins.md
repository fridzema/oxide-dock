# Recommended Tauri Plugins

`tauri-plugin-log` and the plugins behind the home-page demos (notification, clipboard, dialog,
fs, opener, os) ship with the template; see `src-tauri/src/lib.rs`.

Everything else is one command away as a recipe: a scripted, idempotent, CI-verified install
that adds the dependency, registers the plugin, grants the capability and writes the config.

| Need | Command | Details |
| --- | --- | --- |
| Remember window size and position | `make add-window-state` | [README](../recipes/window-state/README.md) |
| System tray icon and menu | `make add-tray` | [README](../recipes/tray/README.md) |
| In-app auto-updates | `make add-updater` | [README](../recipes/updater/README.md) |
| Only one running copy | `make add-single-instance` | [README](../recipes/single-instance/README.md) |
| Open the app from links | `make add-deep-link` | [README](../recipes/deep-link/README.md) |
| Local SQLite database | `make add-sqlite` | [README](../recipes/sqlite/README.md) |
| Translations | `make add-i18n` | [README](../recipes/i18n/README.md) |
| shadcn-vue components | `make add-shadcn` | [README](../recipes/shadcn/README.md) |

See [`recipes/README.md`](../recipes/README.md) for how recipes work and how to write one.
