// Post-hoc diagnostic. Never used to set the release policy.
import { ledgers, type Case } from '../evaluation/ledgers'
import { strategies, type Strategy } from '../src/core/ranking'
import { stats, measure } from './metrics'
const dev = ledgers('dev')
const cutoffs = Array.from({ length: 20 }, (_, i) => i / 20)
function evaluate(rows: Case[], method: Strategy, cutoff: number) {
  return stats(rows.map((c) => measure(c.data, c.truth, method, cutoff)))
}
const chosen = strategies.map((method) => {
  const best = cutoffs
    .map((cutoff) => ({ cutoff, ...evaluate(dev, method, cutoff) }))
    .sort((a, b) => b.f1 - a.f1 || b.precision - a.precision || a.cutoff - b.cutoff)[0]
  return { method, cutoff: best.cutoff, devF1: best.f1 }
})
const test = ledgers('test')
for (const { method, cutoff, devF1 } of chosen) {
  const { precision, recall, f1 } = evaluate(test, method, cutoff)
  console.log(
    JSON.stringify({
      method,
      cutoff,
      devF1,
      precision,
      recall,
      f1,
      shared050: evaluate(test, method, 0.5).f1,
    }),
  )
}
