import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reconcile } from '../src/core/match'
import { scenarios } from './scenarios'
for (const { name, data, expected } of scenarios)
  test(name, () => {
    for (const payments of [data.payments, [...data.payments].reverse()]) {
      const r = reconcile({ ...data, payments })
      assert.deepEqual(
        r.filter((x) => x.i != null).map((x) => (x.p == null ? null : payments[x.p].id)),
        expected,
      )
      assert.deepEqual(
        r.flatMap((x) => (x.p == null ? [] : [x.p])).sort((a, b) => a - b),
        payments.map((_, k) => k),
      )
    }
  })

import { sample } from '../src/core/demo'
import { demoExpected } from './scenarios'
test('full demo matches its independent payment IDs in either order', () => {
  const d = sample()
  for (const payments of [d.payments, [...d.payments].reverse()]) {
    const rows = reconcile({ ...d, payments })
    assert.deepEqual(
      rows.filter((r) => r.i != null).map((r) => (r.p == null ? null : payments[r.p].id)),
      demoExpected,
    )
    assert.deepEqual(
      rows
        .filter((r) => r.i == null)
        .map((r) => payments[r.p!].id)
        .sort(),
      ['P45', 'P46', 'P47', 'P48', 'P49', 'P50'],
    )
  }
})
test('a broad duplicate group never picks its first 48 payments', () => {
  const d = sample()
  const payments = Array.from({ length: 49 }, (_, n) => ({ ...d.payments[0], id: 'P' + (n + 1) }))
  const rows = reconcile({ ...d, invoices: [d.invoices[0]], payments })
  assert.equal(rows.length, 50)
  assert.ok(rows.every((r) => r.status === 'Unmatched'))
})
