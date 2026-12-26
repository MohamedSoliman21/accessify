# Privacy by Design — Accessify

Accessify is built from the ground up as a **local-first, privacy-respecting** browser extension.

## Core Guarantees

- **No backend required**: All detection, visual styling, reading mode, terminology glossary lookups, automatic repairs, and axe-core scanning run 100% locally inside your browser.
- **No user accounts or subscriptions**: Zero sign-in walls or identity tracking.
- **No analytics or telemetry by default**: Accessify makes zero background HTTP requests.
- **No browsing history collection**: Website preferences store strictly normalized **origins** (`https://example.com`) via `extractOrigin()`. Paths, query strings, authentication tokens, and hash fragments are stripped before validation and storage.
- **No form or page content collection**: Temporary DOM repair snapshots live strictly in in-memory `Map`/`WeakMap` structures and are discarded when a tab closes or reloads.
- **Offline core functionality**: Every core accessibility feature works completely offline.

## Permissions Justification

| Permission                                                               | Why Accessify Needs It                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                                                | Persists your accessibility preferences, custom profiles, origin exceptions, and optional local scan summaries in `chrome.storage.local`.                                                                                                    |
| `activeTab`                                                              | Allows the popup and keyboard shortcuts to communicate with the tab you actively interact with.                                                                                                                                              |
| Content script match patterns (`http://*/*`, `https://*/*`, `file:///*`) | Applies your chosen accessibility settings and safe repairs automatically as you browse without requiring manual re-activation on every page load (`file:///*` only runs if explicitly permitted by the user in browser extension settings). |

Permissions Accessify **never** requests: `scripting`, `tabs`, `history`, `cookies`, `downloads`, `bookmarks`, `geolocation`, `clipboardRead`, `webRequest`.

## Future Optional AI Integrations

The current release contains **zero external AI API calls**. Any future optional AI feature (such as opt-in image description assistance) must remain strictly disabled by default, require explicit user opt-in, disclose what data would leave the device, and never block offline accessibility features.
