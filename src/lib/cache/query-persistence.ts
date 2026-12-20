/**
 * Lightweight, zero-dependency, user-scoped IndexedDB persistence helper.
 *
 * Security guarantees:
 * - Every record is keyed by `${userId}::${cacheKey}` so cached workspace data
 *   for one user can never be read by another user on the same browser.
 * - Call `clearPersistedCacheForUser(userId)` or `clearAllPersistedCache()` on
 *   sign-out so private executive data is wiped from browser storage.
 * - Entries expire automatically after `maxAgeMs`.
 * - Gracefully no-ops in SSR or browsers where IndexedDB is unavailable/blocked.
 */

const DB_NAME = "nsue_workspace_cache_v1";
const DB_VERSION = 1;
const STORE_NAME = "entries";

interface PersistedEntry<T = unknown> {
  key: string;
  userId: string;
  savedAt: number;
  maxAgeMs: number;
  data: T;
}

function isBrowserIdbAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openCacheDb(): Promise<IDBDatabase> {
  if (!isBrowserIdbAvailable()) {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("by_user", "userId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error("Failed to open IndexedDB"));
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  return dbPromise;
}

function makeScopedKey(userId: string, cacheKey: string): string {
  return `${userId}::${cacheKey}`;
}

export async function readPersistedEntry<T>(
  userId: string | null | undefined,
  cacheKey: string
): Promise<{ data: T; savedAt: number } | null> {
  if (!userId || !isBrowserIdbAvailable()) return null;
  try {
    const db = await openCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(makeScopedKey(userId, cacheKey));
      req.onsuccess = () => {
        const entry = req.result as PersistedEntry<T> | undefined;
        if (!entry) {
          resolve(null);
          return;
        }
        if (entry.userId !== userId) {
          resolve(null);
          return;
        }
        if (Date.now() - entry.savedAt > entry.maxAgeMs) {
          resolve(null);
          return;
        }
        resolve({ data: entry.data, savedAt: entry.savedAt });
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function writePersistedEntry<T>(
  userId: string | null | undefined,
  cacheKey: string,
  data: T,
  maxAgeMs: number
): Promise<void> {
  if (!userId || !isBrowserIdbAvailable()) return;
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const entry: PersistedEntry<T> = {
        key: makeScopedKey(userId, cacheKey),
        userId,
        savedAt: Date.now(),
        maxAgeMs,
        data,
      };
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Best-effort persistence only
  }
}

export async function deletePersistedEntry(
  userId: string | null | undefined,
  cacheKey: string
): Promise<void> {
  if (!userId || !isBrowserIdbAvailable()) return;
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(makeScopedKey(userId, cacheKey));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Best-effort only
  }
}

export async function clearPersistedCacheForUser(
  userId: string | null | undefined
): Promise<void> {
  if (!userId || !isBrowserIdbAvailable()) return;
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const index = store.index("by_user");
      const req = index.openKeyCursor(IDBKeyRange.only(userId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Best-effort only
  }
}

export async function clearAllPersistedCache(): Promise<void> {
  if (!isBrowserIdbAvailable()) return;
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Best-effort only
  }
}
