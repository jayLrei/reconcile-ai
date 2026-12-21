import { parseCSV, entries, exportCSV, type Grid } from '../core/files'
import { inspectQueue } from '../core/inspectQueue'
import { withPriority } from '../core/review'
import { forImport } from '../core/match'
import type { Job } from './jobs'
import type { Data } from '../core/features'

const grids: Grid[] = []
async function execute(job: Job) {
  if (job.kind === 'compare') return inspectQueue(job.data, job.rows)
  if (job.kind === 'export') return exportCSV(job.data, job.rows)
  if (job.kind === 'match') {
    const start = performance.now()
    const data: Data = {
      invoices: entries(grids[0], job.maps[0], job.currency, 'I'),
      payments: entries(grids[1], job.maps[1], job.currency, 'P'),
      currency: job.currency,
      demo: false,
      files: [grids[0].name, grids[1].name],
    }
    const rows = withPriority(data, forImport(data, job.autoExact))
    return { data, rows, elapsed: performance.now() - start }
  }
  let g: Grid
  if (job.kind === 'document') g = job.grid
  else {
    if (job.file.size > 25 * 1024 * 1024) throw Error('CSV files must be under 25 MB.')
    const bytes = await job.file.arrayBuffer()
    const text = new TextDecoder().decode(bytes)
    g = parseCSV(
      job.file.name,
      text.includes('\uFFFD') ? new TextDecoder('euc-kr').decode(bytes) : text,
    )
  }
  grids[job.slot] = g
  return { name: g.name, headers: g.headers, first: g.rows[0], count: g.rows.length }
}
self.onmessage = async ({ data: { id, job } }: MessageEvent<{ id: number; job: Job }>) => {
  try {
    self.postMessage({ id, value: await execute(job) })
  } catch (e) {
    self.postMessage({ id, error: (e as Error).message || 'Could not read this file.' })
  }
}
