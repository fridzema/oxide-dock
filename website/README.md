# OxideDock docs site

The [VitePress](https://vitepress.dev/) site published to GitHub Pages by
`.github/workflows/pages.yml`. It is template-only: `make bootstrap` removes this folder.

```bash
make docs-dev     # http://localhost:5173/oxide-dock/
make docs-build   # what CI runs; fails on dead links and missing includes
```

- Recipe pages and the signing page are `<!--@include: -->`s of `recipes/*/README.md` and
  `docs/signing.md`, so those files stay the single source.
- The site has its own `package.json` and `bun.lock` because VitePress 1 depends on an older
  Vite major than the app.
- `overrides` lifts VitePress's Vite 5 to Vite 6: Vite 5 carries advisories that only Vite 6 fixes,
  and VitePress 1.6 builds and serves correctly on it. Drop the override when VitePress 2 is out.
