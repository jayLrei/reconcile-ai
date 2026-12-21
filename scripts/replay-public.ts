import { readFileSync, writeFileSync } from 'node:fs'
import { deepStrictEqual, ok } from 'node:assert/strict'
import { development, periodBatches, earlier, later, readRegisters } from './registers'
import { scoreBatch, summary, type Trace } from './register-review'

type Panel = ReturnType<typeof development>
function replay(panel: Panel) {
  const trace: Trace = new Map()
  const monthly = periodBatches(panel.clean).map((b) => scoreBatch(b, trace, true))
  const quarterly = periodBatches(panel.clean, true).map((b) => scoreBatch(b, trace))
  const byDate = periodBatches(panel.clean, true, true).map((b) => scoreBatch(b))
  const mixed = periodBatches(panel.eligible, true).map((b) => scoreBatch(b))
  return { monthly, quarterly, byDate, mixed }
}
function tables(v: ReturnType<typeof replay>) {
  return {
    monthly: summary(v.monthly),
    quarterly: summary(v.quarterly),
    byDate: summary(v.byDate),
    mixed: summary(v.mixed),
  }
}
const older = readRegisters(earlier, '2016-07-01', '2020-06-30')
const dev = development()
const recent = readRegisters(later, '2025-07-01', '2026-06-30')
const labels = new Set<string>()
for (const set of [older, dev, recent]) {
  for (const [r] of set.clean) {
    const key = JSON.stringify([r.check, r.issued, r.code, r.ref])
    ok(!labels.has(key), 'Duplicate source payment')
    labels.add(key)
  }
}
const past = replay(older),
  historical = replay(dev),
  future = replay(recent)
const joint = {
  quarterly: [...past.quarterly, ...future.quarterly],
  monthly: [...past.monthly, ...future.monthly],
  byDate: [...past.byDate, ...future.byDate],
  mixed: [...past.mixed, ...future.mixed],
}
const holdout = tables(joint)
const q = holdout.quarterly,
  d = holdout.byDate
const delta = (v: typeof q) =>
  (100 * (v.budgets[1].hits.ai - v.budgets[1].hits.previous)) / Math.max(1, v.errors)
const accepted =
  q.periods >= 12 &&
  q.errors >= 100 &&
  delta(q) >= 3 &&
  (q.vsV6.interval[0] ?? 0) > 0 &&
  q.budgets[1].hits.ai >= q.budgets[1].hits.manual &&
  delta(d) >= -2 &&
  delta(holdout.mixed) >= -2
const report = {
  accepted,
  inputs: { older: older.info, development: dev.info, recent: recent.info },
  development: tables(historical),
  older: tables(past),
  recent: tables(future),
  holdout,
  series: joint.quarterly.map((v) => ({
    period: v.name,
    slots: v.budgets[1].slots,
    errors: v.wrong,
    ai: v.budgets[1].hits.ai,
    previous: v.budgets[1].hits.previous,
    manual: v.budgets[1].hits.manual,
    chronology: v.budgets[1].hits.chronology,
  })),
}
const path = 'evaluation/register-results.json'
if (process.argv.includes('--record')) writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
else deepStrictEqual(report, JSON.parse(readFileSync(path, 'utf8')))
console.log({ accepted })
for (const [name, v] of Object.entries(holdout)) {
  const u = v.budgets[1]
  console.log(
    name,
    v.periods,
    v.enabled,
    v.bills,
    v.proposed,
    v.errors,
    u.slots,
    u.hits,
    v.vsV6,
    v.vsChronology,
  )
}
