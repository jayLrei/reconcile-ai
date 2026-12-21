// Deliberately independent of the training generator and engine. All amounts are cents.
export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
    return (seed >>> 8) / 16777216
  }
}
export const regimes = ['routine', 'repeat', 'delayed'] as const
export type Regime = (typeof regimes)[number]
export type Mask = 'full' | 'noDates' | 'noRefs'
const businesses = [
  'Wren Harbor',
  '오름전기',
  'Melrose Gardens',
  'Marina Textiles',
  '마루인쇄',
  'Olive Foundry',
  '달빛가구',
  'Grand Orchard',
  'Skyrail Audio',
  'Snowbank Foods',
  '은솔산업',
  'Fennel Design',
]
const day = (offset: number) => new Date(Date.UTC(2024, 0, 1 + offset)).toISOString().slice(0, 10)
export function ledgers(split: 'dev' | 'test') {
  const seed = split === 'dev' ? 13007 : 937441
  const random = randomStream(seed)
  const int = (n: number) => Math.floor(n * random())
  const pick = <T>(items: T[]) => items[int(items.length)]
  const n = split === 'dev' ? 60 : 300
  return regimes.flatMap((regime, zone) =>
    Array.from({ length: n }, (_, b) => {
      const serial = zone * n + b
      const tag = (split === 'dev' ? 'D' : 'T') + (serial + 1).toString(36).padStart(3, '0')
      const start = int(250)
      const firms = Array.from(
        { length: 4 },
        (_, i) => businesses[(serial + i * 3) % businesses.length] + ' ' + tag,
      )
      const rates = firms.map(() => pick([10900, 38000, 72500, 120000, 385000]))
      type Line = { party: string; amount: number; ref: string; id: string; date: string }
      const invoices: Line[] = [],
        payments: Line[] = [],
        truth: (string | null)[] = []
      const repeat = regime === 'repeat',
        delayed = regime === 'delayed'
      function deposit(party: string, amount: number, ref: string, lag: number) {
        const id = 'P' + (payments.length + 1)
        payments.push({ party, amount, ref, id, date: day(lag) })
        return id
      }
      for (let i = 0; i < 6; i++) {
        const client = i % (repeat ? 2 : 4),
          party = firms[client],
          when = start + Math.floor(i / (repeat ? 2 : 4)) * (repeat ? 14 : 30) + int(4)
        const amount = random() < (repeat ? 0.9 : 0.5) ? rates[client] : 5000 + 100 * int(1800)
        const ref = random() < 0.14 ? '' : 'R-' + tag + '-' + i
        invoices.push({ id: 'I' + (i + 1), party, ref, date: day(when), amount })
        const change = random()
        const name =
          change < 0.38
            ? party
            : change < 0.58
              ? party + ' LLC'
              : change < 0.72
                ? party.slice(0, 2) + party.slice(3)
                : change < 0.92
                  ? party + ' HQ'
                  : pick(['Central Clearing', '정산대행'])
        const delay = delayed ? 25 + int(79) : repeat ? int(20) : int(11)
        const adj = random(),
          net =
            adj < 0.58
              ? amount
              : adj < 0.84
                ? amount - 100 * (1 + int(5))
                : Math.round(amount * (0.66 + random() * 0.4))
        const identifier = random() < (repeat ? 0.18 : delayed ? 0.38 : 0.7) ? ref : ''
        truth.push(random() < 0.21 ? null : deposit(name, net, identifier, when + delay))
        if (random() < (repeat ? 0.66 : 0.42)) {
          const decoy = pick([
            party + ' East',
            party + ' Express',
            party + ' South',
            party,
            firms[(client + 1) % 4],
          ])
          deposit(
            decoy,
            random() < 0.74 ? amount : amount + 100 * int(40),
            random() < 0.045 ? ref : '',
            when + int(45) - 5,
          )
        }
      }
      for (let i = payments.length - 1; i > 0; i--) {
        const j = int(i + 1)
        ;[payments[i], payments[j]] = [payments[j], payments[i]]
      }
      return {
        regime,
        truth,
        data: {
          invoices,
          payments,
          files: ['invoices', 'receipts'] as [string, string],
          currency: 'USD',
          demo: false,
        },
      }
    }),
  )
}
export type Case = ReturnType<typeof ledgers>[number]
export function masked(data: Case['data'], mask: Mask) {
  const transform = (r: Case['data']['payments'][number]) =>
    mask === 'full' ? r : { ...r, [mask === 'noDates' ? 'date' : 'ref']: '' }
  return { ...data, invoices: data.invoices.map(transform), payments: data.payments.map(transform) }
}
