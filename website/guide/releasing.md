# Releasing

Releases are driven by [Conventional Commits](https://www.conventionalcommits.org/) and
[release-please](https://github.com/googleapis/release-please):

1. Merge commits like `fix: ...`, `feat: ...` or `feat!: ...` into `main`.
2. release-please keeps a release PR open that bumps the version in `package.json`, `Cargo.toml`
   and `tauri.conf.json` and updates `CHANGELOG.md`.
3. Merging that PR publishes the GitHub Release and its tag.
4. The same workflow then calls the release build, which attaches installers for every platform:

| Platform | Assets |
| --- | --- |
| Linux | `.deb`, `.rpm`, `.AppImage` |
| macOS | `.dmg` and `.app.tar.gz`, for Apple Silicon and Intel |
| Windows | `.msi`, `.exe` (NSIS) |

5. A final job publishes `SHA256SUMS` and a signed
   [build provenance attestation](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations)
   covering every asset.

The build is called directly from the release-please workflow because tags pushed with
`GITHUB_TOKEN` cannot trigger other workflows. To rebuild an existing tag, run
**Actions → Release → Run workflow** with the tag name.

## Verifying a download

```bash
sha256sum -c SHA256SUMS --ignore-missing
gh attestation verify OxideDock_1.0.0_amd64.deb -R fridzema/oxide-dock
```

## The release PR and required checks

release-please opens its PR with `GITHUB_TOKEN`, and GitHub does not run workflows for events
that token creates, so CI never reports on that PR. If `main` requires status checks, a repository
admin merges the release PR (the change is only versions and the changelog).

## Signing

Builds are unsigned until you add signing secrets; then they sign themselves. See
[Code signing](./signing).
