import type { Entry, Data } from './features'
const names = [
  'Orbit Studio',
  'Layers',
  'Northstar',
  'Focalpoint',
  'Spherule',
  'Capsule',
  'Lumina',
  'Quotient',
  'Acme Labs',
  'Hourglass',
  'Brightline',
  'Stratum',
  'Vertigo',
  'Feather',
  'Cobalt Works',
  'Pearl Media',
  'Nexus Print',
  'Beacon Design',
  'Horizon Studio',
  'Atlas Supply',
  'Delta House',
  'Keystone',
  'Stellar Co',
  'Aster Labs',
  'Nova Health',
  'Grid Works',
  'Cloudline',
  'Canvas Press',
  'Pine & Oak',
  'Analog',
  'Daybreak',
  'Helio Group',
  'Bento Works',
  'Clearpath',
  'Glasswing',
  'Forma Studio',
  'June Labs',
  'Vertex',
  'Ultraviolet',
  'Token Studio',
  'Particle',
  'Crescent',
  'Ink & Paper',
  'Bridge Creative',
  'Linear Grove',
  'Clover Labs',
  'Savanna',
  'Kite Supply',
]
const amounts = [
  4850, 3200, 2740, 6120, 1890, 4300, 2450, 5600, 1575, 2960, 690, 9270, 3245, 2180, 4100, 4225,
  1620, 1580, 2900, 1950, 680, 6230, 7090, 1100, 3400, 4950, 1790, 2850, 5950, 840, 2160, 4800,
  5910, 1925, 6480, 810, 4130, 5490, 3570, 2725, 1100, 790, 935, 2400, 5300, 1190, 2465, 3820,
]
function date(n: number) {
  return '2026-11-' + String(n).padStart(2, '0')
}
export function sample(): Data {
  const invoices = names.map((party, i) => ({
    party,
    id: 'I' + (i + 1),
    date: date(26 - Math.floor(i / 2)),
    ref: 'INV-' + (1048 - i),
    amount: amounts[i] * 100,
  }))
  const payments: Entry[] = []
  const missing = [3, 16, 34, 43]
  const changes: Record<number, [string, number]> = {
    0: ['Orbit Studio LLC', -150],
    5: ['Capsule Digitl', 0],
    9: ['Hourglass', -125],
    13: ['Feather Co HQ', 0],
    22: ['Stellar Co', 50],
    28: ['Pine and Oak', 0],
    37: ['Vertex', -100],
    41: ['Crescent Pnt', 0],
  }
  invoices.forEach((inv, i) => {
    if (missing.includes(i)) return
    const change = changes[i]
    payments.push({
      ...inv,
      ref: [5, 13, 28, 41].includes(i) ? '' : inv.ref,
      id: 'P' + (payments.length + 1),
      party: change?.[0] || inv.party,
      amount: inv.amount + (change?.[1] || 0) * 100,
      date: date(26 - Math.floor(i / 2) + ((i * 11) % 4) + 1),
    })
  })
  // Reused reference and a small test deposit competing for the same invoice.
  payments.push({ ...payments[0], id: 'P45', amount: 100 })
  // Three transfers share the same amount and no reference. Date and name distinguish them.
  const extra = (party: string, amount: number, date: string) => {
    payments.push({ party, amount: amount * 100, date, ref: '', id: 'P' + (payments.length + 1) })
  }
  extra('Capsule Labs', 4300, '2026-12-07')
  extra('Capsule Digital', 4300, '2026-12-03')
  extra('Focalpoint', 3000, '2026-11-26')
  extra('Focalpoint', 3120, '2026-11-28')
  extra('Nexus / Bridge Group', 4020, '2026-11-29')
  return {
    demo: true,
    files: ['sample-invoices.csv', 'sample-payments.csv'],
    invoices,
    payments,
    currency: 'USD',
  }
}
