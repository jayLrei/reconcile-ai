import type { Data } from './features'
export function safetySample(): Data {
  const entry = (id: string, party: string, dollars: number, ref = '') => ({
    id,
    party,
    amount: dollars * 100,
    ref,
    date: id.startsWith('I') ? '2026-01-02' : '2026-01-05',
  })
  return {
    demo: true,
    currency: 'USD',
    files: ['sample-invoices.csv', 'sample-payments.csv'],
    invoices: [
      entry('I1', 'Pine Lab', 1000),
      entry('I2', 'Atlas Co.', 800, 'ABC-01'),
      entry('I3', 'Northwind', 1000),
      entry('I4', 'Elm Works', 1000),
    ],
    payments: [
      entry('P1', 'Pine Lab', 600),
      entry('P2', 'Pine Lab', 400),
      entry('P3', 'Atlas LLC', 800, 'ABC-01'),
      entry('P4', 'Northwind', 500),
      entry('P5', 'Northwind', 300),
      entry('P6', 'Northwind', 200),
      entry('P7', 'Elm Works', 600),
      entry('P8', 'Elm Works', 400),
      entry('P9', 'Elm Works', 700),
      entry('P10', 'Elm Works', 300),
    ],
  }
}
