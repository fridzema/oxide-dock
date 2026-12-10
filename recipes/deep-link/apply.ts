/**
 * Recipe: deep-link
 *
 * Registers a custom URL scheme (`<package-name>://...`) that opens the app.
 * The scheme is the package name from package.json, so `make bootstrap` first
 * gives you your own scheme. Also applies the single-instance recipe with its
 * `deep-link` feature: on Windows and Linux a clicked link starts a second
 * process, and that feature forwards the URL to the window already running.
 *
 * Run with `make add-deep-link`. Safe to run twice.
 */

import {
  addBunDependency,
  addCapabilityPermissions,
  addCargoDependency,
  addCargoFeatures,
  bindSetupApp,
  editJsonFile,
  insertAtMarker,
  LIB_RS,
  log,
  packageName,
  TAURI_CONF,
} from '../_lib/apply'
import { applySingleInstance, SINGLE_INSTANCE_CRATE } from '../single-instance/apply'

const CRATE = 'tauri-plugin-deep-link'
const CRATE_VERSION = '2.6.3'
const PACKAGE = '@tauri-apps/plugin-deep-link'
const PACKAGE_VERSION = '^2'
const PERMISSION = 'deep-link:default'

const SETUP = `
{
    use tauri_plugin_deep_link::DeepLinkExt;
    // Linux and Windows learn the scheme when the app registers it at runtime;
    // macOS reads it from the installed bundle's Info.plist instead.
    #[cfg(any(windows, target_os = "linux"))]
    app.deep_link().register_all()?;
    app.deep_link().on_open_url(|event| {
        log::info!("deep link opened: {:?}", event.urls());
    });
}
`

const scheme = packageName()

applySingleInstance()
addCargoFeatures(SINGLE_INSTANCE_CRATE, ['deep-link'])
addCargoDependency(CRATE, CRATE_VERSION)
addBunDependency(PACKAGE, PACKAGE_VERSION)
insertAtMarker(LIB_RS, '// oxide:plugins', '.plugin(tauri_plugin_deep_link::init())')
insertAtMarker(LIB_RS, '// oxide:setup', SETUP)
bindSetupApp()
addCapabilityPermissions([PERMISSION])
editJsonFile(TAURI_CONF, (config) => {
  const plugins = (config.plugins ?? {}) as Record<string, unknown>
  if (plugins['deep-link'] !== undefined) return
  plugins['deep-link'] = { desktop: { schemes: [scheme] } }
  config.plugins = plugins
})

console.log('Recipe: deep-link')
log(`${CRATE} ${CRATE_VERSION} and ${PACKAGE} ${PACKAGE_VERSION} are added — run \`bun install\``)
log(`${SINGLE_INSTANCE_CRATE} is registered first, with its deep-link feature`)
log(`${TAURI_CONF}: plugins.deep-link.desktop.schemes = ["${scheme}"]`)
log(`${PERMISSION} is granted; opened URLs are logged from // oxide:setup in ${LIB_RS}`)
log(`try it: build and install the app, then open ${scheme}://hello`)
log('details, including the macOS and AppImage caveats: recipes/deep-link/README.md')
