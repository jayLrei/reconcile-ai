// Separate from v4. Generate source events first, then independently shuffle both statements.
// There is no engine dependency. Opaque IDs are used only to check the answer.
import type { Data, Entry } from '../src/core/features'
export const groups = ['standard', 'recurring', 'slow', 'sparse'] as const
export type Ledger = { data: Data; truth: (string | null)[]; group: string }
export function rng(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const roots = {
  train: ['Lake', 'Wing', 'Aurora', 'Novus', '그림', '상아', '바람', '사계'],
  dev: ['Prairie', 'Loop', 'Maple', 'Apex', '샘물', '소나기', '솔잎', '재능'],
  test: ['Meridian', 'Beacon', 'Hatch', 'Oriel', '반달', '정원', '가람', '지평'],
}
const suffixes = ['Media', 'Design', 'Works', 'Supply', 'Labs', 'Print', 'Market', 'Express']
const ko = ['상사', '디자인', '물산', '개발', '기술', '정밀', '전자', '운송']
type Split = keyof typeof roots
const day = (d: number) => new Date(Date.UTC(2025, 0, 1 + d)).toISOString().slice(0, 10)
export function generate(part: Split) {
  const r = rng({ train: 8166401, dev: 13629845, test: 780563309 }[part])
  const int = (n: number) => Math.floor(r() * n)
  const pick = <T>(v: T[]) => v[int(v.length)]
  function mix<T>(v: T[]) {
    for (let i = v.length - 1; i > 0; i--) {
      const j = int(i + 1)
      ;[v[i], v[j]] = [v[j], v[i]]
    }
    return v
  }
  const count = { train: 240, dev: 50, test: 100 }[part]
  return groups.flatMap((group, z) =>
    Array.from({ length: count }, (_, n): Ledger => {
      const recurring = group === 'recurring',
        slow = group === 'slow',
        sparse = group === 'sparse'
      const people = recurring ? 8 : 24
      const start = int(130),
        cycle = pick([14, 21, 30]),
        typical = slow ? pick([40, 55, 70]) : pick([3, 7, 12])
      const clients = Array.from({ length: people }, (_, i) => {
        const a = i % 8,
          b = Math.floor(i / 8),
          korean = a >= 4
        const root = roots[part][a]
        const name = root + ' ' + (korean ? ko : suffixes)[(b + n + z) % 8]
        const amount = pick([9500, 22000, 65000, 180000, 500000, 1900000])
        return { name, amount, korean, delay: Math.max(1, typical + int(11) - 5) }
      })
      type Client = (typeof clients)[number]
      function variant(c: Client) {
        const x = r(),
          s = c.name,
          j = 1 + int(s.length - 2)
        if (x < 0.46) return s
        if (x < 0.6) return c.korean ? '(주)' + s : s + ' Ltd.'
        if (x < 0.76) return s.slice(0, j) + s.slice(j + 1)
        if (x < 0.88) return s + pick(c.korean ? [' 본점', ' 정산'] : [' Central', ' Group'])
        if (x < 0.95) return s.split(' ').reverse().join(' ')
        return c.korean ? '입금대행' : 'Clearing service'
      }
      const payments: Entry[] = [],
        invoices: { entry: Entry; label: string | null }[] = []
      const deposit = (party: string, ref: string, amount: number, d: number) => {
        const id = 'P' + (payments.length + 1)
        payments.push({ id, party, amount, ref, date: r() < (sparse ? 0.64 : 0.06) ? '' : day(d) })
        return id
      }
      const missRef = sparse ? 0.94 : recurring ? 0.77 : 0.45
      for (let i = 0; i < 48; i++) {
        const c = clients[i % people],
          d = start + Math.floor(i / people) * cycle + int(6)
        const amount = r() < (recurring ? 0.85 : 0.53) ? c.amount : 100 * (75 + int(3800))
        const ref = 'INV-' + (10000 + n * 50 + i)
        const entry = {
          id: 'I' + (i + 1),
          ref: r() < (sparse ? 0.48 : 0.09) ? '' : ref,
          party: c.name,
          amount,
          date: r() < (sparse ? 0.32 : 0.04) ? '' : day(d),
        }
        const fee = r(),
          target =
            fee < 0.65
              ? amount
              : fee < 0.84
                ? amount - pick([50, 150, 300, 500])
                : Math.round(amount * (0.66 + r() * 0.4))
        const lag = r() < 0.18 ? int(101) : Math.max(0, c.delay + int(17) - 8)
        const label =
          r() < 0.19 ? null : deposit(variant(c), r() < missRef ? '' : ref, target, d + lag)
        invoices.push({ entry, label })
        // An independent unrelated receipt may share the customer, invoice number or amount.
        if (r() < 0.46) {
          const u = r(),
            neighbor = pick(clients)
          const name =
            u < 0.36
              ? variant(c)
              : u < 0.65
                ? c.name + pick(c.korean ? [' 서부', ' 공장'] : [' North', ' Stores'])
                : variant(neighbor)
          const value =
            r() < 0.63 ? amount : r() < 0.52 ? neighbor.amount : amount + int(5000) - 2000
          deposit(name, r() < 0.04 ? ref : '', value, d + int(slow ? 105 : 55) - 4)
        }
      }
      mix(invoices)
      mix(payments)
      return {
        data: {
          invoices: invoices.map((i) => i.entry),
          payments,
          files: ['synthetic', 'synthetic'],
          demo: false,
          currency: 'USD',
        },
        truth: invoices.map((i) => i.label),
        group,
      }
    }),
  )
}
