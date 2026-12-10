// Minimal Electron reference app for the benchmark. It serves the exact dist/
// the Tauri app embeds over a custom app:// protocol, the way Tauri serves it
// over tauri://, so the Vue router sees "/" and renders the same home page.
// Nothing else: no preload, no IPC, default security settings.

const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { app, BrowserWindow, net, protocol } = require('electron')

const DIST = path.join(__dirname, 'dist')

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const file = path.join(DIST, decodeURIComponent(new URL(request.url).pathname))
    const isAsset = file.startsWith(DIST) && path.extname(file) !== ''
    return net.fetch(pathToFileURL(isAsset ? file : path.join(DIST, 'index.html')).toString())
  })
  new BrowserWindow({ width: 1280, height: 900 }).loadURL('app://localhost/')
})

app.on('window-all-closed', () => app.quit())
