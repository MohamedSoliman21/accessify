import type { AccessibilityReport, AccessifySettings, RepairRecord } from '@accessify/core';

const SCANNER_RUNNER_SYMBOL = Symbol.for('accessify.runAccessibilityScan');

export type ScannerRunnerFn = (
  doc: Document,
  settings: AccessifySettings,
  activeRepairs: readonly RepairRecord[]
) => Promise<AccessibilityReport>;

/**
 * Lazily loads the standalone `scanner-runner.js` bundle (containing @accessify/scanner
 * and axe-core) on demand inside the isolated content-script world ONLY when the user
 * runs an accessibility scan. This keeps `content-scripts/content.js` small and avoids
 * loading axe-core on every webpage visit while preserving strict MV3 CSP.
 */
export class ContentScannerBridge {
  private lastReport: AccessibilityReport | null = null;
  private loadingPromise: Promise<ScannerRunnerFn> | null = null;

  constructor(
    private readonly doc: Document,
    private readonly customRunner?: ScannerRunnerFn
  ) {}

  private async resolveRunner(): Promise<ScannerRunnerFn> {
    if (this.customRunner) {
      return this.customRunner;
    }

    const existing = (globalThis as Record<symbol, unknown>)[SCANNER_RUNNER_SYMBOL];
    if (typeof existing === 'function') {
      return existing as ScannerRunnerFn;
    }

    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = (async () => {
      const runtime =
        typeof chrome !== 'undefined' && typeof chrome.runtime?.getURL === 'function'
          ? chrome.runtime
          : (globalThis as { browser?: { runtime?: { getURL?: (p: string) => string } } }).browser
              ?.runtime;

      if (typeof runtime?.getURL !== 'function') {
        throw new TypeError('Scanner runtime is unavailable outside the browser extension context.');
      }

      const scannerUrl = runtime.getURL('scanner-runner.js');
      await import(/* @vite-ignore */ scannerUrl);

      const loaded = (globalThis as Record<symbol, unknown>)[SCANNER_RUNNER_SYMBOL];
      if (typeof loaded !== 'function') {
        throw new TypeError('Accessibility scanner module loaded without registering its runner.');
      }
      return loaded as ScannerRunnerFn;
    })().finally(() => {
      this.loadingPromise = null;
    });

    return this.loadingPromise;
  }

  async runScan(
    settings: AccessifySettings,
    activeRepairs: readonly RepairRecord[]
  ): Promise<AccessibilityReport> {
    const runAccessibilityScan = await this.resolveRunner();
    const report = await runAccessibilityScan(this.doc, settings, activeRepairs);
    this.lastReport = report;
    return report;
  }

  getLastReport(): AccessibilityReport | null {
    return this.lastReport;
  }

  clearReport(): void {
    this.lastReport = null;
  }
}
