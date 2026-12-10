.PHONY: help dev dev-frontend build build-debug lint lint-fix format format-check \
	test test-unit test-e2e test-app test-watch rust-lint rust-format rust-audit rust-test \
	rust-coverage coverage ci check setup bootstrap template-update clean release-status docs-dev docs-build add-%

# Help (default target)
help:
	@echo "Usage: make <target>"
	@echo ""
	@echo "Development:"
	@echo "  dev            Start Tauri dev server"
	@echo "  dev-frontend   Start frontend dev server only"
	@echo "  build          Build for production"
	@echo "  build-debug    Build with debug symbols"
	@echo ""
	@echo "Linting & Formatting:"
	@echo "  lint           Run all linters"
	@echo "  lint-fix       Auto-fix lint issues"
	@echo "  format         Format all code"
	@echo "  format-check   Check formatting without changes"
	@echo ""
	@echo "Testing:"
	@echo "  test           Run all tests"
	@echo "  test-unit      Run unit tests"
	@echo "  test-e2e       Run e2e tests"
	@echo "  test-app       Smoke-test the built app via tauri-driver (Linux)"
	@echo "  test-watch     Run unit tests in watch mode"
	@echo ""
	@echo "Rust:"
	@echo "  rust-lint      Run cargo clippy"
	@echo "  rust-format    Run cargo fmt"
	@echo "  rust-audit     Run cargo audit"
	@echo "  rust-test      Run cargo test"
	@echo "  rust-coverage  Run Rust tests with coverage"
	@echo ""
	@echo "Recipes:"
	@echo "  add-window-state  Remember window size and position across restarts"
	@echo "  add-tray          Add a system tray icon with a menu"
	@echo "  add-updater       Add in-app auto-updates (needs signing keys)"
	@echo "  add-single-instance  Focus the running app on a second launch"
	@echo "  add-deep-link     Open the app from a custom URL scheme"
	@echo "  add-sqlite        Add a local SQLite database with migrations"
	@echo "  add-i18n          Add translations with vue-i18n"
	@echo "  add-shadcn        Prepare for shadcn-vue components"
	@echo ""
	@echo "Docs site (website/):"
	@echo "  docs-dev       Serve the docs site with hot reload"
	@echo "  docs-build     Build the docs site (fails on dead links)"
	@echo ""
	@echo "Release:"
	@echo "  release-status Check for open Release PRs"
	@echo ""
	@echo "Setup & Bootstrap:"
	@echo "  check          Verify prerequisites are installed"
	@echo "  setup          Install dependencies (runs check first)"
	@echo "  bootstrap      Rename the template to your own app"
	@echo "  template-update  Merge a newer template version into this app (ARGS=--dry-run)"
	@echo ""
	@echo "CI & Cleanup:"
	@echo "  ci             Run full CI pipeline"
	@echo "  coverage       Run all coverage (Rust + Vue)"
	@echo "  clean          Remove build artifacts"

# Development
dev:
	bun tauri dev

dev-frontend:
	bun run dev

build:
	bun tauri build

build-debug:
	bun tauri build --debug

# Linting & Formatting
lint:
	bun run lint
	cd src-tauri && cargo clippy -- -D warnings

lint-fix:
	bun run lint:fix
	cd src-tauri && cargo clippy --fix --allow-dirty

format:
	bun run format
	cd src-tauri && cargo fmt

format-check:
	bun run format:check
	cd src-tauri && cargo fmt -- --check

# Testing
test: test-unit test-e2e rust-test

test-unit:
	bun run test:unit

test-e2e:
	bun run test:e2e

test-watch:
	bun run test:unit:watch

# Drives the real debug binary through tauri-driver. Linux needs webkit2gtk-driver
# (and a display, e.g. xvfb-run); Windows needs msedgedriver on PATH or NATIVE_DRIVER.
test-app:
	@if [ "$$(uname -s)" = "Darwin" ]; then \
		echo "test-app: tauri-driver has no macOS support (no WKWebView driver). CI runs it on Linux."; \
	elif ! command -v tauri-driver >/dev/null 2>&1; then \
		echo "tauri-driver not installed. Run: cargo install tauri-driver --locked"; exit 1; \
	else \
		bun tauri build --debug --no-bundle && bun tests/app/smoke.ts; \
	fi

# Rust-specific
rust-lint:
	cd src-tauri && cargo clippy -- -D warnings

rust-format:
	cd src-tauri && cargo fmt

rust-audit:
	@command -v cargo-audit >/dev/null 2>&1 || { echo "cargo-audit not installed. Run: cargo install cargo-audit"; exit 1; }
	cd src-tauri && cargo audit

rust-test:
	cd src-tauri && cargo test

rust-coverage:
	@command -v cargo-llvm-cov >/dev/null 2>&1 || { echo "cargo-llvm-cov not installed. Run: cargo install cargo-llvm-cov"; exit 1; }
	cd src-tauri && cargo llvm-cov --fail-under-lines 100 --ignore-filename-regex '(main|lib|handlers)\.rs'

coverage: rust-coverage
	bun run test:unit:coverage

# Runs targets sequentially (stops at first failure). GitHub CI runs in parallel.
# If you want all failures at once, run individual targets separately.
ci: lint format-check test-unit test-e2e rust-test rust-coverage build

# Setup & Bootstrap
check:
	@echo "Checking prerequisites..."
	@echo ""
	@command -v rustc >/dev/null 2>&1 \
		&& echo "  rustc: $$(rustc --version)" \
		|| { echo "  rustc: NOT FOUND — install from https://www.rust-lang.org/tools/install"; exit 1; }
	@command -v cargo >/dev/null 2>&1 \
		&& echo "  cargo: $$(cargo --version)" \
		|| { echo "  cargo: NOT FOUND — install from https://www.rust-lang.org/tools/install"; exit 1; }
	@command -v bun >/dev/null 2>&1 \
		&& echo "  bun:   $$(bun --version)" \
		|| { echo "  bun:   NOT FOUND — install from https://bun.sh"; exit 1; }
	@echo ""
	@echo "Optional tools:"
	@command -v cargo-audit >/dev/null 2>&1 \
		&& echo "  cargo-audit:    installed" \
		|| echo "  cargo-audit:    not installed (cargo install cargo-audit)"
	@command -v cargo-llvm-cov >/dev/null 2>&1 \
		&& echo "  cargo-llvm-cov: installed" \
		|| echo "  cargo-llvm-cov: not installed (cargo install cargo-llvm-cov)"
	@echo ""
	@echo "All prerequisites satisfied."

setup: check
	bun install
	bunx playwright install --with-deps chromium firefox webkit
	bunx lefthook install
	@test -f .env || { cp .env.example .env && echo "Created .env from .env.example"; }
	@echo ""
	@echo "Optional: cargo install cargo-audit    (for make rust-audit)"
	@echo "Optional: cargo install cargo-llvm-cov (for make rust-coverage)"

# Pass flags through ARGS to skip the prompts, e.g.
# make bootstrap ARGS='--name "My App" --package my-app --identifier com.example.myapp'
bootstrap:
	bun scripts/bootstrap.ts $(ARGS)

# Apps made with bootstrap: merge a newer template version in, keeping your changes.
# make template-update ARGS='--dry-run' | '--to main' | '--continue'
template-update:
	bun scripts/template-update.ts $(ARGS)

clean:
	rm -rf node_modules dist
	cd src-tauri && cargo clean

# Recipes
add-%:
	@test -d recipes/$* || { echo "Unknown recipe: $*. Available: $$(ls -d recipes/*/ | grep -v _lib | xargs -n1 basename | tr '\n' ' ')"; exit 1; }
	bun recipes/$*/apply.ts

# Docs site. It has its own package.json: VitePress 1 brings its own Vite major,
# which cannot share the app's dependency tree.
docs-dev:
	cd website && bun install && bun run dev

docs-build:
	cd website && bun install --frozen-lockfile && bun run build

# Release
release-status:
	@echo "Current version: $$(grep '"version"' package.json | head -1 | awk -F'"' '{print $$4}')"
	@echo ""
	@gh pr list --label "autorelease: pending" 2>/dev/null || echo "No release PRs found (install gh CLI to check)"
	@echo ""
	@echo "Release workflow: push conventional commits to main → release-please creates a Release PR → merge it to tag and release"
