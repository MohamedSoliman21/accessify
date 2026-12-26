import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script';
import type { AccessibilityReport, AccessifySettings, RepairRecord } from '@accessify/core';
import { AccessibilityScanner } from '@accessify/scanner';

const SCANNER_RUNNER_SYMBOL = Symbol.for('accessify.runAccessibilityScan');

export type ScannerRunnerFn = (
  doc: Document,
  settings: AccessifySettings,
  activeRepairs: readonly RepairRecord[]
) => Promise<AccessibilityReport>;

export default defineUnlistedScript(() => {
  const runner: ScannerRunnerFn = async (doc, settings, activeRepairs) => {
    const scanner = new AccessibilityScanner(doc);
    return scanner.scan({
      settings,
      activeRepairs,
      includeAxe: true,
    });
  };

  (globalThis as Record<symbol, unknown>)[SCANNER_RUNNER_SYMBOL] = runner;
});
