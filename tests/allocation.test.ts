import test from 'node:test'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import { sample } from '../src/core/demo'
import { reconcile, totals } from '../src/core/match'
import { allocate, session, decide, undo, redo } from '../src/core/session'
import { exportCSV } from '../src/core/files'
import { findBundle, optionsIndex } from '../src/core/options'
const data = sample(),
  rows = reconcile(data),
  s = session({ data, rows })
const split = { invoices: [3], payments: [47, 48], fee: 0 }
const batch = { invoices: [16, 43], payments: [49], fee: 0 }
const fee = { invoices: [9], payments: [8], fee: 12500 }
test('time boundary applies to both exact and ranked matching', () => {
  for (const day of [-730, -1, 0, 120, 121]) {
    const date = new Date(Date.parse(data.invoices[1].date) + day * 86400000)
      .toISOString()
      .slice(0, 10)
    const record = { ...data.payments[1], date }
    const small = { ...data, invoices: [data.invoices[1]], payments: [record] }
    const result = reconcile(small)
    if (day === 0 || day === 120) assert.equal(result[0].status, 'Matched')
    else {
      assert.equal(result[0].reason, 'date')
      assert.equal(result[0].status, 'Unmatched')
      assert.deepEqual(optionsIndex(small, result)(result[0]), [])
    }
  }
})
test('three equal-amount, missing-reference payments are separable with model scoring', () => {
  assert.equal(reconcile(data, undefined, 'rules')[5].p, undefined)
  assert.equal(rows[5].p, 4)
  assert.deepEqual(
    optionsIndex(data, rows)(rows[5]).map((r) => r.p),
    [4, 46, 45],
  )
  const next = decide(s, rows[5], 46)
  assert.equal(next.rows[5].p, 46)
  assert.ok(next.rows.some((r) => r.p === 4 && r.i == null))
  assert.deepEqual(undo(next).rows, rows)
})
test('a unique split can be suggested but duplicate decompositions are withheld', () => {
  assert.deepEqual(findBundle(data, rows, rows[3]), [47, 48])
  const extra = { ...data, payments: [...data.payments, { ...data.payments[47], id: 'P51' }] }
  const next = reconcile(extra)
  assert.equal(findBundle(extra, next, next[3]), undefined)
})
test('groups, fees and undo preserve source amounts and exported IDs', () => {
  const one = allocate(s, rows[3], split)
  const two = allocate(
    one,
    one.rows.find((x) => x.i === 16)!,
    batch,
  )
  const three = allocate(
    two,
    two.rows.find((x) => x.i === 9)!,
    fee,
  )
  assert.equal(totals(data, three.rows).confirmed, 40)
  assert.equal(totals(data, three.rows).fees, 12500)
  assert.equal(totals(data, three.rows).difference, totals(data, rows).difference - 12500)
  const csv = Papa.parse<Record<string, string>>(exportCSV(data, three.rows), { header: true }).data
  for (const [label, expected] of [
    ['Invoice row', data.invoices],
    ['Payment row', data.payments],
  ] as const) {
    assert.deepEqual(
      csv
        .map((r) => r[label])
        .filter(Boolean)
        .sort(),
      expected.map((e) => e.id).sort(),
    )
  }
  assert.equal(csv.filter((r) => r['Group ID'] === 'G-I4').length, 2)
  assert.equal(csv.filter((r) => r['Group ID'] === 'G-I17').length, 2)
  assert.equal(
    csv.reduce((a, r) => a + Number(r.Fee), 0),
    125,
  )
  assert.equal(
    csv.reduce((a, r) => a + Number(r.Difference), 0) * 100,
    totals(data, three.rows).difference,
  )
  const reverted = undo(undo(undo(structuredClone(three))))
  assert.deepEqual(reverted.rows, rows)
  assert.deepEqual(redo(redo(redo(reverted))), three)
  const released = decide(
    three,
    three.rows.find((r) => r.i === 16)!,
  )
  assert.deepEqual(undo(released).rows, three.rows)
  assert.ok(released.rows.some((r) => r.i === 43 && r.p == null))
  assert.ok(released.rows.some((r) => r.i == null && r.p === 49))
})
test('reject double-spending, missing rows, invalid fees and unbalanced allocations', () => {
  for (const g of [
    { ...split, payments: [47, 47] },
    { ...split, invoices: [3, 4] },
    { ...split, payments: [0, 48] },
    { ...split, payments: [47, 999] },
    { ...split, fee: 1 },
    { ...split, fee: NaN },
    { ...split, fee: -1 },
  ])
    assert.throws(() => allocate(s, rows[3], g))
  const next = allocate(s, rows[3], split)
  assert.throws(() => allocate(next, rows[3], split))
  assert.throws(() => allocate(next, rows[16], { invoices: [16], payments: [48], fee: 100 }))
})
test('an invoice cannot disappear when a consolidated transfer is the anchor', () => {
  const next = allocate(
    s,
    rows.find((r) => r.p === 49)!,
    batch,
  )
  assert.equal(next.rows.length, rows.length - 2)
  assert.deepEqual(undo(next).rows, rows)
})
