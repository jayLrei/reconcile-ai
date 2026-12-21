import { logistic } from '../src/core/features'
import model from '../src/core/weights.json'
import { examples } from './fixtures'
const pairs = examples(1200, 74191, true)
for (const method of ['Normalized name + amount', 'Local classifier']) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0
  for (const { x, yes, strict } of pairs) {
    const predicts = method.startsWith('Normalized') ? strict : logistic(model.weights, x) >= 0.5
    if (predicts) yes ? tp++ : fp++
    else yes ? fn++ : tn++
  }
  console.log(method, {
    tp,
    fp,
    fn,
    tn,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
  })
}
