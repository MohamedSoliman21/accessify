import { isInspectableUrl, type ExtensionMessage, type MessageResponse } from '@accessify/core';
import { InMemoryStorageAdapter } from './memoryStorage.js';
import type {
  MessagingAdapter,
  StorageAdapter,
  StorageChangeListener,
  TabInfo,
  TabsAdapter,
} from './types.js';

function getChromeApi(): typeof chrome | null {
  if (typeof globalThis !== 'undefined') {
    const globalObj = globalThis as { chrome?: typeof chrome; browser?: typeof chrome };
    if (globalObj.chrome) return globalObj.chrome;
    if (globalObj.browser) return globalObj.browser;
  }
  return null;
}

export class ChromeStorageAdapter implements StorageAdapter {
  async get<T = unknown>(key: string): Promise<T | undefined> {
    const api = getChromeApi();
    if (!api?.storage?.local) return undefined;
    const result = await api.storage.local.get(key);
    return result[key] as T | undefined;
  }

  async set<T = unknown>(key: string, value: T): Promise<void> {
    const api = getChromeApi();
    if (!api?.storage?.local) return;
    await api.storage.local.set({ [key]: value });
  }

  async remove(key: string): Promise<void> {
    const api = getChromeApi();
    if (!api?.storage?.local) return;
    await api.storage.local.remove(key);
  }

  async clear(): Promise<void> {
    const api = getChromeApi();
    if (!api?.storage?.local) return;
    await api.storage.local.clear();
  }

  onChanged(listener: StorageChangeListener): () => void {
    const api = getChromeApi();
    if (!api?.storage?.onChanged) {
      return () => undefined;
    }
    const handler = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ): void => {
      if (areaName !== 'local') return;
      const normalized: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const [k, v] of Object.entries(changes)) {
        normalized[k] = { oldValue: v.oldValue, newValue: v.newValue };
      }
      listener(normalized);
    };
    api.storage.onChanged.addListener(handler);
    return () => {
      api.storage.onChanged.removeListener(handler);
    };
  }
}

export class ChromeTabsAdapter implements TabsAdapter {
  async getActiveTab(): Promise<TabInfo | null> {
    const api = getChromeApi();
    if (!api?.tabs) return null;
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const first = tabs[0];
    if (!first || typeof first.id !== 'number') return null;
    return {
      id: first.id,
      url: first.url,
      title: first.title,
      active: Boolean(first.active),
    };
  }

  async listHttpTabs(): Promise<TabInfo[]> {
    const api = getChromeApi();
    if (!api?.tabs) return [];
    const tabs = await api.tabs.query({});
    return tabs
      .filter(
        (t): t is chrome.tabs.Tab & { id: number; url: string } =>
          typeof t.id === 'number' && typeof t.url === 'string' && isInspectableUrl(t.url)
      )
      .map((t) => ({
        id: t.id,
        url: t.url,
        title: t.title,
        active: Boolean(t.active),
      }));
  }

  async sendMessageToTab<T = unknown>(
    tabId: number,
    message: ExtensionMessage
  ): Promise<MessageResponse<T>> {
    const api = getChromeApi();
    if (!api?.tabs) {
      return { ok: false, error: 'Browser tabs API is unavailable.' };
    }
    try {
      const response = (await api.tabs.sendMessage(tabId, message)) as
        MessageResponse<T> | undefined;
      if (!response) {
        return { ok: false, error: 'No response from content script.' };
      }
      return response;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to reach tab content script.';
      return { ok: false, error: msg };
    }
  }

  async openOptionsPage(section?: string): Promise<void> {
    const api = getChromeApi();
    if (!api?.runtime) return;
    if (section && api.tabs && typeof api.runtime.getURL === 'function') {
      const url = `${api.runtime.getURL('options.html')}#${encodeURIComponent(section)}`;
      await api.tabs.create({ url });
      return;
    }
    if (typeof api.runtime.openOptionsPage === 'function') {
      await api.runtime.openOptionsPage();
    }
  }
}

export class ChromeMessagingAdapter implements MessagingAdapter {
  async sendMessage<T = unknown>(message: ExtensionMessage): Promise<MessageResponse<T>> {
    const api = getChromeApi();
    if (!api?.runtime?.sendMessage) {
      return { ok: false, error: 'Extension runtime messaging API is unavailable.' };
    }
    try {
      const response = (await api.runtime.sendMessage(message)) as MessageResponse<T> | undefined;
      return response ?? { ok: false, error: 'Empty response from extension background worker.' };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Extension message failed.',
      };
    }
  }
}

export function createDefaultStorageAdapter(): StorageAdapter {
  const api = getChromeApi();
  if (api?.storage?.local) {
    return new ChromeStorageAdapter();
  }
  return new InMemoryStorageAdapter();
}

export interface LocalDataDiagnostics {
  bytesInUse: number;
  estimatedBytes: boolean;
  storageKeysCount: number;
  permissions: string[];
  origins: string[];
}

/**
 * Inspects local extension storage usage and currently granted browser permissions
 * strictly on-device for the Privacy Settings transparency inspector (P3-8).
 * Falls back to UTF-8 JSON byte estimation when `getBytesInUse` is unavailable (e.g. Firefox).
 */
export async function getLocalDataDiagnostics(): Promise<LocalDataDiagnostics> {
  const api = getChromeApi();
  let bytesInUse = 0;
  let estimatedBytes = false;
  let storageKeysCount = 0;
  let permissions: string[] = [];
  let origins: string[] = [];

  if (api?.storage?.local) {
    try {
      const allItems = await api.storage.local.get(null);
      storageKeysCount = Object.keys(allItems ?? {}).length;

      if (typeof api.storage.local.getBytesInUse === 'function') {
        bytesInUse = await api.storage.local.getBytesInUse(null);
      } else {
        const serialized = JSON.stringify(allItems ?? {});
        bytesInUse =
          typeof TextEncoder !== 'undefined'
            ? new TextEncoder().encode(serialized).length
            : serialized.length;
        estimatedBytes = true;
      }
    } catch {
      estimatedBytes = true;
    }
  }

  if (api?.permissions && typeof api.permissions.getAll === 'function') {
    try {
      const granted = await api.permissions.getAll();
      permissions = [...(granted.permissions ?? [])];
      origins = [...(granted.origins ?? [])];
    } catch {
      // Permissions API unavailable in non-extension contexts
    }
  }

  return {
    bytesInUse,
    estimatedBytes,
    storageKeysCount,
    permissions,
    origins,
  };
}
