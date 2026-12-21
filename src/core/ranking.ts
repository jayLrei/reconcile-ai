import model from './weights.json'
import dropout from './dropout.json'
import { incompatible } from './identity'
import { withAvailability } from './features'
import { features, prepare, logistic, type Entry, type Prepared } from './features'

export const signals = (a: Entry, b: Entry) => features(prepare(a), prepare(b))
export const rawScore = (x: number[]) => logistic(model.weights, x)
// Use the model for identity likelihood, then discount proportionally for
// different amounts. This ordering score is not a probability of settlement.
export const rank = (x: number[]) => rawScore(x) * x[6]
export const strategies = ['rules', 'equal', 'weighted', 'model', 'dropout'] as const
export type Strategy = (typeof strategies)[number]
// Chosen by evaluation/protocol.md. The challenger remains available for side-by-side inspection.
export const activeStrategy: Strategy = 'weighted'
export function similarity(x: number[], missing: boolean, method: Strategy) {
  switch (method) {
    case 'rules':
      return x[6]
    case 'equal':
      return (x[2] + x[6] + x[7]) / 3
    case 'weighted':
      return missing ? (x[2] + x[6]) / 2 : 0.4 * x[2] + 0.4 * x[6] + 0.2 * x[7]
    case 'model':
      return rank(x)
    case 'dropout':
      return logistic(dropout.weights, withAvailability(x, missing)) * x[6]
  }
}
export function score(a: Entry, b: Entry, method: Strategy = activeStrategy) {
  return similarity(signals(a, b), !a.date || !b.date, method)
}
export const maxLag = 120
export function outsideWindow(a: Entry, b: Entry) {
  if (!a.date || !b.date) return false
  const days = (Date.parse(b.date) - Date.parse(a.date)) / 86400000
  return days < 0 || days > maxLag
}
export function candidate(
  a: Prepared,
  b: Prepared,
  strategy: Strategy = activeStrategy,
  minScore = strategy === 'weighted' ? 0.77 : 0.5,
) {
  const lag = b.day - a.day
  if (lag < 0 || lag > maxLag || incompatible(a.form, b.form)) return
  const x = features(a, b)
  const [, , dice, sameRef, conflict, , ratio] = x
  if (conflict || ratio < 0.5 || dice < (sameRef ? 0.3 : 0.48)) return
  const value = similarity(x, !Number.isFinite(lag), strategy)
  if (!sameRef && value < minScore) return
  return value + (sameRef ? 1 : 0)
}
export type Top = { id: number; rank: number; second: number }
export function offer(list: (Top | undefined)[], key: number, id: number, rank: number) {
  const prev = list[key]
  if (!prev || rank > prev.rank) list[key] = { id, rank, second: prev?.rank ?? -1 }
  else prev.second = Math.max(prev.second, rank)
}
export function clearWinner(top?: Top): top is Top {
  return !!top && top.rank - top.second > 0.02
}
