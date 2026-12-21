import type { Batch } from '../worker/jobs'
import { type Pair, type Allocation, updateLink } from './match'
import type { Data } from './features'
import { outsideWindow } from './ranking'

type At = { at: number; row: Pair }
export type Decision = {
  invoice: number
  payment?: number
  before: Pair
  time: number
  removed?: At[]
  added?: At[]
  previousFree?: Pair
  freeIndex?: number
  group?: Allocation
}
export type Session = Batch & { past: Decision[]; future: Decision[] }
export function session(batch: Batch): Session {
  return { ...batch, past: [], future: [] }
}
export function amounts(d: Data, g: Allocation) {
  const billed = g.invoices.reduce((n, i) => n + d.invoices[i].amount, 0)
  const received = g.payments.reduce((n, p) => n + d.payments[p].amount, 0)
  return { billed, received, remaining: billed - received - g.fee }
}
function record(s: Session, after: Pair[], item: Decision): Session {
  const old = new Set(s.rows),
    next = new Set(after)
  const diff = (rows: Pair[], keep: Set<Pair>) => {
    const edits: At[] = []
    rows.forEach((row, at) => {
      if (!keep.has(row)) edits.push({ row, at })
    })
    return edits
  }
  return {
    ...s,
    rows: after,
    past: [...s.past, { ...item, removed: diff(s.rows, next), added: diff(after, old) }],
    future: [],
  }
}
export function allocate(s: Session, anchor: Pair, g: Allocation, time = Date.now()) {
  const { invoices, payments, fee } = g
  const left = new Set(invoices),
    right = new Set(payments)
  if (
    !s.rows.includes(anchor) ||
    anchor.group ||
    !left.size ||
    !right.size ||
    left.size !== invoices.length ||
    right.size !== payments.length ||
    (left.size > 1 && right.size > 1)
  )
    throw Error('Invalid allocation')
  if ((anchor.i != null && !left.has(anchor.i)) || (anchor.p != null && !right.has(anchor.p)))
    throw Error('Source is required')
  if (!Number.isSafeInteger(fee) || fee < 0 || fee > 1e12 || (left.size + right.size === 2 && !fee))
    throw Error('Invalid fee')
  const taken = s.rows.filter(
    (r) => (r.i != null && left.has(r.i)) || (r.p != null && right.has(r.p)),
  )
  if (
    taken.some((r) => r !== anchor && (r.group || r.status !== 'Unmatched')) ||
    taken.length !== left.size + right.size - Number(anchor.i != null && anchor.p != null)
  )
    throw Error('Record unavailable')
  if (amounts(s.data, g).remaining !== 0) throw Error('Unbalanced group')
  if (
    invoices.some((i) =>
      payments.some((p) => outsideWindow(s.data.invoices[i], s.data.payments[p])),
    )
  )
    throw Error('Date outside window')
  const group = { invoices: [...invoices], payments: [...payments], fee }
  const invoice = invoices[0],
    payment = payments[0]
  const joined: Pair = { i: invoice, p: payment, group, status: 'Approved' }
  const skip = new Set(taken)
  const rows = s.rows.flatMap((r) => (r === anchor ? [joined] : skip.has(r) ? [] : [r]))
  return record(s, rows, { invoice, payment, before: anchor, group, time })
}
export function decide(s: Session, row: Pair, payment?: number, time = Date.now()): Session {
  if (row.i == null || !s.rows.includes(row)) throw Error('Expected a current invoice')
  const item = { invoice: row.i, payment, before: row, time }
  if (!row.group) return record(s, updateLink(s.rows, row, payment), item)
  if (payment != null) throw Error('Release the whole group first')
  const loose: Pair[] = [
    ...row.group.invoices.map((i) => ({ i, status: 'Unmatched' as const })),
    ...row.group.payments.map((p) => ({ p, status: 'Unmatched' as const })),
  ]
  return record(
    s,
    s.rows.flatMap((r) => (r === row ? loose : [r])),
    item,
  )
}
// Index-based deltas also work after a structured clone. Never retain a second full dataset.
function apply(rows: Pair[], remove: At[], insert: At[]) {
  const gone = new Set(remove.map((r) => r.at))
  const kept = rows.filter((_, i) => !gone.has(i))
  const added = new Map(insert.map((r) => [r.at, r.row]))
  let index = 0
  return Array.from(
    { length: kept.length + insert.length },
    (_, at) => added.get(at) ?? kept[index++],
  )
}
export function undo(s: Session): Session {
  const last = s.past.at(-1)
  if (!last) return s
  let rows: Pair[]
  if (last.added && last.removed) rows = apply(s.rows, last.added, last.removed)
  else {
    // Version 2 snapshots stored a one-to-one edit instead of a list of rows.
    rows = s.rows
      .filter((y) => !(y.i == null && y.p === last.before.p))
      .map((y) => (y.i === last.invoice ? last.before : y))
    if (last.previousFree) rows.splice(last.freeIndex!, 0, last.previousFree)
  }
  return { ...s, rows, past: s.past.slice(0, -1), future: [...s.future, last] }
}
export function redo(s: Session): Session {
  const item = s.future.at(-1)
  if (!item) return s
  const rows =
    item.added && item.removed
      ? apply(s.rows, item.removed, item.added)
      : updateLink(s.rows, s.rows[item.invoice], item.payment)
  return { ...s, rows, past: [...s.past, item], future: s.future.slice(0, -1) }
}
