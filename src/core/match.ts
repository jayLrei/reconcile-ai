import { features, logistic, prepare, type Data, type Entry } from './features'
import model from './weights.json'
export type Status = 'Matched' | 'Review' | 'Unmatched' | 'Approved'
export type Pair = { i?: number; p?: number; status: Status }
export const identifier = (row: Pair) => (row.i != null ? 'i' + row.i : 'p' + row.p)
export const signals = (a: Entry, b: Entry) => features(prepare(a), prepare(b))
export function score(a: Entry, b: Entry) {
  return logistic(model.weights, signals(a, b))
}
function counts(keys: string[]) {
  const result = new Map<string, number>()
  for (const k of keys) result.set(k, (result.get(k) || 0) + 1)
  return result
}
// Conservative one-to-one allocation. A high score by itself never confirms a pair.
export function reconcile(data: Data): Pair[] {
  const invoices = data.invoices.map(prepare),
    payments = data.payments.map(prepare)
  const ic = counts(invoices.map((a) => a.code)),
    pc = counts(payments.map((a) => a.code))
  const taken = new Set<number>()
  const rows: Pair[] = invoices.map((_, i) => ({ i, status: 'Unmatched' }))
  const candidates: { i: number; p: number; rank: number }[] = []
  for (const [i, a] of invoices.entries()) {
    const best = [] as { i: number; p: number; rank: number }[]
    for (const [p, b] of payments.entries()) {
      const x = features(a, b)
      if (x[3] && x[1] && x[5] && ic.get(a.code) === 1 && pc.get(b.code) === 1) {
        rows[i] = { i, p, status: 'Matched' }
        taken.add(p)
        break
      }
      // Avoid linking unrelated customers on price alone.
      const rank = logistic(model.weights, x)
      if (x[3] || (x[2] >= 0.48 && rank >= 0.5)) best.push({ i, p, rank: rank + (x[3] ? 1 : 0) })
    }
    if (rows[i].p == null) candidates.push(...best.sort((a, b) => b.rank - a.rank).slice(0, 8))
  }
  for (const { i, p } of candidates.sort((a, b) => b.rank - a.rank)) {
    if (rows[i].p != null || taken.has(p)) continue
    rows[i] = { i, p, status: 'Review' }
    taken.add(p)
  }
  for (let p = 0; p < payments.length; p++) if (!taken.has(p)) rows.push({ p, status: 'Unmatched' })
  return rows
}
export function updateLink(rows: Pair[], row: Pair, p?: number): Pair[] {
  if (row.i == null) throw Error('Select an invoice')
  if (p != null && p !== row.p && !rows.some((x) => x.i == null && x.p === p))
    throw Error('Payment is unavailable')
  const next = rows
    .filter((x) => x.i != null || x.p !== p)
    .map((x) =>
      x.i === row.i
        ? { i: row.i, p, status: p == null ? ('Unmatched' as const) : ('Approved' as const) }
        : x,
    )
  if (row.p != null && p !== row.p) next.push({ p: row.p, status: 'Unmatched' })
  return next
}
export const sum = (items: Entry[]) => items.reduce((n, t) => n + t.amount, 0)
export function totals(data: Data, rows: Pair[]) {
  const billed = sum(data.invoices),
    paid = sum(data.payments)
  const confirmed = rows.filter((x) => x.status === 'Matched' || x.status === 'Approved').length
  return {
    billed,
    paid,
    difference: billed - paid,
    confirmed,
    rate: Math.round((100 * confirmed) / data.invoices.length),
  }
}
