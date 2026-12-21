import type { Batch } from '../worker/jobs'
import { updateLink, type Pair } from './match'

export type Decision = {
  invoice: number
  payment?: number
  before: Pair
  freeIndex: number
  previousFree?: Pair
  time: number
}
export type Session = Batch & { past: Decision[]; future: Decision[] }
export function session(batch: Batch): Session {
  return { ...batch, past: [], future: [] }
}
export function decide(s: Session, row: Pair, payment?: number, time = Date.now()): Session {
  if (row.i == null || s.rows[row.i] !== row) throw Error('Expected a current invoice')
  const freeIndex = payment == null ? -1 : s.rows.findIndex((p) => p.i == null && p.p === payment)
  const item = {
    invoice: row.i,
    payment,
    before: row,
    freeIndex,
    previousFree: s.rows[freeIndex],
    time,
  }
  return { ...s, rows: updateLink(s.rows, row, payment), past: [...s.past, item], future: [] }
}
export function undo(s: Session): Session {
  const last = s.past.at(-1)
  if (!last) return s
  const rows = s.rows
    .filter((y) => !(y.i == null && y.p === last.before.p))
    .map((y) => (y.i === last.invoice ? last.before : y))
  if (last.previousFree) rows.splice(last.freeIndex, 0, last.previousFree)
  return { ...s, rows, past: s.past.slice(0, -1), future: [...s.future, last] }
}
export function redo(s: Session): Session {
  const item = s.future.at(-1)
  if (!item) return s
  return {
    ...s,
    rows: updateLink(s.rows, s.rows[item.invoice], item.payment),
    past: [...s.past, item],
    future: s.future.slice(0, -1),
  }
}
