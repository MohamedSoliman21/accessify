# Accessify — Manual Assistive Technology (AT) Testing Protocol

**Status:** Pending Human Execution Before Public Store Release  
**Target Standard:** WCAG 2.2 AA (with selected AAA checks & COGA/motor best practices)

> **Important:** Automated tools (`axe-core`, `@axe-core/playwright`, Vitest unit/regression suites) verify structural rules and prevent regressions, but **cannot replace live human verification with real assistive technologies**. Complete every matrix cell below before publishing to the Chrome Web Store, Edge Add-ons, or Mozilla AMO.

---

## 1. Required AT & Browser Test Matrix

| #   | Screen Reader / AT                | Browser                    | OS              | Tester | Date      | Result  |
| --- | --------------------------------- | -------------------------- | --------------- | ------ | --------- | ------- |
| 1   | NVDA (latest)                     | Google Chrome (MV3)        | Windows 11      | _TBD_  | _Pending_ | Pending |
| 2   | NVDA (latest)                     | Mozilla Firefox 121+ (MV3) | Windows 11      | _TBD_  | _Pending_ | Pending |
| 3   | Windows Narrator                  | Microsoft Edge (MV3)       | Windows 11      | _TBD_  | _Pending_ | Pending |
| 4   | VoiceOver                         | Google Chrome (MV3)        | macOS           | _TBD_  | _Pending_ | Pending |
| 5   | Keyboard-Only + 200% Browser Zoom | Chrome & Firefox           | Windows / macOS | _TBD_  | _Pending_ | Pending |
| 6   | OS High Contrast / Forced Colors  | Edge / Chrome              | Windows 11      | _TBD_  | _Pending_ | Pending |

---

## 2. Step-by-Step Verification Checklist

### A. Extension Popup (`popup.html`)

1. Open Popup via keyboard (`Alt+Shift+A` or toolbar icon focus + Enter).
2. Confirm global On/Off switch announces its accessible name and pressed/checked state cleanly.
3. Navigate Active Accessibility Profile combobox using `ArrowDown` / `ArrowUp` / `Enter` / `Escape`; confirm selected option is announced and does not trap focus.
4. Adjust Text Size slider with Left/Right arrows; confirm percentage (`aria-valuetext`) is spoken without repetitive live-region spam.
5. Trigger **Scan Page** on an inspectable page; confirm issue counts and error banners (if any) are announced cleanly.
6. Switch language to Arabic (`ar`) and verify logical focus order and RTL layout.

### B. Full Settings Dashboard (`options.html` — All 12 Sections)

1. Press `Tab` immediately on load and activate **Skip to main content**.
2. Navigate all 12 sidebar sections at **200% browser zoom** on a `1280×720` viewport; confirm the sidebar scrolls vertically without clipping lower items or the language selector.
3. Open **Profiles → Create Custom Profile** modal dialog:
   - Confirm focus moves inside dialog, `Tab` wraps cleanly within dialog (`aria-modal="true"`), and `Escape` closes dialog while returning focus to the opener button.
4. Open **Privacy and Settings → Clear Reports / Reset Settings / Delete All Local Data**:
   - Confirm destructive confirmation dialogs appear, trap focus, announce the warning, and cancel cleanly on `Escape`.
5. Verify **Reports** section clearly separates Confirmed Violations, Needs Review, Passed Checks, Manual Verification Checklist, and Inspection Limitations.

### C. Injected Shadow DOM Floating Toolbar (`FloatingToolbar`)

1. On a complex webpage (e.g., news site or web app), reach the floating Accessify FAB via `Alt+Shift+A` or keyboard navigation.
2. Expand toolbar: confirm focus moves into the toolbar panel (`aria-label` announced cleanly).
3. Press `Enter` on `A+` (`A+ Increase text size`) and `A-` (`A- Decrease text size`); confirm focus stays on the pressed button across re-renders rather than jumping to `document.body`.
4. Expand **Review applied repairs**, read plain-language descriptions, and activate **Undo Repair** on a single item; confirm live-region announcement fires once and the repair does not re-apply on subsequent DOM updates.
5. Press `Escape`: confirm toolbar collapses to FAB and returns focus to the FAB button.

### D. Content Engines & Screen Reader Compatibility

1. **Reading Mode:** Open Reading Mode on an article with headings and bullet lists; verify `Tab` is trapped inside the modal, `aria-pressed` announces active Reading Mode theme, list items (`<ul><li>`) announce correctly, and `Escape` restores focus to the trigger.
2. **TTS + Screen Reader Coexistence:** Verify disabling `reading.ttsEnabled` or pausing speech does not leave stuck audio or duplicate announcements alongside NVDA/VoiceOver.
3. **Keyboard Engine:** Test `Alt+Shift+M` (main), `Alt+Shift+H` (headings), `Alt+Shift+L` (landmarks) — confirm hidden elements (`display: none`, `aria-hidden="true"`) are never focused and disabled shortcuts stop firing immediately.
4. **Extended Interaction Timing Hints:** Enable `motor.extendedTimingHints`, trigger a disappearing toast notification (`role="alert"`), and confirm the Shadow DOM **Saved page alerts** tray is reachable by keyboard and cleanly dismissible.
5. **Firefox MV3 Host Permissions:** Load `apps/extension/.output/firefox-mv3` in Firefox 121+, verify optional host permission prompt / Add-ons Manager site-access UX works smoothly without silent errors.

---

## 3. Sign-Off Criteria

Release sign-off requires **zero P0/P1 accessibility blockers** (no focus traps, no unlabeled controls, no lost focus on dialog/toolbar transitions, no fabricated or overwritten website semantics, and no unreadable contrast in forced-colors or RTL modes).
