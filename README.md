<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/svg/accessify-readme-banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="brand/logo/svg/accessify-readme-banner-light.svg" />
    <img alt="Accessify — Open-Source, Privacy-First Universal Web Accessibility" src="brand/logo/svg/accessify-readme-banner-light.svg" width="100%" />
  </picture>
</p>

# Accessify

**Accessify** is a free, open-source, local-first universal web accessibility browser extension built with TypeScript, WXT, Manifest V3, React, Tailwind CSS, Zustand, Zod, and `axe-core`.

Accessify detects web accessibility barriers aligned with **WCAG 2.2**, applies conservative, verified, and reversible improvements where safe, and provides comprehensive manual visual, reading, keyboard, cognitive, motor, and screen-reader controls—without requiring website owners to modify their sites, and without collecting browsing history or running any backend.

---

## Key Capabilities

- **Visual Accessibility (`@accessify/visual-engine`)**: Proportional font scaling (`80%–200%`), local accessible font stacks (Atkinson Hyperlegible, Lexend, Verdana, Georgia, OpenDyslexic where installed), line/letter/word spacing, High Contrast / Dark / Light / System themes, grayscale, SVG Daltonization color-vision filters (Protanopia, Deuteranopia, Tritanopia), hyperlink & button highlights, dual-ring focus indicators, larger high-contrast cursor, reading column width, and background simplification—explicitly excluding code editors, mathematical markup, canvases, and Accessify's own UI.
- **Reading & Cognitive Accessibility (`@accessify/reading-engine`)**: Web Speech API text-to-speech (page & selected text, play/pause/resume/stop, voice & speed controls, reversible sentence/paragraph highlighting), Shadow DOM Reading Ruler, scroll Reading Progress bar, distraction-free Reading Mode with one-click return to original page, local offline plain-language terminology glossary, distraction reduction, animation pausing, and sensitive legal/financial/medical preservation notices.
- **Keyboard & Motor Accessibility (`@accessify/keyboard-engine`)**: Automatic skip-to-main-content link (when absent), focusable element highlighting, non-intrusive keyboard landmark/heading shortcuts (`Alt+Shift+M/H/L`), conservative focusability fixes for explicit interactive ARIA roles, larger touch/click targets (`36–64px`), increased control spacing, click target highlights, and optional DOM dwell-click assistance.
- **Screen Reader Assistance (`@accessify/screen-reader-assistant`)**: Standards-informed accessible-name computation, missing alt / empty button / unlabeled control / heading hierarchy / missing language / missing landmark / ARIA bug detection, polite/assertive ARIA live-region announcements, and conservative main landmark enhancement without fabricating alt text or overwriting existing valid labels.
- **WCAG 2.2 Accessibility Scanner (`@accessify/scanner`)**: Combines `axe-core` (WCAG 2.2 A, AA, selected AAA, best practices) with custom Accessify checks (target size SC 2.5.8, focus outline suppression, continuous motion), inspection boundary disclosure (cross-origin iframes, closed shadow roots), JSON & Markdown report exports, and mandatory manual verification checklists.
- **Automatic Accessibility Repair Engine (`@accessify/accessibility-engine`)**: Five-subsystem architecture (**Inspector**, **Rule Engine**, **Repair Planner**, **Repair Executor with Property Ownership**, and **Verification Engine**) implementing 10 conservative repair rules with `automatic`, `assisted`, and `manual` classification, incremental `MutationObserver` + `requestAnimationFrame` + `WeakMap` processing, automatic rollback on verification failure, and ownership-safe rollback that never overwrites subsequent website changes.
- **Accessibility Profiles (`@accessify/profiles`)**: Seven configurable usability presets (**General**, **Low Vision**, **Reading**, **Dyslexia-Friendly**, **Focus**, **Motor Support**, **Custom**) plus custom profile creation, editing, deletion, built-in reset, and per-origin assignment. Profiles are configurable presets, not medical diagnoses.
- **Isolated Floating Toolbar, Popup, Onboarding & 12-Section Options Dashboard (`apps/extension`)**: Open Shadow DOM floating toolbar insulated from host CSS/JS (with live Applied Repairs review & per-repair undo), clean quick-control popup, 4-step first-run onboarding guide, full WCAG 2.2 AA verified settings dashboard, and 9-language localization (`en`, `de`, `es`, `fr`, `ar` RTL, `zh`, `ja`, `ko`, `hi`).

---

## Privacy & Security by Design

- 100% local-first execution; no mandatory backend, accounts, or subscriptions.
- Zero telemetry, zero analytics, zero browsing history collection.
- Website overrides are normalized to **origins only** (`https://example.com`); paths, query strings, and fragments are stripped before persistence.
- Least-privilege MV3 permissions (`storage`, `activeTab`) and strict extension CSP (`script-src 'self'; object-src 'self'`).
- All cross-context messages validated at runtime via Zod (`ExtensionMessageSchema`) and authorized against MV3 sender privilege boundaries.

See [docs/privacy/privacy-by-design.md](docs/privacy/privacy-by-design.md) and [SECURITY.md](SECURITY.md).

---

## WCAG Compliance Disclaimer

Automated accessibility scans identify common barriers aligned with WCAG 2.2 criteria, but **do not constitute official WCAG compliance certification**. Human keyboard, screen-reader (NVDA, VoiceOver, Windows Narrator), and cognitive reviews remain essential. See [docs/accessibility/wcag-mapping-and-limitations.md](docs/accessibility/wcag-mapping-and-limitations.md).

---

## Quick Start (Development)

### Prerequisites

- Node.js `>= 20`
- pnpm `>= 9`

### Install & Build

```bash
pnpm install
pnpm -r build
```

### Load into Chrome / Edge / Brave (Developer Mode)

1. Build the Chrome Manifest V3 bundle:
   ```bash
   pnpm build:extension
   ```
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select `apps/extension/.output/chrome-mv3`.

### Build for Firefox (Manifest V3)

```bash
pnpm build:firefox
```

### Run Verification Suites

```bash
pnpm -r typecheck   # Strict TypeScript checks across all 11 workspace packages
pnpm lint           # ESLint + typescript-eslint + jsx-a11y
pnpm format:check   # Prettier formatting check
pnpm test           # Vitest unit, integration, regression (10-rule matrix), and performance suites
pnpm test:e2e       # Playwright Chrome MV3 E2E + @axe-core/playwright UI WCAG 2.2 AA tests
```

---

## Documentation

- [Architecture Overview](docs/architecture/overview.md)
- [Brand Identity & Logo Guidelines](docs/brand/BRAND_GUIDELINES.md)
- [WCAG 2.2 Mapping & Browser Limitations](docs/accessibility/wcag-mapping-and-limitations.md)
- [Privacy by Design](docs/privacy/privacy-by-design.md)
- [Release & Chrome Web Store Preparation](docs/contributing/release-and-chrome-web-store.md)
- [Development Status](DEVELOPMENT_STATUS.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

## License

Released under the [MIT License](LICENSE).
