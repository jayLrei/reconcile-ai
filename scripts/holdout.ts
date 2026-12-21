import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { type Data, keyRef, keyName } from '../src/core/features'
import { type Strategy } from '../src/core/ranking'
import { reconcile } from '../src/core/match'
import { sample } from '../src/core/demo'
import { demoExpected } from '../tests/scenarios'
type RecordCase = [
  string,
  string,
  number,
  string,
  number | null,
  [string, number, number, string?][],
]
const records: RecordCase[] = JSON.parse(readFileSync('evaluation/holdout.json', 'utf8'))
const day = (gap: number) => new Date(Date.UTC(2025, 5, 1 + gap)).toISOString().slice(0, 10)
const cases = records.map(([name, party, amount, ref, index, bank]) => {
  const data: Data = {
    demo: false,
    currency: 'USD',
    files: ['a', 'b'],
    invoices: [{ party, amount, ref, date: day(0), id: 'I1' }],
    payments: bank.map(([party, amount, lag, ref = ''], i) => ({
      party,
      amount,
      ref,
      date: day(lag),
      id: 'P' + (i + 1),
    })),
  }
  if (index != null) assert.ok(data.payments[index])
  return { name, data, truth: [index == null ? null : data.payments[index].id] }
})
function predict(data: Data, method: Strategy | 'exact') {
  if (method === 'exact')
    return data.invoices.map((a) => {
      const options = data.payments.filter(
        (b) =>
          (keyRef(a) && keyRef(a) === keyRef(b)) ||
          (keyName(a) === keyName(b) && a.amount === b.amount),
      )
      return options.length === 1 ? options[0].id : null
    })
  return reconcile(data, undefined, method)
    .filter((r) => r.i != null)
    .map((r) => (r.p == null ? null : data.payments[r.p].id))
}
function evaluate(label: string, records: typeof cases) {
  for (const method of ['exact', 'rules', 'equal', 'weighted', 'model', 'dropout'] as const) {
    let tp = 0,
      fp = 0,
      fn = 0,
      tn = 0
    const errors: string[] = []
    for (const { name, data, truth } of records) {
      const got = predict(data, method)
      assert.deepEqual(got, predict({ ...data, payments: [...data.payments].reverse() }, method))
      assert.equal(got.length, truth.length)
      got.forEach((id, i) => {
        if (id === truth[i]) {
          if (id) tp++
          else tn++
        } else {
          if (id) fp++
          if (truth[i]) fn++
          errors.push(name + ' I' + (i + 1) + ' ' + (id || '-') + ' vs ' + (truth[i] || '-'))
        }
      })
    }
    console.log(
      label,
      method,
      JSON.stringify({
        tp,
        fp,
        fn,
        tn,
        precision: tp / (tp + fp),
        recall: tp / (tp + fn),
        f1: (2 * tp) / (2 * tp + fp + fn),
      }),
    )
    if (errors.length) console.log(errors.join(' | '))
  }
}
evaluate('Holdout', cases)
evaluate('Sample', [{ name: 'Demo', data: sample(), truth: demoExpected }])
