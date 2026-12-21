import { performance } from 'node:perf_hooks'
import { reconcile } from '../src/core/match'
import type { Data } from '../src/core/features'
import assert from 'node:assert/strict'

function run(size: number, duplicates = false) {
  const invoices = Array.from({ length: size }, (_, k) => ({
    party: duplicates ? 'Shared customer' : 'Workshop ' + k,
    id: 'I' + k,
    ref: duplicates ? '' : 'BILL-' + k,
    amount: duplicates ? 50000 : 10000 + k,
    date: '2026-10-10',
  }))
  const payments = invoices
    .map((a, k) => ({ ...a, id: 'P' + k, ref: k % 5 === 0 ? '' : a.ref, date: '2026-10-12' }))
    .reverse()
  const d: Data = { invoices, payments, demo: false, currency: 'USD', files: ['a', 'b'] }
  const stats = { compared: 0, exact: 0 }
  const start = performance.now()
  const rows = reconcile(d, stats)
  const ms = performance.now() - start
  const linked = rows.filter((r) => r.i != null && r.p != null)
  assert.equal(linked.length, duplicates ? 0 : size)
  assert.ok(linked.every((r) => r.p === size - r.i! - 1))
  return { ms: +ms.toFixed(1), ...stats, linked: linked.length }
}
run(1000)
for (const size of [1000, 10000, 100000]) {
  const runs = Array.from({ length: 3 }, () => run(size))
  console.log({ size, medianMs: runs.map((r) => r.ms).sort((a, b) => a - b)[1], runs })
}
console.log('100k indistinguishable payments', run(100000, true))
