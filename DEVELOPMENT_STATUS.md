# Accessify — Development Status

Last updated: 2026-12-21

## Completed Milestones & Features

### Milestone 1 — Foundation

- Monorepo configured with pnpm workspaces, Turborepo (`turbo.json`), strict shared TypeScript (`tsconfig.base.json`), ESLint (`@typescript-eslint/no-explicit-any: error`, `eslint-plugin-jsx-a11y`), Prettier, Vitest, and Playwright.
- WXT Manifest V3 extension (`apps/extension`) with least-privilege permissions (`storage`, `activeTab`), strict extension CSP, MV3 background sender privilege boundaries (`lib/backgroundSecurity.ts`), keyboard commands (`Alt+Shift+A/E/S/R`), 9-language localization (including RTL Arabic), 4-step onboarding guide, and generated branded PNG icons (`16/32/48/128`).
- Stateless, suspension-safe MV3 background service worker (`entrypoints/background.ts`).
- Modular content script runtime (`entrypoints/content/{runtime,inspector,scanner,repairs,observers,toolbar}`).
- Versioned local storage with Zod validation, schema migrations (v0 -> v1), origin-only website preference normalization, and IndexedDB report store adapter (`@accessify/browser-adapters`, `@accessify/storage`).
- Reusable WCAG 2.2 AA React + Tailwind component library, Popup, 12-section Options dashboard, and Shadow DOM isolated floating toolbar.

### Milestone 2 — Visual Accessibility (`@accessify/visual-engine`)

- Font scaling (`80%–200%`), local font family stacks, line height, letter spacing, word spacing, WCAG 1.4.12 paragraph spacing (`0–2.5em`), RTL-aware start-aligned prose override (`forceLeftAlign`), and reading column width.
- Themes (`default`, `high-contrast`, `dark`, `light`, `sepia`, `warm-dark`, `system`), grayscale (`0%–100%`), SVG Daltonization color vision filters (`protanopia`, `deuteranopia`, `tritanopia`).
- Hyperlink & button highlights, dual-ring focus indicators, larger cursor, background simplification, reduced animations, and sensitive-zone exclusions (code editors, math blocks, canvases, SVGs, contenteditable, Accessify UI).

### Milestone 3 — Reading & Keyboard Accessibility (`@accessify/reading-engine`, `@accessify/keyboard-engine`)

- Web Speech API TTS controller (`readPage`, `readSelection`, `readFromElement` click-to-read paragraph mode, play/pause/resume/stop, voice & speed controls, zero-DOM-mutation CSS Custom Highlight API sentence/word highlighting with `<mark>` fallback, graceful unsupported fallback).
- Shadow DOM Reading Ruler (`highlight` band and `mask` focus aperture modes), scroll Reading Progress bar, and Distraction-Free Reading Mode with interactive Table of Contents drawer, Latin + CJK estimated reading time, sensitive legal/financial/medical preservation banner, and local offline terminology glossary.
- Skip-to-main-content link (only injected when absent), focusable element highlighting, SC 2.4.11 Focus Not Obscured sticky-bar scroll compensation, customizable in-page navigation shortcuts (`Alt+Shift+M/H/L/J`) with conflict detection (ignoring active form inputs), Shadow DOM Quick-Jump Dialog (`Headings`, `Landmarks`, `Links`), and conservative interactive ARIA role focusability enhancement (owned by `AccessibilityEngine`).

### Milestone 4 — Accessibility Scanner (`@accessify/scanner`)

- `axe-core` WCAG 2.2 A/AA/AAA/best-practice integration combined with custom Accessify checks (target size SC 2.5.8, focus outline suppression, continuous motion, missing identity `autocomplete` SC 1.3.5, adjacent duplicate links SC 2.4.4, screen-reader checks).
- Deduplication, active repair cross-referencing, inspection boundary disclosure (cross-origin iframes, closed shadow roots), explicit non-certification disclaimer, manual verification checklist, Reports Dashboard `<Tabs>` drilldown (`Confirmed Violations`, `Needs Review`, `Manual Checklist`) with live on-page element highlighting (`HIGHLIGHT_ELEMENT`), and JSON/Markdown exports.

### Milestone 5 — Automatic Accessibility Repair Engine (`@accessify/accessibility-engine`)

- All 5 subsystems implemented and verified: `DomInspector`, `RuleRegistry`, `RepairPlanner`, `RepairExecutor` (with property ownership tracking), and `VerificationEngine` (with automatic rollback on verification failure).
- All 11 built-in conservative repair rules implemented (including assisted-only Rule #11 `target-size-minimum` for SC 2.5.8) with positive, negative, repair, rollback, ownership preservation, and regression tests, plus per-origin disabled repair rule controls in Website Exceptions.
- Per-cycle `WeakMap` caching and single-pass `TreeWalker` element bucketing for computed styles, ancestor background resolution, sensitive-zone checks, and AT-hidden checks.

### Milestone 6 — Advanced Accessibility (`@accessify/screen-reader-assistant`, `@accessify/profiles`)

- Cognitive controls (distraction reduction, decorative hiding, important content highlight, reading focus mode, text chunking, local plain-language glossary).
- Motor controls (larger interactive targets, spacing, click target highlights, DOM dwell-click controller, reversible `TimingHintsController` for transient alerts, explicit OS/browser limitation documentation).
- Screen reader detectors, AccName computation with step-by-step `explainAccessibleName()` & opt-in Shadow DOM `AccessibleNameInspector` popover, verbosity-filtered polite/assertive live region announcer (`minimal`/`standard`/`detailed`), and safe main landmark enhancement.
- All 7 built-in presets (`general`, `low-vision`, `reading`, `dyslexia-friendly`, `focus`, `motor-support`, `custom`) + custom profile CRUD, single-profile privacy-safe JSON export/import (0 site origins), Local Data & Permissions Inspector card, built-in reset, and per-origin assignment.

### Milestone 7 & 8 — Quality, Verification & Open-Source Release

- Full test pyramid implemented and executed (unit, integration, regression matrix, performance benchmarks, Playwright Chrome MV3 E2E, and `@axe-core/playwright` UI accessibility verification).
- Complete documentation (`README.md`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/*`) and GitHub Actions CI + tagged release workflows (`.github/workflows/ci.yml`, `.github/workflows/release.yml`).

---

## Verified Test & Benchmark Results

| Verification Suite                             | Command              | Result                                                                                                                                                                                                   |
| ---------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace & Chrome MV3 Build                   | `pnpm -r build`      | Passed (10 library packages + Chrome MV3 bundle, 1.96 MB total; `content.js` code-split to `340.86 kB` < 350 kB + lazy `scanner-runner.js` `793.71 kB`)                                                  |
| Firefox MV3 Build                              | `pnpm build:firefox` | Passed (true `firefox-mv3` bundle, 1.96 MB total, `content.js` `340.86 kB`, 0 WXT warnings, `gecko.id` + `data_collection_permissions`)                                                                  |
| Strict TypeScript Check                        | `pnpm -r typecheck`  | Passed (0 errors across all 11 workspaces on Zod v4 + Vitest v4)                                                                                                                                         |
| ESLint + `jsx-a11y`                            | `pnpm lint`          | Passed (0 errors, 0 warnings)                                                                                                                                                                            |
| Prettier Format Check                          | `pnpm format:check`  | Passed (100% compliant)                                                                                                                                                                                  |
| Unit, Security, Integration, Regression & Perf | `pnpm test`          | **14 test files, 76/76 tests passed**                                                                                                                                                                    |
| Playwright Chrome/Firefox MV3 & UI A11y E2E    | `pnpm test:e2e`      | **10/10 tests passed** (0 critical/serious axe-core WCAG 2.2 AA violations across Popup, all 12 P3 Options sections, all 4 Onboarding steps, Arabic RTL, Shadow DOM Toolbar & Quick-Jump, + Firefox MV3) |
| Supply-Chain Security Audit                    | `pnpm audit`         | **0 critical, 0 high, 0 low, 0 runtime advisories** (1 dev-only moderate in `wxt > web-ext-run > node-notifier > uuid`)                                                                                  |

### Measured Performance Benchmarks (`tests/performance/benchmarks.test.ts`, jsdom environment)

| Scenario                                                                       | Measured Duration | Budget     |
| ------------------------------------------------------------------------------ | ----------------- | ---------- |
| Small page (~150 nodes, initial scan + repair)                                 | **3.1 ms**        | < 150 ms   |
| Incremental infinite-scroll batch (200 nodes / 100 inputs repaired & verified) | **26.7 ms**       | < 150 ms   |
| Large page (~3,600 nodes, full pass in jsdom)                                  | **62.2 ms**       | < 1,500 ms |
| Stress page (10,004 nodes, single-pass `DomInspector` bucketing in jsdom)      | **126.0 ms**      | < 500 ms   |
| VisualEngine CSS apply + clean reset                                           | **6.50 ms**       | < 25 ms    |

> Note: jsdom executes CSS style resolution in JavaScript and is substantially slower than Chromium's native Blink C++ engine; real-browser page processing in Playwright E2E completed well under 1 second end-to-end.

---

## Features in Progress / Remaining Work

- Manual screen-reader testing passes with live **NVDA**, **Windows Narrator**, and **macOS VoiceOver** sessions using the protocol in `docs/accessibility/at-testing-protocol.md` (automated axe-core, Arabic RTL, Chrome MV3, and Firefox MV3 tests are passing; human AT testing remains a mandatory release gate).
- Optional future opt-in local or user-configured AI description provider (explicitly out of scope for offline local-first v1.0).
- Chrome Web Store & Firefox Add-ons (AMO) publisher account screenshots and store submission metadata.

---

## Known Limitations

1. **Cross-origin `<iframe>` boundaries**: Same-origin security restrictions prevent content scripts from inspecting or modifying third-party iframes; scanner reports transparently count and disclose these frames.
2. **Closed Shadow DOM**: Elements with `attachShadow({ mode: 'closed' })` cannot be traversed by extension scripts.
3. **Browser internal pages**: `chrome://`, `edge://`, `about:`, and web store pages cannot be modified by extensions.
4. **Motor accessibility OS boundary**: Extensions cannot control OS pointer acceleration, system dialogs, or browser chrome outside web content.
5. **Web Speech API variability**: Available TTS voices depend on the host operating system and browser build.

---

## Technical Debt

- **Turborepo Windows sandbox config path**: Running `turbo` inside restricted Windows sandboxes without read access to `%APPDATA%\turborepo\config.json` fails; `pnpm -r build` and `pnpm -r typecheck` work cleanly everywhere and CI runs standard Turborepo/pnpm pipelines.
- **Playwright browser version pinning**: CI installs exact Playwright browser revisions; local `extensionFixture.ts` and `firefoxFixture.ts` gracefully discover already-installed `ms-playwright/*` binaries when offline.
