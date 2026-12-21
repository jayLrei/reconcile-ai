import { deepStrictEqual, strictEqual } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { ledgers, masked, regimes, randomStream, type Case, type Mask } from '../evaluation/ledgers'
import { stats, measure, type Counts } from './metrics'
import { strategies, activeStrategy } from '../src/core/ranking'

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
