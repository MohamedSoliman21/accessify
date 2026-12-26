import { z } from 'zod';
import {
  AccessibilityReportSchema,
  STORAGE_KEYS,
  extractOrigin,
  type AccessibilityReport,
} from '@accessify/core';
import type { ReportStoreAdapter, StorageAdapter } from '@accessify/browser-adapters';

const ReportsArraySchema = z.array(AccessibilityReportSchema);

export class ReportRepository {
  constructor(
    private readonly storageAdapter: StorageAdapter,
    private readonly indexedDbStore?: ReportStoreAdapter
  ) {}

  async getReports(): Promise<AccessibilityReport[]> {
    if (this.indexedDbStore) {
      const fromIdb = await this.indexedDbStore.getAll();
      if (fromIdb.length > 0) return fromIdb;
    }
    const raw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.reports);
    const parsed = ReportsArraySchema.safeParse(raw);
    if (!parsed.success) return [];
    return parsed.data.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async getLatestReportForOrigin(urlOrOrigin: string): Promise<AccessibilityReport | null> {
    const origin = extractOrigin(urlOrOrigin) ?? urlOrOrigin;
    const reports = await this.getReports();
    return reports.find((report) => report.origin === origin) ?? null;
  }

  async saveReport(report: AccessibilityReport, maxReports = 20): Promise<AccessibilityReport> {
    const normalizedOrigin = extractOrigin(report.origin) ?? 'file://local';
    const validated = AccessibilityReportSchema.parse({
      ...report,
      origin: normalizedOrigin,
    });
    const cap = Math.max(1, Math.min(50, maxReports));

    const existingRaw = await this.storageAdapter.get<unknown>(STORAGE_KEYS.reports);
    const existingParsed = ReportsArraySchema.safeParse(existingRaw);
    const existing = existingParsed.success ? existingParsed.data : [];

    const merged = [
      validated,
      ...existing.filter((item) => item.origin !== validated.origin),
    ].slice(0, cap);

    await this.storageAdapter.set(STORAGE_KEYS.reports, merged);
    if (this.indexedDbStore) {
      await this.indexedDbStore.put(validated, cap);
    }
    return validated;
  }

  async clearReports(): Promise<void> {
    if (this.indexedDbStore) {
      await this.indexedDbStore.clear();
    }
    await this.storageAdapter.remove(STORAGE_KEYS.reports);
  }
}
