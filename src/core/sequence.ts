import { keyName, keyRef, type Data, type Entry } from './features'
import type { Evidence } from './reviewSignals'

export const sequenceNames = [
  'bias',
  'baseMargin',
  'differentAmount',
  'repeat',
  'unbalanced',
  'shifted',
  'sameDayTie',
  'fast',
  'slow',
  'otherExact',
  'nameDiff',
  'regularLag',
  'many',
  'earlierBill',
  'invoiceLaterInSequence',
  'balancedShift',
  'earlyGap',
  'lateGap',
  'beforeFirst',
  'repeatOnBoth',
  'sameDay',
  'daysFromTypical',
]
export function supportsSequence(data: Data, ruleOnly = false) {
  if (data.invoices.length < 100 || data.payments.length < 100) return false
  // Keep the broad v6 order for short windows, remittance references and undated files.
  let low = '',
    high = ''
  for (const b of data.payments) {
    if (!b.date || keyRef(b)) return false
    if (!low || b.date < low) low = b.date
    if (!high || b.date > high) high = b.date
  }
  return (
    (ruleOnly || Date.parse(high) - Date.parse(low) >= 45 * 86400000) &&
    data.invoices.every((a) => !!a.date)
  )
}

const groupKey = (a: Entry) => JSON.stringify([keyName(a), a.amount])
type Cell = { first: number; last: number; total: number }
function positions(rows: Entry[]) {
  const groups = new Map<string, number[]>()
  rows.forEach((row, i) => {
    const key = groupKey(row),
      g = groups.get(key)
    if (g) g.push(i)
    else groups.set(key, [i])
  })
  const cells: Cell[] = []
  for (const ids of groups.values()) {
    ids.sort((a, b) => (rows[a].date < rows[b].date ? -1 : rows[a].date > rows[b].date ? 1 : 0))
    for (let j = 0; j < ids.length;) {
      let end = j
      while (end + 1 < ids.length && rows[ids[j]].date === rows[ids[end + 1]].date) end++
      const bucket = { first: j, last: end, total: ids.length }
      for (let k = j; k <= end; k++) cells[ids[k]] = bucket
      j = end + 1
    }
  }
  return { groups, cells }
}

// Only compare time order, never input position, source IDs or reference text.
export function sequenceFeatures(data: Data) {
  const a = positions(data.invoices),
    b = positions(data.payments)
  // A rough lag anchor for files without references. Use unique equal-amount
  // name groups only. These are observations, not confirmations.
  const gaps: number[] = []
  for (const [key, g] of a.groups) {
    if (g.length !== 1) continue
    const h = b.groups.get(key)
    if (h?.length !== 1) continue
    const gap =
      (Date.parse(data.payments[h[0]].date) - Date.parse(data.invoices[g[0]].date)) / 86400000
    if (gap >= 0 && gap <= 120) gaps.push(gap)
  }
  const typical =
    gaps.length >= 20 ? gaps.sort((x, y) => x - y)[Math.floor(gaps.length / 2)] : undefined
  return (i: number, p: number, s: Evidence, base: number) => {
    const bill = data.invoices[i],
      payment = data.payments[p]
    const sameName = keyName(bill) === keyName(payment),
      same = sameName && bill.amount === payment.amount
    const l = a.cells[i],
      r = b.cells[p],
      lag = s.days
    // Overlapping date ranks are not evidence of an inversion. Day ties share a range.
    const shifted = same && (l.first > r.last || r.first > l.last)
    const more = same && (l.total > 1 || r.total > 1)
    const otherExact = !same && (a.groups.has(groupKey(payment)) || b.groups.has(groupKey(bill)))
    const delta = typical != null && lag != null ? lag - typical : 0
    const x = [
      1,
      Math.max(-2, Math.min(2, base / 3)),
      +!!s.difference,
      +more,
      +(same && l.total !== r.total),
      +shifted,
      +(same && (l.first !== l.last || r.first !== r.last)),
      +(lag != null && lag <= 4),
      +(lag != null && lag >= 31),
      +otherExact,
      +!sameName,
      +(lag != null && lag >= 8 && lag <= 30),
      +(l.total >= 4 || r.total >= 4),
      +(more && l.first > 0),
      +(shifted && l.first > r.last),
      +(shifted && l.total === r.total),
      +(delta < -10),
      +(delta > 14),
      +(more && l.first === 0 && r.first === 0),
      +(same && l.total > 1 && r.total > 1),
      +(lag === 0),
      Math.min(2, Math.abs(delta) / 15),
    ]
    return { x, shifted }
  }
}
export const linear = (x: number[], weights: number[]) =>
  x.reduce((s, v, i) => s + v * weights[i], 0)
