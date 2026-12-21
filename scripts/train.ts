import { writeFileSync } from 'node:fs'
import { featureNames, logistic } from '../src/core/features'
import { examples } from './fixtures'

const rows = examples(4000, 202612)
const proximity = featureNames.indexOf('amountProximity'),
  exact = featureNames.indexOf('sameAmount')
const weights = featureNames.map(() => 0)
for (let epoch = 0; epoch < 1500; epoch++) {
  const gradient = weights.map(() => 0)
  for (const { x, yes } of rows) {
    const error = logistic(weights, x) - Number(yes)
    for (let k = 0; k < x.length; k++) gradient[k] += error * x[k]
  }
  for (let k = 0; k < weights.length; k++)
    weights[k] -= 0.45 * (gradient[k] / rows.length + (k ? 0.0008 * weights[k] : 0))
  // Project onto monotone amount coefficients after each gradient step.
  weights[proximity] = Math.max(0, weights[proximity])
  weights[exact] = Math.max(0, weights[exact])
}
writeFileSync(
  'src/core/weights.json',
  JSON.stringify({ featureNames, weights: weights.map((n) => Number(n.toFixed(8))) }, null, 2) +
    '\n',
)
