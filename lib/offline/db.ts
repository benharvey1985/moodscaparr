import type { OutboxItem } from "./types"

const DB_NAME = "moodscaparr-offline"
const DB_VERSION = 1
const STORE = "outbox"

let dbPromise: Promise<IDBDatabase> | null = null

// Opened lazily so node (tests/SSR) can import this module without touching IndexedDB.
export function openOfflineDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable"))
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "id" })
          store.createIndex("userId", "userId", { unique: false })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error("Failed to open offline database"))
      request.onblocked = () => reject(new Error("Offline database upgrade blocked"))
    })
    void dbPromise.catch(() => {
      dbPromise = null
    })
  }
  return dbPromise
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"))
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
  })
}

export async function enqueueOutbox(item: OutboxItem): Promise<void> {
  if (typeof window === "undefined") return
  const db = await openOfflineDb()
  const tx = db.transaction(STORE, "readwrite")
  tx.objectStore(STORE).put(item)
  await transactionDone(tx)
}

export async function getOutboxItem(id: string): Promise<OutboxItem | undefined> {
  if (typeof window === "undefined") return undefined
  const db = await openOfflineDb()
  const tx = db.transaction(STORE, "readonly")
  return requestToPromise<OutboxItem | undefined>(tx.objectStore(STORE).get(id))
}

export async function listOutbox(userId: string): Promise<OutboxItem[]> {
  if (typeof window === "undefined") return []
  try {
    const db = await openOfflineDb()
    const tx = db.transaction(STORE, "readonly")
    return requestToPromise<OutboxItem[]>(tx.objectStore(STORE).index("userId").getAll(userId))
  } catch {
    // Private mode / blocked upgrade: behave like an empty queue rather than crashing the app.
    return []
  }
}

export async function updateOutboxItem(item: OutboxItem): Promise<void> {
  if (typeof window === "undefined") return
  await enqueueOutbox(item)
}

export async function deleteOutboxItem(id: string): Promise<void> {
  if (typeof window === "undefined") return
  const db = await openOfflineDb()
  const tx = db.transaction(STORE, "readwrite")
  tx.objectStore(STORE).delete(id)
  await transactionDone(tx)
}

export async function deleteOutboxForUser(userId: string): Promise<void> {
  if (typeof window === "undefined") return
  const db = await openOfflineDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite")
    const index = tx.objectStore(STORE).index("userId")
    const request = index.openCursor(userId)
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      cursor.delete()
      cursor.continue()
    }
    request.onerror = () => reject(request.error ?? new Error("IndexedDB cursor failed"))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
  })
}

// Used on authenticated mount: anything not belonging to the current user must go (12-06).
// There is deliberately no global clear, so login cannot wipe the signed-in user's queue.
export async function deleteOutboxExceptUser(userId: string): Promise<void> {
  if (typeof window === "undefined") return
  const db = await openOfflineDb()
  const tx = db.transaction(STORE, "readwrite")
  const store = tx.objectStore(STORE)
  await new Promise<void>((resolve, reject) => {
    const request = store.openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      if ((cursor.value as OutboxItem).userId !== userId) cursor.delete()
      cursor.continue()
    }
    request.onerror = () => reject(request.error ?? new Error("IndexedDB cursor failed"))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
  })
}
