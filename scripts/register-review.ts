import assert from 'node:assert/strict'
import { rng } from '../evaluation/review-batches'
import { forImport } from '../src/core/match'
import { keyName } from '../src/core/features'
import { inspectQueue } from '../src/core/inspectQueue'
import { priorityOrder, withPriority } from '../src/core/review'
import { reviewSignals } from '../src/core/reviewSignals'
import { supportsSequence, sequenceFeatures, linear } from '../src/core/sequence'
import model from '../src/core/sequence-weights.json'
import { rules, ordered } from '../src/core/orders'
import type { RegisterBatch } from './registers'
export const names = [...rules, 'previous', 'chronology', 'noPosition', 'ai'] as const
type Name = (typeof names)[number]
const byName = <T>(fn: (method: Name) => T) =>
  Object.fromEntries(names.map((m) => [m, fn(m)])) as Record<Name, T>
export type Trace = Map<string, { correct: boolean; payment: string }>
export function scoreBatch(batch: RegisterBatch, seen?: Trace, monthly = false) {
  const { name, data, expected, sourceKeys, multi } = batch
  const rows = forImport(data),
    q = inspectQueue(data, rows)
  const reversed = { ...data, payments: data.payments.slice().reverse() }
  const repeat = inspectQueue(reversed, forImport(reversed))
  assert.deepEqual(
    ordered(q, 'ai').map((r) => [r.i, data.payments[r.p].id, r.scores.ai]),
    ordered(repeat, 'ai').map((r) => [r.i, reversed.payments[r.p].id, r.scores.ai]),
  )
  const decorated = withPriority(data, rows)
    .filter((r) => r.hint)
    .sort(priorityOrder)
  assert.deepEqual(
    ordered(q, 'ai').map((r) => r.i),
    decorated.map((r) => r.i),
  )
  const read = reviewSignals(data),
    signal = sequenceFeatures(data),
    on = supportsSequence(data)
  const extra = q.map((r) => {
    const s = read(rows[r.i])
    const { x, shifted } = signal(r.i, r.p, s, r.scores.previous)
    const wrong = expected[r.i] !== r.p,
      sameName = keyName(data.invoices[r.i]) === keyName(data.payments[r.p])
    const kind = !sameName
      ? 'name'
      : s.difference
        ? 'amount'
        : s.repeat || s.duplicate
          ? 'repeat'
          : 'unique'
    const payment = data.payments[r.p].date.slice(0, 7)
    const original = expected[r.i] >= 0 ? data.payments[expected[r.i]].date.slice(0, 7) : null
    const prior = seen?.get(sourceKeys[r.i])
    if (monthly) seen?.set(sourceKeys[r.i], { correct: !wrong, payment })
    const masked = x.map((v, j) =>
      ['shifted', 'invoiceLaterInSequence', 'earlierBill', 'balancedShift', 'beforeFirst'].includes(
        model.names[j],
      )
        ? 0
        : v,
    )
    // Evaluate the standalone rule on every workload, including months for
    // which the app intentionally skips the new model and its feature index.
    const chronology = Number(shifted || !!s.difference)
    if (on) assert.equal(chronology, r.scores.chronology)
    return {
      ...r,
      scores: { ...r.scores, chronology },
      wrong,
      kind,
      shifted,
      priorCorrect: !!prior?.correct,
      cross: original != null && payment !== original,
      noPosition: on ? linear(masked, model.weights) : r.scores.previous,
    }
  })
  const sort = (fn: (r: (typeof extra)[number]) => number) =>
    extra.slice().sort((a, b) => fn(b) - fn(a) || a.i - b.i)
  const orders = byName((m) => (m === 'noPosition' ? sort((v) => v.noPosition) : ordered(extra, m)))
  const errors = extra.filter((x) => x.wrong)
  const budgets = [10, 20, 40].map((percent) => {
    const slots = Math.ceil((q.length * percent) / 100)
    const picks = byName((m) => new Set(orders[m].slice(0, slots)))
    const hits = byName((m) => errors.filter((r) => picks[m].has(r)).length)
    const categories = ['repeat', 'amount', 'unique', 'name'].map((kind) => {
      const subset = errors.filter((r) => r.kind === kind)
      return {
        kind,
        total: extra.filter((r) => r.kind === kind).length,
        wrong: subset.length,
        v6: subset.filter((r) => picks.previous.has(r)).length,
        checklist: subset.filter((r) => picks.manual.has(r)).length,
        v7: subset.filter((r) => picks.ai.has(r)).length,
      }
    })
    return { percent, slots, hits, categories }
  })
  return {
    name,
    enabled: +on,
    bills: data.invoices.length,
    payments: data.payments.length,
    proposed: q.length,
    wrong: errors.length,
    groupErrors: errors.filter((r) => multi[r.p]).length,
    cross: errors.filter((r) => r.cross).length,
    priorCorrect: errors.filter((r) => r.priorCorrect).length,
    shifted: extra.filter((r) => r.shifted).length,
    wrongShifted: errors.filter((r) => r.shifted).length,
    budgets,
  }
}
type Score = ReturnType<typeof scoreBatch>
export function summary(parts: Score[]) {
  assert.ok(parts.length)
  const sum = (fn: (r: Score) => number) => parts.reduce((v, x) => v + fn(x), 0)
  const errors = sum((r) => r.wrong)
  const budgets = [0, 1, 2].map((j) => {
    const hits = byName((m) => sum((r) => r.budgets[j].hits[m]))
    const best = rules.reduce((a, b) => (hits[a] >= hits[b] ? a : b))
    return {
      percent: parts[0].budgets[j].percent,
      slots: sum((r) => r.budgets[j].slots),
      hits,
      best,
    }
  })
  const categories = parts[0].budgets[1].categories.map(({ kind }, j) => {
    const add = (key: 'total' | 'wrong' | 'v6' | 'checklist' | 'v7') =>
      sum((r) => r.budgets[1].categories[j][key])
    return {
      kind,
      total: add('total'),
      wrong: add('wrong'),
      v6: add('v6'),
      checklist: add('checklist'),
      v7: add('v7'),
    }
  })
  const gain = (m: Name) => {
    const rand = rng(7093),
      samples: number[] = []
    for (let n = 0; n < 2000; n++) {
      let net = 0,
        count = 0
      for (let j = 0; j < parts.length; j++) {
        const r = parts[Math.floor(rand() * parts.length)],
          h = r.budgets[1].hits
        net += h.ai - h[m]
        count += r.wrong
      }
      if (count) samples.push((100 * net) / count)
    }
    samples.sort((a, b) => a - b)
    const wins = parts.filter((r) => r.budgets[1].hits.ai > r.budgets[1].hits[m]).length
    const losses = parts.filter((r) => r.budgets[1].hits.ai < r.budgets[1].hits[m]).length
    return {
      wins,
      losses,
      interval: [0.025, 0.975].map((k) =>
        samples.length ? +samples[Math.floor(k * samples.length)].toFixed(3) : null,
      ),
    }
  }
  return {
    periods: parts.length,
    enabled: sum((v) => v.enabled),
    bills: sum((v) => v.bills),
    payments: sum((v) => v.payments),
    proposed: sum((v) => v.proposed),
    errors,
    groupErrors: sum((v) => v.groupErrors),
    cross: sum((v) => v.cross),
    priorCorrect: sum((v) => v.priorCorrect),
    shifted: sum((v) => v.shifted),
    wrongShifted: sum((v) => v.wrongShifted),
    categories,
    budgets,
    vsV6: gain('previous'),
    vsManual: gain('manual'),
    vsChronology: gain('chronology'),
  }
}
