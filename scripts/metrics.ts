import { deepStrictEqual, strictEqual } from 'node:assert'
import type { Data } from '../src/core/features'
import { reconcile } from '../src/core/match'
import type { Strategy } from '../src/core/ranking'

export type Counts = {
  tp: number
  fp: number
  fn: number
  tn: number
  auto: number
  badAuto: number
  n: number
}
const zero = (): Counts => ({ tp: 0, fp: 0, fn: 0, tn: 0, auto: 0, badAuto: 0, n: 0 })
function predictions(d: Data, m: Strategy, minScore?: number) {
  return reconcile(d, undefined, m, minScore)
    .filter((x) => x.i != null)
    .map((row) => ({
      id: row.p == null ? null : d.payments[row.p].id,
      auto: row.status === 'Matched',
    }))
}
export function measure(d: Data, truth: (string | null)[], m: Strategy, minScore?: number) {
  const rows = predictions(d, m, minScore)
  strictEqual(rows.length, truth.length)
  deepStrictEqual(rows, predictions({ ...d, payments: [...d.payments].reverse() }, m, minScore))
  const c = zero()
  for (const [i, r] of rows.entries()) {
    c.n++
    if (r.auto) c.auto++
    if (r.id === truth[i]) {
      if (r.id == null) c.tn++
      else c.tp++
    } else {
      if (r.id != null) c.fp++
      if (truth[i] != null) c.fn++
      if (r.auto) c.badAuto++
    }
  }
  return c
}
export function stats(rows: Counts[]) {
  const c = zero()
  for (const r of rows) for (const k of Object.keys(c) as (keyof Counts)[]) c[k] += r[k]
  return {
    ...c,
    precision: c.tp / Math.max(1, c.tp + c.fp),
    recall: c.tp / Math.max(1, c.tp + c.fn),
    f1: (2 * c.tp) / Math.max(1, 2 * c.tp + c.fp + c.fn),
    coverage: (c.tp + c.fp) / c.n,
  }
}
