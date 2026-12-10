# Recipe: i18n

Translations with [vue-i18n](https://vue-i18n.intlify.dev/) in Composition API mode.

```bash
make add-i18n
```

## What it changes

| File | Change |
| --- | --- |
| `package.json` | Adds `vue-i18n` |
| `src/i18n.ts` | Creates the i18n instance (`legacy: false`, English default and fallback) |
| `src/locales/en.json` | English messages, with one example key |
| `tests/unit/i18n.test.ts` | Covers `src/i18n.ts`, keeping the 100% coverage gate green |
| `src/main.ts` | Imports the instance and calls `app.use(i18n)` |

Existing strings stay as they are. Convert components one at a time.

## Using it

```vue
<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <p>{{ t('app.greeting', { name: 'Ada' }) }}</p>
</template>
```

Add a language: create `src/locales/nl.json` with the same keys, import it in `src/i18n.ts`, and
add it to `messages`. Switch at runtime with `i18n.global.locale.value = 'nl'`. To follow the
system language, read it with `locale()` from `@tauri-apps/plugin-os`, which the template already
includes.

## Testing components that use `t`

Install the plugin when mounting:

```ts
import { mount } from '@vue/test-utils'
import { i18n } from '../../src/i18n'

mount(MyComponent, { global: { plugins: [i18n] } })
```

## Notes

- `legacy: false` is required: legacy mode is deprecated in vue-i18n 11 and removed in 12.
- Messages compile without `eval`, so the app's Content Security Policy (`script-src 'self'`)
  needs no change.
