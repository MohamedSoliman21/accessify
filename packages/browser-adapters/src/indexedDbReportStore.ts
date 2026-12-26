import type { AccessibilityReport } from '@accessify/core';
import type { ReportStoreAdapter } from './types.js';

const DB_NAME = 'accessify_reports_db';
const DB_VERSION = 1;
const STORE_NAME = 'reports';

export class IndexedDBReportStore implements ReportStoreAdapter {
  private fallbackReports: AccessibilityReport[] = [];

  private isSupported(): boolean {
    return typeof indexedDB !== 'undefined';
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  async getAll(): Promise<AccessibilityReport[]> {
    if (!this.isSupported()) {
      return structuredClone(this.fallbackReports);
    }
    try {
      const db = await this.openDb();
      return await new Promise<AccessibilityReport[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = [...(req.result as AccessibilityReport[])].sort((a, b) =>
            b.timestamp.localeCompare(a.timestamp)
          );
          db.close();
          resolve(rows);
        };
        req.onerror = () => {
          db.close();
          reject(req.error ?? new Error('Failed to read reports from IndexedDB'));
        };
      });
    } catch {
      return structuredClone(this.fallbackReports);
    }
  }

  async put(report: AccessibilityReport, maxReports: number): Promise<void> {
    if (!this.isSupported()) {
      this.fallbackReports = [
        structuredClone(report),
        ...this.fallbackReports.filter((r) => r.origin !== report.origin),
      ].slice(0, maxReports);
      return;
    }

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const readReq = store.getAll();
        readReq.onsuccess = () => {
          const existing = [...(readReq.result as AccessibilityReport[])].sort((a, b) =>
            b.timestamp.localeCompare(a.timestamp)
          );
          const kept = [
            structuredClone(report),
            ...existing.filter((r) => r.origin !== report.origin),
          ].slice(0, maxReports);
          store.clear();
          for (const item of kept) {
            store.put(item);
          }
        };
        readReq.onerror = () => {
          reject(readReq.error ?? new Error('Failed to read reports during atomic put'));
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('Failed to write report to IndexedDB'));
        };
      });
    } catch {
      this.fallbackReports = [
        structuredClone(report),
        ...this.fallbackReports.filter((r) => r.origin !== report.origin),
      ].slice(0, maxReports);
    }
  }

  async clear(): Promise<void> {
    this.fallbackReports = [];
    if (!this.isSupported()) return;
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('Failed to clear IndexedDB reports'));
        };
      });
    } catch {
      // Fallback already cleared
    }
  }
}
