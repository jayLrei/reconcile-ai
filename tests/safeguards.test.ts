import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcile, forImport, totals } from '../src/core/match'
import { safetySample } from '../src/core/safetySample'
import { allocate, session, decide } from '../src/core/session'
import { optionsIndex, findBundle } from '../src/core/options'
import { strategies, score } from '../src/core/ranking'
function make(parts: number[], party = 'Leaf Co.', payer = party, ref = '') {
  const data = safetySample()
  data.demo = false
  data.invoices = [{ ...data.invoices[0], party, ref }]
  data.payments = parts.map((x, i) => ({
    ...data.payments[0],
    id: 'P' + (1 + i),
    party: payer,
    amount: x * 100,
    ref,
  }))
  return data
}
for (const parts of [
  [500, 500],
  [600, 400],
  [700, 300],
  [900, 100],
  [200, 300, 500],
])
  test('split ' + parts.join('+') + ' takes precedence in both orders', () => {
    for (const order of [parts, parts.slice().reverse()]) {
      const data = make(order)
      for (const m of strategies) {
        const rows = reconcile(data, undefined, m)
        assert.equal(rows[0].p, undefined)
        assert.equal(rows[0].reason, 'split')
        assert.equal(rows[0].split?.length, parts.length)
        assert.equal(totals(data, rows).confirmed, 0)
        assert.deepEqual(optionsIndex(data, rows)(rows[0]), [])
        const s = allocate(session({ data, rows }), rows[0], {
          invoices: [0],
          payments: rows[0].split!,
          fee: 0,
        })
        assert.equal(s.rows.length, 1)
        assert.equal(totals(data, s.rows).confirmed, 1)
      }
    }
  })
test('multiple sums, duplicate parts and competing invoice claims stay open', () => {
  for (const parts of [
    [600, 400, 700, 300],
    [500, 500, 500],
    [600, 400, 1000],
    [300, 700, 200, 500],
  ]) {
    const r = forImport(make(parts))[0]
    assert.equal(r.reason, 'splitConflict')
    assert.equal(r.p, undefined)
    assert.equal(r.split, undefined)
  }
  const d = make([600, 400])
  d.invoices.push({ ...d.invoices[0], id: 'I2' })
  assert.ok(
    forImport(d)
      .slice(0, 2)
      .every((r) => r.reason === 'splitConflict' && !r.split && r.p == null),
  )
})
test('manual changes invalidate suggestions instead of spending a payment twice', () => {
  const data = safetySample(),
    rows = forImport(data)
  const s = decide(session({ data, rows }), rows[1], 0)
  assert.equal(findBundle(data, s.rows, rows[0]), undefined)
  assert.throws(() => allocate(s, rows[0], { invoices: [0], payments: [0, 1], fee: 0 }))
})
test('different company forms are excluded across strategies, including shared references', () => {
  for (const [a, b] of [
    ['Atlas Co.', 'Atlas LLC'],
    ['Atlas Ltd', 'Atlas Inc.'],
    ['(주)바다', '유한회사 바다'],
    ['주식회사 바다', '(유)바다'],
  ]) {
    for (const amounts of [[1000], [600, 400]]) {
      const data = make(amounts, a, b, 'ABC-01')
      for (const m of strategies) {
        const rows = reconcile(data, undefined, m)
        assert.equal(rows[0].reason, 'entity')
        assert.equal(rows[0].p, undefined)
        assert.equal(rows[0].split, undefined)
        assert.deepEqual(optionsIndex(data, rows)(rows[0]), [])
      }
    }
  }
})
test('exact reference is review-only by default, automatic by opt-in', () => {
  const d = make([1000], 'Pine', 'Pine', 'R-23')
  assert.equal(forImport(d)[0].reason, 'exact')
  assert.equal(totals(d, forImport(d)).confirmed, 0)
  assert.equal(totals(d, forImport(d, true)).confirmed, 1)
  d.payments[0].date = '2027-02-01'
  assert.equal(totals(d, forImport(d, true)).confirmed, 0)
})
test('date and reference conflicts prevent split proposals', () => {
  const d = make([600, 400], 'Pine', 'Pine', 'R-23')
  d.payments[0].ref = 'R-24'
  assert.equal(forImport(d)[0].split, undefined)
  d.payments[0].ref = ''
  d.payments[0].date = '2025-01-01'
  assert.equal(forImport(d)[0].split, undefined)
})
test('dates absent on either side redistribute weight to name and amount', () => {
  const d = make([800])
  d.payments[0].date = ''
  assert.equal(score(d.invoices[0], d.payments[0]), 0.9)
  for (const m of strategies) assert.ok(Number.isFinite(score(d.invoices[0], d.payments[0], m)))
})
