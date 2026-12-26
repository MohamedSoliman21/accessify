# Changelog

All notable changes to **Accessify** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.1] - 2026-12-21

### Security & Privacy

- Enforced strict MV3 message sender and privilege boundary authorization between extension UI pages and content scripts (`apps/extension/lib/backgroundSecurity.ts`), blocking content scripts from overwriting global settings, modifying privacy settings, targeting other browser tabs, or spoofing cross-origin preferences/reports.
- Removed unused `scripting` permission from the extension manifest (strict least-privilege: `storage`, `activeTab`).
- Removed unused `happy-dom` devDependency (eliminating 6 known security advisories including critical VM escape RCE) and unused direct `zod` dependency in `apps/extension`.
- Enforced `OriginStringSchema` and automatic origin normalization in `AccessibilityReportSchema` and `ReportRepository.saveReport()`.
- Hardened `SettingsRepository.importBundle()` against prototype-pollution keys (`__proto__`, `constructor`, `prototype`), mismatched origin keys, dangling `activeProfileId` references, and oversized imports (1 MB file cap + bounded collection limits).
- Constrained `OPEN_OPTIONS_PAGE.payload.section` to the 12 valid section IDs and tightened string bounds in `ExtensionMessageSchema`.
- Excluded browser extension web store domains from `isInspectableUrl()` so restricted pages display clear status messages instead of connection errors.

### Accessibility & Engine Fixes

- **Repair Engine (`@accessify/accessibility-engine`)**:
  - Eliminated `MutationObserver` self-mutation feedback loops and prevented automatic re-application after user rollback or verification failure (`DomInspector.runWithoutObserving` + per-element suppression).
  - Deduplicated pending repair records across repeated mutation cycles and pruned detached DOM elements to prevent SPA memory leaks.
  - Preserved CSS `!important` priority on rollback and added best-effort rollback on partial execution failure.
  - Updated `missing-focus-indicator` to remove inline `outline: none` suppression and apply focus-only `:focus` / `:focus-visible` outlines instead of permanent unfocused outlines.
  - Updated `low-contrast` and `inadequate-text-size` verification to read fresh computed styles instead of potentially overridden inline styles.
  - Implemented multi-layer alpha compositing in `resolveEffectiveBackgroundColor()` for dark-mode translucent surfaces.
  - Updated `heading-hierarchy` to recognize `role="heading"` and `aria-level`, preventing re-detection after assisted repair.
  - Updated `reduced-motion` to preserve live loading indicators (`role="progressbar"`, `role="status"`, `aria-busy="true"`) unless global reduced animations is enabled.
  - Prevented `unclear-interactive-element` from adding nested `tabindex="0"` inside native interactive controls or capturing Space/Enter from nested inputs.
- **Visual Engine (`@accessify/visual-engine`)**:
  - Replaced CVD simulation matrices with true neutral-preserving Daltonization color-vision enhancement matrices (`DALTONIZATION_MATRICES`).
  - Eliminated exponential nested `em` font scaling compounding (`max(1rem, 1em)`).
  - Scoped visual filters to `body > :not([data-accessify-root])` so Accessify overlays remain untinted and unaffected by root filter containing blocks.
  - Extended sensitive-zone exclusions (`code *`, `pre *`, `math *`, `var`, `.mjx-container`, `.prism-code`, `[contenteditable=""]`, `canvas`, `svg`, `video`, `audio`) across all themes including High Contrast.
  - Preserved icon glyphs inside interactive buttons/links when `hideDecorativeElements` is enabled, and exempted inline prose links under `largerTargets` per WCAG 2.2 SC 2.5.8.
- **Reading Engine (`@accessify/reading-engine`)**:
  - Added modal keyboard focus trap, focus restoration on close, `aria-pressed` theme buttons, preserved `<ul>/<li>` and `<h5>/<h6>` structure, and `readableTypography` styling in Reading Mode.
  - Prevented Reading Mode from automatically re-opening on unrelated settings changes after user dismissal.
  - Hardened Web Speech API `TtsController` with utterance retention (preventing Chromium GC stalls), session-ID cancellation guards, `ttsEnabled` enforcement, detached-node guards, and reduced-motion scrolling.
  - Improved `splitSentences()` for decimals and common abbreviations, ancestor-hidden skipping, and multi-article page extraction.
- **Keyboard Engine (`@accessify/keyboard-engine`)**:
  - Fixed stale closure bug preventing `shortcutsEnabled` from toggling live.
  - Hardened `DwellClickController` with pointer stillness threshold, manual-click double-activation cancellation, `Escape` cancellation, and Shadow DOM countdown progress ring.
  - Updated heading/landmark navigation to skip hidden elements and roll back temporary `tabindex="-1"` on reset.
- **Screen Reader Assistant & Scanner (`@accessify/screen-reader-assistant`, `@accessify/scanner`)**:
  - Fixed `isElementHiddenFromAT()` and `isCachedHiddenFromAT()` to inspect ancestors for `display: none`, `visibility: hidden`, `[hidden]`, `[aria-hidden="true"]`, and `[inert]`.
  - Separated polite/assertive live announcer timers with 400ms duplicate suppression.
  - Added `wcag22a`, `incomplete` (needs-review), and `passes` reporting to `AccessibilityScanner`, surfaced `axe-core` errors transparently in `limitations.notes`, and implemented DOM-element-aware deduplication and repair cross-referencing.
- **Extension UI, Packaging & Build (`apps/extension`)**:
  - Configured true Firefox Manifest V3 builds (`wxt build -b firefox --mv3`) with `browser_specific_settings.gecko.id` and `data_collection_permissions: { required: ['none'] }`.
  - Preserved keyboard focus inside the Shadow DOM Floating Toolbar across live re-renders and added an expandable Applied Repairs review & per-repair Undo control.
  - Fixed RTL switch knob translation (`rtl:-translate-x-5`), modal `Dialog` focus trap/restoration, `Select` virtual-cursor `onClick` + `Escape` propagation, `Slider` `aria-valuetext`, `Tabs` arrow-key focus sync, `Tooltip` Escape dismissal, and Options sidebar scrolling at 200% zoom.
  - Added confirmation dialogs before destructive actions (Clear Reports, Reset Settings, Delete All Data).
  - Eliminated double storage writes and synchronized report storage between background service worker and Options dashboard.

## [1.0.0] - 2026-12-21

- Initial open-source release of Accessify with all 11 workspace packages, 10 conservative automatic repair rules, WCAG 2.2 scanner, 7 accessibility profiles, 9-language localization (including RTL Arabic), onboarding guide, and automated test suites.
