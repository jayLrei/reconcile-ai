import type { Evidence } from './reviewSignals'
export const rules = ['input', 'difference', 'weakScore', 'reference', 'manual', 'context'] as const
export const methods = [...rules, 'ai'] as const
export type Method = (typeof methods)[number]
export const budgets = [10, 20, 40] as const
export function risk(s: Evidence) {
  const { score, name, ratio, days, ref, duplicate, repeat, usedRef, median } = s
  const missing = +!ref,
    repeats = +(repeat > 0),
    rivals = +(duplicate > 0)
  const off = days == null ? 0.35 : Math.min(1, Math.abs(days - (median ?? 5)) / 25)
  const penalties =
    1.2 * missing +
    0.8 * repeats +
    0.6 * rivals +
    0.6 * off +
    0.7 * (1 - name) +
    0.6 * (1 - ratio) +
    0.5 * +(usedRef > 0)
  return {
    input: 0,
    difference: s.difference,
    weakScore: 1 - score,
    reference: missing + 1 - score,
    manual: penalties,
    context:
      missing * (1 + 0.9 * repeats + 0.65 * rivals + off + 1.8 * (1 - name)) +
      0.8 * +(usedRef > 0) +
      0.4 * (1 - score) +
      0.1 * off,
  }
}

type Direct = Method | 'previous' | 'chronology'
export type Order = Direct | 'hybrid' | 'value' | 'amount'
export type EntryRank = { i: number; amount: number; scores: Record<Direct, number> }

export function ordered<T extends EntryRank>(items: T[], mode: Order): T[] {
  const sort = (m: Direct) => items.slice().sort((a, b) => b.scores[m] - a.scores[m] || a.i - b.i)
  if (mode === 'chronology')
    return items
      .slice()
      .sort(
        (a, b) =>
          b.scores.chronology - a.scores.chronology ||
          b.scores.manual - a.scores.manual ||
          a.i - b.i,
      )
  if (mode === 'amount') return items.slice().sort((a, b) => b.amount - a.amount || a.i - b.i)
  if (mode === 'value') {
    const exposure = (r: T) => r.amount / (1 + Math.exp(-r.scores.ai))
    return items.slice().sort((a, b) => exposure(b) - exposure(a) || a.i - b.i)
  }
  if (mode !== 'hybrid') return sort(mode)
  // Reciprocal rank fusion. The constant stabilizes the first few positions.
  const ai = sort('ai'),
    context = sort('context')
  const weight = new Map<number, number>()
  ai.forEach((v, j) => weight.set(v.i, 3 / (10 + j)))
  context.forEach((v, j) => weight.set(v.i, weight.get(v.i)! + 1 / (10 + j)))
  return ai.sort((a, b) => weight.get(b.i)! - weight.get(a.i)! || a.i - b.i)
}
