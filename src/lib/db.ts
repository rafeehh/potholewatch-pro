import type { Complaint } from './types';

/**
 * Complaint rows live in IndexedDB, not localStorage: photos are stored inline as
 * data URLs and localStorage's ~5 MB quota would fill after a handful of reports.
 */
const DB_NAME = 'potholewatch-register';
const STORE = 'complaints';
const VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser cannot store complaints (IndexedDB is unavailable).'));
      return;
    }
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the local register.'));
  });
  return dbPromise;
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local register write failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Local register transaction aborted.'));
  });
}

export async function readAll(): Promise<Complaint[]> {
  return withStore<Complaint[]>('readonly', (store) => store.getAll());
}

export async function putOne(row: Complaint): Promise<void> {
  await withStore('readwrite', (store) => store.put(row));
}

export async function putMany(rows: Complaint[]): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    for (const row of rows) store.put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save complaints.'));
    tx.onabort = () => reject(tx.error ?? new Error('Could not save complaints.'));
  });
}

export async function removeOne(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id));
}

export async function clearAll(): Promise<void> {
  await withStore('readwrite', (store) => store.clear());
}
