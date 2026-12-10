import { defineConfig } from 'vitepress'

const recipes = [
  ['window-state', 'Window state'],
  ['tray', 'System tray'],
  ['updater', 'Auto-updater'],
  ['single-instance', 'Single instance'],
  ['deep-link', 'Deep links'],
  ['sqlite', 'SQLite'],
  ['i18n', 'Translations (i18n)'],
  ['shadcn', 'shadcn-vue'],
]

export default defineConfig({
  title: 'OxideDock',
  description: 'The Vue + Tauri desktop starter that proves it works, in CI, on every platform.',
  base: '/oxide-dock/',
  cleanUrls: true,
  lastUpdated: true,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/oxide-dock/icon.svg' }]],
  themeConfig: {
    logo: '/icon.svg',
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Recipes', link: '/recipes/' },
      { text: 'Comparison', link: '/comparison' },
      { text: 'Benchmarks', link: '/benchmarks' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Architecture', link: '/guide/architecture' },
          { text: 'Testing', link: '/guide/testing' },
          { text: 'Releasing', link: '/guide/releasing' },
          { text: 'Code signing', link: '/guide/signing' },
          { text: 'Updating from the template', link: '/guide/updating' },
        ],
      },
      {
        text: 'Recipes',
        items: [
          { text: 'How recipes work', link: '/recipes/' },
          ...recipes.map(([slug, text]) => ({ text, link: `/recipes/${slug}` })),
        ],
      },
      {
        text: 'Project',
        items: [
          { text: 'Comparison', link: '/comparison' },
          { text: 'Benchmarks', link: '/benchmarks' },
          { text: 'FAQ', link: '/faq' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/fridzema/oxide-dock' }],
    editLink: {
      pattern: 'https://github.com/fridzema/oxide-dock/edit/main/website/:path',
    },
    search: { provider: 'local' },
    footer: {
      message: 'MIT licensed',
    },
  },
})
