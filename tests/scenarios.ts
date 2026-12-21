import type { Data, Entry } from '../src/core/features'
type Line = [string, number, string?, string?]
function make(name: string, invoices: Line[], payments: Line[], expected: (string | null)[]) {
  const entries = (items: Line[], prefix: string): Entry[] =>
    items.map(([party, amount, ref = '', date = ''], n) => ({
      party,
      amount: amount * 100,
      ref,
      date,
      id: prefix + (n + 1),
    }))
  const data: Data = {
    demo: false,
    currency: 'USD',
    files: ['invoices', 'payments'],
    invoices: entries(invoices, 'I'),
    payments: entries(payments, 'P'),
  }
  return { name, data, expected }
}
export const scenarios = [
  make(
    'Test deposit',
    [['Orbit Studio', 4850, 'A']],
    [
      ['Orbit Studio LLC', 1, 'A'],
      ['Orbit Studio LLC', 4700, 'A'],
    ],
    ['P2'],
  ),
  make('Missing reference, typo', [['Northstar Labs', 1200]], [['Northstar Lab', 1200]], ['P1']),
  make(
    'Same payment claimed twice',
    [
      ['June', 250],
      ['June', 250],
    ],
    [['June', 250]],
    [null, null],
  ),
  make('Korean prefix', [['주식회사 푸른길', 5750, 'D-12']], [['(주)푸른길', 5750, 'D12']], ['P1']),
  make(
    'Duplicate bank lines',
    [['Beacon', 300, 'B7']],
    [
      ['Beacon', 300, 'B7'],
      ['Beacon', 300, 'B7'],
    ],
    [null],
  ),
  make(
    'Unrelated payer reusing a reference',
    [['Maple House', 80, 'M']],
    [['QQQ', 80, 'M']],
    [null],
  ),
  make(
    'Two similar invoices',
    [
      ['Brightline', 1200, '101'],
      ['Brightline', 2000, '102'],
    ],
    [
      ['Brightline', 2000, '102'],
      ['Brightline', 1200],
    ],
    ['P2', 'P1'],
  ),
  make('Conflicting references', [['Lumen', 250, 'M1']], [['Lumen', 250, 'M2']], [null]),
  make(
    'No reference with fee',
    [['Willow', 500, '', '2026-10-05']],
    [['Willow LLC', 493, '', '2026-10-07']],
    ['P1'],
  ),
  make('Unrelated equal sum', [['Indigo', 500]], [['QQQ', 500]], [null]),
]
