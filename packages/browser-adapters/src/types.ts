import type { AccessibilityReport, ExtensionMessage, MessageResponse } from '@accessify/core';

export type StorageChangeMap = Record<string, { oldValue?: unknown; newValue?: unknown }>;
export type StorageChangeListener = (changes: StorageChangeMap) => void;

export interface StorageAdapter {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T = unknown>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
  onChanged(listener: StorageChangeListener): () => void;
}

export interface TabInfo {
  id: number;
  url?: string;
  title?: string;
  active: boolean;
}

export interface TabsAdapter {
  getActiveTab(): Promise<TabInfo | null>;
  listHttpTabs(): Promise<TabInfo[]>;
  sendMessageToTab<T = unknown>(
    tabId: number,
    message: ExtensionMessage
  ): Promise<MessageResponse<T>>;
  openOptionsPage(section?: string): Promise<void>;
}

export interface MessagingAdapter {
  sendMessage<T = unknown>(message: ExtensionMessage): Promise<MessageResponse<T>>;
}

export interface ReportStoreAdapter {
  getAll(): Promise<AccessibilityReport[]>;
  put(report: AccessibilityReport, maxReports: number): Promise<void>;
  clear(): Promise<void>;
}
