import type { Data, Entry } from './features'
// The remittance advice is displayed separately. The model only receives the two ledgers.
export const adviceFile = 'monthly-billing-demo.csv'
export function prioritySample(): Data {
  const invoices: Entry[] = [
    'Oak & Reed',
    'Pier Studio',
    'June Press',
    'Harbor Clay',
    'Sumac',
    'Riverside',
    'Linden',
    'Linden',
  ].map((party, i) => ({
    id: 'I' + (i + 1),
    party,
    amount: i >= 6 ? 180000 : 75000 + i * 12500,
    date: i === 6 ? '2026-01-01' : '2026-02-01',
    ref: i >= 6 ? (i === 6 ? 'JAN-07' : 'FEB-07') : 'B-' + (84 + i),
  }))
  const payments = invoices.slice(0, 7).map((a, i) => ({
    ...a,
    id: 'P' + (i + 1),
    ref: i === 6 ? '' : a.ref,
    date: '2026-02-0' + (3 + (i % 4)),
  }))
  return { demo: true, invoices, payments, currency: 'USD', files: [adviceFile, 'bank-demo.csv'] }
}
