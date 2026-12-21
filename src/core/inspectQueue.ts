import type { Data } from './features'
import type { Pair } from './match'
import { risk } from './orders'
import { reviewSignals } from './reviewSignals'
import { margin } from './review'
export function inspectQueue(data: Data, rows: Pair[]) {
  const read = reviewSignals(data)
  return rows.flatMap((r) => {
    if (r.status !== 'Review' || r.i == null || r.p == null || r.group) return []
    const info = read(r)
    return [
      {
        i: r.i,
        p: r.p,
        amount: data.invoices[r.i].amount,
        scores: { ...risk(info), ai: margin(info.values) },
      },
    ]
  })
}
export type Ranked = ReturnType<typeof inspectQueue>[number]
