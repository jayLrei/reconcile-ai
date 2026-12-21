import { deepStrictEqual, strictEqual } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { ledgers, masked, regimes, randomStream, type Case, type Mask } from '../evaluation/ledgers'
import { reconcile } from '../src/core/match'
import { strategies, activeStrategy, type Strategy } from '../src/core/ranking'
import type { Data } from '../src/core/features'

type Counts = {
  tp: number
  fp: number
  fn: number
  tn: number
  auto: number
  badAuto: number
  n: number
}
const zero = (): Counts => ({ tp: 0, fp: 0, fn: 0, tn: 0, auto: 0, badAuto: 0, n: 0 })
function predictions(d: Data, m: Strategy) {
  return reconcile(d, undefined, m)
    .filter((x) => x.i != null)
    .map((row) => ({
      id: row.p == null ? null : d.payments[row.p].id,
      auto: row.status === 'Matched',
    }))
}
function measure(d: Data, truth: (string | null)[], m: Strategy) {
  const rows = predictions(d, m)
  strictEqual(rows.length, truth.length)
  deepStrictEqual(rows, predictions({ ...d, payments: [...d.payments].reverse() }, m))
  const c = zero()
  for (const [i, r] of rows.entries()) {
    c.n++
    if (r.auto) c.auto++
    if (r.id === truth[i]) {
      if (r.id == null) c.tn++
      else c.tp++
    } else {
      if (r.id != null) c.fp++
      if (truth[i] != null) c.fn++
      if (r.auto) c.badAuto++
    }
  }
  return c
}
function stats(rows: Counts[]) {
  const c = zero()
  for (const r of rows) for (const k of Object.keys(c) as (keyof Counts)[]) c[k] += r[k]
  return {
    ...c,
    precision: c.tp / Math.max(1, c.tp + c.fp),
    recall: c.tp / Math.max(1, c.tp + c.fn),
    f1: (2 * c.tp) / Math.max(1, 2 * c.tp + c.fp + c.fn),
    coverage: (c.tp + c.fp) / c.n,
  }
}
function compare(cases: Case[], mask: Mask) {
  const sets = cases.map((c) => masked(c.data, mask))
  return strategies.map((method) => {
    const raw = sets.map((d, i) => measure(d, cases[i].truth, method))
    return { method, raw, stats: stats(raw) }
  })
}
function select() {
  const dev = ledgers('dev')
  const full = compare(dev, 'full'),
    missing = compare(dev, 'noDates')
  const scores = full.map(({ stats, method }, i) => ({
    method,
    combined: (stats.f1 + missing[i].stats.f1) / 2,
    precision: stats.precision,
  }))
  function best(start: number, end: number) {
    return scores
      .slice(start, end)
      .sort((a, b) => b.combined - a.combined || b.precision - a.precision)[0].method
  }
  return { scores, rule: best(0, 3), learned: best(3, 5) }
}
function interval(cases: Case[], ai: Counts[], rule: Counts[]) {
  const rng = randomStream(911)
  const groups = regimes.map((regime) => cases.flatMap((c, i) => (c.regime === regime ? [i] : [])))
  const deltas: number[] = []
  for (let n = 0; n < 2000; n++) {
    let a = 0,
      b = 0,
      c = 0,
      d = 0
    for (const group of groups)
      for (let j = 0; j < group.length; j++) {
        const k = group[Math.floor(rng() * group.length)]
        a += 2 * ai[k].tp
        b += ai[k].fp + ai[k].fn
        c += 2 * rule[k].tp
        d += rule[k].fp + rule[k].fn
      }
    deltas.push(a / Math.max(1, a + b) - c / Math.max(1, c + d))
  }
  deltas.sort((a, b) => a - b)
  return [deltas[49], deltas[1949]]
}
const dev = select()
console.log('Dev', dev)
if (process.argv.includes('--dev')) process.exit(0)
const cases = ledgers('test')
const report = (mask: Mask) => {
  const methods = compare(cases, mask)
  const a = methods.find((m) => m.method === dev.learned)!,
    b = methods.find((m) => m.method === dev.rule)!
  const delta = a.stats.f1 - b.stats.f1
  const ci = interval(cases, a.raw, b.raw)
  const result = Object.fromEntries(methods.map((m) => [m.method, m.stats]))
  console.log(
    mask,
    methods.map((x) => [
      x.method,
      x.stats.tp,
      x.stats.fp,
      x.stats.fn,
      x.stats.badAuto,
      +x.stats.f1.toFixed(5),
    ]),
    delta,
    ci,
  )
  const cohorts = Object.fromEntries(
    regimes.map((r) => [
      r,
      Object.fromEntries(
        methods.map((m) => [m.method, stats(m.raw.filter((_, i) => cases[i].regime === r))]),
      ),
    ]),
  )
  return { result, cohorts, delta, ci }
}
const full = report('full'),
  noDates = report('noDates'),
  noRefs = report('noRefs')
const a = full.result[dev.learned],
  b = full.result[dev.rule]
const gates = {
  f1: full.delta >= 0.01,
  lowerBound: full.ci[0] > 0,
  precision: a.precision >= b.precision - 0.01,
  noDates: noDates.delta >= -0.02,
  noRefs: noRefs.delta >= -0.02,
  autoErrors: a.badAuto <= b.badAuto,
}
const selected = Object.values(gates).every(Boolean) ? dev.learned : dev.rule
console.log({ gates, selected })
const raw =
  JSON.stringify(
    { dev, full, noDates, noRefs, gates, selected },
    (_k, v) => (typeof v === 'number' ? Number(v.toFixed(6)) : v),
    2,
  ) + '\n'
const file = 'evaluation/results.json'
if (process.argv.includes('--record')) writeFileSync(file, raw)
else {
  strictEqual(activeStrategy, selected, 'Production strategy diverged from the release decision')
  deepStrictEqual(
    JSON.parse(raw),
    JSON.parse(readFileSync(file, 'utf8')),
    'Benchmark drift: review the frozen protocol and results.',
  )
}
