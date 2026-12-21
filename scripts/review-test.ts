import { deepStrictEqual, strictEqual } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { generate, groups, rng } from '../evaluation/review-batches'
import { evaluateQueue, rules, summary, type Counts } from './review-metrics'
const development = summary(generate('dev').map((c) => evaluateQueue(c.data, c.truth)))
const selected = rules
  .slice()
  .sort((a, b) => development.metrics[b].found - development.metrics[a].found)[0]
console.log('Development only', selected, development)
if (process.argv.includes('--dev')) process.exit(0)
const test = generate('test')
function interval(strata: Counts[][]) {
  const random = rng(60871)
  const values = Array.from({ length: 2000 }, () => {
    let delta = 0,
      errors = 0
    for (const group of strata)
      for (let i = 0; i < group.length; i++) {
        const item = group[Math.floor(random() * group.length)]
        delta += item.hits.ai[1] - item.hits[selected][1]
        errors += item.errors
      }
    return delta / Math.max(1, errors)
  }).sort((a, b) => a - b)
  return [values[49], values[1949]]
}
function run(mask?: 'ref' | 'date') {
  const all = test.map(({ data, truth }) => {
    const hide = (x: (typeof data.invoices)[number]) => (mask ? { ...x, [mask]: '' } : x)
    return evaluateQueue(
      { ...data, invoices: data.invoices.map(hide), payments: data.payments.map(hide) },
      truth,
    )
  })
  const strata = groups.map((g) => all.filter((_, i) => test[i].group === g))
  const compare = (rows: Counts[]) => {
    const { metrics, errors, slots } = summary(rows)
    return {
      errors,
      slots,
      ai: metrics.ai.recall,
      rule: metrics[selected].recall,
      delta: metrics.ai.recall - metrics[selected].recall,
    }
  }
  const cohorts = Object.fromEntries(groups.map((g, i) => [g, compare(strata[i])]))
  return {
    primary: summary(all),
    at10: summary(all, 0),
    at40: summary(all, 2),
    delta: compare(all).delta,
    ci: interval(strata),
    cohorts,
  }
}
const full = run(),
  noDates = run('date'),
  noRefs = run('ref')
const gates = {
  lift: full.delta >= 0.03,
  interval: full.ci[0] > 0,
  cohorts: Object.values(full.cohorts).every((c) => c.delta >= -0.03),
  noDates: noDates.delta >= -0.03,
  noRefs: noRefs.delta >= -0.03,
}
const enable = Object.values(gates).every(Boolean)
const raw =
  JSON.stringify(
    { development, selected, full, noDates, noRefs, gates, enable },
    (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
    2,
  ) + '\n'
const path = 'evaluation/review-results.json'
if (process.argv.includes('--record')) writeFileSync(path, raw)
else {
  deepStrictEqual(JSON.parse(raw), JSON.parse(readFileSync(path, 'utf8')))
  strictEqual(enable, true, 'The deployed review queue must pass its frozen adoption checks')
}
console.log('Final', full.primary, full.ci, full.cohorts, { gates, enable })
