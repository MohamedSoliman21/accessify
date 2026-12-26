# Release Process & Chrome Web Store Preparation

## Automated Builds & Packaging

Accessify uses WXT to produce clean, reproducible Manifest V3 bundles for Chromium-based browsers and Firefox:

```bash
# Build all workspace libraries and Chrome MV3 extension
pnpm -r build

# Build Firefox MV3 bundle
pnpm build:firefox

# Create Chrome Web Store zip package
pnpm zip

# Create Firefox AMO zip package
pnpm --filter @accessify/extension zip:firefox
```

Artifacts are emitted to `apps/extension/.output/`.

## Pre-Release Verification Checklist

1. `pnpm -r typecheck` — zero TypeScript errors across all 11 workspace packages.
2. `pnpm lint` — zero ESLint / `jsx-a11y` errors.
3. `pnpm test` — all unit, integration, regression (all 10 rules), and performance benchmark tests pass.
4. `pnpm build:extension` — Chrome MV3 manifest, service worker, popup, options, content script, and PNG icons generated cleanly.
5. `pnpm test:e2e` — Playwright Chrome MV3 E2E and `@axe-core/playwright` UI accessibility tests pass.
6. Confirm `manifest.json` contains only least-privilege permissions (`storage`, `activeTab`), strict CSP (`script-src 'self'; object-src 'self'`), and for Firefox MV3 (`apps/extension/.output/firefox-mv3/manifest.json`) valid `browser_specific_settings.gecko.id` and `data_collection_permissions`.
7. Update `DEVELOPMENT_STATUS.md` and `CHANGELOG.md` notes.

## Chrome Web Store Listing Readiness

- **Single Purpose**: Universal local-first web accessibility assistant providing user-controlled visual, reading, keyboard, cognitive, motor, scanning, and reversible DOM accessibility improvements.
- **Privacy Disclosure**: Declare zero collection/sale of browsing history, personal communications, authentication credentials, or financial information. Link to `docs/privacy/privacy-by-design.md`.
- **Host Permission Rationale**: Required for content script execution to apply user-configured accessibility settings and reversible repairs automatically across user-visited websites.
- **Icons Included**: `16x16`, `32x32`, `48x48`, and `128x128` PNG icons in `apps/extension/public/icon/`.
