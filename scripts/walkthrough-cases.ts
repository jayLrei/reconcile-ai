import { deepStrictEqual, ok } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { settlements } from '../evaluation/settlements'
import { generate } from '../evaluation/review-batches'
import { forImport } from '../src/core/match'
import { inspectQueue } from '../src/core/inspectQueue'
import { ordered, methods } from '../src/core/orders'
import { outsideWindow } from '../src/core/ranking'

// The focus is selected *after* measuring v5. Hold these up as illustrations, never new tests.
const files = generate('test')
const examples = files.flatMap(({ data, truth }, index) => {
  const rows = forImport(data),
    q = inspectQueue(data, rows),
    k = Math.ceil(q.length / 5)
  const lists = methods.map((m) => ordered(q, m))
  return q.flatMap((item) => {
    const { i, p } = item,
      b = data.payments[p],
      to = truth.indexOf(b.id)
    if (
      truth[i] === b.id ||
      to < 0 ||
      truth[i] != null ||
      rows[to].status !== 'Unmatched' ||
      rows[to].split
    )
      return []
    const a = data.invoices[i],
      target = data.invoices[to]
    if (a.party !== target.party || target.amount !== b.amount || outsideWindow(target, b) || b.ref)
      return []
    const ranks = lists.map((list) => list.indexOf(item) + 1)
    const ai = ranks[6],
      context = ranks[5],
      best = Math.min(...ranks.slice(0, 6))
    const side = ai <= k && best > k ? 'model' : context <= k && ai > k ? 'rule' : null
    if (!side) return []
    return [{ index, i, to, side, rank: side === 'model' ? ai : context, k, ranks }]
  })
})
const chosen = ['model', 'rule'].map((side) => {
  const candidate = examples
    .filter((x) => x.side === side)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)[0]
  ok(candidate)
  console.log(side, candidate)
  return { index: candidate.index, i: candidate.i }
})
// Two different files for the opt-in local study. No reuse of the featured examples.
const studies = [24, 68].map((index) => {
  ok(!chosen.some((c) => c.index === index))
  return { index, i: -1 }
})
const bundle = [...chosen, ...studies].map(({ index, i }) => {
  const { data, truth } = files[index]
  return { index, i, data: { ...data, files: ['invoices.csv', 'bank.csv'], demo: true }, truth }
})
// First v6 file with a top-decile wrong link that amount weighting brings inside the
// cutoff when the source identifies a free same-amount replacement within the date window.
const example = settlements()[87]
const invoice = example.data.invoices.findIndex((a) => a.id === 'I20')
ok(invoice >= 0)
bundle.push({
  index: 87,
  i: invoice,
  data: { ...example.data, files: ['invoices.csv', 'bank.csv'], demo: true },
  truth: example.truth,
})
const path = 'src/core/case-files.json'
if (process.argv.includes('--record')) writeFileSync(path, JSON.stringify(bundle) + '\n')
else deepStrictEqual(bundle, JSON.parse(readFileSync(path, 'utf8')))
