import { keyName, keyRef, type Data, type Entry } from './features'
import { form, incompatible } from './identity'
import { outsideWindow } from './ranking'

// Reserve exact two- or three-part proposals before scoring individual payments.
// Never choose the first combination when several can settle the same invoice.
export function splitIndex(data: Data, used: Uint8Array) {
  const index = new Map<string, number[] | null>()
  data.payments.forEach((b, p) => {
    if (used[p]) return
    const key = keyName(b)
    const list = index.get(key)
    if (list === undefined) index.set(key, [p])
    else if (list && list.length === 64) index.set(key, null)
    else if (list) list.push(p)
  })
  return (a: Entry) => {
    const list = index.get(keyName(a))
    if (!list || list.length < 2) return
    const code = keyRef(a),
      legal = form(a.party)
    const parts: number[] = []
    let single = false
    for (const p of list) {
      const b = data.payments[p]
      if (
        outsideWindow(a, b) ||
        incompatible(legal, form(b.party)) ||
        (code && keyRef(b) && code !== keyRef(b))
      )
        continue
      if (b.amount === a.amount) single = true
      if (b.amount < a.amount) parts.push(p)
    }
    if (parts.length < 2) return
    const byAmount = new Map<number, number[]>()
    let result: number[] | undefined
    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j],
        amount = data.payments[p].amount
      for (let i = -1; i < j; i++) {
        const needed = a.amount - amount - (i < 0 ? 0 : data.payments[parts[i]].amount)
        const matches = byAmount.get(needed)
        if (!matches) continue
        if (result || single || matches.length > 1) return 'ambiguous' as const
        result = i < 0 ? [p, matches[0]] : [parts[i], p, matches[0]]
      }
      const list = byAmount.get(amount)
      if (list) list.push(p)
      else byAmount.set(amount, [p])
    }
    return result
  }
}
