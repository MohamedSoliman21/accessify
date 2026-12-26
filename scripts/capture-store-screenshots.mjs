import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXTENSION_PATH = path.join(ROOT, 'apps', 'extension', '.output', 'chrome-mv3');
const GLOBAL_OUT = path.join(ROOT, 'brand', 'store-screenshots', 'global');
const AR_OUT = path.join(ROOT, 'brand', 'store-screenshots', 'localized', 'ar');

const DEMO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Universal Web Accessibility — Field Guide</title>
  <style>
    body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; line-height: 1.7; }
    header { background: #1e293b; border-bottom: 1px solid #334155; padding: 18px 40px; display: flex; justify-content: space-between; align-items: center; }
    header strong { font-size: 18px; color: #f8fafc; }
    nav a { color: #94a3b8; text-decoration: none; margin-left: 24px; font-size: 14px; }
    main { max-width: 760px; margin: 40px auto; padding: 0 32px 80px; }
    h1 { font-size: 34px; line-height: 1.2; color: #f8fafc; margin-bottom: 12px; }
    h2 { font-size: 22px; color: #f1f5f9; margin-top: 32px; }
    p { font-size: 16px; color: #cbd5e1; margin-bottom: 16px; }
    .meta { font-size: 13px; color: #94a3b8; margin-bottom: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 20px 24px; margin: 24px 0; }
    a { color: #38bdf8; }
    .btn { display: inline-block; background: #086c68; color: #fff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; border: none; cursor: pointer; }
    .low-contrast { color: #475569; }
  </style>
</head>
<body>
  <header>
    <strong>Web Standards Journal</strong>
    <nav aria-label="Primary">
      <a href="#typography">Typography</a>
      <a href="#keyboard">Keyboard Navigation</a>
      <a href="#reading">Reading Comfort</a>
    </nav>
  </header>
  <main>
    <h1>Designing Inclusive Interfaces for Every Reader</h1>
    <p class="meta">Published December 2026 · 4 min read · WCAG 2.2 Accessibility</p>
    <p>
      Modern web applications serve diverse readers with different visual, cognitive, motor, and
      assistive-technology needs. Local-first accessibility tools empower individuals to tailor
      contrast, typography, spacing, and keyboard navigation on any website—without waiting for
      site owners to ship updates.
    </p>
    <div class="card">
      <h2 id="typography">Adaptive Typography & Contrast</h2>
      <p class="low-contrast">
        Subtle contrast issues and tight line spacing can make long-form articles fatiguing to read.
        WCAG 2.2 recommends at least 4.5:1 contrast for body text and adjustable spacing.
      </p>
      <button type="button" class="btn" style="padding: 4px 8px; font-size: 12px;">Explore Guidelines</button>
    </div>
    <h2 id="keyboard">Keyboard & Landmark Navigation</h2>
    <p>
      Clear heading hierarchies, visible focus rings, and skip-to-main-content links allow keyboard
      and screen-reader users to jump directly to the content they need without tabbing through
      repetitive navigation menus.
    </p>
    <h2 id="reading">Distraction-Free Reading & Plain Language</h2>
    <p>
      Reading mode strips away clutter while preserving semantic structure, estimated reading time,
      and plain-language explanations for technical terminology such as ARIA, WCAG, and telemetry.
    </p>
  </main>
</body>
</html>`;

function findLocalPlaywrightChromium() {
  const defaultExec = chromium.executablePath();
  if (defaultExec && fs.existsSync(defaultExec)) return defaultExec;
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return undefined;
  const cacheDir = path.join(localAppData, 'ms-playwright');
  if (!fs.existsSync(cacheDir)) return undefined;
  const entries = fs
    .readdirSync(cacheDir)
    .filter((name) => name.startsWith('chromium-'))
    .sort((a, b) => b.localeCompare(a));
  for (const dir of entries) {
    for (const rel of [
      path.join('chrome-win64', 'chrome.exe'),
      path.join('chrome-win', 'chrome.exe'),
      path.join('chrome-linux', 'chrome'),
    ]) {
      const candidate = path.join(cacheDir, dir, rel);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

async function startDemoServer() {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(DEMO_HTML);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function main() {
  fs.mkdirSync(GLOBAL_OUT, { recursive: true });
  fs.mkdirSync(AR_OUT, { recursive: true });

  const demo = await startDemoServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accessify-store-shots-'));
  const executablePath = findLocalPlaywrightChromium();

  const context = await chromium.launchPersistentContext(userDataDir, {
    ...(executablePath ? { executablePath } : { channel: 'chromium' }),
    headless: true,
    viewport: { width: 1280, height: 800 },
    colorScheme: 'dark',
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
    ],
  });

  try {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 15000 });
    const extensionId = new URL(sw.url()).host;

    const shot = async (page, filePath) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: filePath, type: 'jpeg', quality: 94 });
      console.log('Saved:', path.relative(ROOT, filePath));
    };

    // 1. Demo page with expanded Floating Toolbar
    const webPage = await context.newPage();
    await webPage.setViewportSize({ width: 1280, height: 800 });
    await webPage.goto(demo.url, { waitUntil: 'networkidle' });
    await webPage.waitForTimeout(800);
    await webPage.evaluate(() => {
      const host = document.getElementById('accessify-floating-toolbar-host');
      const fab = host?.shadowRoot?.querySelector('button.fab');
      fab?.click();
    });
    await shot(webPage, path.join(GLOBAL_OUT, '01-floating-toolbar.jpg'));

    // 2. Quick-Jump Navigation modal over demo page
    await webPage.evaluate(() => {
      const host = document.getElementById('accessify-floating-toolbar-host');
      const btn = Array.from(host?.shadowRoot?.querySelectorAll('button') ?? []).find((b) =>
        b.textContent?.includes('Quick Jump')
      );
      btn?.click();
    });
    await shot(webPage, path.join(GLOBAL_OUT, '02-quick-jump-navigation.jpg'));
    await webPage.keyboard.press('Escape');
    await webPage.waitForTimeout(200);

    // 3. Distraction-Free Reading Mode
    await webPage.evaluate(() => {
      const host = document.getElementById('accessify-floating-toolbar-host');
      const btn = Array.from(host?.shadowRoot?.querySelectorAll('button') ?? []).find((b) =>
        b.textContent?.includes('Reading Mode')
      );
      btn?.click();
    });
    await shot(webPage, path.join(GLOBAL_OUT, '03-reading-mode.jpg'));
    await webPage.close();

    // 4. Options Dashboard — Visual Accessibility + Live Preview (Dark Mode)
    const optionsPage = await context.newPage();
    await optionsPage.setViewportSize({ width: 1280, height: 800 });
    await optionsPage.goto(`chrome-extension://${extensionId}/options.html#visual`, {
      waitUntil: 'networkidle',
    });
    await optionsPage.evaluate(() => {
      localStorage.setItem('accessify-ui-theme', 'dark');
      document.documentElement.dataset.theme = 'dark';
    });
    await optionsPage.reload({ waitUntil: 'networkidle' });
    await shot(optionsPage, path.join(GLOBAL_OUT, '04-options-visual-live-preview.jpg'));

    // 5. Options Dashboard — Overview (Dark Mode)
    await optionsPage.goto(`chrome-extension://${extensionId}/options.html#overview`, {
      waitUntil: 'networkidle',
    });
    await shot(optionsPage, path.join(GLOBAL_OUT, '05-options-overview.jpg'));

    // Localized (Arabic RTL) Screenshots
    const langSelect = optionsPage.locator('select[aria-label="Language"]');
    await langSelect.selectOption('ar');
    await optionsPage.waitForTimeout(600);
    await shot(optionsPage, path.join(AR_OUT, '01-options-overview-ar.jpg'));

    await optionsPage.goto(`chrome-extension://${extensionId}/options.html#visual`, {
      waitUntil: 'networkidle',
    });
    await optionsPage.waitForTimeout(400);
    await shot(optionsPage, path.join(AR_OUT, '02-options-visual-ar.jpg'));
    await optionsPage.close();

    // Reset locale back to English cleanly
    const cleanupPage = await context.newPage();
    await cleanupPage.goto(`chrome-extension://${extensionId}/options.html#overview`, {
      waitUntil: 'networkidle',
    });
    await cleanupPage.locator('select').first().selectOption('en').catch(() => {});
    await cleanupPage.close();
  } finally {
    await context.close();
    await demo.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
