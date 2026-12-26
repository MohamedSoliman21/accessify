# WCAG 2.2 Alignment, Repair Philosophy, and Browser Limitations

## Automated Scanning Is Not Official Certification

Accessify integrates `axe-core` configured for WCAG 2.2 Level A, Level AA, selected Level AAA, and best-practice rules alongside custom Accessify checks (target size SC 2.5.8, focus outline suppression SC 2.4.7, continuous motion SC 2.2.2, and screen-reader heuristics).

**Important**: Automated tools can reliably catch common structural and contrast barriers, but they cannot verify semantic accuracy, human reading clarity, logical keyboard journeys, or multimedia caption quality. Accessify reports always include a mandatory manual verification checklist and never claim official WCAG compliance certification.

## Conservative Automatic Repair Policy

| Category      | Behavior                                                                                                                       | Examples                                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automatic** | Applied when auto-repairs are enabled and confidence >= threshold; immediately verified and rolled back if verification fails. | Decorative icon `alt=""`, solid-background low contrast adjustment, restoring inline-suppressed focus outlines, scaling tiny body text (<12px), adding `tabindex="0"` to explicit ARIA `role="button"`, pausing infinite CSS animations, setting `aria-label` from clear placeholder text when no label exists. |
| **Assisted**  | Queued for explicit user confirmation in the toolbar before modifying the DOM.                                                 | Inferring `<html lang>` from browser locale when page metadata is absent, `aria-level` review on skipped heading levels, `<div onclick>` lacking an ARIA role.                                                                                                                                                  |
| **Manual**    | Reported clearly for website developers; never auto-repaired.                                                                  | Meaningful images missing `alt` (Accessify never fabricates descriptions from opaque filenames), empty buttons with no contextual metadata, missing `<h1>`, invalid ARIA roles, complex contrast over photographs or gradients.                                                                                 |

## Documented Browser & Operating System Limitations

1. **Cross-Origin Frames (`<iframe>`)**: Same-origin security boundaries prevent content scripts from inspecting or modifying cross-origin embedded frames. Scan reports count and disclose detected cross-origin frames transparently.
2. **Closed Shadow DOM**: Web components using `attachShadow({ mode: 'closed' })` cannot be traversed by extension scripts. Open Shadow DOM roots are supported.
3. **Browser Internal Pages**: `chrome://`, `edge://`, `about:`, and web store pages cannot be inspected or styled by extensions by browser design.
4. **Motor Accessibility & OS Controls**: Extensions can enlarge web hit targets, add spacing, highlight click zones, and run DOM-level dwell-click timers inside pages, but cannot alter OS cursor acceleration, hardware switch scanning, or native browser chrome dialogs.
5. **Web Speech API Availability**: Text-to-speech relies on browser-provided `window.speechSynthesis` voices. Available voices vary by OS/browser; when unavailable, Accessify degrades gracefully without breaking other features.
6. **Legal, Financial, Medical, and Transactional Content**: Distraction-free Reading Mode detects sensitive transactional/legal/medical cues, displays a preservation notice, never alters original page text, and always provides one-click return to the original page.

## Manual Assistive Technology Testing Checklist

In addition to automated `@axe-core/playwright` and keyboard-only tests, perform periodic manual verification with:

- **NVDA (Windows + Firefox/Chrome)**: Verify live announcements, popup switches (`role="switch"`), slider value readouts, and Shadow DOM floating toolbar focus order.
- **Windows Narrator (Windows + Edge/Chrome)**: Verify skip links, options sidebar `aria-current="page"`, and dialog Escape dismissal.
- **VoiceOver (macOS + Safari/Chrome)**: Verify heading navigation, Reading Mode dialog announcement, and form label associations.
