import { keyName, keyRef, prepare, type Data } from './features'
import { candidate } from './ranking'
import type { Pair } from './match'

// Recover either side of a rejected proposal. Leave questionable exceptions to manual review.
export function alternatives(data: Data, rows: Pair[], i: number, p: number) {
  const a = data.invoices[i],
    b = data.payments[p],
    left = prepare(a),
    right = prepare(b)
  const locked = new Set(rows.flatMap((r) => r.split ?? []))
  let available = false
  const list: { i: number; p: number; score: number }[] = []
  for (const row of rows) {
    if (row.status !== 'Unmatched' || row.group || row.split || row.reason === 'splitConflict')
      continue
    if (row.i === i || row.p === p) {
      if (row.i === i) available = true
      continue
    }
    const previous = row.i != null
    const nextI = row.i ?? i,
      nextP = row.p ?? p
    if (locked.has(nextP)) continue
    const x = previous ? data.invoices[nextI] : data.payments[nextP],
      y = previous ? right : left
    if (x.amount !== y.amount && keyName(x) !== y.name && (!y.code || keyRef(x) !== y.code))
      continue
    const score = previous
      ? candidate(prepare(x), right, 'weighted', 0.7)
      : candidate(left, prepare(x), 'weighted', 0.7)
    if (score == null) continue
    list.push({ i: nextI, p: nextP, score })
  }
  if (!available || !rows.some((r) => r.i == null && r.p === p && r.status === 'Unmatched'))
    return []
  return list.sort((a, b) => b.score - a.score || a.i - b.i || a.p - b.p).slice(0, 3)
}
