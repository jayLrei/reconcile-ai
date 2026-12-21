import type { Data } from './features'
import type { Pair } from './match'
import { risk } from './orders'
import { reviewSignals } from './reviewSignals'
import { priorityReader } from './review'
import { sequenceFeatures, supportsSequence } from './sequence'
export function inspectQueue(data: Data, rows: Pair[]) {
  const read = reviewSignals(data),
    rank = priorityReader(data)
  // Short dated lists may compare the standalone rule while retaining v6 AI.
  const ruleOnly =
    !supportsSequence(data) && supportsSequence(data, true) ? sequenceFeatures(data) : undefined
  return rows.flatMap((r) => {
    if (r.status !== 'Review' || r.i == null || r.p == null || r.group) return []
    const info = read(r),
      hint = rank(info, r.i, r.p)
    const shifted = hint.shifted ?? ruleOnly?.(r.i, r.p, info, hint.priority).shifted
    return [
      {
        i: r.i,
        p: r.p,
        amount: data.invoices[r.i].amount,
        scores: {
          ...risk(info),
          ai: hint.priority,
          previous: hint.previous ?? hint.priority,
          chronology: Number(shifted || !!info.difference),
        },
        shifted,
        sequenceAI: hint.previous != null,
      },
    ]
  })
}
export type Ranked = ReturnType<typeof inspectQueue>[number]
