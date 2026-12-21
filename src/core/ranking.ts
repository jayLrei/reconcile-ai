import model from './weights.json'
import { features, prepare, logistic, type Entry, type Prepared } from './features'

export const signals = (a: Entry, b: Entry) => features(prepare(a), prepare(b))
export const rawScore = (x: number[]) => logistic(model.weights, x)
// Use the model for identity likelihood, then discount proportionally for
// different amounts. This ordering score is not a probability of settlement.
export const rank = (x: number[]) => rawScore(x) * x[6]
export const score = (a: Entry, b: Entry) => rank(signals(a, b))
export type Strategy = 'model' | 'rules'
export const maxLag = 120
export function outsideWindow(a: Entry, b: Entry) {
  if (!a.date || !b.date) return false
  const days = (Date.parse(b.date) - Date.parse(a.date)) / 86400000
  return days < 0 || days > maxLag
}
export function candidate(a: Prepared, b: Prepared, strategy: Strategy = 'model') {
  const lag = b.day - a.day
  if (lag < 0 || lag > maxLag) return
  const x = features(a, b)
  const [, , dice, sameRef, conflict, , ratio] = x
  if (conflict || ratio < 0.5 || dice < (sameRef ? 0.3 : 0.48)) return
  const value = strategy === 'model' ? rank(x) : ratio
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
