// Lightweight SWR cache (memory + sessionStorage) for recently viewed tabs/filters
export const DEFAULT_TAB_CACHE_TTL_MS = 5 * 60 * 1000;
const STORAGE_PREFIX = "esagip_cache:";

const store = new Map();

function getStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function makeCacheKey(namespace, params = {}) {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v).trim()}`);
  return `${namespace}?${entries.join("&")}`;
}

export function getCached(key, options = {}) {
  const { allowStale = false } = options;
  const now = Date.now();
  let entry = store.get(key);

  if (!entry) {
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_PREFIX + key);
        if (raw) {
          entry = JSON.parse(raw);
          store.set(key, entry);
        }
      } catch {
        // Ignore storage parse/access errors
      }
    }
  }

  if (!entry) return null;
  if (!allowStale && now > entry.expiresAt) {
    store.delete(key);
    const storage = getStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_PREFIX + key);
      } catch {
        // Ignore storage errors
      }
    }
    return null;
  }
  return entry.data;
}

export function setCached(key, data, ttlMs = DEFAULT_TAB_CACHE_TTL_MS) {
  const entry = {
    data,
    expiresAt: Date.now() + ttlMs,
  };
  store.set(key, entry);

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Ignore quota or storage access errors
    }
  }
}

export function invalidateCache(prefix) {
  if (!prefix) {
    clearCache();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
  const storage = getStorage();
  if (storage) {
    try {
      const fullPrefix = STORAGE_PREFIX + prefix;
      for (let i = storage.length - 1; i >= 0; i -= 1) {
        const storageKey = storage.key(i);
        if (storageKey && storageKey.startsWith(fullPrefix)) {
          storage.removeItem(storageKey);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }
}

export function clearCache() {
  store.clear();
  const storage = getStorage();
  if (storage) {
    try {
      for (let i = storage.length - 1; i >= 0; i -= 1) {
        const storageKey = storage.key(i);
        if (storageKey && storageKey.startsWith(STORAGE_PREFIX)) {
          storage.removeItem(storageKey);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }
}
