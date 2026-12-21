import type { Session } from './session'
export type Snapshot = { at: number; session?: Session }
function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('reconcile-ai-v2', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
}
// Save only on an explicit click. Keep one local snapshot without cookies or accounts.
export async function snapshot(mode: 'save' | 'remove' | 'read' | 'check', session?: Session) {
  const db = await connect()
  try {
    return await new Promise<Snapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(
        'workspace',
        mode === 'read' || mode === 'check' ? 'readonly' : 'readwrite',
      )
      const table = tx.objectStore('workspace')
      let item: Snapshot | undefined
      if (mode === 'save' && session) {
        item = { session, at: Date.now() }
        table.put(item, 'file')
        table.put(item.at, 'time')
      } else if (mode === 'remove') table.clear()
      else if (mode === 'check') {
        const r = table.get('time')
        r.onsuccess = () => {
          if (r.result) item = { at: r.result }
        }
      } else {
        const r = table.get('file')
        r.onsuccess = () => {
          item = r.result
        }
      }
      tx.oncomplete = () => resolve(item)
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
