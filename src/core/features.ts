import { form } from './identity'
export type Entry = {
  party: string
  id: string
  ref: string
  date: string
  amount: number
}
export type Data = {
  invoices: Entry[]
  payments: Entry[]
  currency: string
  demo: boolean
  files: [string, string]
}

export function normalize(raw: string) {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/㈜|\(주\)|주식회사/gu, '')
    .replace(/\b(incorporated|inc|co|ltd|llc|limited|corp|corporation|plc|company)\b\.?/gu, '')
    .replace(/[^\p{L}\p{Number}]/gu, '')
}
export function keyName(item: Entry) {
  return normalize(item.party) || item.party.trim().toLowerCase()
}
export function keyRef(item: Entry) {
  return item.ref
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[\s_-]/g, '')
}
export function prepare(item: Entry) {
  const name = keyName(item)
  const padded = ' ' + name + ' '
  const grams = new Set(Array.from({ length: padded.length - 1 }, (_, i) => padded.slice(i, i + 2)))
  const code = keyRef(item)
  const day = item.date ? Date.parse(item.date) / 86400000 : NaN
  return { name, grams, code, day, amount: item.amount, form: form(item.party) }
}

export const featureNames = [
  'intercept',
  'sameName',
  'nameDice',
  'sameRef',
  'conflictingRef',
  'sameAmount',
  'amountProximity',
  'dateProximity',
]
export type Prepared = ReturnType<typeof prepare>
export function features(a: Prepared, b: Prepared) {
  let common = 0
  for (const part of a.grams) if (b.grams.has(part)) common++
  const similarity = (2 * common) / (a.grams.size + b.grams.size)
  const refs = !!(a.code && b.code)
  const ratio = Math.min(a.amount, b.amount) / Math.max(a.amount, b.amount)
  const days = b.day - a.day
  return [
    1,
    Number(a.name === b.name),
    similarity,
    Number(refs && a.code === b.code),
    Number(refs && a.code !== b.code),
    Number(a.amount === b.amount),
    ratio,
    Number.isFinite(days) ? Math.exp(-Math.abs(days - 3) / 15) : 0.35,
  ]
}
export function withAvailability(x: number[], missing: boolean) {
  return [...x.slice(0, 7), missing ? 0 : x[7], Number(missing)]
}
export function logistic(w: number[], x: number[]) {
  let logit = 0
  for (let i = 0; i < w.length; i++) logit += w[i] * x[i]
  return 1 / (1 + Math.exp(-logit))
}
