# Updating from the template

An app made from OxideDock is a copy, so template improvements (CI fixes, new recipes, tooling)
do not reach it on their own. `make template-update` brings them in, the way
[Copier](https://copier.readthedocs.io/) updates projects made from a template.

## Quick start

```bash
make template-update ARGS=--dry-run   # what would change, and what would conflict
make template-update                  # merge the newest template release
git diff --cached                     # review
make ci && git commit -m "chore(template): update to oxidedock-vX.Y.Z"
```

| Option | Use |
| --- | --- |
| `--to <tag, branch or commit>` | Update to something other than the newest release, such as `main` |
| `--from <tag or commit>` | The version the app is on, when it cannot be detected |
| `--continue` | Finish after resolving conflicts |
| `--link` | Create `.oxidedock.json` for an app that has none |
| `--skip-regenerate` | Do not run `bun install` and `cargo` after merging |

## How it works

1. `make bootstrap` writes `.oxidedock.json`: the template URL and version, the template commit,
   and your app's name, package name and identifier.
2. The updater clones the template into a temporary folder and finds the version your app came
   from. Order: `--from`, the recorded commit, shared git history, then the template commit
   whose files match your app's first commit (for apps made with "Use this template").
3. It renders that version and the new one with **your app's current names**, each with that
   version's own `scripts/bootstrap.ts`.
4. It applies the difference between the two renders to your app as a git 3-way merge. Your
   changes stay; lines changed by both you and the template become ordinary merge conflicts.
5. `bun.lock` and `Cargo.lock` are regenerated, not merged. ts-rs bindings and Tauri schemas are
   rebuilt. `README.md`, `CHANGELOG.md` and `src-tauri/icons/` keep your version; change the list
   with the `keep` array in `.oxidedock.json`.

Nothing is committed: the result is staged for you to review.

## Conflicts

The updater exits with code 2 and lists the conflicted files. Then:

1. Resolve them as in any merge (`git status` lists them) and `git add` each file.
2. Run `make template-update ARGS=--continue` to regenerate lockfiles and bindings.
3. Commit. To abandon the update instead: `git reset --merge`.

## Weekly pull requests

`.github/workflows/template-update.yml` runs the updater every Monday and opens or updates one
pull request from the `template-update` branch. It needs:

1. A `TEMPLATE_UPDATE_TOKEN` repository secret: a fine-grained token for the repository with
   **Contents**, **Pull requests** and **Workflows** set to read and write. `GITHUB_TOKEN` cannot
   push changes to workflow files, and pull requests it opens do not start CI.
2. Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".

When an update conflicts, the run fails and its summary says to run the update locally.

## Limits

- Updates start from template versions that include this feature. For an older app, run
  `make template-update ARGS='--link --from <tag>'` once, with the release it started from, after
  copying `scripts/template-update.ts` from the template; earlier changes need porting by hand.
- The updater runs both template versions' bootstrap code, like `copier --trust`. Point it only at
  a template you trust.
- Lockfile-only template changes are not carried over; your own Dependabot keeps dependencies
  current.
