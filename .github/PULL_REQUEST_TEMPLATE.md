## Summary

<!-- Briefly describe what this pull request changes and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New accessibility feature
- [ ] Security or privacy hardening
- [ ] Performance improvement
- [ ] Documentation or localization update
- [ ] Tests / CI

## Accessibility, Privacy & Security Checklist

- [ ] No telemetry, analytics, external network calls, or browsing history collection introduced.
- [ ] Any website storage normalizes URLs to origin only via `extractOrigin()`.
- [ ] Cross-context messages are validated with Zod (`ExtensionMessageSchema`) and respect MV3 sender privilege boundaries.
- [ ] DOM repairs record original state, respect property ownership on rollback, verify post-repair outcomes, and exclude sensitive zones (`code`, `pre`, math, canvas, SVG, editors, Accessify UI).
- [ ] Extension UI changes are keyboard-accessible, support RTL (`ar`), and pass `@axe-core/playwright` WCAG 2.2 A/AA verification.
- [ ] Automated checks are never represented as official WCAG compliance certification.

## Verification

- [ ] `pnpm -r typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm format:check`
- [ ] `pnpm test`
- [ ] `pnpm build:extension` & `pnpm build:firefox`
- [ ] `pnpm test:e2e`
