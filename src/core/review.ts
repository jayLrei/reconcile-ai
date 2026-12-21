import model from './review-trees.json'
import type { Data } from './features'
import type { Pair } from './match'
import { reviewSignals, type Evidence } from './reviewSignals'

// A ranking margin, never an approval probability. No tree may edit a decision.
export function margin(values: number[]) {
  let value = model.base
  for (const tree of model.trees) {
    let index = 0
    while (tree[index].length > 1) {
      const [feature, cut, right] = tree[index]
      index = values[feature] <= cut ? index + 1 : right
    }
    value += tree[index][0]
  }
  return value
}
export function inspect(s: Evidence) {
  return {
    priority: margin(s.values),
    repeat: s.repeat,
    duplicate: s.duplicate,
    usedRef: s.usedRef,
    median: s.median,
  }
}
export type ReviewHint = ReturnType<typeof inspect>
export function withPriority(data: Data, rows: Pair[]): Pair[] {
  if (!rows.some((r) => r.status === 'Review')) return rows
  const read = reviewSignals(data)
  return rows.map((r) => (r.status === 'Review' ? { ...r, hint: inspect(read(r)) } : r))
}
export function priorityOrder(a: Pair, b: Pair) {
  const x = a.hint?.priority,
    y = b.hint?.priority
  if (x == null || y == null) return Number(y != null) - Number(x != null)
  return y - x || a.i! - b.i!
}
