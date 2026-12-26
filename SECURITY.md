# Security Policy — Accessify

## Security Architecture

Accessify is designed with defense-in-depth aligned with Manifest V3 security requirements:

- **Strict TypeScript, Runtime Schema Validation & Privilege Boundaries**: Every message crossing extension contexts (popup, options, onboarding, background service worker, content scripts) is validated with Zod (`ExtensionMessageSchema`) and checked against MV3 sender privilege boundaries (`apps/extension/lib/backgroundSecurity.ts`). Content scripts cannot overwrite global/privacy settings, target other tabs, or spoof cross-origin preferences/reports.
- **Zero Dynamic Code Execution**: No `eval`, `new Function`, or remote executable code. Extension pages enforce `script-src 'self'; object-src 'self'` CSP.
- **Safe DOM Manipulation**: Content scripts and overlays use `document.createElement` and `textContent` rather than unsafe `innerHTML` for untrusted page strings.
- **UI Isolation**: Injected floating controls, reading mode, and reading guides run inside Shadow DOM (`data-accessify-root`) to shield extension UI from host website CSS/DOM interference.
- **Least-Privilege Permissions**: Requests only `storage` and `activeTab`. Never requests `scripting`, `tabs`, `history`, `cookies`, `downloads`, `clipboardRead`, or broad tracking permissions.
- **Origin-Only Persistence**: Website preferences strip paths, query parameters, and fragments via `extractOrigin()`. Form inputs and sensitive page text are never persisted to storage.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x`   | Yes       |

## Reporting a Vulnerability (Responsible Disclosure)

If you discover a security vulnerability in Accessify (for example, XSS in extension pages, privilege escalation via content-script messaging, or unintended data leakage):

1. **Do not** open a public GitHub issue containing exploit details.
2. Report privately via GitHub Security Advisories ("Report a vulnerability" in the repository's **Security** tab) or contact the maintainers directly through the security contact listed in the repository metadata.
3. Include:
   - Affected Accessify version and browser version
   - Clear reproduction steps or minimal HTML test case
   - Potential impact assessment
4. We aim to acknowledge reports within 72 hours, provide a remediation plan within 7 days, and publish a coordinated fix and advisory once verified.
