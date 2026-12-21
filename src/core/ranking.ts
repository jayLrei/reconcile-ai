import model from './weights.json'
import { features, prepare, logistic, type Entry, type Prepared } from './features'

export const signals = (a: Entry, b: Entry) => features(prepare(a), prepare(b))
export const rawScore = (x: number[]) => logistic(model.weights, x)
// Use the model for identity likelihood, then discount proportionally for
// different amounts. This ordering score is not a probability of settlement.
export const rank = (x: number[]) => rawScore(x) * x[6]
export const score = (a: Entry, b: Entry) => rank(signals(a, b))
export function candidate(a: Prepared, b: Prepared) {
  const x = features(a, b)
  const [, sameName, dice, sameRef, conflict, , ratio] = x
  if (conflict || ratio < 0.5 || dice < (sameRef ? 0.3 : 0.48)) return
  const value = rank(x)
  if (!sameRef && value < 0.5) return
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
