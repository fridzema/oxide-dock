/**
 * Recipe: i18n
 *
 * Sets up vue-i18n in Composition API mode with an English message file, and
 * installs it on the app. Existing UI strings are left alone: converting them
 * is your call, one component at a time.
 *
 * Writes src/i18n.ts together with a unit test, so the 100% coverage gate keeps
 * passing. Run with `make add-i18n`. Safe to run twice; files you have already
 * edited are never overwritten.
 */

import {
  addBunDependency,
  formatSource,
  insertAtMarker,
  log,
  writeFileIfMissing,
} from '../_lib/apply'

const PACKAGE = 'vue-i18n'
const PACKAGE_VERSION = '^11.4.25'
const MAIN_TS = 'src/main.ts'

const I18N_TS = `import { createI18n } from 'vue-i18n'
import en from './locales/en.json'

// Composition API mode: \`const { t } = useI18n()\` in <script setup>, \`$t('key')\` in
// templates. Add a language by adding src/locales/<code>.json and listing it below.
export const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en },
})
`

const EN_JSON = `{
  "app": {
    "greeting": "Hello, {name}!"
  }
}
`

const I18N_TEST = `import { describe, expect, it } from 'vitest'
import { i18n } from '../../src/i18n'

describe('i18n', () => {
  it('runs in Composition API mode with English as the default', () => {
    expect(i18n.mode).toBe('composition')
    expect(i18n.global.locale.value).toBe('en')
  })

  it('interpolates named parameters', () => {
    expect(i18n.global.t('app.greeting', { name: 'Ada' })).toBe('Hello, Ada!')
  })
})
`

addBunDependency(PACKAGE, PACKAGE_VERSION)
writeFileIfMissing('src/i18n.ts', I18N_TS)
writeFileIfMissing('src/locales/en.json', EN_JSON)
writeFileIfMissing('tests/unit/i18n.test.ts', I18N_TEST)
insertAtMarker(MAIN_TS, '// oxide:frontend-imports', "import { i18n } from './i18n'")
insertAtMarker(MAIN_TS, '// oxide:frontend-init', 'app.use(i18n)')
formatSource(MAIN_TS)

console.log('Recipe: i18n')
log(`${PACKAGE} ${PACKAGE_VERSION} is in package.json — run \`bun install\``)
log('src/i18n.ts, src/locales/en.json and tests/unit/i18n.test.ts are created')
log(`the plugin is installed in ${MAIN_TS}`)
log("use it: const { t } = useI18n(), then {{ t('app.greeting', { name }) }}")
log('details: recipes/i18n/README.md')
