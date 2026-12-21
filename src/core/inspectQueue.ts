import type { Data } from './features'
import type { Pair } from './match'
import { risk } from './orders'
import { reviewSignals } from './reviewSignals'
import { priorityReader } from './review'
export function inspectQueue(data: Data, rows: Pair[]) {
  const read = reviewSignals(data),
    rank = priorityReader(data)
  return rows.flatMap((r) => {
    if (r.status !== 'Review' || r.i == null || r.p == null || r.group) return []
    const info = read(r),
      hint = rank(info, r.i, r.p)
    return [
      {
        i: r.i,
        p: r.p,
        amount: data.invoices[r.i].amount,
        scores: {
          ...risk(info),
          ai: hint.priority,
          previous: hint.previous ?? hint.priority,
          chronology: Number(hint.shifted || !!info.difference),
        },
        shifted: hint.shifted,
      },
    ]
  })
}
export type Ranked = ReturnType<typeof inspectQueue>[number]
