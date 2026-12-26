import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type BrowserContext } from '@playwright/test';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(currentDir, '../..');
export const EXTENSION_PATH = path.resolve(REPO_ROOT, 'apps/extension/.output/chrome-mv3');
export const FIXTURES_DIR = path.resolve(REPO_ROOT, 'tests/fixtures');

export interface RunningFixtureServer {
  baseUrl: string;
  close: () => Promise<void>;
}

function resolveFixtureFileName(cleanPath: string): string {
  if (cleanPath === '/' || cleanPath === '/inaccessible') {
    return 'inaccessible-page.html';
  }
  if (cleanPath === '/accessible') {
    return 'accessible-page.html';
  }
  return path.basename(cleanPath);
}

export async function startFixtureServer(): Promise<RunningFixtureServer> {
  const server = http.createServer((req, res) => {
    const cleanPath = (req.url ?? '/').split('?')[0] ?? '/';
    const fileName = resolveFixtureFileName(cleanPath);
    const fullPath = path.join(FIXTURES_DIR, fileName);

    if (!fs.existsSync(fullPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(fullPath, 'utf8'));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind local fixture HTTP server');
  }

  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export interface LoadedExtensionSession {
  context: BrowserContext;
  extensionId: string;
  cleanup: () => Promise<void>;
}

function findLocalPlaywrightChromium(): string | undefined {
  const defaultExec = chromium.executablePath();
  if (defaultExec && fs.existsSync(defaultExec)) {
    return defaultExec;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return undefined;
  const cacheDir = path.join(localAppData, 'ms-playwright');
  if (!fs.existsSync(cacheDir)) return undefined;

  const entries = fs
    .readdirSync(cacheDir)
    .filter((name) => name.startsWith('chromium-'))
    .sort((a, b) => a.localeCompare(b))
    .reverse();

  for (const dir of entries) {
    for (const rel of [
      path.join('chrome-win64', 'chrome.exe'),
      path.join('chrome-win', 'chrome.exe'),
      path.join('chrome-linux', 'chrome'),
    ]) {
      const candidate = path.join(cacheDir, dir, rel);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

export async function launchExtensionContext(): Promise<LoadedExtensionSession> {
  if (!fs.existsSync(path.join(EXTENSION_PATH, 'manifest.json'))) {
    throw new Error(
      `Built MV3 extension not found at ${EXTENSION_PATH}. Run "pnpm build:extension" first.`
    );
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accessify-pw-'));
  const executablePath = findLocalPlaywrightChromium();
  const context = await chromium.launchPersistentContext(userDataDir, {
    ...(executablePath ? { executablePath } : { channel: 'chromium' }),
    headless: true,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
    ],
  });

  let [serviceWorker] = context.serviceWorkers();
  if (!serviceWorker) {
    serviceWorker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
  }

  const extensionId = serviceWorker.url().split('/')[2];
  if (!extensionId) {
    throw new Error(`Could not parse extension ID from service worker URL: ${serviceWorker.url()}`);
  }

  return {
    context,
    extensionId,
    cleanup: async () => {
      await context.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    },
  };
}
