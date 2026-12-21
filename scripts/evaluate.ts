import { logistic } from '../src/core/features'
import { reconcile } from '../src/core/match'
import { examples } from './fixtures'
import { sample } from '../src/core/demo'
import { scenarios, demoExpected as truth } from '../tests/scenarios'
import model from '../src/core/weights.json'
const pairs = examples(1200, 74191, true)
for (const method of ['Name + amount', 'Ref or name + amount', 'Raw classifier']) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0
  for (const { x, yes, strict } of pairs) {
    const predicts =
      method === 'Raw classifier'
        ? logistic(model.weights, x) >= 0.5
        : strict || (method.startsWith('Ref') && Boolean(x[3]))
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
// Oracle labels are source-row IDs, not comparisons against features or scores.
for (const s of scenarios) {
  const r = reconcile(s.data)
  const order = r
    .filter((p) => p.i != null)
    .map((p) => (p.p == null ? null : s.data.payments[p.p].id))
  console.log(
    s.name,
    JSON.stringify(order),
    s.expected.every((v, i) => order[i] === v) ? 'OK' : 'CHECK',
  )
}
const d = sample()
for (const payments of [d.payments, [...d.payments].reverse()]) {
  const data = { ...d, payments }
  const uniqueRef = data.invoices.map((a) => {
    const matches = payments.filter((p) => p.ref === a.ref)
    return matches.length === 1 ? matches[0].id : null
  })
  const app = reconcile(data)
    .filter((r) => r.i != null)
    .map((r) => (r.p == null ? null : payments[r.p].id))
  for (const [name, ids] of Object.entries({ uniqueRef, app })) {
    console.log(name, {
      correctLinks: ids.filter((p, i) => p && truth[i] === p).length,
      wrongLinks: ids.filter((p, i) => p && truth[i] !== p).length,
      withheld: ids.filter((p, i) => !p && truth[i]).length,
      correctEmpty: ids.filter((p, i) => !p && !truth[i]).length,
    })
  }
}
