/**
 * Recipe: sqlite
 *
 * Adds a local SQLite database through tauri-plugin-sql, with a versioned
 * migration that runs at startup. The database file lives in the app's config
 * directory, so it survives updates and is per user.
 *
 * Run with `make add-sqlite`. Safe to run twice. Compiles sqlx, so the first
 * build afterwards takes noticeably longer.
 */

import {
  addBunDependency,
  addCapabilityPermissions,
  addCargoDependency,
  addCargoFeatures,
  editJsonFile,
  insertAtMarker,
  LIB_RS,
  log,
  TAURI_CONF,
} from '../_lib/apply'

const CRATE = 'tauri-plugin-sql'
const CRATE_VERSION = '2.7.0'
const PACKAGE = '@tauri-apps/plugin-sql'
const PACKAGE_VERSION = '^2'
const DATABASE = 'sqlite:app.db'
const PERMISSIONS = ['sql:default', 'sql:allow-execute']

const PLUGIN = `
.plugin(
    tauri_plugin_sql::Builder::default()
        .add_migrations(
            "${DATABASE}",
            vec![tauri_plugin_sql::Migration {
                version: 1,
                description: "create notes table",
                sql: "CREATE TABLE notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    body TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );",
                kind: tauri_plugin_sql::MigrationKind::Up,
            }],
        )
        .build(),
)
`

addCargoDependency(CRATE, CRATE_VERSION)
addCargoFeatures(CRATE, ['sqlite'])
addBunDependency(PACKAGE, PACKAGE_VERSION)
insertAtMarker(LIB_RS, '// oxide:plugins', PLUGIN)
addCapabilityPermissions(PERMISSIONS)
editJsonFile(TAURI_CONF, (config) => {
  const plugins = (config.plugins ?? {}) as Record<string, unknown>
  if (plugins.sql !== undefined) return
  plugins.sql = { preload: [DATABASE] }
  config.plugins = plugins
})

console.log('Recipe: sqlite')
log(`${CRATE} ${CRATE_VERSION} (feature "sqlite") and ${PACKAGE} are added — run \`bun install\``)
log(`the plugin and a first migration (a notes table) are registered in ${LIB_RS}`)
log(`${TAURI_CONF}: plugins.sql.preload = ["${DATABASE}"], so migrations run at startup`)
log(`${PERMISSIONS.join(' and ')} are granted`)
log('details and frontend usage: recipes/sqlite/README.md')
