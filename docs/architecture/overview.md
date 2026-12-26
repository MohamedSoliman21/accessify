# Accessify Architecture Overview

## Monorepo Layout

Accessify is structured as a pnpm workspaces + Turborepo monorepo with strict separation of concerns and zero circular dependencies:

```text
accessify/
├── apps/extension/                 # WXT Manifest V3 browser extension (React + Tailwind + Zustand)
│   ├── entrypoints/
│   │   ├── background.ts           # Stateless MV3 service worker with sender privilege checks
│   │   ├── onboarding/             # 4-step accessible first-run setup guide
│   │   ├── popup/                  # Quick controls & active-tab status UI
│   │   ├── options/                # 12-section accessible settings dashboard
│   │   └── content/                # Modular content script runtime
│   │       ├── runtime/            # Orchestrates engines, messaging, and teardown
│   │       ├── inspector/          # DOM inspector metrics bridge
│   │       ├── scanner/            # Lazy-loaded axe-core + custom scanner bridge
│   │       ├── repairs/            # Automatic & assisted repair lifecycle manager
│   │       ├── observers/          # Low-overhead SPA route & visibility observer
│   │       └── toolbar/            # Shadow DOM isolated floating accessibility toolbar
│   ├── components/ui/              # Reusable WCAG 2.2 AA design system
│   ├── hooks/                      # Tab status & messaging hooks
│   ├── i18n/                       # 9-locale nested JSON translations + RTL Arabic support
│   ├── lib/                        # MV3 background security authorization helpers
│   └── stores/                     # Zustand state synchronized with storage
└── packages/
    ├── core/                       # Zod schemas, contrast math, migrations, shared utils (no React)
    ├── profiles/                   # 7 built-in presets + custom profile CRUD & resolution
    ├── browser-adapters/           # Chrome/WebExtension, In-Memory, and IndexedDB adapters
    ├── storage/                    # SettingsRepository & ReportRepository
    ├── visual-engine/              # Scoped CSS & SVG Daltonization color filters (no React)
    ├── reading-engine/             # Web Speech TTS, Reading Ruler, Reading Mode, local glossary
    ├── keyboard-engine/            # Skip links, focus helpers, shortcuts, dwell-click
    ├── screen-reader-assistant/    # AccName computation, ARIA/landmark detectors, live announcer
    ├── scanner/                    # axe-core WCAG 2.2 integration + custom checks
    └── accessibility-engine/       # 5-subsystem automatic repair engine + 10 conservative rules
```

## Five Subsystems of `@accessify/accessibility-engine`

1. **Inspector (`DomInspector`)**: Uses `MutationObserver`, debouncing (`180ms`), `requestAnimationFrame` batching, `WeakMap` transient metadata, and `IntersectionObserver` to inspect changed subtrees without repeated full-DOM scans. Explicitly detects and reports cross-origin `<iframe>` and closed Shadow DOM boundaries.
2. **Rule Engine (`RuleRegistry`)**: Standardized typed rule registry executing independently testable rules with per-rule fault isolation.
3. **Repair Planner (`RepairPlanner`)**: Evaluates detections against sensitive-zone guards (code editors, math, canvas, SVG, contenteditable, Accessify UI), user rule toggles, and confidence thresholds (`minConfidence`). Classifies actions as `automatic`, `assisted`, or `manual`.
4. **Repair Executor (`RepairExecutor`) & Property Ownership**: Snapshots exact pre-repair attributes, styles, and classes, stamping an ownership token and applied value fingerprint. On rollback, Accessify checks whether the current DOM property still matches Accessify's applied value—if the website subsequently updated that property, Accessify preserves the website's newer value.
5. **Verification Engine (`VerificationEngine`)**: Verifies every applied repair immediately (e.g., recomputing WCAG contrast ratio or accessible name). Any repair failing verification is automatically rolled back.

## Manifest V3 Service Worker Resilience

`apps/extension/entrypoints/background.ts` holds zero critical mutable state in memory across service worker suspension. Every message and keyboard command reads fresh validated state from `chrome.storage.local` via `SettingsRepository` and broadcasts updates to inspectable HTTP/HTTPS tabs.
