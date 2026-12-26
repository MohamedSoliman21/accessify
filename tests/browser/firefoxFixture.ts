import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firefox } from '@playwright/test';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(currentDir, '../..');
export const FIREFOX_EXTENSION_PATH = path.resolve(REPO_ROOT, 'apps/extension/.output/firefox-mv3');
export const FIREFOX_ADDON_ID = 'accessify@accessify.org';

export interface LoadedFirefoxExtensionSession {
  addonId: string;
  extensionUuid: string;
  backgroundScriptStatus: string;
  warnings: string[];
  listTabs: () => Promise<Array<{ url?: string; title?: string }>>;
  evaluateInBackground: (expression: string) => Promise<unknown>;
  cleanup: () => Promise<void>;
}

function findLocalPlaywrightFirefox(): string | undefined {
  const defaultExec = firefox.executablePath();
  if (defaultExec && fs.existsSync(defaultExec)) {
    return defaultExec;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const cacheDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(cacheDir)) {
      const entries = fs
        .readdirSync(cacheDir)
        .filter((name) => name.startsWith('firefox-'))
        .sort((a, b) => a.localeCompare(b))
        .reverse();

      for (const dir of entries) {
        for (const rel of [path.join('firefox', 'firefox.exe'), path.join('firefox', 'firefox')]) {
          const candidate = path.join(cacheDir, dir, rel);
          if (fs.existsSync(candidate)) {
            return candidate;
          }
        }
      }
    }
  }

  return undefined;
}

async function allocateFreeLoopbackPort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Could not allocate free local port for Firefox RDP')));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

class FirefoxRdpClient {
  private buffer = Buffer.alloc(0);
  private readonly waiters: Array<(msg: Record<string, unknown>) => void> = [];
  private readonly queued: Array<Record<string, unknown>> = [];

  constructor(private readonly socket: net.Socket) {
    socket.on('data', (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.drainBuffer();
    });
  }

  private drainBuffer(): void {
    while (true) {
      const colonIdx = this.buffer.indexOf(0x3a); // ':'
      if (colonIdx === -1) return;
      const lenStr = this.buffer.subarray(0, colonIdx).toString('ascii');
      const byteLen = Number.parseInt(lenStr, 10);
      if (Number.isNaN(byteLen) || byteLen < 0) return;

      const totalLen = colonIdx + 1 + byteLen;
      if (this.buffer.length < totalLen) return;

      const jsonStr = this.buffer.subarray(colonIdx + 1, totalLen).toString('utf8');
      this.buffer = this.buffer.subarray(totalLen);

      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      const waiter = this.waiters.shift();
      if (waiter) {
        waiter(parsed);
      } else {
        this.queued.push(parsed);
      }
    }
  }

  send(payload: Record<string, unknown>): void {
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const frame = Buffer.concat([Buffer.from(`${body.length}:`, 'ascii'), body]);
    this.socket.write(frame);
  }

  nextPacket(timeoutMs = 12_000): Promise<Record<string, unknown>> {
    const queued = this.queued.shift();
    if (queued) return Promise.resolve(queued);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.indexOf(onMessage);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error('Timed out waiting for Firefox RDP response.'));
      }, timeoutMs);

      const onMessage = (msg: Record<string, unknown>) => {
        clearTimeout(timer);
        resolve(msg);
      };
      this.waiters.push(onMessage);
    });
  }

  async request(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    this.send(payload);
    const targetFrom = typeof payload.to === 'string' ? payload.to : '';
    const skipped: Array<Record<string, unknown>> = [];

    for (let i = 0; i < 40; i += 1) {
      const packet = await this.nextPacket();
      if ((!targetFrom || packet.from === targetFrom) && !packet.type) {
        this.queued.unshift(...skipped);
        return packet;
      }
      skipped.push(packet);
    }

    this.queued.unshift(...skipped);
    throw new Error(`No matching Firefox RDP reply for actor "${targetFrom}".`);
  }

  async waitForEvent(
    predicate: (packet: Record<string, unknown>) => boolean,
    timeoutMs = 10_000
  ): Promise<Record<string, unknown>> {
    const deadline = Date.now() + timeoutMs;
    const skipped: Array<Record<string, unknown>> = [];

    while (Date.now() < deadline) {
      const remaining = Math.max(200, deadline - Date.now());
      const packet = await this.nextPacket(remaining);
      if (predicate(packet)) {
        this.queued.unshift(...skipped);
        return packet;
      }
      skipped.push(packet);
    }

    this.queued.unshift(...skipped);
    throw new Error('Timed out waiting for Firefox RDP event.');
  }

  close(): void {
    this.socket.destroy();
  }
}

async function connectFirefoxRdp(port: number, retries = 50): Promise<FirefoxRdpClient> {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const socket = await new Promise<net.Socket>((resolve, reject) => {
        const s = net.createConnection({ host: '127.0.0.1', port });
        s.once('connect', () => resolve(s));
        s.once('error', reject);
      });
      const client = new FirefoxRdpClient(socket);
      await client.nextPacket(); // root greeting
      return client;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error(`Failed to connect to Firefox Remote Debugging Protocol on 127.0.0.1:${port}`);
}

function terminateProcess(proc: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (proc.exitCode !== null || proc.killed) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      try {
        proc.kill('SIGKILL');
      } catch {
        // Already exited
      }
      resolve();
    }, 3000);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    proc.kill();
  });
}

export async function launchFirefoxExtensionContext(): Promise<LoadedFirefoxExtensionSession> {
  if (!fs.existsSync(path.join(FIREFOX_EXTENSION_PATH, 'manifest.json'))) {
    throw new Error(
      `Built Firefox MV3 extension not found at ${FIREFOX_EXTENSION_PATH}. Run "pnpm build:firefox" first.`
    );
  }

  const executablePath = findLocalPlaywrightFirefox();
  if (!executablePath) {
    throw new Error('Playwright Firefox executable not found locally.');
  }

  const rdpPort = await allocateFreeLoopbackPort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accessify-pw-ff-'));
  fs.writeFileSync(
    path.join(userDataDir, 'user.js'),
    [
      'user_pref("devtools.debugger.remote-enabled", true);',
      'user_pref("devtools.debugger.prompt-connection", false);',
      'user_pref("devtools.chrome.enabled", true);',
      'user_pref("xpinstall.signatures.required", false);',
      'user_pref("browser.shell.checkDefaultBrowser", false);',
    ].join('\n'),
    'utf8'
  );

  const proc = spawn(
    executablePath,
    [
      '-no-remote',
      '-headless',
      '-profile',
      userDataDir,
      '-start-debugger-server',
      String(rdpPort),
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let client: FirefoxRdpClient | null = null;
  try {
    client = await connectFirefoxRdp(rdpPort);
    const rootRes = await client.request({ to: 'root', type: 'getRoot' });
    const addonsActor = rootRes.addonsActor;
    if (typeof addonsActor !== 'string' || !addonsActor) {
      throw new Error(`Firefox RDP getRoot did not return addonsActor: ${JSON.stringify(rootRes)}`);
    }

    const installRes = await client.request({
      to: addonsActor,
      type: 'installTemporaryAddon',
      addonPath: FIREFOX_EXTENSION_PATH,
    });
    if (installRes.error) {
      throw new Error(`Firefox installTemporaryAddon failed: ${JSON.stringify(installRes)}`);
    }

    const listRes = await client.request({ to: 'root', type: 'listAddons' });
    const addons = (listRes.addons ?? []) as Array<{
      id?: string;
      actor?: string;
      manifestURL?: string;
      backgroundScriptStatus?: string;
      warnings?: string[];
    }>;
    const installed = addons.find((a) => a.id === FIREFOX_ADDON_ID);
    if (!installed?.actor || !installed.manifestURL) {
      throw new Error(
        `Installed Firefox add-on not found via listAddons: ${JSON.stringify(addons)}`
      );
    }

    const uuidMatch = /^moz-extension:\/\/([^/]+)\//.exec(installed.manifestURL);
    const extensionUuid = uuidMatch?.[1] ?? '';

    const watcherRes = await client.request({
      to: installed.actor,
      type: 'getWatcher',
      isServerTargetSwitchingEnabled: true,
    });
    const watcherActor = watcherRes.actor;
    if (typeof watcherActor !== 'string' || !watcherActor) {
      throw new Error(`Firefox WebExtension watcher unavailable: ${JSON.stringify(watcherRes)}`);
    }

    client.send({ to: watcherActor, type: 'watchTargets', targetType: 'frame' });
    const targetEvent = await client.waitForEvent((pkt) => {
      if (pkt.type !== 'target-available-form') return false;
      const target = pkt.target as { consoleActor?: unknown; url?: unknown } | undefined;
      return (
        typeof target?.consoleActor === 'string' &&
        typeof target?.url === 'string' &&
        target.url.startsWith(`moz-extension://${extensionUuid}/`)
      );
    });
    const consoleActor = (targetEvent.target as { consoleActor: string }).consoleActor;

    const rdp = client;
    return {
      addonId: installed.id ?? FIREFOX_ADDON_ID,
      extensionUuid,
      backgroundScriptStatus: installed.backgroundScriptStatus ?? 'UNKNOWN',
      warnings: installed.warnings ?? [],
      listTabs: async () => {
        const res = await rdp.request({ to: 'root', type: 'listTabs' });
        return ((res.tabs as Array<{ url?: string; title?: string }>) ?? []).map((t) => ({
          url: t.url,
          title: t.title,
        }));
      },
      evaluateInBackground: async (expression: string) => {
        const evalOnce = async (code: string): Promise<unknown> => {
          rdp.send({
            to: consoleActor,
            type: 'evaluateJSAsync',
            text: code,
          });
          const evalPkt = await rdp.waitForEvent(
            (pkt) => pkt.from === consoleActor && pkt.type === 'evaluationResult'
          );
          if (evalPkt.hasException) {
            throw new Error(
              `Firefox MV3 background evaluation threw exception: ${JSON.stringify(evalPkt.exceptionMessage ?? evalPkt.exception)}`
            );
          }
          return evalPkt.result;
        };

        const slot = `__accessifyFfEval_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        await evalOnce(
          `(async () => { try { const v = await (${expression}); globalThis[${JSON.stringify(slot)}] = JSON.stringify({ ok: true, value: v }); } catch (e) { globalThis[${JSON.stringify(slot)}] = JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }); } })()`
        );

        const deadline = Date.now() + 10_000;
        while (Date.now() < deadline) {
          const raw = await evalOnce(
            `(() => { const v = globalThis[${JSON.stringify(slot)}]; if (v !== undefined) { delete globalThis[${JSON.stringify(slot)}]; return v; } return "__PENDING__"; })()`
          );
          if (typeof raw === 'string' && raw !== '__PENDING__') {
            const parsed = JSON.parse(raw) as { ok: boolean; value?: unknown; error?: string };
            if (!parsed.ok) {
              throw new Error(`Firefox MV3 background async error: ${parsed.error ?? 'unknown'}`);
            }
            return parsed.value;
          }
          await new Promise((r) => setTimeout(r, 40));
        }

        throw new Error('Timed out waiting for async evaluation inside Firefox MV3 background.');
      },
      cleanup: async () => {
        rdp.close();
        await terminateProcess(proc);
        // Brief delay on Windows so Firefox releases profile file locks before cleanup
        await new Promise((r) => setTimeout(r, 300));
        try {
          fs.rmSync(userDataDir, { recursive: true, force: true });
        } catch {
          // Ignore transient Windows profile lock on temp dir
        }
      },
    };
  } catch (error) {
    client?.close();
    await terminateProcess(proc);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}
