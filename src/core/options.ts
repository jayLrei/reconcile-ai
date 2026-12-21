import { type Data, prepare, features, keyName, keyRef } from './features'
import { candidate, outsideWindow, rank } from './ranking'
import type { Pair } from './match'
import { buildIndex } from './indexes'

// Keep the original ranking policy, but exclude any records already held by another row.
export function optionsIndex(data: Data, rows: Pair[]) {
  const skip = new Uint8Array(data.payments.length).fill(1)
  for (const r of rows) if (r.i == null && r.p != null) skip[r.p] = 0
  const find = buildIndex(data.payments, skip)
  return (row: Pair) => {
    if (row.i == null || row.group) return []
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
        weight: rank(x),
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
export function findBundle(data: Data, rows: Pair[], row: Pair) {
  if (row.i == null || row.p != null) return
  const invoice = data.invoices[row.i]
  const pool: number[] = []
  for (const other of rows) {
    if (other.i != null || other.p == null) continue
    const payment = data.payments[other.p]
    if (
      payment.amount >= invoice.amount ||
      outsideWindow(invoice, payment) ||
      keyName(invoice) !== keyName(payment)
    )
      continue
    if (keyRef(invoice) && keyRef(payment) && keyRef(invoice) !== keyRef(payment)) continue
    pool.push(other.p)
    if (pool.length > 64) return
  }
  let solution: number[] | undefined
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++) {
      if (data.payments[pool[i]].amount + data.payments[pool[j]].amount === invoice.amount) {
        if (solution) return
        solution = [pool[i], pool[j]]
      }
    }
  return solution
}
