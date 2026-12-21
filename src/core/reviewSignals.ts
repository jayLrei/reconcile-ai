import { type Data, type Entry, keyName, keyRef, prepare, features } from './features'
import { similarity } from './ranking'
import { uniqueRefs } from './indexes'
import type { Pair } from './match'

// All features are observable at import time. No identifiers, raw names or labels reach the model.
export const signalNames = [
  'sharedReference',
  'invoiceReference',
  'paymentReference',
  'nameSimilarity',
  'equalAmount',
  'amountRatio',
  'overpayment',
  'days',
  'typicalLagDeviation',
  'repeatedBill',
  'repeatedDeposit',
  'sameNameInvoices',
  'sameNamePayments',
  'otherBilledAmounts',
  'otherDepositAmounts',
  'otherCustomerWithPayerName',
  'otherPaymentWithCustomerName',
  'otherReferenceUses',
  'weightedSimilarity',
]
function counts(entries: Entry[]) {
  const names = new Map<string, number>(),
    billed = new Map<string, number>(),
    values = new Map<number, number>(),
    refs = new Map<string, number>()
  for (const e of entries) {
    const name = keyName(e),
      key = name + '|' + e.amount,
      code = keyRef(e)
    names.set(name, (names.get(name) ?? 0) + 1)
    billed.set(key, (billed.get(key) ?? 0) + 1)
    values.set(e.amount, (values.get(e.amount) ?? 0) + 1)
    if (code) refs.set(code, (refs.get(code) ?? 0) + 1)
  }
  return { names, billed, values, refs }
}
const lag = (a: Entry, b: Entry) => (Date.parse(b.date) - Date.parse(a.date)) / 86400000
// Only observed pairs with unique common references anchor the typical settlement time.
function typical(data: Data) {
  const left = uniqueRefs(data.invoices),
    right = uniqueRefs(data.payments),
    days: number[] = []
  for (const [code, i] of left) {
    const p = right.get(code)
    if (i < 0 || p == null || p < 0) continue
    const delta = lag(data.invoices[i], data.payments[p])
    if (delta >= 0 && delta <= 120) days.push(delta)
  }
  return days.length >= 3 ? days.sort((a, b) => a - b)[Math.floor(days.length / 2)] : undefined
}
export function reviewSignals(data: Data) {
  const ins = counts(data.invoices),
    pays = counts(data.payments),
    median = typical(data)
  return (r: Pair) => {
    if (r.i == null || r.p == null || r.group || r.status !== 'Review')
      throw Error('Only pending pairs can be scored')
    const a = data.invoices[r.i],
      b = data.payments[r.p],
      l = prepare(a),
      right = prepare(b)
    const x = features(l, right),
      days = lag(a, b),
      missing = !Number.isFinite(days)
    const repeat = (ins.billed.get(l.name + '|' + a.amount) ?? 1) - 1
    const duplicate = (pays.billed.get(right.name + '|' + b.amount) ?? 1) - 1
    const usedRef = Math.max(
      0,
      (ins.refs.get(l.code) ?? 1) - 1,
      (pays.refs.get(right.code) ?? 1) - 1,
    )
    const score = similarity(x, missing, 'weighted')
    const values = [
      x[3],
      +!!l.code,
      +!!right.code,
      Math.round(x[2] * 100),
      x[5],
      Math.round(x[6] * 100),
      +(b.amount > a.amount),
      missing ? -1 : days,
      missing || median == null ? -1 : Math.abs(days - median),
      repeat,
      duplicate,
      (ins.names.get(l.name) ?? 1) - 1,
      (pays.names.get(right.name) ?? 1) - 1,
      (ins.values.get(a.amount) ?? 1) - 1,
      (pays.values.get(b.amount) ?? 1) - 1,
      (ins.names.get(right.name) ?? 0) - x[1],
      (pays.names.get(l.name) ?? 0) - x[1],
      usedRef,
      Math.round(score * 100),
    ]
    return {
      values: values.map((v) => Math.max(-1, Math.min(120, v))),
      repeat,
      duplicate,
      usedRef,
      score,
      ref: !!x[3],
      days: missing ? undefined : days,
      median,
      ratio: x[6],
      name: x[2],
      difference: Math.abs(a.amount - b.amount),
    }
  }
}
export type Evidence = ReturnType<ReturnType<typeof reviewSignals>>
