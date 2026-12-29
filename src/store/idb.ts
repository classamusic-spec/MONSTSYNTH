// Minimal promise wrapper around IndexedDB with an in-memory fallback, so the toy
// still works (without persistence) where storage is blocked (private browsing).

export type StoreName = 'projects' | 'samples' | 'kv';

const DB_NAME = 'monster-synth';
const DB_VERSION = 1;
const STORES: StoreName[] = ['projects', 'samples', 'kv'];

let dbPromise: Promise<IDBDatabase | null> | null = null;
// A full device can still read the previous save after a write fails. Until
// the next successful write, the in-memory change wins for this session.
const memory = new Map<string, unknown>();
const DELETED = Symbol('deleted');
let storageFailed = false;
let readFailed = false;
const subscribers = new Set<() => void>();

export function watchStorage(cb: () => void) {
  subscribers.add(cb);
  return () => { subscribers.delete(cb); };
}

export function storageWarning() {
  if (memory.size) return 'Some changes are only here until you close or reload this page.';
  if (readFailed) return 'Some saved songs or settings could not be read. Check browser storage.';
  return '';
}

function notifyStorage() {
  subscribers.forEach((cb) => cb());
}

/** A partial view of saved songs is unsafe for deleting unreferenced audio. */
export function storageReliable(): boolean {
  return !storageFailed;
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function run<T>(store: StoreName, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        if (!db) return reject(new Error('no-idb'));
        const tx = db.transaction(store, mode);
        const req = op(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result as T);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  ).catch((err) => {
    storageFailed = true;
    if (mode === 'readonly') {
      readFailed = true;
      notifyStorage();
    }
    throw err;
  });
}

const memKey = (store: StoreName, key: string) => `${store}:${key}`;

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const k = memKey(store, key);
  if (memory.has(k)) {
    const value = memory.get(k);
    return value === DELETED ? undefined : (value as T);
  }
  try {
    return await run<T | undefined>(store, 'readonly', (s) => s.get(key));
  } catch {
    return undefined;
  }
}

export async function idbPut(store: StoreName, key: string, value: unknown): Promise<boolean> {
  try {
    await run(store, 'readwrite', (s) => s.put(value, key));
    if (memory.delete(memKey(store, key))) notifyStorage();
    return true;
  } catch {
    memory.set(memKey(store, key), value);
    notifyStorage();
    return false;
  }
}

export async function idbDelete(store: StoreName, key: string, requireCommit = false): Promise<boolean> {
  try {
    await run(store, 'readwrite', (s) => s.delete(key));
    if (memory.delete(memKey(store, key))) notifyStorage();
    return true;
  } catch {
    // Keep a song visible for retry when a parent explicitly requests deletion.
    if (!requireCommit) {
      memory.set(memKey(store, key), DELETED);
      notifyStorage();
    }
    return false;
  }
}

/**
 * Import never falls back to a session-only copy. Add (rather than put) makes
 * collisions fail, and the two stores commit together or roll back together.
 */
export async function addMusic(songs: readonly { id: string }[], voices: ReadonlyMap<string, ArrayBuffer>) {
  const db = await openDb();
  if (!db || songs.some((p) => memory.has(memKey('projects', p.id))) ||
    [...voices.keys()].some((id) => memory.has(memKey('samples', id)))) return false;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['projects', 'samples'], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      try {
        for (const [id, bytes] of voices) tx.objectStore('samples').add(bytes, id);
        for (const song of songs) tx.objectStore('projects').add(song, song.id);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
    return true;
  } catch {
    return false;
  }
}

/** A partial or failed read must never leave recordings behind after a wipe.
 * Clear both stores in one transaction. Keep the current session intact on failure. */
export async function clearMusic(): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['projects', 'samples'], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      try {
        tx.objectStore('projects').clear();
        tx.objectStore('samples').clear();
      } catch (err) {
        tx.abort();
        reject(err);
      }
    });
    for (const key of memory.keys()) {
      if (key.startsWith('projects:') || key.startsWith('samples:')) memory.delete(key);
    }
    notifyStorage();
    return true;
  } catch {
    storageFailed = true;
    return false;
  }
}

export async function idbKeys(store: StoreName): Promise<string[]> {
  const keys = new Set<string>();
  try {
    const saved = await run<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys());
    for (const key of saved) keys.add(String(key));
  } catch {
    // Storage unavailable. The session's songs are still on the shelf.
  }
  const prefix = `${store}:`;
  for (const [k, value] of memory) {
    if (!k.startsWith(prefix)) continue;
    const key = k.slice(prefix.length);
    if (value === DELETED) keys.delete(key);
    else keys.add(key);
  }
  return [...keys];
}

/** Ask the browser not to evict the kids' songs under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
