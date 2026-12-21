import { writeFileSync } from 'node:fs'
import { deepStrictEqual, ok } from 'node:assert'
import { readFileSync } from 'node:fs'
import { development, periodBatches } from './registers'
import { forImport } from '../src/core/match'
import { reviewSignals } from '../src/core/reviewSignals'
import { margin } from '../src/core/review'
import { sequenceFeatures, linear, sequenceNames } from '../src/core/sequence'

// Train a regularized second stage on entire earlier quarters. Never publish source rows.
const { clean } = development()
const earlier = clean.filter((g) => g[0].issued < '2023-07-01')
const train = [...periodBatches(earlier, true), ...periodBatches(earlier, true, true)]
ok(train.length === 24)
const points = train.flatMap(({ data, expected }) => {
  const read = reviewSignals(data),
    signals = sequenceFeatures(data)
  return forImport(data).flatMap((r) => {
    if (r.status !== 'Review' || r.i == null || r.p == null) return []
    const s = read(r)
    return [{ x: signals(r.i, r.p, s, margin(s.values)).x, y: Number(r.p !== expected[r.i]) }]
  })
})
// Cyclic Newton coordinate updates with L2 penalty. Intercept is unpenalized.
const lambda = 5
const weights = sequenceNames.map(() => 0)
const z = new Float64Array(points.length)
for (let epoch = 0; epoch < 120; epoch++) {
  for (let j = 0; j < weights.length; j++) {
    const penalty = j ? lambda : 0
    let g = -penalty * weights[j],
      h = penalty
    for (let k = 0; k < points.length; k++) {
      const { x, y } = points[k],
        v = x[j]
      if (!v) continue
      const p = 1 / (1 + Math.exp(-z[k]))
      g += (y - p) * v
      h += p * (1 - p) * v * v
    }
    const step = Math.max(-1, Math.min(1, g / h))
    weights[j] += step
    for (let k = 0; k < points.length; k++) z[k] += step * points[k].x[j]
  }
}
ok(points.every((r, j) => Math.abs(linear(r.x, weights) - z[j]) < 1e-6))
const model = {
  names: sequenceNames,
  weights: weights.map((v) => +v.toFixed(6)),
  n: points.length,
  wrong: points.reduce((a, p) => a + p.y, 0),
}
const path = 'src/core/sequence-weights.json'
console.log(model)
if (process.argv.includes('--fit')) writeFileSync(path, JSON.stringify(model) + '\n')
else deepStrictEqual(model, JSON.parse(readFileSync(path, 'utf8')))
