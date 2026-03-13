const DATABASE_NAME = 'laporpak-local-db';
const DATABASE_VERSION = 2;

const STORE_USERS = 'users';
const STORE_REPORTS = 'reports';
const STORE_COMMENTS = 'comments';
const STORE_SESSIONS = 'sessions';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_USERS)) {
        const usersStore = db.createObjectStore(STORE_USERS, { keyPath: 'id' });
        usersStore.createIndex('email', 'email', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORE_REPORTS)) {
        db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
      } else {
        event.target.transaction.objectStore(STORE_REPORTS).clear();
      }

      if (!db.objectStoreNames.contains(STORE_COMMENTS)) {
        const commentsStore = db.createObjectStore(STORE_COMMENTS, { keyPath: 'id' });
        commentsStore.createIndex('reportId', 'reportId', { unique: false });
      } else {
        event.target.transaction.objectStore(STORE_COMMENTS).clear();
      }

      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'token' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function toPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(storeName, mode, callback) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const objectStore = transaction.objectStore(storeName);

    Promise.resolve(callback(objectStore))
      .then((result) => {
        transaction.oncomplete = () => {
          db.close();
          resolve(result);
        };
        transaction.onerror = () => {
          db.close();
          reject(transaction.error);
        };
      })
      .catch((error) => {
        db.close();
        reject(error);
      });
  });
}

export const DB_STORES = {
  USERS: STORE_USERS,
  REPORTS: STORE_REPORTS,
  COMMENTS: STORE_COMMENTS,
  SESSIONS: STORE_SESSIONS,
};

export async function dbGetByKey(storeName, key) {
  return withStore(storeName, 'readonly', (store) => toPromise(store.get(key)));
}

export async function dbGetAll(storeName) {
  return withStore(storeName, 'readonly', (store) => toPromise(store.getAll()));
}

export async function dbGetByIndex(storeName, indexName, value) {
  return withStore(storeName, 'readonly', (store) => {
    return toPromise(store.index(indexName).get(value));
  });
}

export async function dbGetAllByIndex(storeName, indexName, value) {
  return withStore(storeName, 'readonly', (store) => {
    return toPromise(store.index(indexName).getAll(value));
  });
}

export async function dbPut(storeName, value) {
  return withStore(storeName, 'readwrite', (store) => toPromise(store.put(value)));
}

export async function dbDelete(storeName, key) {
  return withStore(storeName, 'readwrite', (store) => toPromise(store.delete(key)));
}

export async function dbClear(storeName) {
  return withStore(storeName, 'readwrite', (store) => toPromise(store.clear()));
}
