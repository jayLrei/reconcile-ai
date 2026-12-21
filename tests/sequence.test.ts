import test from 'node:test'
import assert from 'node:assert/strict'
import type { Data } from '../src/core/features'
import { forImport, type Pair } from '../src/core/match'
import { withPriority, priorityOrder } from '../src/core/review'
import { inspectQueue } from '../src/core/inspectQueue'
import { ordered } from '../src/core/orders'
import { exportCSV } from '../src/core/files'
import { supportsSequence, sequenceNames } from '../src/core/sequence'
import report from '../evaluation/register-results.json'
import model from '../src/core/sequence-weights.json'

function example(): Data {
  const invoices = Array.from({ length: 102 }, (_, j) => ({
    id: 'I' + j,
    party: j < 2 ? 'Monthly Studio' : 'Team ' + j,
    amount: j < 2 ? 12500 : 100000 + j * 1301,
    ref: 'B' + j,
    date: j === 0 ? '2025-01-01' : j === 1 ? '2025-02-01' : '2025-01-10',
  }))
  const payments = invoices.map((row, j) => ({
    ...row,
    id: 'P' + j,
    ref: '',
    date: j === 0 ? '2025-02-04' : j === 1 ? '2025-03-08' : '2025-01-20',
  }))
  return { invoices, payments, currency: 'USD', files: ['test', 'test'], demo: false }
}
test('v7 uses only complete, dated, reference-free payment windows of sufficient size', () => {
  assert.deepEqual(sequenceNames, model.names)
  assert.equal(model.weights.length, sequenceNames.length)
  const d = example()
  assert.ok(supportsSequence(d))
  d.payments[1].date = '2025-03-06'
  assert.ok(supportsSequence(d))
  d.payments[1].date = '2025-03-05'
  assert.ok(!supportsSequence(d))
  assert.ok(supportsSequence(d, true))
  const short = inspectQueue(d, forImport(d))
  assert.ok(short.some((r) => r.shifted && r.scores.chronology === 1))
  assert.ok(short.every((r) => !r.sequenceAI && r.scores.ai === r.scores.previous))
  for (const mutate of [
    (v: Data) => (v.payments[7].ref = 'ABC'),
    (v: Data) => (v.invoices[9].date = ''),
    (v: Data) => (v.payments[8].date = ''),
    (v: Data) => v.invoices.splice(99),
    (v: Data) => v.payments.splice(99),
  ]) {
    const data = example()
    mutate(data)
    assert.ok(!supportsSequence(data))
    const scores = inspectQueue(data, forImport(data))
    assert.ok(
      scores.length && scores.every((r) => r.scores.ai === r.scores.previous && r.shifted == null),
    )
  }
})
test('chronology is independent of row order and source IDs and treats tied days as overlapping', () => {
  const d = example()
  const inspect = (i: number, p: number) => {
    const row: Pair = { i, p, status: 'Review' }
    return inspectQueue(d, [row])[0]
  }
  const a = inspect(1, 0)
  assert.equal(a.shifted, true)
  assert.equal(inspect(0, 0).shifted, false)
  d.invoices.reverse()
  d.payments.reverse()
  d.invoices[100].id = 'other'
  d.payments[101].id = 'renamed'
  assert.deepEqual(inspect(100, 101).scores, a.scores)
  d.payments[100].date = d.payments[101].date
  d.payments[3].date = '2025-03-09'
  assert.equal(inspect(100, 101).shifted, false)
  d.payments[100].date = '2025-03-08'
  d.invoices[101].date = d.invoices[100].date
  assert.equal(inspect(100, 101).shifted, false)
})
test('worker and UI agree, preserve all links and expose both previous and chronological orders', () => {
  const d = example(),
    input = forImport(d),
    before = structuredClone(input),
    q = inspectQueue(d, input)
  const decorated = withPriority(d, input)
  assert.deepEqual(input, before)
  assert.equal(exportCSV(d, input), exportCSV(d, decorated))
  assert.deepEqual(
    ordered(q, 'ai').map((r) => r.i),
    decorated
      .filter((r) => r.hint)
      .sort(priorityOrder)
      .map((r) => r.i),
  )
  assert.ok(q.some((r) => r.shifted && r.scores.ai !== r.scores.previous))
  assert.ok(q.every((r) => Number.isFinite(r.scores.ai)))
  for (const k of ['ai', 'previous', 'chronology'] as const) {
    const order = ordered(q, k)
    assert.equal(new Set(order).size, q.length)
    assert.deepEqual(order, ordered([...q].reverse(), k))
  }
  assert.equal(ordered(q, 'chronology')[0].shifted, true)
})

test('published quarterly counts agree across periods, subgroups, eligible windows and review budgets', () => {
  assert.equal(report.accepted, true)
  const { older, recent, holdout, development, series } = report
  for (const scope of [older, recent, holdout, development]) {
    for (const view of Object.values(scope)) {
      assert.ok(view.enabled <= view.periods)
      assert.equal(
        view.categories.reduce((n, g) => n + g.wrong, 0),
        view.errors,
      )
      assert.equal(
        view.categories.reduce((n, g) => n + g.total, 0),
        view.proposed,
      )
      for (const [key, method] of [
        ['v6', 'previous'],
        ['v7', 'ai'],
        ['checklist', 'manual'],
      ] as const) {
        assert.equal(
          view.categories.reduce((n, g) => n + g[key], 0),
          view.budgets[1].hits[method],
        )
      }
      for (const [j, b] of view.budgets.entries()) {
        assert.ok(b.slots <= view.proposed)
        for (const k of Object.keys(b.hits) as (keyof typeof b.hits)[]) {
          assert.ok(b.hits[k] <= Math.min(b.slots, view.errors))
          if (j > 0) assert.ok(b.hits[k] >= view.budgets[j - 1].hits[k])
          if (!view.enabled) assert.equal(b.hits.ai, b.hits.previous)
        }
      }
    }
  }
  const q = holdout.quarterly
  assert.equal(series.length, q.periods)
  assert.equal(q.periods, older.quarterly.periods + recent.quarterly.periods)
  assert.equal(
    q.errors,
    series.reduce((n, r) => n + r.errors, 0),
  )
  for (const k of ['ai', 'manual', 'chronology', 'previous'] as const)
    assert.equal(
      series.reduce((n, r) => n + r[k], 0),
      q.budgets[1].hits[k],
    )
  assert.ok(q.budgets[1].hits.ai > q.budgets[1].hits.previous)
  assert.ok(q.vsV6.interval[0]! > 0)
  assert.equal(holdout.monthly.enabled, 0)
})
