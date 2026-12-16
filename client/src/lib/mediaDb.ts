const DB_NAME = 'autovault_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredMediaRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  name: string;
  size: number;
  createdAt: number;
}

const objectUrlCache = new Map<string, string>();

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB media store.'));
  });
}

export async function saveMediaFile(id: string, file: Blob, name: string): Promise<void> {
  const db = await openMediaDb();
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredMediaRecord = {
      id,
      blob: file,
      mimeType: file.type || 'application/octet-stream',
      name,
      size: file.size,
      createdAt: Date.now(),
    };
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to store file in IndexedDB.'));
    };
  });
}

export async function getMediaBlob(id: string): Promise<Blob | null> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredMediaRecord | undefined;
      db.close();
      resolve(rec ? rec.blob : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to read file from IndexedDB.'));
    };
  });
}

export async function resolveMediaUrl(url: string): Promise<string> {
  if (!url || !url.startsWith('idb://')) {
    return url;
  }

  const id = url.slice(6);
  const cached = objectUrlCache.get(id);
  if (cached) {
    return cached;
  }

  try {
    const blob = await getMediaBlob(id);
    if (!blob) return '';
    const objectUrl = URL.createObjectURL(blob);
    objectUrlCache.set(id, objectUrl);
    return objectUrl;
  } catch {
    return '';
  }
}

export async function deleteMediaFile(id: string): Promise<void> {
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }

  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete file from IndexedDB.'));
    };
  });
}

export async function clearAllMedia(): Promise<void> {
  for (const objUrl of objectUrlCache.values()) {
    URL.revokeObjectURL(objUrl);
  }
  objectUrlCache.clear();

  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to clear IndexedDB media store.'));
    };
  });
}

export interface MediaStorageStats {
  fileCount: number;
  mediaBytes: number;
  browserUsageBytes?: number;
  browserQuotaBytes?: number;
}

export async function getMediaStorageStats(): Promise<MediaStorageStats> {
  const db = await openMediaDb();
  const counts = await new Promise<{ fileCount: number; mediaBytes: number }>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (req.result || []) as StoredMediaRecord[];
      const mediaBytes = records.reduce((sum, r) => sum + (r.size || r.blob?.size || 0), 0);
      db.close();
      resolve({ fileCount: records.length, mediaBytes });
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Could not read IndexedDB stats.'));
    };
  });

  let browserUsageBytes: number | undefined;
  let browserQuotaBytes: number | undefined;
  if (navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserUsageBytes = est.usage;
      browserQuotaBytes = est.quota;
    } catch {
      // Ignore unsupported estimate
    }
  }

  return {
    ...counts,
    browserUsageBytes,
    browserQuotaBytes,
  };
}
