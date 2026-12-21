import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../src/core/demo'
import { reconcile } from '../src/core/match'
import { session, decide, undo, redo } from '../src/core/session'
const data = sample()
test('approve, reject, reuse an orphan and restore the exact order with undo and redo', () => {
  const a = session({ data, rows: reconcile(data) })
  const b = decide(a, a.rows[0], 0)
  const c = decide(b, b.rows[0])
  const d = decide(c, c.rows[3], 0)
  const initial = undo(undo(undo(d)))
  assert.deepEqual(initial.rows, a.rows)
  assert.deepEqual(redo(redo(redo(initial))), d)
  assert.equal(decide(initial, initial.rows[0]).future.length, 0)
  assert.throws(() => decide(c, b.rows[0], 0))
})
test('different payment replaces a link and is restored on undo', () => {
  const a = session({ data, rows: reconcile(data) })
  const b = decide(a, a.rows[0], 44)
  assert.deepEqual(undo(b).rows, a.rows)
  assert.equal(b.rows.at(-1)?.p, 0)
})
