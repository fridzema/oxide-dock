/**
 * Recipe: shadcn
 *
 * Prepares the project for shadcn-vue components: the `@/` path alias, the
 * neutral theme as CSS variables, the `cn()` class helper, components.json and
 * the runtime dependencies the components import. After it, add components with
 * `bunx shadcn-vue@latest add button`; they land in src/components/ui/.
 *
 * The recipe writes these files itself instead of running `shadcn-vue init`,
 * which is interactive, downloads presets and changes output between releases.
 * Run with `make add-shadcn`. Safe to run twice.
 */

import {
  addBunDependency,
  addBunDevDependency,
  editJsonFile,
  formatSource,
  insertAtMarker,
  log,
  writeFileIfMissing,
} from '../_lib/apply'

const DEPENDENCIES: Record<string, string> = {
  '@lucide/vue': '^1.88.0',
  'class-variance-authority': '^0.7.1',
  clsx: '^2.1.1',
  'reka-ui': '^2.12.0',
  'tailwind-merge': '^3.7.3',
}
const DEV_DEPENDENCIES: Record<string, string> = { 'tw-animate-css': '^1.4.0' }

const COMPONENTS_JSON = `${JSON.stringify(
  {
    $schema: 'https://shadcn-vue.com/schema.json',
    style: 'new-york',
    typescript: true,
    tailwind: {
      config: '',
      css: 'src/style.css',
      baseColor: 'neutral',
      cssVariables: true,
      prefix: '',
    },
    iconLibrary: 'lucide',
    aliases: {
      components: '@/components',
      composables: '@/composables',
      utils: '@/lib/utils',
      ui: '@/components/ui',
      lib: '@/lib',
    },
  },
  null,
  2,
)}\n`

const UTILS_TS = `import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// Joins class names and lets later Tailwind utilities override earlier ones:
// cn('px-2', isLarge && 'px-4') gives 'px-4' when isLarge is true.
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
`

const UTILS_TEST = `import { describe, expect, it } from 'vitest'
import { cn } from '../../src/lib/utils'

describe('cn', () => {
  it('joins truthy class names', () => {
    expect(cn('a', false, undefined, 'b')).toBe('a b')
  })

  it('lets a later Tailwind utility win', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
  })
})
`

// shadcn-vue's neutral palette for Tailwind v4 (registry: colors/neutral.json, cssVarsV4).
const LIGHT: Record<string, string> = {
  radius: '0.625rem',
  background: 'oklch(1 0 0)',
  foreground: 'oklch(0.145 0 0)',
  card: 'oklch(1 0 0)',
  'card-foreground': 'oklch(0.145 0 0)',
  popover: 'oklch(1 0 0)',
  'popover-foreground': 'oklch(0.145 0 0)',
  primary: 'oklch(0.205 0 0)',
  'primary-foreground': 'oklch(0.985 0 0)',
  secondary: 'oklch(0.97 0 0)',
  'secondary-foreground': 'oklch(0.205 0 0)',
  muted: 'oklch(0.97 0 0)',
  'muted-foreground': 'oklch(0.556 0 0)',
  accent: 'oklch(0.97 0 0)',
  'accent-foreground': 'oklch(0.205 0 0)',
  destructive: 'oklch(0.577 0.245 27.325)',
  border: 'oklch(0.922 0 0)',
  input: 'oklch(0.922 0 0)',
  ring: 'oklch(0.708 0 0)',
  'chart-1': 'oklch(0.646 0.222 41.116)',
  'chart-2': 'oklch(0.6 0.118 184.704)',
  'chart-3': 'oklch(0.398 0.07 227.392)',
  'chart-4': 'oklch(0.828 0.189 84.429)',
  'chart-5': 'oklch(0.769 0.188 70.08)',
  sidebar: 'oklch(0.985 0 0)',
  'sidebar-foreground': 'oklch(0.145 0 0)',
  'sidebar-primary': 'oklch(0.205 0 0)',
  'sidebar-primary-foreground': 'oklch(0.985 0 0)',
  'sidebar-accent': 'oklch(0.97 0 0)',
  'sidebar-accent-foreground': 'oklch(0.205 0 0)',
  'sidebar-border': 'oklch(0.922 0 0)',
  'sidebar-ring': 'oklch(0.708 0 0)',
}

const DARK: Record<string, string> = {
  background: 'oklch(0.145 0 0)',
  foreground: 'oklch(0.985 0 0)',
  card: 'oklch(0.205 0 0)',
  'card-foreground': 'oklch(0.985 0 0)',
  popover: 'oklch(0.205 0 0)',
  'popover-foreground': 'oklch(0.985 0 0)',
  primary: 'oklch(0.922 0 0)',
  'primary-foreground': 'oklch(0.205 0 0)',
  secondary: 'oklch(0.269 0 0)',
  'secondary-foreground': 'oklch(0.985 0 0)',
  muted: 'oklch(0.269 0 0)',
  'muted-foreground': 'oklch(0.708 0 0)',
  accent: 'oklch(0.269 0 0)',
  'accent-foreground': 'oklch(0.985 0 0)',
  destructive: 'oklch(0.704 0.191 22.216)',
  border: 'oklch(1 0 0 / 10%)',
  input: 'oklch(1 0 0 / 15%)',
  ring: 'oklch(0.556 0 0)',
  'chart-1': 'oklch(0.488 0.243 264.376)',
  'chart-2': 'oklch(0.696 0.17 162.48)',
  'chart-3': 'oklch(0.769 0.188 70.08)',
  'chart-4': 'oklch(0.627 0.265 303.9)',
  'chart-5': 'oklch(0.645 0.246 16.439)',
  sidebar: 'oklch(0.205 0 0)',
  'sidebar-foreground': 'oklch(0.985 0 0)',
  'sidebar-primary': 'oklch(0.488 0.243 264.376)',
  'sidebar-primary-foreground': 'oklch(0.985 0 0)',
  'sidebar-accent': 'oklch(0.269 0 0)',
  'sidebar-accent-foreground': 'oklch(0.985 0 0)',
  'sidebar-border': 'oklch(1 0 0 / 10%)',
  'sidebar-ring': 'oklch(0.556 0 0)',
}

function declarations(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join('\n')
}

const COLOR_TOKENS = Object.keys(LIGHT).filter((name) => name !== 'radius')

const THEME_CSS = `/* shadcn-vue theme (make add-shadcn). Tokens follow the .dark class like the rest of the app. */
:root {
${declarations(LIGHT)}
}

.dark {
${declarations(DARK)}
}

@theme inline {
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
${COLOR_TOKENS.map((name) => `  --color-${name}: var(--${name});`).join('\n')}
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
`

const ALIAS = `
resolve: {
  alias: {
    '@': fileURLToPath(new URL('./src', import.meta.url)),
  },
},
`

for (const [name, version] of Object.entries(DEPENDENCIES)) addBunDependency(name, version)
for (const [name, version] of Object.entries(DEV_DEPENDENCIES)) addBunDevDependency(name, version)

writeFileIfMissing('components.json', COMPONENTS_JSON)
writeFileIfMissing('src/lib/utils.ts', UTILS_TS)
writeFileIfMissing('tests/unit/utils.test.ts', UTILS_TEST)

// shadcn-vue resolves `@/` through tsconfig; Vite and Vitest through resolve.alias.
// No baseUrl: TypeScript 6 deprecates it, and `paths` resolves relative to the tsconfig.
for (const tsconfig of ['tsconfig.json', 'tsconfig.app.json']) {
  editJsonFile(tsconfig, (config) => {
    const options = (config.compilerOptions ?? {}) as Record<string, unknown>
    const paths = (options.paths ?? {}) as Record<string, string[]>
    if (paths['@/*'] !== undefined) return
    options.paths = { ...paths, '@/*': ['./src/*'] }
    config.compilerOptions = options
  })
}

insertAtMarker(
  'vite.config.ts',
  '// oxide:vite-imports',
  "import { fileURLToPath } from 'node:url'",
)
insertAtMarker('vite.config.ts', '// oxide:vite-config', ALIAS)
formatSource('vite.config.ts')

insertAtMarker('src/style.css', '/* oxide:style-imports */', '@import "tw-animate-css";')
insertAtMarker('src/style.css', '/* oxide:styles */', THEME_CSS)

console.log('Recipe: shadcn')
log(
  `dependencies added: ${[...Object.keys(DEPENDENCIES), ...Object.keys(DEV_DEPENDENCIES)].join(', ')}`,
)
log('run `bun install`')
log('components.json, src/lib/utils.ts (cn) and tests/unit/utils.test.ts are created')
log('the @/ alias is set in tsconfig.json, tsconfig.app.json and vite.config.ts')
log('the neutral theme and tw-animate-css are wired into src/style.css')
log(
  'next: bunx shadcn-vue@latest add button, then make lint-fix — components land in src/components/ui/',
)
log('details: recipes/shadcn/README.md')
