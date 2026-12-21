import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../src/core/demo'
import { reconcile, score } from '../src/core/match'

const demo = sample(),
  invoice = demo.invoices[0],
  near = demo.payments[0]
const tiny = { ...near, amount: 100, id: 'P99' }
const run = (payments: typeof demo.payments, invoices = [invoice]) =>
  reconcile({ ...demo, invoices, payments })
test('the $4,700 candidate beats $1 for a $4,850 invoice, even with no reference', () => {
  for (const ref of [near.ref, '']) {
    const good = { ...near, ref },
      bad = { ...tiny, ref }
    assert.ok(score(invoice, good) > score(invoice, bad))
    for (const payments of [
      [good, bad],
      [bad, good],
    ]) {
      const pair = run(payments)[0]
      assert.equal(pair.status, 'Review')
      assert.equal(payments[pair.p!].amount, 470000)
    }
  }
})
test('withhold a tiny payment even if the reference matches', () => {
  assert.equal(run([tiny])[0].status, 'Unmatched')
})
test('identical alternatives do not produce order-dependent links', () => {
  const dup = { ...near, id: 'P98' }
  for (const payments of [
    [near, dup],
    [dup, near],
  ])
    assert.ok(run(payments).every((r) => r.status === 'Unmatched'))
})
test('a conflicting reference never competes with a missing reference', () => {
  const result = run([
    { ...near, ref: 'INV-1049', amount: invoice.amount },
    { ...near, ref: '', id: 'P11' },
  ])
  assert.equal(result[0].p, 1)
})
test('monotone score as a payment approaches the invoice value', () => {
  let previous = 0
  for (const amount of [100, 300000, 390000, 431000, 470000, 480000, 485000]) {
    const current = score(invoice, { ...near, amount })
    assert.ok(current >= previous)
    previous = current
  }
})
