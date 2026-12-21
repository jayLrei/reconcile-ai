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
