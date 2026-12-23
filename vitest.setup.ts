// jsdom does not expose `localStorage` as an own window key, so vitest's
// populateGlobal leaves Node's experimental (unavailable) global in place.
// Provide a spec-shaped Storage polyfill when it is missing.
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();

  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(String(key)) ?? null,
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => void store.delete(String(key)),
    setItem: (key: string, value: string) =>
      void store.set(String(key), String(value)),
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
}
