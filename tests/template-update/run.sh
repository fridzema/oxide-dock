#!/usr/bin/env bash
# End-to-end proof of `make template-update`, run by bootstrap.yml. Template-only:
# bootstrap removes it from apps.
#
# Builds a throwaway template repository from this checkout, makes an app from it
# the way "Use this template" does, customizes the app, publishes a synthetic next
# template version, and checks that the update lands, keeps the app's changes,
# reports conflicts, resumes with --continue and is idempotent.
set -euo pipefail

REPO=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
trap '/bin/rm -rf "$WORK"' EXIT
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$WORK/target}"
# Throwaway repos: never sign, whatever the global git config says.
export GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=commit.gpgsign GIT_CONFIG_VALUE_0=false
export GIT_CONFIG_KEY_1=tag.gpgsign GIT_CONFIG_VALUE_1=false
export GIT_AUTHOR_NAME=ci GIT_AUTHOR_EMAIL=ci@localhost GIT_COMMITTER_NAME=ci GIT_COMMITTER_EMAIL=ci@localhost

step() { printf '\n== %s\n' "$*"; }
check() { if "$@"; then echo "ok   $*"; else echo "FAIL $*"; exit 1; fi; }
contains() { grep -q -F -- "$2" "$1"; }
absent() { [ ! -e "$1" ]; }

step "Template repository at the current checkout"
mkdir "$WORK/template"
(cd "$REPO" && (git ls-files; git ls-files --others --exclude-standard) | sort -u |
  while read -r f; do [ -f "$f" ] && printf '%s\n' "$f"; done | tar -cf - -T -) | tar -x -C "$WORK/template"
git -C "$WORK/template" init -q -b main
git -C "$WORK/template" add -A
git -C "$WORK/template" commit -q --no-verify -m "chore: template base"
BASE=$(git -C "$WORK/template" rev-parse HEAD)

new_app() { # $1: folder. Mimics "Use this template": a fresh repo with the template's tree.
  local app="$WORK/$1"
  mkdir "$app"
  git -C "$WORK/template" archive "$BASE" | tar -x -C "$app"
  git -C "$app" init -q -b main
  git -C "$app" add -A
  git -C "$app" commit -q --no-verify -m "Initial commit"
  (cd "$app" && bun install --frozen-lockfile >/dev/null &&
    bun scripts/bootstrap.ts --name "Acme Notes" --package acme-notes \
      --identifier com.acme.notes --version 0.1.0 --strict >/dev/null &&
    bun install >/dev/null)
  git -C "$app" add -A
  git -C "$app" commit -q --no-verify -m "chore: bootstrap"
}

step "App made from the template, then customized"
new_app app
APP="$WORK/app"
check test -f "$APP/.oxidedock.json"
(cd "$APP" && make add-tray >/dev/null && bun install >/dev/null)
printf '\nAcme-specific notes.\n' >> "$APP/README.md"
git -C "$APP" add -A
git -C "$APP" commit -q --no-verify -m "feat: tray and notes"

step "Next template version"
T="$WORK/template"
sed -i.bak 's/"  test-unit      Run unit tests"/"  test-unit      Run the Vitest unit tests"/' "$T/Makefile"
sed -i.bak 's|/// Returns an error if the Tauri runtime fails to initialize or run.|/// Returns an error if the Tauri runtime fails to start or run.|' "$T/src-tauri/src/lib.rs"
printf '# Proof\n\nAdded by the next template version.\n' > "$T/docs/template-update-proof.md"
git -C "$T" rm -q .github/ISSUE_TEMPLATE/feature_request.md
(cd "$T" && bun -e '
  const pkg = JSON.parse(await Bun.file("package.json").text())
  pkg.scripts.hello = "echo hello"
  await Bun.write("package.json", JSON.stringify(pkg, null, 2) + "\n")')
/bin/rm -f "$T"/Makefile.bak "$T"/src-tauri/src/lib.rs.bak
git -C "$T" add -A
git -C "$T" commit -q --no-verify -m "feat: next template version"
git -C "$T" tag oxidedock-v100.0.0
TARGET=$(git -C "$T" rev-parse HEAD)

step "Dry run predicts the change and touches nothing"
(cd "$APP" && bun scripts/template-update.ts --template "$T" --dry-run) | tee "$WORK/dry.log"
check contains "$WORK/dry.log" "Makefile"
check contains "$WORK/dry.log" "No conflicts expected."
check test -z "$(git -C "$APP" status --porcelain --untracked-files=no)"

step "Update without --from: the base is found from the app's first commit"
(cd "$APP" && bun scripts/template-update.ts --template "$T") | tee "$WORK/update.log"
check contains "$WORK/update.log" "found via the app's first commit"
check contains "$APP/Makefile" "Run the Vitest unit tests"
check contains "$APP/src-tauri/src/lib.rs" "fails to start or run"
check contains "$APP/src-tauri/src/lib.rs" "TrayIconBuilder"
check test -f "$APP/docs/template-update-proof.md"
check absent "$APP/.github/ISSUE_TEMPLATE/feature_request.md"
check contains "$APP/package.json" '"hello": "echo hello"'
check contains "$APP/README.md" "Acme-specific notes."
check contains "$APP/.oxidedock.json" "$TARGET"
check test -z "$(git -C "$APP" diff --name-only --diff-filter=U)"
# Everything the update changed is staged. (A schema for another OS, such as
# linux-schema.json, is generated but deliberately left untracked.)
check test -z "$(git -C "$APP" status --porcelain --untracked-files=all | grep -v -e '^[MADR] ' -e 'gen/schemas/' || true)"
git -C "$APP" commit -q --no-verify -m "chore(template): update to oxidedock-v100.0.0"

step "The updated app passes its checks"
(cd "$APP" && bun run lint && bun run typecheck && bun run test:unit && cd src-tauri && cargo test --quiet)

step "A second run is a no-op, and going back is not an update"
(cd "$APP" && bun scripts/template-update.ts --template "$T") | tee "$WORK/again.log"
check contains "$WORK/again.log" "Up to date"
(cd "$APP" && bun scripts/template-update.ts --template "$T" --to "$BASE") | tee "$WORK/back.log"
check contains "$WORK/back.log" "Up to date"
check test -z "$(git -C "$APP" status --porcelain --untracked-files=no)"

step "Overlapping edits become a conflict, and --continue finishes"
new_app other
OTHER="$WORK/other"
sed -i.bak 's/"  test-unit      Run unit tests"/"  test-unit      Run the fast tests"/' "$OTHER/Makefile"
/bin/rm -f "$OTHER/Makefile.bak"
git -C "$OTHER" commit -q --no-verify -am "docs: reword help"
set +e
(cd "$OTHER" && bun scripts/template-update.ts --template "$T" --skip-regenerate) | tee "$WORK/conflict.log"
code=${PIPESTATUS[0]}
set -e
check test "$code" -eq 2
check contains "$WORK/conflict.log" "Makefile"
git -C "$OTHER" checkout --theirs Makefile
git -C "$OTHER" add Makefile
(cd "$OTHER" && bun scripts/template-update.ts --continue --skip-regenerate) | tee "$WORK/continue.log"
check contains "$WORK/continue.log" "Updated to"
check test -z "$(git -C "$OTHER" diff --name-only --diff-filter=U)"
check contains "$OTHER/.oxidedock.json" "$TARGET"

echo
echo "template-update: all checks passed"
