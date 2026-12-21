import { type Entry, features, prepare, normalize } from '../src/core/features'
export function examples(count: number, seed: number, holdout = false) {
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const names = holdout
    ? [
        'Bramble Art',
        'Pinehill',
        '빛고을공방',
        'Glide Logistics',
        'Berry House',
        'Nuvola Print',
        'Dune Tech',
        'Nordik Lab',
      ]
    : [
        'Cricket Supplies',
        'Elm Medical',
        'Fable Systems',
        'Page Foods',
        'Ginkgo Group',
        'Jasper Health',
        '한빛전자',
        'Cactus Agency',
      ]
  const iso = (n: number) => new Date(Date.UTC(2025, 1, n)).toISOString().slice(0, 10)
  const pairs = []
  for (let i = 0; i < count; i++) {
    const yes = random() < 0.4
    const j = Math.floor(random() * names.length)
    const base = names[j],
      other = names[(j + 1) % names.length],
      start = Math.floor(random() * 80)
    const a: Entry = {
      party: base,
      id: 'A',
      ref: 'INV-' + i,
      amount: 100 * (50 + Math.floor(random() * 400)),
      date: iso(start),
    }
    const variant = random()
    const party = yes
      ? variant < 0.26
        ? base
        : variant < 0.52
          ? base + ' LLC'
          : variant < 0.75
            ? base.slice(0, 3) + base.slice(4)
            : variant < 0.93
              ? base + ' HQ'
              : other
      : variant < 0.16
        ? base
        : variant < 0.4
          ? base + ' II'
          : other
    const ref = random() < 0.44 ? '' : random() < (yes ? 0.93 : 0.03) ? a.ref : 'INV-' + (i + 1)
    const ratio =
      random() < (yes ? 0.71 : 0.22) ? 1 : random() < 0.5 ? 0.93 + random() * 0.13 : 0.4 + random()
    const b = {
      ...a,
      party,
      ref,
      amount: Math.round(a.amount * ratio),
      date: iso(start + Math.floor(yes ? random() * 18 : random() * 66 - 24)),
    }
    pairs.push({
      x: features(prepare(a), prepare(b)),
      yes,
      strict: normalize(a.party) === normalize(b.party) && a.amount === b.amount,
    })
  }
  return pairs
}
