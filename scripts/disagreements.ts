// Exploratory breakdown of public test sets. No retraining, new thresholds or release decisions.
import { deepStrictEqual, strictEqual } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { settlements } from '../evaluation/settlements'
import { generate, rng } from '../evaluation/review-batches'
import { ordered, methods, rules } from '../src/core/orders'
import { forImport } from '../src/core/match'
import { inspectQueue } from '../src/core/inspectQueue'
import type { Data } from '../src/core/features'
function breakdown(files: { data: Data; truth: (string | null)[] }[]) {
  let onlyAI = 0,
    onlyRules = 0,
    both = 0,
    neither = 0,
    aiWithoutContext = 0,
    contextWithoutAI = 0,
    errors = 0,
    budget = 0
  const byMethod = Object.fromEntries(methods.map((m) => [m, 0]))
  const perFile = files.map(({ data, truth }) => {
    const q = inspectQueue(data, forImport(data)),
      k = Math.ceil(q.length / 5)
    budget += k
    const top = new Map(methods.map((m) => [m, new Set(ordered(q, m).slice(0, k))]))
    let difference = 0,
      wrong = 0
    for (const row of q) {
      if (truth[row.i] === data.payments[row.p].id) continue
      errors++
      wrong++
      for (const m of methods) byMethod[m] += Number(top.get(m)!.has(row))
      const ai = top.get('ai')!.has(row),
        context = top.get('context')!.has(row),
        anyRule = rules.some((m) => top.get(m)!.has(row))
      difference += Number(ai) - Number(context)
      if (ai && !context) aiWithoutContext++
      if (context && !ai) contextWithoutAI++
      if (ai && anyRule) both++
      else if (ai) onlyAI++
      else if (anyRule) onlyRules++
      else neither++
    }
    return { difference, wrong }
  })
  strictEqual(onlyAI + onlyRules + both + neither, errors)
  strictEqual(onlyAI + both, byMethod.ai)
  strictEqual(byMethod.ai - byMethod.context, aiWithoutContext - contextWithoutAI)
  // Paired file bootstrap, unstratified. Do not interpret as a real-world confidence interval.
  const rand = rng(73519)
  const samples = Array.from({ length: 2000 }, () => {
    let n = 0,
      d = 0
    for (let i = 0; i < files.length; i++) {
      const f = perFile[Math.floor(rand() * files.length)]
      n += f.difference
      d += f.wrong
    }
    return n / d
  }).sort((a, b) => a - b)
  const aiMinusContext = [samples[49], samples[1949]].map((v) => Number(v.toFixed(6)))
  return {
    files: files.length,
    budget,
    errors,
    byMethod,
    onlyAI,
    onlyRules,
    both,
    neither,
    aiWithoutContext,
    contextWithoutAI,
    aiMinusContext,
  }
}
const result = { v5: breakdown(generate('test')), v6: breakdown(settlements()) }
const path = 'evaluation/disagreements.json'
if (process.argv.includes('--record')) writeFileSync(path, JSON.stringify(result, null, 2) + '\n')
else deepStrictEqual(result, JSON.parse(readFileSync(path, 'utf8')))
console.log(result)
