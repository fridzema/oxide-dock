/**
 * Recipe: single-instance
 *
 * Keeps one copy of the app running: launching it a second time focuses the
 * existing window instead of opening another. Tauri requires this plugin to be
 * registered before every other plugin, so it goes in at the
 * `// oxide:plugins-first` anchor rather than `// oxide:plugins`.
 *
 * Run with `make add-single-instance`. Safe to run twice. The deep-link recipe
 * applies this one too, so a second launch hands its URL to the running app.
 */

import { addCargoDependency, insertAtMarker, LIB_RS, log } from '../_lib/apply'

export const SINGLE_INSTANCE_CRATE = 'tauri-plugin-single-instance'
const CRATE_VERSION = '2.5.5'

const PLUGIN = `
.plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}))
`

export function applySingleInstance(): void {
  addCargoDependency(SINGLE_INSTANCE_CRATE, CRATE_VERSION)
  insertAtMarker(LIB_RS, '// oxide:plugins-first', PLUGIN)
}

if (import.meta.main) {
  applySingleInstance()
  console.log('Recipe: single-instance')
  log(`${SINGLE_INSTANCE_CRATE} ${CRATE_VERSION} is in src-tauri/Cargo.toml`)
  log(`the plugin is registered first, at // oxide:plugins-first in ${LIB_RS}`)
  log('run `make dev`, then start the app again: the first window comes to the front instead')
  log('details: recipes/single-instance/README.md')
}
