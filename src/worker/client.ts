import InlineWorker from './engine.worker?worker&inline'
import type { Job, Reply } from './jobs'

// Keep imported tables in a dedicated worker, send only a preview for mapping.
export class FileSession {
  private worker = new InlineWorker()
  private id = 0
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (e: Error) => void }
  >()
  constructor() {
    this.worker.onmessage = ({ data }) => {
      const callback = this.pending.get(data.id)
      if (!callback) return
      this.pending.delete(data.id)
      if (data.error) callback.reject(new Error(data.error))
      else callback.resolve(data.value)
    }
    this.worker.onerror = () => this.close()
  }
  run<J extends Job>(job: J) {
    return new Promise<Reply[J['kind']]>((resolve, reject) => {
      const id = ++this.id
      this.pending.set(id, { resolve: (v) => resolve(v as Reply[J['kind']]), reject })
      this.worker.postMessage({ id, job })
    })
  }
  close() {
    this.worker.terminate()
    for (const callback of this.pending.values()) callback.reject(new Error('Processing stopped.'))
    this.pending.clear()
  }
}
