# Accessify Brand Identity & Logo Usage Guidelines

> **Version 2.0 — "Aperture & Obsidian"**  
> Open-source, privacy-first universal web accessibility browser extension.

For the full interactive visual presentation (including Light/Dark theme switching, UI mockups, and misuse plates), open [brand/case-study/index.html](../../brand/case-study/index.html).

---

## 1. Brand Concept & Creative Rationale

Accessify exists to remove digital barriers silently, locally, and respectfully—without tracking users, modifying website backends, or stigmatizing assistive technology.

Traditional accessibility branding leans heavily on clinical medical icons, wheelchair silhouettes, Vitruvian figures, or generic blue-violet SaaS gradients. Accessify's identity replaces those tropes with **architectural clarity and precision optics**:

- **The Core Metaphor — _Universal Access A_**: A refined, geometric human silhouette with outstretched, welcoming arms and a circular clarity/focus apex node that naturally forms the letter **A**—communicating universal accessibility in a single glance without clinical wheelchairs, clunky circle borders, or stick-figure clip art.
- **Design Tone**: Modern, confident, quiet, human-centered, and engineered with Swiss precision.
- **Accessibility by Construction**: Every foreground/background pair is mathematically verified against **WCAG 2.2 AA** (with primary text and core interactive surfaces exceeding **AAA ≥ 7.0:1**), evaluated for **Protanopia, Deuteranopia, and Tritanopia** separation, and built to eliminate color-only communication.

---

## 2. Logo Exploration & Recommended Final Mark

Three distinct geometric directions were explored and tested down to `16×16` pixels and single-ink monochrome:

| Direction                    | Concept                                                                                                             | Strengths                                                                                                        | Verdict                                                       |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| **01. Universal Access A**   | Circular human/clarity apex node, sweeping outstretched arms, and grounded A-frame legs fusing inclusion and **A**. | Instantly communicates accessibility & inclusion while remaining modern, minimal, and crisp at `16×16`px & mono. | **★ Recommended Final Logo**                                  |
| **02. Inclusive A-Arch**     | Bold architectural A-frame cradling a centered human node and embracing arc.                                        | Strong typographic **A** silhouette at display sizes.                                                            | Interior arc compresses slightly below `20×20`px.             |
| **03. Human-First Monogram** | Single-piece geometric T-bar silhouette with circular apex node.                                                    | Ultra-minimal and bold.                                                                                          | Straight horizontal arms feel more rigid than the upward arc. |

---

## 3. Official Logo Asset Inventory

All vector assets use clean, editable SVG paths with zero external font dependencies.

### Vector SVGs (`brand/logo/svg/`)

- **Primary Symbol (Light surfaces)**: `accessify-symbol.svg` (`#0E171A` canopy + `#086C68` threshold)
- **Primary Symbol (Dark surfaces)**: `accessify-symbol-dark.svg` (`#F2F7F6` canopy + `#30DFCF` threshold)
- **Monochrome Symbol**: `accessify-symbol-mono-dark.svg`, `accessify-symbol-mono-light.svg`, `accessify-symbol-brand.svg`
- **Horizontal Lockup (Symbol + Custom Geometric Wordmark)**:
  - `accessify-logo-horizontal-light.svg`
  - `accessify-logo-horizontal-dark.svg`
  - `accessify-logo-horizontal-mono-dark.svg`
  - `accessify-logo-horizontal-mono-light.svg`
- **Standalone Application Icons**: `accessify-app-icon.svg` (Obsidian tile, primary), `accessify-app-icon-light.svg` (Aperture Teal tile)
- **Extension Icon & Adaptive Favicon**: `accessify-extension-icon.svg`, `accessify-favicon.svg`
- **Social Media Avatar**: `accessify-social-avatar.svg`
- **GitHub README Hero Banners**: `accessify-readme-banner-light.svg`, `accessify-readme-banner-dark.svg`

### Raster PNGs, Favicons & Extension Icons

- **Transparent PNGs**: `brand/logo/png/` (`512px`, `1024px`, `1380×320` horizontal lockups)
- **Favicon Package**: `brand/favicons/` (`favicon.svg`, multi-size `favicon.ico` [16/32/48], `favicon-{16,32,48}.png`, `apple-touch-icon.png` [180×180], `android-chrome-{192,512}.png`, `site.webmanifest`)
- **Browser Extension Icons**: `brand/extension-icons/{16,32,48,128}.png` (synced to `apps/extension/public/icon/`), using dedicated heavy optical geometry at `16×16`px so every stroke stays crisp without anti-aliasing blur.

---

## 4. Clear-Space, Minimum Sizes & Usage Rules

- **Measurement Unit (`x`)**: Equal to the perpendicular stroke width of the Open Threshold bar (`9.4u` on the `64u` master viewBox).
- **Minimum Clear Space**: Maintain at least **`1.5x`** of unobstructed breathing room on all four sides of both the standalone symbol and the horizontal lockup.
- **Minimum Sizes**:
  - **Standalone Symbol / Extension Icon**: `16×16 px` digital (use the optical `16.png` / `OPTICAL_16` path below `24px`); `6 mm` height in print.
  - **Horizontal Lockup**: `96 px` width (`22 px` height) digital; `24 mm` width in print.
- **Contrast Floor**: Logo marks must maintain at least **3:1** non-text graphical contrast against their background (primary lockups achieve **6.25:1–18.16:1**).

### Incorrect Usage (Never Do This)

1. **Do not stretch, squash, or distort** proportions—always lock aspect ratio.
2. **Do not fill, bridge, or seal** the diagonal open passage corridor.
3. **Do not rotate, skew, or horizontally flip** the symbol; the passage always opens rightward.
4. **Do not apply** neon gradients, bevels, outer glows, heavy drop shadows, or outline strokes.
5. **Do not place** the two-tone mark on clashing mid-tone or teal-on-teal backgrounds that fail contrast.
6. **Do not re-typeset** the wordmark in substitute fonts or attach generic accessibility clip art.

---

## 5. Accessible Color System ("Aperture & Obsidian")

### Light Theme (`:root`, `[data-theme="light"]`)

| Token Role           | Name              | HEX       | RGB                  | HSL                  | Verified WCAG 2.2 Contrast      |
| :------------------- | :---------------- | :-------- | :------------------- | :------------------- | :------------------------------ |
| **Primary**          | Aperture Teal     | `#086C68` | `rgb(8, 108, 104)`   | `hsl(178, 86%, 23%)` | **6.25:1** on `#FFFFFF` (AA+)   |
| **Primary Hover**    | Deep Aperture     | `#065552` | `rgb(6, 85, 82)`     | `hsl(178, 87%, 18%)` | **8.64:1** on `#FFFFFF` (AAA)   |
| **Primary Soft**     | Mist Teal         | `#E3F6F4` | `rgb(227, 246, 244)` | `hsl(174, 51%, 93%)` | **5.58:1** w/ `#086C68` (AA+)   |
| **Secondary**        | Mineral Petrol    | `#173A4A` | `rgb(23, 58, 74)`    | `hsl(199, 53%, 19%)` | **12.06:1** on `#FFFFFF` (AAA)  |
| **Accent (Text/UI)** | Threshold Amber   | `#9A4F00` | `rgb(154, 79, 0)`    | `hsl(31, 100%, 30%)` | **6.01:1** on `#FFFFFF` (AA+)   |
| **Accent Fill**      | Signal Amber      | `#EC981F` | `rgb(236, 152, 31)`  | `hsl(35, 84%, 52%)`  | **7.85:1** w/ `#0E171A` (AAA)   |
| **Background**       | Mineral Alabaster | `#F6F8F7` | `rgb(246, 248, 247)` | `hsl(150, 12%, 97%)` | Anti-glare reading canvas       |
| **Surface**          | Pure Paper        | `#FFFFFF` | `rgb(255, 255, 255)` | `hsl(0, 0%, 100%)`   | Elevated card surface           |
| **Surface Subtle**   | Mineral Mist      | `#EDF2F0` | `rgb(237, 242, 240)` | `hsl(156, 16%, 94%)` | Inset panels & metric wells     |
| **Text Primary**     | Obsidian Ink      | `#0E171A` | `rgb(14, 23, 26)`    | `hsl(195, 30%, 8%)`  | **18.16:1** on `#FFFFFF` (AAA)  |
| **Text Secondary**   | Slate Mineral     | `#3C5055` | `rgb(60, 80, 85)`    | `hsl(192, 17%, 28%)` | **8.49:1** on `#FFFFFF` (AAA)   |
| **Text Muted**       | Muted Mineral     | `#506469` | `rgb(80, 100, 105)`  | `hsl(192, 14%, 36%)` | **6.23:1** on `#FFFFFF` (AA+)   |
| **Border Subtle**    | Hairline Mist     | `#D6E0DD` | `rgb(214, 224, 221)` | `hsl(162, 14%, 86%)` | Decorative dividers             |
| **Border Strong**    | Control Slate     | `#6F8488` | `rgb(111, 132, 136)` | `hsl(190, 10%, 48%)` | **3.93:1** (SC 1.4.11 UI ≥ 3:1) |
| **Success ✓**        | Forest Emerald    | `#136D3A` | `rgb(19, 109, 58)`   | `hsl(146, 70%, 25%)` | **6.40:1** on `#FFFFFF` (AA+)   |
| **Warning ▲**        | Ochre Amber       | `#8C4D00` | `rgb(140, 77, 0)`    | `hsl(33, 100%, 27%)` | **6.61:1** on `#FFFFFF` (AA+)   |
| **Error ✕**          | Signal Crimson    | `#B81D2C` | `rgb(184, 29, 44)`   | `hsl(354, 73%, 42%)` | **6.46:1** on `#FFFFFF` (AA+)   |
| **Info ⓘ**           | Steel Azure       | `#145899` | `rgb(20, 88, 153)`   | `hsl(209, 77%, 34%)` | **7.27:1** on `#FFFFFF` (AAA)   |

### Dark Theme (`[data-theme="dark"]`, `prefers-color-scheme: dark`)

| Token Role           | Name              | HEX       | RGB                  | HSL                   | Verified WCAG 2.2 Contrast      |
| :------------------- | :---------------- | :-------- | :------------------- | :-------------------- | :------------------------------ |
| **Primary**          | Luminous Teal     | `#30DFCF` | `rgb(48, 223, 207)`  | `hsl(175, 73%, 53%)`  | **10.64:1** on `#12191C` (AAA)  |
| **Primary On-Ink**   | Deep Abyss        | `#051A19` | `rgb(5, 26, 25)`     | `hsl(177, 68%, 6%)`   | **10.76:1** on `#30DFCF` (AAA)  |
| **Secondary**        | Mist Petrol       | `#8CC4DB` | `rgb(140, 196, 219)` | `hsl(197, 52%, 70%)`  | **9.33:1** on `#12191C` (AAA)   |
| **Accent**           | Luminous Amber    | `#F6B847` | `rgb(246, 184, 71)`  | `hsl(39, 91%, 62%)`   | **10.04:1** on `#12191C` (AAA)  |
| **Background**       | Deep Obsidian     | `#0B1012` | `rgb(11, 16, 18)`    | `hsl(197, 24%, 6%)`   | Prevents pure-black halation    |
| **Surface**          | Obsidian Card     | `#12191C` | `rgb(18, 25, 28)`    | `hsl(198, 22%, 9%)`   | Primary panel surface           |
| **Surface Elevated** | Obsidian Floating | `#1F2C31` | `rgb(31, 44, 49)`    | `hsl(197, 23%, 16%)`  | Popovers & floating toolbar     |
| **Text Primary**     | Crisp Alabaster   | `#F2F7F6` | `rgb(242, 247, 246)` | `hsl(168, 24%, 96%)`  | **17.69:1** on `#0B1012` (AAA)  |
| **Text Secondary**   | Cool Mineral      | `#B2C5C3` | `rgb(178, 197, 195)` | `hsl(174, 14%, 74%)`  | **9.87:1** on `#12191C` (AAA)   |
| **Text Muted**       | Muted Mist        | `#89A1A0` | `rgb(137, 161, 160)` | `hsl(178, 11%, 58%)`  | **6.49:1** on `#12191C` (AA+)   |
| **Border Subtle**    | Obsidian Line     | `#223035` | `rgb(34, 48, 53)`    | `hsl(196, 22%, 17%)`  | Structural dividers             |
| **Border Strong**    | Mineral Rim       | `#637E83` | `rgb(99, 126, 131)`  | `hsl(189, 14%, 45%)`  | **4.09:1** (SC 1.4.11 UI ≥ 3:1) |
| **Success ✓**        | Mint Success      | `#42E6A4` | `rgb(66, 230, 164)`  | `hsl(156, 77%, 58%)`  | **11.07:1** on `#12191C` (AAA)  |
| **Warning ▲**        | Gold Warning      | `#F7C244` | `rgb(247, 194, 68)`  | `hsl(42, 92%, 62%)`   | **10.79:1** on `#12191C` (AAA)  |
| **Error ✕**          | Coral Crimson     | `#FF6E7A` | `rgb(255, 110, 122)` | `hsl(355, 100%, 72%)` | **6.57:1** on `#12191C` (AA+)   |
| **Info ⓘ**           | Sky Azure         | `#6EB5FF` | `rgb(110, 181, 255)` | `hsl(211, 100%, 72%)` | **8.22:1** on `#12191C` (AAA)   |

### Accessibility Invariants

- **CVD Safety (Machado 2009 Simulation)**: Primary vs. Accent maintains perceptual distance `ΔE = 46.8–83.2` across Protanopia, Deuteranopia, and Tritanopia.
- **No Color-Only Signifiers (SC 1.4.1)**: Every semantic status must pair color with explicit shape iconography (`✓`, `▲`, `✕`, `ⓘ`) and clear text labels.
- **Dual-Ring Focus Appearance (SC 2.4.11 & 2.4.13)**: Focus indicators always render an inner surface halo (`2px`) plus high-contrast outer ring (`2.5px`) so focus visibility never drops below contrast thresholds on any surface.

---

## 6. Typography System

All recommended typefaces are open-source under the **SIL Open Font License (OFL 1.1)**. In Manifest V3 extension contexts, bundle fonts locally or rely on local system fallbacks—**never make external CDN font requests**, preserving Accessify's zero-telemetry privacy guarantee.

| Role                 | Recommended Font               | Weights            | Settings & Usage                                                                                |
| :------------------- | :----------------------------- | :----------------- | :---------------------------------------------------------------------------------------------- |
| **Brand / Display**  | **Plus Jakarta Sans**          | 700, 800           | Tracking `-0.025em`, line-height `1.1–1.15`. Hero statements, onboarding titles.                |
| **Headings**         | **Plus Jakarta Sans**          | 600, 700           | Tracking `-0.015em`, line-height `1.25`. Dashboard sections, card titles, modals.               |
| **Interface (UI)**   | **Inter**                      | 400, 500, 600, 700 | Enable `'cv05' 1, 'ss01' 1` (tailed lowercase `l`, open digits) and `tabular-nums` for metrics. |
| **Reading Body**     | **Atkinson Hyperlegible Next** | 400, 500, 700      | Line-height `1.6`, max measure `65ch`. Long-form prose, WCAG disclosures, reading mode.         |
| **Monospace / Code** | **JetBrains Mono**             | 400, 500, 600      | Slashed zero, tall x-height. WCAG IDs (`SC 2.5.8`), keyboard shortcuts (`Alt+Shift+A`), tokens. |

---

## 7. Technical Implementation

- **CSS Design Tokens**: Import [`brand/tokens/design-tokens.css`](../../brand/tokens/design-tokens.css) (`--ax-*` variables for Light & Dark themes, dual-ring focus utility `.ax-focus-ring`, reduced-motion & forced-colors rules).
- **Tailwind CSS Theme**: Reference [`brand/tokens/tailwind.theme.ts`](../../brand/tokens/tailwind.theme.ts) (integrated directly into `apps/extension/tailwind.config.ts`).
- **W3C Design Tokens JSON**: [`brand/tokens/tokens.json`](../../brand/tokens/tokens.json).
- **React Component**: Use `<AccessifyMark />` from `apps/extension/components/brand/AccessifyMark.tsx`.
