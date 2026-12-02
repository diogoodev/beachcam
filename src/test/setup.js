import "@testing-library/jest-dom";

// Ensure a clean, working in-memory localStorage for jsdom under Node 26+
if (typeof window !== "undefined") {
  let store = {};
  const storageShim = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length;
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: storageShim,
    writable: true,
    configurable: true,
  });
}
