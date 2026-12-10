# Recipe: deep-link

Lets links like `my-app://open/settings` launch the app, or hand the URL to it when it is already
running.

```bash
make add-deep-link
```

## What it changes

| File | Change |
| --- | --- |
| `src-tauri/Cargo.toml` | Adds `tauri-plugin-deep-link`, and `tauri-plugin-single-instance` with its `deep-link` feature |
| `package.json` | Adds `@tauri-apps/plugin-deep-link` |
| `src-tauri/src/lib.rs` | Registers single-instance first and deep-link with the other plugins; at `// oxide:setup`, registers the scheme on Linux and Windows and logs every opened URL |
| `src-tauri/capabilities/default.json` | Grants `deep-link:default` |
| `src-tauri/tauri.conf.json` | `plugins.deep-link.desktop.schemes`, set to your package name |

The scheme is the `name` in `package.json`, so run `make bootstrap` before this recipe to get your
own scheme. Change it later in `tauri.conf.json`.

## Handling links in the frontend

```ts
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link'

// The URL that launched the app, if any.
const startUrls = await getCurrent()

// URLs opened while the app is running.
await onOpenUrl((urls) => {
  for (const url of urls) console.log('deep link:', url)
})
```

**Validate every URL.** Anyone can craft a link, and on Windows and Linux a link is just a
command-line argument. Parse it with `new URL()`, allow-list the paths you support, and never pass
its contents to a shell, a file path or `eval`.

## Platform notes

- **macOS** only knows the scheme from an installed bundle: build with `make build`, move the app
  to `/Applications`, open it once, then try the link. `make dev` cannot receive deep links.
- **Windows and Linux** register the scheme when the app starts (`register_all()` in
  `lib.rs`), so deep links also work in development.
- **AppImage** registration stores the AppImage's absolute path. Moving the file breaks links
  until the app is started again from its new location.
- **Single instance:** without it, a link on Windows and Linux would start a second copy of the
  app. The recipe applies `single-instance` with its `deep-link` feature so the URL reaches the
  running window instead.
