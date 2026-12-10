/**
 * Real-app smoke test: launches the built binary through tauri-driver and
 * proves the frontend renders and a Rust command answers. Unit and Playwright
 * tests cover the web layer with Tauri mocked; this is the one test that runs
 * the actual app, webview and IPC included.
 *
 * Speaks W3C WebDriver over plain fetch, so it needs no test framework. Linux
 * (WebKitWebDriver) and Windows (msedgedriver) only: macOS has no WKWebView
 * driver. Run it with `make test-app`, which builds the debug binary first.
 */

import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const DRIVER = 'http://127.0.0.1:4444'
// The W3C WebDriver web element identifier.
const ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf'
const BACKSPACE = '\uE003'
const TIMEOUT_MS = 30_000
// Creating the session launches the app. A cold WebView2 start on a Windows CI
// runner can take over a minute, so that one step gets a longer budget.
const SESSION_TIMEOUT_MS = 180_000
// One request may wait this long. Without a limit, a driver that stops answering
// would hang the run until the CI job times out.
const REQUEST_TIMEOUT_MS = 60_000

const cargoToml = readFileSync('src-tauri/Cargo.toml', 'utf8')
const crateName = cargoToml.match(/^name = "([^"]+)"/m)?.[1]
if (!crateName) throw new Error('No package name in src-tauri/Cargo.toml')
const { productName } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')) as {
  productName: string
}

const binary = resolve(
  'src-tauri/target/debug',
  process.platform === 'win32' ? `${crateName}.exe` : crateName,
)

type WebDriverValue = Record<string, unknown> & { error?: string; message?: string }

async function call(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<unknown> {
  const response = await fetch(`${DRIVER}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const { value } = (await response.json()) as { value: unknown }
  const failure = value as WebDriverValue | null
  if (failure && typeof failure === 'object' && typeof failure.error === 'string') {
    throw new Error(`${method} ${path}: ${failure.error}: ${failure.message ?? ''}`)
  }
  return value
}

async function poll<T>(
  what: string,
  attempt: () => Promise<T | undefined>,
  timeoutMs = TIMEOUT_MS,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let lastError: unknown
  while (Date.now() < deadline) {
    try {
      const result = await attempt()
      if (result !== undefined) return result
    } catch (error) {
      lastError = error
    }
    await new Promise((done) => setTimeout(done, 250))
  }
  throw new Error(`Timed out after ${timeoutMs / 1000}s waiting for ${what}. ${lastError ?? ''}`)
}

function startDriver(): ChildProcess {
  const args = process.env.NATIVE_DRIVER ? ['--native-driver', process.env.NATIVE_DRIVER] : []
  return spawn('tauri-driver', args, { stdio: 'inherit' })
}

async function main(): Promise<void> {
  if (!existsSync(binary)) {
    throw new Error(`${binary} not found. Build it with: bun tauri build --debug --no-bundle`)
  }

  const driver = startDriver()
  let session: string | undefined
  try {
    session = await poll(
      'tauri-driver to start the app',
      async () => {
        const created = (await call(
          'POST',
          '/session',
          { capabilities: { alwaysMatch: { 'tauri:options': { application: binary } } } },
          SESSION_TIMEOUT_MS,
        )) as { sessionId: string }
        return created.sessionId
      },
      SESSION_TIMEOUT_MS,
    )
    const base = `/session/${session}`

    const find = (selector: string) =>
      poll(`element ${selector}`, async () => {
        const found = (await call('POST', `${base}/element`, {
          using: 'css selector',
          value: selector,
        })) as Record<string, string>
        return found[ELEMENT_KEY]
      })
    const text = async (element: string) =>
      (await call('GET', `${base}/element/${element}/text`)) as string
    const waitForText = (element: string, expected: string) =>
      poll(`"${expected}"`, async () => ((await text(element)) === expected ? true : undefined))

    const heading = await find('h1')
    await waitForText(heading, productName)
    console.log(`ok - the window renders the "${productName}" heading`)

    const input = await find('[data-testid="greet-input"]')
    const button = await find('[data-testid="greet-button"]')
    await call('POST', `${base}/element/${input}/value`, { text: 'Smoke' })
    await call('POST', `${base}/element/${button}/click`, {})
    const result = await find('[data-testid="greet-result"]')
    await waitForText(result, "Hello, Smoke! You've been greeted from Rust!")
    console.log('ok - greet_checked answers from Rust')

    // Backspace like a user would: WebDriver's Element Clear fires no input
    // event, so v-model would keep the old name.
    await call('POST', `${base}/element/${input}/value`, { text: BACKSPACE.repeat('Smoke'.length) })
    await call('POST', `${base}/element/${button}/click`, {})
    await waitForText(result, 'Name cannot be empty')
    console.log('ok - a Rust AppError reaches the UI as a structured error')
  } catch (error) {
    if (session) await saveScreenshot(session)
    throw error
  } finally {
    if (session) await call('DELETE', `/session/${session}`).catch(() => {})
    driver.kill()
  }
}

async function saveScreenshot(session: string): Promise<void> {
  try {
    const png = (await call('GET', `/session/${session}/screenshot`)) as string
    mkdirSync('test-results', { recursive: true })
    writeFileSync('test-results/app-smoke.png', Buffer.from(png, 'base64'))
    console.error('Saved test-results/app-smoke.png')
  } catch {
    // A failed screenshot must not hide the real failure.
  }
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(`not ok - ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  },
)
