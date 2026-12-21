import { keyRef, keyName, prepare, type Data, type Entry } from './features'
import { uniqueRefs, buildIndex } from './indexes'
import { candidate, offer, clearWinner, outsideWindow, type Strategy, type Top } from './ranking'
export { score, signals } from './ranking'
export type Status = 'Matched' | 'Review' | 'Unmatched' | 'Approved'
export type Allocation = { invoices: number[]; payments: number[]; fee: number }
export type Pair = {
  i?: number
  p?: number
  status: Status
  reason?: 'ambiguous' | 'conflict' | 'date'
  group?: Allocation
}
export const identifier = (row: Pair) => (row.i != null ? 'i' + row.i : 'p' + row.p)

export type RunStats = { compared: number; exact: number }
export function reconcile(data: Data, stats?: RunStats, strategy: Strategy = 'model'): Pair[] {
  const { invoices, payments } = data
  const ic = uniqueRefs(invoices),
    pc = uniqueRefs(payments)
  const used = new Uint8Array(payments.length)
  const rows: Pair[] = invoices.map((a, i) => {
    const ref = keyRef(a),
      p = pc.get(ref)
    if (
      ic.get(ref) === i &&
      p != null &&
      p >= 0 &&
      a.amount === payments[p].amount &&
      keyName(a) === keyName(payments[p]) &&
      !outsideWindow(a, payments[p])
    ) {
      used[p] = 1
      if (stats) stats.exact++
      return { i, p, status: 'Matched' }
    }
    return { i, status: 'Unmatched' }
  })
  const search = buildIndex(payments, used)
  const best: (Top | undefined)[] = [],
    other: (Top | undefined)[] = []
  for (let i = 0; i < invoices.length; i++) {
    if (rows[i].status === 'Matched') continue
    const a = invoices[i],
      prepared = prepare(a)
    for (const p of search(a)) {
      const b = payments[p]
      if (stats) stats.compared++
      const value = candidate(prepared, prepare(b), strategy)
      if (value === undefined) {
        if (prepared.code && keyRef(b) === prepared.code)
          rows[i].reason = outsideWindow(a, b) ? 'date' : 'conflict'
        else if (!rows[i].reason && outsideWindow(a, b) && keyName(a) === keyName(b))
          rows[i].reason = 'date'
        continue
      }
      offer(best, i, p, value)
      offer(other, p, i, value)
    }
  }
  // Require both sides to prefer one another. Avoid tie breaks by input order.
  for (let i = 0; i < invoices.length; i++) {
    const top = best[i]
    if (!top) continue
    const p = top.id,
      partner = other[p]
    if (clearWinner(top) && clearWinner(partner) && partner.id === i) {
      rows[i] = { i, p, status: 'Review' }
      used[p] = 1
    } else rows[i].reason = 'ambiguous'
  }
  payments.forEach((_, p) => {
    if (!used[p]) rows.push({ p, status: 'Unmatched', reason: other[p] ? 'ambiguous' : undefined })
  })
  return rows
}
export function updateLink(rows: Pair[], row: Pair, p?: number): Pair[] {
  if (row.group) throw Error('Release the whole group first')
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
  const confirmed = rows.reduce(
    (n, r) =>
      n + (r.status === 'Matched' || r.status === 'Approved' ? (r.group?.invoices.length ?? 1) : 0),
    0,
  )
  const fees = rows.reduce((n, r) => n + (r.group?.fee ?? 0), 0)
  return {
    billed,
    paid,
    fees,
    difference: billed - paid - fees,
    confirmed,
    rate: Math.round((100 * confirmed) / data.invoices.length),
  }
}
