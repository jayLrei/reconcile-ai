import type { Entry, Data } from '../src/core/features'
import { ok } from 'node:assert/strict'

function entries(input: unknown): Entry[] {
  ok(Array.isArray(input) && input.length <= 100000)
  const ids = new Set<string>()
  return input.map((row) => {
    const { id, amount, party, ref, date } = row
    ok(typeof id === 'string' && id.trim() && !ids.has(id))
    ids.add(id)
    ok(typeof party === 'string' && party.trim() && typeof ref === 'string')
    ok(Number.isSafeInteger(amount) && amount > 0)
    ok(
      typeof date === 'string' &&
        (!date ||
          (/^\d{4}-\d\d-\d\d$/.test(date) && new Date(date).toISOString().slice(0, 10) === date)),
    )
    return { id, amount, party, ref, date }
  })
}
export function parseLedgers(input: unknown) {
  ok(Array.isArray(input) && input.length)
  return input.map((batch) => {
    const invoices = entries(batch.invoices),
      payments = entries(batch.payments)
    const labels: unknown = batch.labels
    ok(invoices.length && Array.isArray(labels) && labels.length === invoices.length)
    const expected = new Map<string, string | null>()
    const free = new Set(payments.map((r) => r.id))
    for (const label of labels) {
      ok(Array.isArray(label) && label.length === 2)
      const [i, p] = label
      ok(typeof i === 'string' && !expected.has(i))
      ok(p === null || (typeof p === 'string' && free.delete(p)))
      expected.set(i, p)
    }
    const truth = invoices.map(({ id }) => {
      ok(expected.has(id))
      return expected.get(id)!
    })
    const data: Data = { invoices, payments, files: ['', ''], demo: false, currency: 'USD' }
    return { data, truth }
  })
}
