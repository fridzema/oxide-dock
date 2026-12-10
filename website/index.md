---
layout: home

hero:
  name: OxideDock
  text: Raw speed, refined desktop.
  tagline: The Vue + Tauri starter that proves it works. Every recipe, every platform and every release are verified in CI.
  image:
    src: /icon.svg
    alt: OxideDock
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Browse recipes
      link: /recipes/
    - theme: alt
      text: View on GitHub
      link: https://github.com/fridzema/oxide-dock

features:
  - title: Typed Rust bridge
    details: Payload types are generated from Rust with ts-rs, and a test fails the build when a command is defined, registered and declared in only some of its three places.
  - title: Tested like a product
    details: 100% coverage gates on Vue and Rust, Playwright end to end, and a WebDriver smoke test that drives the real app binary on Linux and Windows.
  - title: Recipes, not bloat
    details: Tray, updater, deep links, SQLite, i18n, shadcn-vue and more, each one command away. Every recipe is applied, linted, tested and built in CI.
  - title: Releases on merge
    details: release-please versions and tags, then every platform builds automatically, with SHA256SUMS, build provenance, and signing once you add the secrets.
---
