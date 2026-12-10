# Recipe: sqlite

A local SQLite database with versioned migrations, through
[tauri-plugin-sql](https://v2.tauri.app/plugin/sql/).

```bash
make add-sqlite
```

## What it changes

| File | Change |
| --- | --- |
| `src-tauri/Cargo.toml` | Adds `tauri-plugin-sql` with the `sqlite` feature |
| `package.json` | Adds `@tauri-apps/plugin-sql` |
| `src-tauri/src/lib.rs` | Registers the plugin with migration 1, which creates a `notes` table |
| `src-tauri/capabilities/default.json` | Grants `sql:default` (load, select, close) and `sql:allow-execute` |
| `src-tauri/tauri.conf.json` | `plugins.sql.preload = ["sqlite:app.db"]`, so migrations run at startup |

`app.db` is created in the app's config directory (for example
`~/Library/Application Support/<identifier>/` on macOS), so it is per user and survives updates.

## Using it from the frontend

```ts
import Database from '@tauri-apps/plugin-sql'

const db = await Database.load('sqlite:app.db')

await db.execute('INSERT INTO notes (body) VALUES ($1)', ['Hello from SQLite'])
const notes = await db.select<{ id: number; body: string }[]>('SELECT id, body FROM notes')
```

Always pass values as bound parameters (`$1`, `$2`), never by building SQL strings.

## Migrations

Add a migration by appending to the `vec![...]` in `lib.rs` with the next `version`. Never edit a
migration that has shipped: users' databases have already run it, and the plugin checks.

## Notes

- `sql:allow-execute` lets the frontend run any statement on databases it can load. That is the
  plugin's model; if the frontend should not have that power, move queries into Rust commands
  and drop the permission.
- The plugin pulls in sqlx and its tokio runtime. Expect the first build to take several minutes
  longer.
