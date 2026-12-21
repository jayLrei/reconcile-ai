import { keyName, keyRef, type Entry } from './features'

const maxBucket = 48
export function buckets(e: Entry) {
  const name = keyName(e),
    ref = keyRef(e)
  return [
    ref ? 'r:' + ref : '',
    'n:' + name,
    'a:' + e.amount,
    'p:' + name.slice(0, 4),
    's:' + name.slice(-4),
  ]
}
// A null bucket is too broad to use. Never index just the first portion of it.
export function buildIndex(payments: Entry[], skip: Uint8Array) {
  const map = new Map<string, number[] | null>()
  payments.forEach((p, i) => {
    if (skip[i]) return
    for (const key of buckets(p)) {
      if (!key) continue
      const entries = map.get(key)
      if (!entries) {
        if (entries === undefined) map.set(key, [i])
        continue
      }
      if (entries.length >= maxBucket) map.set(key, null)
      else entries.push(i)
    }
  })
  return (a: Entry) => {
    const seen = new Set<number>()
    for (const key of buckets(a)) for (const p of map.get(key) ?? []) seen.add(p)
    return seen
  }
}
export function uniqueRefs(entries: Entry[]) {
  const refs = new Map<string, number>()
  entries.forEach((e, i) => {
    const ref = keyRef(e)
    if (ref) refs.set(ref, refs.has(ref) ? -1 : i)
  })
  return refs
}
