import { test } from 'node:test'
import { ok, deepStrictEqual, strictEqual } from 'node:assert'
import fixtures from '../src/core/case-files.json'
import { type Data } from '../src/core/features'
import { forImport, type Pair } from '../src/core/match'
import { inspectQueue } from '../src/core/inspectQueue'
import { ordered, rules, type Order } from '../src/core/orders'
import { alternatives } from '../src/core/rescue'
import { prioritySample } from '../src/core/prioritySample'
import { session, decide, undo, redo } from '../src/core/session'
import { withPriority, priorityOrder } from '../src/core/review'
function source(n: number) {
  const { data: input, truth, i } = fixtures[n],
    data: Data = { ...input, files: [input.files[0], input.files[1]] }
  const rows = withPriority(data, forImport(data)),
    q = inspectQueue(data, rows)
  return { data, truth, i, rows, q }
}
test('the first five include this particular mistake only under the learned order among the seven v5 methods', () => {
  const { i, q, data, truth } = source(0)
  const target = q.find((r) => r.i === i)!
  const pos = (m: Order) => ordered(q, m).indexOf(target) + 1
  strictEqual(Math.ceil(q.length / 5), 5)
  deepStrictEqual(rules.map(pos), [23, 23, 9, 6, 11, 6])
  strictEqual(pos('ai'), 1)
  for (const k of ['context', 'ai'] as const) {
    strictEqual(
      ordered(q, k)
        .slice(0, 5)
        .filter((r) => truth[r.i] !== data.payments[r.p].id).length,
      2,
    )
  }
})
test('walkthrough includes a counterexample and a face-amount trade-off', () => {
  const { i, q } = source(1)
  strictEqual(ordered(q, 'context')[0].i, i)
  strictEqual(ordered(q, 'ai')[9].i, i)
  const third = source(4)
  strictEqual(ordered(third.q, 'value')[4].i, third.i)
  strictEqual(ordered(third.q, 'ai')[17].i, third.i)
  strictEqual(third.data.invoices[third.i].amount, 2100000)
  ok(
    ordered(third.q, 'amount')
      .slice(0, Math.ceil(third.q.length / 10))
      .some((r) => r.i === third.i),
  )
})
test('all walkthrough corrections transfer exactly one payment and preserve undo and redo', () => {
  for (const n of [0, 1, 4]) {
    const { data, rows, i, truth } = source(n)
    const r = rows.find((x) => x.i === i)!,
      p = r.p!
    const target = truth.indexOf(data.payments[p].id)
    ok(i !== target && target >= 0)
    const s = session({ data, rows }),
      released = decide(s, r)
    const corrected = decide(
      released,
      released.rows.find((x) => x.i === target && x.status === 'Unmatched')!,
      p,
    )
    deepStrictEqual(
      corrected.rows.filter((x) => x.p === p).map((x) => [x.i, x.status]),
      [[target, 'Approved']],
    )
    strictEqual(corrected.rows.find((x) => x.i === i)?.status, 'Unmatched')
    const original = undo(undo(corrected))
    deepStrictEqual(original.rows, rows)
    deepStrictEqual(redo(redo(original)).rows, corrected.rows)
  }
})
test('orders are stable, do not mutate the source, and agree with workspace AI priorities', () => {
  for (const n of [0, 1, 2, 3, 4]) {
    const { q, rows } = source(n),
      snapshot = structuredClone(q)
    deepStrictEqual(
      ordered(q, 'ai').map((r) => r.i),
      rows
        .filter((r) => r.status === 'Review')
        .sort(priorityOrder)
        .map((r) => r.i),
    )
    for (const mode of [...rules, 'ai', 'amount', 'value', 'hybrid'] as const) {
      const out = ordered(q, mode)
      deepStrictEqual(out, ordered([...q].reverse(), mode))
      strictEqual(new Set(out).size, q.length)
    }
    deepStrictEqual(q, snapshot)
  }
})
test('recovery checks both directions, ownership, entity, date, split and reference conflicts', () => {
  const d = prioritySample()
  const rows: Pair[] = [
    { i: 7, status: 'Unmatched' },
    { p: 6, status: 'Unmatched' },
    { i: 6, status: 'Unmatched' },
  ]
  const alt = () => alternatives(d, rows, 7, 6)
  deepStrictEqual(
    alt().map((v) => [v.i, v.p]),
    [[6, 6]],
  )
  strictEqual(alternatives(d, rows.slice(1), 7, 6).length, 0)
  rows.push({ i: 1, status: 'Unmatched', split: [6, 3] })
  strictEqual(alt().length, 0)
  rows.pop()
  d.payments[6].ref = 'FEB-07'
  strictEqual(alt().length, 0)
  d.payments[6].ref = ''
  d.payments[6].party = 'Linden LLC'
  d.invoices[6].party = 'Linden Inc'
  strictEqual(alt().length, 0)
  d.invoices[6].party = 'Linden LLC'
  d.invoices[6].date = '2026-03-01'
  strictEqual(alt().length, 0)
  d.payments.push({ ...d.payments[6], id: 'P8', party: 'Linden', ref: 'FEB-07' })
  rows.push({ p: 7, status: 'Unmatched' })
  deepStrictEqual(
    alt().map((v) => [v.i, v.p]),
    [[7, 7]],
  )
})
