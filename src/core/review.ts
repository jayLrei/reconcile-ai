import model from './review-trees.json'
import { linear, sequenceFeatures, supportsSequence } from './sequence'
import sequence from './sequence-weights.json'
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
export function priorityReader(data: Data) {
  const temporal = supportsSequence(data) ? sequenceFeatures(data) : undefined
  return (s: Evidence, i: number, p: number) => {
    const previous = margin(s.values)
    const seq = temporal?.(i, p, s, previous)
    return {
      priority: seq ? linear(seq.x, sequence.weights) : previous,
      previous: seq ? previous : undefined,
      shifted: seq?.shifted,
      repeat: s.repeat,
      duplicate: s.duplicate,
      usedRef: s.usedRef,
      median: s.median,
    }
  }
}
export type ReviewHint = ReturnType<ReturnType<typeof priorityReader>>
export function withPriority(data: Data, rows: Pair[]): Pair[] {
  if (!rows.some((r) => r.status === 'Review')) return rows
  const read = reviewSignals(data),
    rank = priorityReader(data)
  return rows.map((r) => (r.status === 'Review' ? { ...r, hint: rank(read(r), r.i!, r.p!) } : r))
}
export function priorityOrder(a: Pair, b: Pair) {
  const x = a.hint?.priority,
    y = b.hint?.priority
  if (x == null || y == null) return Number(y != null) - Number(x != null)
  return y - x || a.i! - b.i!
}
