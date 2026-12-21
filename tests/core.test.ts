import test from 'node:test'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import { sample } from '../src/core/demo'
import { reconcile, totals, updateLink, score, type Pair } from '../src/core/match'
import { parseCSV, entries, guess, exportCSV, parseAmount, sampleCSV } from '../src/core/files'
import { normalize, type Data } from '../src/core/features'

function integrity(data: Data, rows: Pair[]) {
  const i = rows.flatMap((r) => (r.i == null ? [] : [r.i])),
    p = rows.flatMap((r) => (r.p == null ? [] : [r.p]))
  assert.deepEqual(
    i.sort((a, b) => a - b),
    data.invoices.map((_, k) => k),
  )
  assert.deepEqual(
    p.sort((a, b) => a - b),
    data.payments.map((_, k) => k),
  )
}
test('demo includes unresolved, exact and unmatched records', () => {
  const d = sample(),
    r = reconcile(d)
  integrity(d, r)
  assert.deepEqual(
    ['Review', 'Unmatched', 'Matched'].map((s) => r.filter((x) => x.status === s).length),
    [8, 10, 36],
  )
  assert.equal(totals(d, r).rate, 75)
  assert.equal(d.invoices[0].amount - d.payments[0].amount, 15000)
  assert.ok(score(d.invoices[0], d.payments[0]) > score(d.invoices[0], d.payments[1]))
})
test('approving a short payment preserves the difference', () => {
  const d = sample(),
    r = reconcile(d)
  const changed = updateLink(r, r[0], 0)
  assert.equal(changed[0].status, 'Approved')
  assert.equal(totals(d, r).difference, totals(d, changed).difference)
  integrity(d, changed)
})
test('a released payment can be reassigned exactly once', () => {
  const d = sample(),
    r = reconcile(d)
  const rejected = updateLink(r, r[0])
  integrity(d, rejected)
  const linked = updateLink(rejected, rejected[3], 0)
  integrity(d, linked)
  assert.throws(() => updateLink(linked, linked[0], 0))
})
test('duplicates require review and never double-count a payment', () => {
  const d = sample()
  d.invoices = [d.invoices[1], d.invoices[1]]
  d.payments = [d.payments[1]]
  const r = reconcile(d)
  assert.equal(r.filter((x) => x.status === 'Matched').length, 0)
  assert.equal(r.filter((x) => x.status === 'Review').length, 0)
  assert.equal(r.filter((x) => x.reason === 'ambiguous').length, 3)
  integrity(d, r)
})
test('unrelated records with equal totals are not automatically paired', () => {
  const d = sample()
  d.invoices = [d.invoices[0]]
  d.payments = [{ ...d.invoices[0], party: 'Kite Works', ref: 'XYZ' }]
  assert.equal(reconcile(d).length, 2)
})
test('recognizes common Korean headers, grouped amounts and names', () => {
  const g = parseCSV(
    'a.csv',
    '거래처명,입금액,입금일자,송장번호\n"㈜ 한빛","145,000",2026.2.1,001\n',
  )
  const [row] = entries(g, guess(g.headers), 'KRW', 'I')
  assert.equal(row.date, '2026-02-01')
  assert.equal(row.ref, '001')
  assert.equal(row.amount, 145000)
  assert.equal(normalize(row.party), '한빛')
  assert.equal(normalize('Harbor Co., Ltd.'), 'harbor')
})
test('integer amounts never round or silently mix currencies', () => {
  assert.equal(parseAmount('$1,200.30', 'USD'), 120030)
  assert.equal(parseAmount(0.29, 'USD'), 29)
  for (const bad of ['1.234', '1,23', '-1', '0', '5.2.2', '€12', 'Infinity'])
    assert.throws(() => parseAmount(bad, 'USD'))
  assert.throws(() => parseAmount('1.5', 'KRW'))
  const g = parseCSV('t', 'Payer,Amount,Currency\nTest,12,EUR')
  assert.throws(() => entries(g, guess(g.headers), 'USD', 'P'))
})
test('invalid dates and malformed inputs fail explicitly', () => {
  const g = parseCSV('t', 'Payer,Date,Amount\nTest,2026-02-29,1200')
  assert.throws(() => entries(g, guess(g.headers), 'USD', 'P'))
  assert.throws(() => parseCSV('empty', ''))
  assert.throws(() => parseCSV('t', 'Payer,Amount\nA,15,000'))
  assert.throws(() => parseCSV('t', 'Payer,Amount\n' + 'A,1\n'.repeat(100001)))
})
test('sample file round trip preserves dates and minor units', () => {
  const d = sample(),
    g = parseCSV('inv', sampleCSV(d.invoices, true))
  assert.deepEqual(entries(g, guess(g.headers), 'USD', 'I'), d.invoices)
})
test('CSV keeps both source records and escapes formula-like text', () => {
  const d = sample()
  d.invoices[0].party = '=1+2'
  d.payments[0].party = '=1+2'
  const out = Papa.parse<string[]>(exportCSV(d, reconcile(d))).data
  assert.equal(out[1][3], "'=1+2")
  assert.equal(out[1].at(-1), '150.00')
  assert.equal(out.length, 55)
})

test('reject unsafe totals even when individual values are valid', () => {
  const g = parseCSV('x', 'Payer,Amount\n' + 'A,10000000000\n'.repeat(9100))
  assert.throws(() => entries(g, guess(g.headers), 'USD', 'I'), /safe integer/)
})
