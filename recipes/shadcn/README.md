# Recipe: shadcn

Prepares the project for [shadcn-vue](https://www.shadcn-vue.com/) components: copy-in,
accessible primitives built on [Reka UI](https://reka-ui.com/) and styled with Tailwind.

```bash
make add-shadcn
bun install
bunx shadcn-vue@latest add button
make lint-fix
```

## What it changes

| File | Change |
| --- | --- |
| `package.json` | Adds `reka-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `@lucide/vue`, and `tw-animate-css` (dev) |
| `components.json` | shadcn-vue config: `new-york` style, neutral base color, CSS variables, Tailwind v4 |
| `tsconfig.json`, `tsconfig.app.json` | `paths: { "@/*": ["./src/*"] }` |
| `vite.config.ts` | `resolve.alias` for `@`, at `// oxide:vite-config` |
| `src/style.css` | `@import "tw-animate-css"`, the neutral theme for light and `.dark`, and the `@theme inline` tokens |
| `src/lib/utils.ts` | The `cn()` class-merging helper every component imports |
| `tests/unit/utils.test.ts` | Covers `cn()` |

The recipe writes these files itself instead of running `shadcn-vue init`, which is interactive,
downloads presets over the network and produces different output between releases. The result
matches what `init` sets up for a Vite + Tailwind v4 project.

## Adding components

```bash
bunx shadcn-vue@latest add button card dialog
make lint-fix    # reformat the copied files to the project's Biome style
```

Components are copied into `src/components/ui/` and are yours to edit. That folder is excluded
from the 100% coverage gate in `vitest.config.ts`, and `eslint.config.js` relaxes the two Vue
rules they break by design (single-word names such as `Button`, optional props without defaults).
They are third-party primitives; your own components that use them are still covered and linted.

```vue
<script setup lang="ts">
import { Button } from '@/components/ui/button'
</script>

<template>
  <Button variant="outline" @click="save">Save</Button>
</template>
```

## Dark mode

The theme defines `.dark` tokens, and the template already toggles a `.dark` class on `<html>`
(`src/composables/useDarkMode.ts`), so components follow the app's dark-mode switch.

## Notes

- The template's own pages keep their hand-written Tailwind classes. Swap them for components at
  your own pace.
- Icons come from `@lucide/vue`, the maintained successor of `lucide-vue-next`.
