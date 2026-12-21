import { test } from 'node:test'
import assert from 'node:assert/strict'
import model from '../src/core/review-trees.json'
import result from '../evaluation/review-results.json'
import { prioritySample } from '../src/core/prioritySample'
import { safetySample } from '../src/core/safetySample'
import { exportCSV } from '../src/core/files'
import { forImport, totals } from '../src/core/match'
import { session, decide, undo, redo } from '../src/core/session'
import { priorityOrder, withPriority } from '../src/core/review'
import { signalNames, reviewSignals } from '../src/core/reviewSignals'
import { evaluateQueue, summary } from '../scripts/review-metrics'

test('review model schema and ranking margins stay finite with missing fields', () => {
  assert.deepEqual(signalNames, model.signalNames)
  assert.equal(model.trees.length, 64)
  const data = prioritySample()
  for (const a of [...data.invoices, ...data.payments]) {
    a.date = ''
    a.ref = ''
  }
  const read = reviewSignals(data),
    rows = withPriority(data, forImport(data))
  assert.ok(rows.some((r) => r.hint))
  for (const row of rows.filter((r) => r.hint)) {
    const xs = read(row).values
    assert.equal(xs.length, signalNames.length)
    assert.ok(xs.every(Number.isFinite))
    assert.ok(Number.isFinite(row.hint!.priority))
  }
})
test('scoring preserves associations, CSV bytes, balances, source order and review status', () => {
  for (const data of [prioritySample(), safetySample()])
    for (const auto of [true, false]) {
      const pending = forImport(data, auto),
        original = structuredClone(pending)
      const scored = withPriority(data, pending)
      assert.deepEqual(pending, original)
      assert.deepEqual(totals(data, scored), totals(data, pending))
      assert.equal(exportCSV(data, scored), exportCSV(data, pending))
      for (const [idx, row] of scored.entries()) {
        assert.equal(!!row.hint, row.status === 'Review')
        assert.equal(row.p, pending[idx].p)
        assert.equal(row.i, pending[idx].i)
      }
    }
})
test('ranking does not consume labels, source ids, or payment order', () => {
  const d = prioritySample()
  const rank = () =>
    withPriority(d, forImport(d))
      .sort(priorityOrder)
      .map((r) => [r.i, r.hint?.priority])
  const a = rank()
  assert.equal(a[0][0], 7)
  d.invoices.forEach((r, i) => (r.id = 'another-invoice-' + i))
  d.payments.reverse().forEach((r, i) => (r.id = 'another-payment-' + i))
  assert.deepEqual(rank(), a)
})
test('undo restores review evidence while final decisions have no hint', () => {
  const data = prioritySample()
  const s = session({ data, rows: withPriority(data, forImport(data)) })
  const row = s.rows.slice().sort(priorityOrder)[0]
  const done = decide(s, row)
  assert.ok(!done.rows.find((r) => r.i === row.i)?.hint)
  assert.deepEqual(undo(done).rows, s.rows)
  assert.deepEqual(redo(undo(done)).rows, done.rows)
})
test('budget rounds up per file, includes no-match mistakes and handles zero slots', () => {
  const d = prioritySample(),
    truth = d.invoices.map((_, i) => (i === 7 ? null : 'P' + (i + 1)))
  const scores = summary([evaluateQueue(d, truth)])
  assert.equal(scores.errors, 1)
  assert.equal(scores.slots, 2)
  assert.equal(scores.metrics.ai.found, 1)
  assert.equal(scores.metrics.input.found, 0)
  const empty = summary([
    evaluateQueue(
      { ...d, payments: [] },
      truth.map(() => null),
    ),
  ])
  assert.equal(empty.slots, 0)
  assert.equal(empty.metrics.ai.precision, 0)
})
test('review report and assignment totals agree across budgets', () => {
  assert.equal(result.enable, true)
  for (const run of [result.full, result.noDates, result.noRefs]) {
    for (const slice of [run.at10, run.primary, run.at40]) {
      assert.deepEqual(slice.assignment, run.primary.assignment)
      assert.equal(slice.errors, slice.assignment.fp)
      assert.equal(slice.proposals, slice.assignment.tp + slice.errors)
      for (const x of Object.values(slice.metrics)) {
        assert.ok(Math.abs(x.found / slice.errors - x.recall) < 0.000001)
        assert.ok(Math.abs(x.found / slice.slots - x.precision) < 0.000001)
      }
    }
  }
})
