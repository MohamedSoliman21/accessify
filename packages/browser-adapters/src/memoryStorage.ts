import type { StorageAdapter, StorageChangeListener } from './types.js';

export class InMemoryStorageAdapter implements StorageAdapter {
  private readonly store = new Map<string, unknown>();
  private readonly listeners = new Set<StorageChangeListener>();

  async get<T = unknown>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (structuredClone(val) as T);
  }

  async set<T = unknown>(key: string, value: T): Promise<void> {
    const oldValue = this.store.get(key);
    const cloned = structuredClone(value);
    this.store.set(key, cloned);
    this.notify({ [key]: { oldValue, newValue: structuredClone(cloned) } });
  }

  async remove(key: string): Promise<void> {
    if (!this.store.has(key)) return;
    const oldValue = this.store.get(key);
    this.store.delete(key);
    this.notify({ [key]: { oldValue, newValue: undefined } });
  }

  async clear(): Promise<void> {
    const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
    for (const [k, v] of this.store.entries()) {
      changes[k] = { oldValue: v, newValue: undefined };
    }
    this.store.clear();
    if (Object.keys(changes).length > 0) {
      this.notify(changes);
    }
  }

  onChanged(listener: StorageChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(changes: Record<string, { oldValue?: unknown; newValue?: unknown }>): void {
    for (const listener of this.listeners) {
      listener(changes);
    }
  }
}
