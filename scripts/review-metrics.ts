import { deepStrictEqual, strictEqual, ok } from 'node:assert'
import type { Data } from '../src/core/features'
import { forImport } from '../src/core/match'
import { withPriority, priorityOrder } from '../src/core/review'
import { reviewSignals } from '../src/core/reviewSignals'

import { budgets, methods, risk, type Method } from '../src/core/orders'
export { rules, methods, budgets, type Method } from '../src/core/orders'
export function evaluateQueue(data: Data, truth: (string | null)[], checkOrder = true) {
  const source = forImport(data)
  const decorated = withPriority(data, source)
  const read = reviewSignals(data)
  let correct = 0,
    errors = 0,
    positive = 0
  const items = decorated.flatMap((r, k) => {
    const original = source[k]
    strictEqual(r.i, original.i)
    strictEqual(r.p, original.p)
    strictEqual(r.status, original.status)
    ok(r.status !== 'Matched' && r.status !== 'Approved')
    if (r.i == null) return []
    if (truth[r.i] != null) positive++
    if (r.p == null) return []
    const wrong = +(truth[r.i] !== data.payments[r.p].id)
    errors += wrong
    correct += 1 - wrong
    return [
      {
        i: r.i,
        p: data.payments[r.p].id,
        wrong,
        score: { ...risk(read(r)), ai: r.hint!.priority },
      },
    ]
  })
  const aiOrder = decorated
    .filter((r) => r.hint)
    .sort(priorityOrder)
    .map((r) => r.i)
  if (checkOrder) {
    const other = { ...data, payments: data.payments.slice().reverse() }
    const reverse = withPriority(other, forImport(other))
      .filter((r) => r.hint)
      .sort(priorityOrder)
    deepStrictEqual(
      aiOrder,
      reverse.map((r) => r.i),
    )
    deepStrictEqual(
      items.map((t) => t.p),
      reverse.sort((a, b) => a.i! - b.i!).map((r) => other.payments[r.p!].id),
    )
  }
  const hits = Object.fromEntries(
    methods.map((m) => {
      const queue = items.slice().sort((a, b) => b.score[m] - a.score[m] || a.i - b.i)
      if (m === 'ai')
        deepStrictEqual(
          queue.map((x) => x.i),
          aiOrder,
        )
      return [
        m,
        budgets.map((b) =>
          queue.slice(0, Math.ceil((items.length * b) / 100)).reduce((s, t) => s + t.wrong, 0),
        ),
      ]
    }),
  ) as Record<Method, number[]>
  return {
    hits,
    errors,
    correct,
    positive,
    n: data.invoices.length,
    slots: budgets.map((b) => Math.ceil((items.length * b) / 100)),
  }
}
export type Counts = ReturnType<typeof evaluateQueue>
export function summary(rows: Counts[], b = 1) {
  const total = (fn: (v: Counts) => number) => rows.reduce((s, row) => s + fn(row), 0)
  const errors = total((v) => v.errors),
    slots = total((v) => v.slots[b]),
    tp = total((v) => v.correct),
    fn = total((v) => v.positive) - tp
  const metrics = Object.fromEntries(
    methods.map((method) => {
      const found = total((v) => v.hits[method][b])
      return [
        method,
        { found, recall: found / Math.max(1, errors), precision: found / Math.max(1, slots) },
      ]
    }),
  ) as Record<Method, { found: number; recall: number; precision: number }>
  return {
    files: rows.length,
    invoices: total((v) => v.n),
    proposals: tp + errors,
    errors,
    slots,
    metrics,
    assignment: { tp, fp: errors, fn, f1: (2 * tp) / Math.max(1, 2 * tp + errors + fn) },
  }
}
