# Contributing to Accessify

Thank you for helping make the web more accessible and usable for everyone!

## Principles

- **Privacy first**: Never introduce telemetry, analytics, browsing history collection, or unnecessary network calls.
- **Reversible & conservative DOM modifications**: Every automatic accessibility repair must record original state, honor property ownership on rollback, verify its result, and never overwrite later website changes.
- **No fabricated accessibility**: Never guess image alt text from opaque filenames or silently rewrite legal, financial, medical, or transactional page content.
- **Strict TypeScript**: Avoid `any`. Use explicit interfaces and Zod validation at runtime boundaries.
- **Accessible by default**: Every Accessify UI change must pass `eslint-plugin-jsx-a11y`, keyboard-only checks, and `@axe-core/playwright` WCAG 2.2 A/AA verification.

## Development Setup

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

To run the full browser E2E and UI accessibility suite:

```bash
pnpm build:extension
pnpm test:e2e
```

## Adding a New Accessibility Repair Rule

Every new rule in `packages/accessibility-engine/src/rules/` must:

1. Implement the typed `AccessibilityRule` contract from `@accessify/core`.
2. Respect `isInsideSensitiveZone(element)` and avoid modifying code editors, math blocks, canvases, SVGs, or Accessify's own Shadow DOM.
3. Classify risk honestly (`automatic`, `assisted`, or `manual`) with conservative confidence scoring.
4. Provide a `verifyRepair` check so failed repairs roll back automatically.
5. Add all five test cases to `tests/regression/repairRulesMatrix.test.ts`:
   - Positive detection
   - Negative detection
   - Successful repair & verification
   - Rollback & ownership preservation
   - Regression / edge-case safety test

## Pull Request Checklist

- [ ] `pnpm -r typecheck` passes with zero errors
- [ ] `pnpm lint` passes with zero errors
- [ ] `pnpm test` (unit, integration, regression, performance) passes
- [ ] `pnpm build:extension` and `pnpm test:e2e` pass
- [ ] Documentation updated for user-facing or architectural changes
