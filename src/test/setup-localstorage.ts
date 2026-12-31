/**
 * Lightweight in-memory `Storage` polyfill for test environments where
 * `globalThis.localStorage` is unavailable or incomplete (e.g. Node 26+
 * without `--localstorage-file`).
 */
function createMemoryStorage(): Storage {
  const store = new Map<string, string>();

  return {
    get length(): number {
      return store.size;
    },
    clear(): void {
      store.clear();
    },
    getItem(key: string): string | null {
      const normalizedKey = String(key);
      return store.has(normalizedKey) ? (store.get(normalizedKey) ?? null) : null;
    },
    key(index: number): string | null {
      if (index < 0 || index >= store.size) return null;
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      store.delete(String(key));
    },
    setItem(key: string, value: string): void {
      store.set(String(key), String(value));
    },
  };
}

function hasWorkingStorage(candidate: unknown): candidate is Storage {
  if (!candidate || typeof candidate !== 'object') return false;
  const storage = candidate as Partial<Storage>;
  return (
    typeof storage.getItem === 'function' &&
    typeof storage.setItem === 'function' &&
    typeof storage.removeItem === 'function'
  );
}

let existingStorage: unknown;
try {
  existingStorage = globalThis.localStorage;
} catch {
  existingStorage = undefined;
}

if (!hasWorkingStorage(existingStorage)) {
  Object.defineProperty(globalThis, 'localStorage', {
    value: createMemoryStorage(),
    configurable: true,
    writable: true,
    enumerable: true,
  });
}
