import { type Data, prepare, features } from './features'
import { candidate, activeStrategy, similarity } from './ranking'
import type { Pair } from './match'
import { buildIndex } from './indexes'

// Keep the original ranking policy, but exclude any records already held by another row.
export function optionsIndex(data: Data, rows: Pair[]) {
  const skip = new Uint8Array(data.payments.length).fill(1)
  for (const r of rows) if (r.i == null && r.p != null) skip[r.p] = 0
  const find = buildIndex(data.payments, skip)
  return (row: Pair) => {
    if (row.i == null || row.group || row.reason === 'split' || row.reason === 'splitConflict')
      return []
    const a = data.invoices[row.i],
      left = prepare(a)
    const candidates = find(a)
    if (row.p != null) candidates.add(row.p)
    return Array.from(candidates, (p) => {
      const b = data.payments[p],
        right = prepare(b)
      const x = features(left, right),
        priority = candidate(left, right)
      const lag = right.day - left.day
      return {
        p,
        priority,
        learned: similarity(x, !Number.isFinite(lag), 'dropout'),
        weight: similarity(x, !Number.isFinite(lag), activeStrategy),
        name: x[2],
        ref: !!x[3],
        lag: Number.isFinite(lag) ? lag : undefined,
      }
    })
      .filter((c) => c.priority != null)
      .sort((a, b) => b.priority! - a.priority! || a.p - b.p)
      .slice(0, 3)
  }
}
export function findBundle(_data: Data, rows: Pair[], row: Pair) {
  if (row.i == null || row.p != null || !row.split) return
  const free = new Set(rows.filter((r) => r.i == null).map((r) => r.p))
  if (row.split.every((p) => free.has(p))) return row.split
}
