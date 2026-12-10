# Code signing

Release builds sign themselves as soon as the right repository secrets exist, and stay unsigned
until then. Nothing in `tauri.conf.json` changes, so local builds never try to sign.

Unsigned builds work, but users see warnings: macOS Gatekeeper blocks a downloaded unsigned app
("is damaged and can't be opened" on Apple Silicon), and Windows SmartScreen warns about an
unknown publisher.

Add secrets under **Settings → Secrets and variables → Actions**, or with `gh secret set NAME`.

## macOS: Developer ID signing and notarization

You need a paid Apple Developer account.

| Secret | Value |
| --- | --- |
| `APPLE_CERTIFICATE` | Your **Developer ID Application** certificate exported as `.p12`, base64-encoded: `base64 -i cert.p12 \| pbcopy` |
| `APPLE_CERTIFICATE_PASSWORD` | The password you set when exporting the `.p12` |
| `APPLE_SIGNING_IDENTITY` | Optional. The certificate's name, e.g. `Developer ID Application: Your Name (TEAMID)` |

Signing alone still leaves Gatekeeper warnings; notarize too. Use **one** of these sets:

| Secret | Value |
| --- | --- |
| `APPLE_ID` | Your Apple ID email |
| `APPLE_PASSWORD` | An [app-specific password](https://support.apple.com/en-us/102654) for that Apple ID |
| `APPLE_TEAM_ID` | Your 10-character team ID |

or, with an App Store Connect API key:

| Secret | Value |
| --- | --- |
| `APPLE_API_ISSUER` | The issuer ID shown above the keys list |
| `APPLE_API_KEY` | The key ID |
| `APPLE_API_KEY_P8` | The full contents of the downloaded `AuthKey_<id>.p8` file |

`APPLE_CERTIFICATE` and `APPLE_CERTIFICATE_PASSWORD` must be set together; the release fails
early with a clear error if only one is.

Background: the Tauri bundler treats a signing variable that exists but is empty as configured
and then fails. That is why `release.yml` exports each secret only when it is set, instead of
listing them all in the build step's `env`.

## Windows: Azure Artifact Signing

[Azure Artifact Signing](https://learn.microsoft.com/en-us/azure/trusted-signing/) (formerly
Trusted Signing) is the cheapest way to get a publicly trusted signature without a hardware token.
Create an Artifact Signing account, a certificate profile, and an app registration with the
*Artifact Signing Certificate Profile Signer* role, then set **all six** secrets:

| Secret | Value |
| --- | --- |
| `AZURE_CLIENT_ID` | App registration client ID |
| `AZURE_CLIENT_SECRET` | App registration client secret |
| `AZURE_TENANT_ID` | Directory (tenant) ID |
| `AZURE_SIGNING_ENDPOINT` | Region endpoint, e.g. `https://weu.codesigning.azure.net` |
| `AZURE_SIGNING_ACCOUNT` | Artifact Signing account name |
| `AZURE_SIGNING_PROFILE` | Certificate profile name |

When they are present, the Windows build installs
[`artifact-signing-cli`](https://github.com/levminer/trusted-signing-cli), writes
`src-tauri/tauri.signing.conf.json` with a `bundle.windows.signCommand`, and passes it to the
build with `--config`. Setting only some of the six fails the release with a list of what is
missing.

Using a classic OV/EV certificate or Azure Key Vault instead? See Tauri's
[Windows signing guide](https://v2.tauri.app/distribute/sign/windows/) and replace the
*Configure Windows signing* step in `.github/workflows/release.yml`.

## Checking the result

- macOS: `codesign -dv --verbose=4 OxideDock.app` and `spctl -a -vv OxideDock.app`
- Windows: right-click the installer → **Properties → Digital Signatures**
- Every release also ships `SHA256SUMS` and a build provenance attestation:
  `gh attestation verify <file> -R <owner>/<repo>`
