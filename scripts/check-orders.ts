import { strictEqual, deepStrictEqual } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { settlements, profiles } from '../evaluation/settlements'
import { rng } from '../evaluation/review-batches'
import { forImport } from '../src/core/match'
import { inspectQueue } from '../src/core/inspectQueue'
import { ordered } from '../src/core/orders'
const modes = ['context', 'ai', 'hybrid', 'amount', 'value'] as const
type Mode = (typeof modes)[number]
const rows = settlements().map(({ data, truth, profile }) => {
  const q = inspectQueue(data, forImport(data)),
    n = Math.ceil(q.length * 0.2)
  const high = new Set(ordered(q, 'amount').slice(0, Math.ceil(q.length / 10)))
  const wrong = q.filter((t) => truth[t.i] !== data.payments[t.p].id)
  const totals = (v: typeof q) => ({
    hits: v.length,
    amount: v.reduce((s, r) => s + r.amount, 0),
    large: v.filter((t) => high.has(t)).length,
  })
  const before = q.map((r) => r.i)
  const reverse = { ...data, payments: [...data.payments].reverse() }
  const reversed = inspectQueue(reverse, forImport(reverse))
  const counts = Object.fromEntries(
    modes.map((m) => {
      const ranked = ordered(q, m)
      deepStrictEqual(
        ranked.map((r) => [r.i, data.payments[r.p].id]),
        ordered(reversed, m).map((r) => [r.i, reverse.payments[r.p].id]),
      )
      strictEqual(new Set(ranked.map((r) => r.i)).size, q.length)
      const seen = new Set(ranked.slice(0, n))
      return [m, totals(wrong.filter((r) => seen.has(r)))]
    }),
  ) as Record<Mode, ReturnType<typeof totals>>
  deepStrictEqual(
    before,
    q.map((r) => r.i),
  )
  return {
    profile,
    proposals: q.length,
    budget: n,
    unassigned: data.invoices.length - q.length,
    missed: truth.filter((t, i) => t != null && !q.some((r) => r.i === i)).length,
    wrong: totals(wrong),
    counts,
  }
})
function summary(v: typeof rows) {
  const total = (f: (r: (typeof rows)[number]) => number) => v.reduce((s, r) => s + f(r), 0)
  const errors = total((r) => r.wrong.hits),
    amount = total((r) => r.wrong.amount),
    large = total((r) => r.wrong.large)
  const measure = (m: Mode) => {
    const caught = total((r) => r.counts[m].hits)
    return {
      caught,
      recall: caught / errors,
      face: total((r) => r.counts[m].amount) / amount,
      large: total((r) => r.counts[m].large) / large,
    }
  }
  const metrics = Object.fromEntries(modes.map((m) => [m, measure(m)])) as Record<
    Mode,
    ReturnType<typeof measure>
  >
  const { ai, hybrid } = metrics
  return {
    files: v.length,
    proposals: total((r) => r.proposals),
    budget: total((r) => r.budget),
    errors,
    amount,
    large,
    correct: total((r) => r.proposals) - errors,
    unassigned: total((r) => r.unassigned),
    missed: total((r) => r.missed),
    metrics,
    delta: hybrid.recall - ai.recall,
    faceDelta: hybrid.face - ai.face,
  }
}
const full = summary(rows)
const strata = profiles.map((p) => rows.filter((r) => r.profile === p))
const cohorts = Object.fromEntries(strata.map((g, i) => [profiles[i], summary(g)]))
const rand = rng(81422)
const boot = Array.from({ length: 2000 }, () => {
  let s = 0,
    d = 0
  for (const group of strata)
    for (let k = 0; k < group.length; k++) {
      const r = group[Math.floor(rand() * group.length)]
      s += r.counts.hybrid.hits - r.counts.ai.hits
      d += r.wrong.hits
    }
  return s / d
}).sort((a, b) => a - b)
const ci = [boot[49], boot[1949]]
const selected =
  full.delta >= 0.02 &&
  ci[0] > 0 &&
  full.faceDelta >= -0.02 &&
  Object.values(cohorts).every((g) => g.delta >= -0.03)
    ? 'hybrid'
    : 'ai'
const raw =
  JSON.stringify(
    { full, cohorts, ci, selected },
    (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
    2,
  ) + '\n'
console.log({ full: { ...full, metrics: undefined }, ci, selected })
console.table(full.metrics)
console.table(
  Object.values(cohorts).map((g) => [
    g.metrics.context.recall,
    g.metrics.ai.recall,
    g.metrics.hybrid.recall,
  ]),
)
const path = 'evaluation/order-results.json'
if (process.argv.includes('--record')) writeFileSync(path, raw)
else deepStrictEqual(JSON.parse(raw), JSON.parse(readFileSync(path, 'utf8')))
