// Separate v6 simulator. No matching or ranking functions are used to assign truth.
import type { Data, Entry } from '../src/core/features'
import { rng } from './review-batches'
export const profiles = ['installments', 'corporate', 'arrears', 'mixed'] as const
export function settlements() {
  const rand = rng(89343571),
    int = (n: number) => Math.floor(rand() * n)
  const pick = <T>(a: T[]) => a[int(a.length)]
  function shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = int(i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const date = (n: number) => new Date(Date.UTC(2026, 0, n + 1)).toISOString().slice(0, 10)
  return profiles.flatMap((profile, zone) =>
    Array.from({ length: 120 }, (_, k) => {
      const count = profile === 'installments' ? 10 : profile === 'corporate' ? 30 : 15
      const companies = Array.from({ length: count }, (_, j) => {
        const root = ['Oakland', 'Cielo', 'Iris', 'Redwood', '서해', '단풍', '은하', '명진'][
            (j + k) % 8
          ],
          i = (Math.floor(j / 8) + zone + k) % 5
        return {
          party:
            root +
            ' ' +
            (/[가-힣]/.test(root)
              ? ['건설', '물류', '푸드', '유통', '기획']
              : ['Foods', 'Logistics', 'Trading', 'Glass', 'Books'])[i],
          amount: pick([21800, 48500, 99000, 168000, 720000, 2100000]) * (rand() < 0.11 ? 10 : 1),
          cycle: pick([14, 28, 30]),
          lag: pick([2, 5, 11, 20, 32]),
        }
      })
      const payments: Entry[] = [],
        left: { e: Entry; truth: string | null }[] = []
      function deposit(party: string, ref: string, amount: number, time: number) {
        const id = 'P' + (payments.length + 1)
        payments.push({
          id,
          party,
          ref,
          amount,
          date: rand() < (profile === 'mixed' ? 0.38 : 0.04) ? '' : date(time),
        })
        return id
      }
      for (let i = 0; i < 60; i++) {
        const firm = companies[i % count],
          party = firm.party,
          series = Math.floor(i / count),
          start = firm.cycle * series + int(8)
        const ref = 'B' + k + '-' + (100 + i)
        const amount =
          rand() < (profile === 'installments' ? 0.94 : 0.48)
            ? firm.amount
            : 100 * (35 + int(5000)) * (rand() < 0.08 ? 50 : 1)
        const id = 'I' + (1 + i)
        const e = {
          id,
          party,
          ref: rand() < 0.11 ? '' : ref,
          amount,
          date: rand() < (profile === 'mixed' ? 0.23 : 0.05) ? '' : date(start),
        }
        const v = rand()
        const alias =
          v < 0.5
            ? party
            : v < 0.65
              ? party.toUpperCase() + ' Co.'
              : v < 0.76
                ? party.replace(/.$/, '')
                : v < 0.86
                  ? 'WIRE ' + party
                  : v < 0.95
                    ? party + ' Seoul'
                    : 'Agent 21'
        const shared = rand() < (profile === 'corporate' ? 0.8 : profile === 'mixed' ? 0.12 : 0.32)
        const payRef = shared ? ref : rand() < 0.12 ? 'X' + int(12) : ''
        const r = rand(),
          net =
            r < 0.7
              ? amount
              : r < 0.86
                ? amount - pick([25, 200, 800])
                : Math.round(amount * (0.51 + rand() * 0.54))
        const time =
          start + firm.lag + int(7) - 3 + (profile === 'arrears' ? pick([-15, 18, 31, 60, 125]) : 0)
        const truth =
          rand() < (profile === 'arrears' ? 0.29 : 0.15) ? null : deposit(alias, payRef, net, time)
        left.push({ e, truth })
        if (rand() < 0.45) {
          const u = rand()
          deposit(
            u < 0.38 ? party : u < 0.6 ? party + ' Intl' : pick(companies).party,
            rand() < 0.07 ? ref : '',
            rand() < 0.6 ? amount : Math.round(amount * (0.85 + rand() * 0.35)),
            start + int(70) - 3,
          )
        }
      }
      shuffle(left)
      shuffle(payments)
      const data: Data = {
        invoices: left.map((a) => a.e),
        payments,
        files: ['synthetic billing', 'synthetic bank'],
        demo: false,
        currency: 'USD',
      }
      return { profile, data, truth: left.map((a) => a.truth) }
    }),
  )
}
