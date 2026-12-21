import Papa from 'papaparse'
import type { Entry, Data } from './features'
import type { Pair } from './match'
import { amounts } from './session'
export type Grid = { headers: string[]; rows: unknown[][]; name: string }
export const currencies = ['USD', 'EUR', 'GBP', 'KRW', 'JPY', 'CAD', 'AUD', 'INR']
export const minor = (currency: string) => (['KRW', 'JPY'].includes(currency) ? 1 : 100)
const money = new Map<string, Intl.NumberFormat>()
export function format(value: number, currency: string) {
  let formatter = money.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    })
    money.set(currency, formatter)
  }
  return formatter.format(value / minor(currency))
}
export const numberString = (amount: number, currency: string) =>
  (amount / minor(currency)).toFixed(minor(currency) === 1 ? 0 : 2)
export function parseAmount(input: unknown, currency: string) {
  let s = String(input ?? '')
    .trim()
    .replace(/\s+/g, '')
  const expected: Record<string, string> = {
    USD: '$',
    CAD: '$',
    AUD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    KRW: '₩',
    JPY: '¥',
  }
  if (s.startsWith(currency)) s = s.slice(3)
  if (s.startsWith(expected[currency])) s = s.slice(1)
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(s))
    throw Error('Use a positive amount such as 1250 or 1,250.50')
  const [raw, decimal = ''] = s.replaceAll(',', '').split('.')
  const max = minor(currency) === 1 ? 0 : 2
  if (decimal.slice(max).replaceAll('0', '')) throw Error('Too many decimal places for ' + currency)
  const amount = Number(raw) * minor(currency) + Number(decimal.slice(0, max).padEnd(max, '0'))
  if (amount <= 0 || !Number.isSafeInteger(amount) || amount > 1e12)
    throw Error('Amount outside the supported range')
  return amount
}
function isoDate(input: unknown) {
  if (input == null || input === '') return ''
  if (input instanceof Date) return input.toISOString().slice(0, 10)
  const v = String(input).trim().replace(/[./]/g, '-')
  const parts = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!parts) throw Error('Use YYYY-MM-DD or skip the date column')
  const normalized = parts[1] + '-' + parts[2].padStart(2, '0') + '-' + parts[3].padStart(2, '0')
  const d = new Date(normalized)
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== normalized)
    throw Error('Invalid date')
  return normalized
}
const aliases = {
  party: [
    'customer',
    'customername',
    'client',
    'counterparty',
    'name',
    'business',
    'merchant',
    'payer',
    'vendor',
    'sender',
    'company',
    '거래처',
    '거래처명',
    '고객명',
    '업체명',
    '입금자',
    '입금자명',
    '상호명',
    '송금인',
    '거래처이름',
  ],
  amount: [
    'amount',
    'amountpaid',
    'paid',
    'total',
    'value',
    'invoiceamount',
    'paymentamount',
    'credit',
    'payment',
    '금액',
    '합계',
    '입금',
    '입금액',
    '입금금액',
    '총액',
    '매출',
    '매출액',
    '매출금액',
    '청구금액',
  ],
  ref: [
    'reference',
    'ref',
    'invoiceid',
    'invoice',
    'invoiceno',
    'invoicenumber',
    'paymentreference',
    '송장번호',
    '참조번호',
    '청구번호',
    '거래번호',
    '인보이스번호',
  ],
  date: [
    'date',
    'paiddate',
    'paymentdate',
    'invoicedate',
    'issuedate',
    'transactiondate',
    '날짜',
    '일자',
    '거래일자',
    '매출일',
    '입금일',
    '발행일',
    '입금일자',
  ],
}
export type Column = keyof typeof aliases
export type Mapping = Record<Column, number>
export const columns = Object.keys(aliases) as Column[]
export function guess(headers: string[]): Mapping {
  return Object.fromEntries(
    columns.map((key) => [
      key,
      headers.findIndex((h) =>
        aliases[key].includes(h.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')),
      ),
    ]),
  ) as Mapping
}
export function grid(name: string, table: unknown[][], max = 1000): Grid {
  const clean = table.filter((r) => r.some((v) => v != null && String(v).trim() !== ''))
  if (clean.length < 2) throw Error('Include a header and at least one transaction.')
  const headers = clean[0].map((v, i) => String(v ?? '').trim() || 'Column ' + (i + 1))
  if (headers.length < 2 || headers.length > 80 || clean.length > max + 1)
    throw Error(
      max === 1000
        ? 'Use 2–80 columns and up to 1,000 rows per file.'
        : 'Use 2–80 columns and up to 100,000 rows per file.',
    )
  const rows = clean.slice(1)
  if (
    rows.some(
      (r) =>
        r.length > headers.length && r.slice(headers.length).some((v) => String(v ?? '').trim()),
    )
  )
    throw Error('Extra columns detected. Quote amounts that contain commas.')
  return { name, headers, rows }
}
export function parseCSV(name: string, text: string) {
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', '\t', ';', '|'],
  })
  if (parsed.errors.some((e) => e.type === 'Quotes'))
    throw Error('Check the quotation marks in this CSV.')
  return grid(name, parsed.data, 100000)
}
export function entries(g: Grid, m: Mapping, currency: string, prefix: string): Entry[] {
  if (m.party < 0 || m.amount < 0) throw Error(g.name + ' — select a name and an amount.')
  const selected = Object.values(m).filter((n) => n >= 0)
  if (new Set(selected).size !== selected.length)
    throw Error(g.name + ' — choose a different column for each field.')
  const currencyCol = g.headers.findIndex((h) => /^(currency|통화|통화코드)$/i.test(h))
  let sum = 0
  return g.rows.map((row, i) => {
    try {
      const party = String(row[m.party] ?? '').trim(),
        ref = String(row[m.ref] ?? '').trim()
      if (!party || party.length > 180 || ref.length > 180)
        throw Error('Check the name and reference (180 character limit)')
      const given = String(row[currencyCol] ?? '')
        .trim()
        .toUpperCase()
      if (given && given !== currency) throw Error('Currency differs from ' + currency)
      const amount = parseAmount(row[m.amount], currency)
      sum += amount
      if (!Number.isSafeInteger(sum)) throw Error('Total exceeds the safe integer limit.')
      return {
        party,
        ref,
        amount,
        date: isoDate(row[m.date]),
        id: prefix + (i + 1),
      }
    } catch (e) {
      throw Error(g.name + ' · record ' + (i + 1) + ' — ' + (e as Error).message)
    }
  })
}
const safe = (v: string) => (/^[\s\u0000-\u001f]*[=+@－\-＝＋＠]/.test(v) ? "'" + v : v)
export function exportCSV(data: Data, pairs: Pair[]) {
  const n = (x: number) => numberString(x, data.currency)
  return (
    '\uFEFF' +
    Papa.unparse([
      [
        'Status',
        'Currency',
        'Invoice row',
        'Customer',
        'Invoice ref',
        'Invoice date',
        'Invoiced',
        'Payment row',
        'Payer',
        'Payment ref',
        'Payment date',
        'Received',
        'Group ID',
        'Fee',
        'Difference',
      ],
      ...pairs.flatMap((pair) => {
        const group = pair.group
        const line = (i: number | undefined, p: number | undefined, first: boolean) => {
          const a = i == null ? undefined : data.invoices[i],
            b = p == null ? undefined : data.payments[p]
          return [
            pair.status,
            data.currency,
            a?.id ?? '',
            safe(a?.party ?? ''),
            safe(a?.ref ?? ''),
            a?.date ?? '',
            a ? n(a.amount) : '',
            b?.id ?? '',
            safe(b?.party ?? ''),
            safe(b?.ref ?? ''),
            b?.date ?? '',
            b ? n(b.amount) : '',
            group ? 'G-' + data.invoices[group.invoices[0]].id : '',
            group && first ? n(group.fee) : '',
            first
              ? n(group ? amounts(data, group).remaining : (a?.amount || 0) - (b?.amount || 0))
              : '',
          ]
        }
        if (!group) return [line(pair.i, pair.p, true)]
        return Array.from(
          { length: Math.max(group.invoices.length, group.payments.length) },
          (_, k) => line(group.invoices[k], group.payments[k], k === 0),
        )
      }),
    ])
  )
}
export function sampleCSV(items: Entry[], invoice: boolean) {
  return (
    Papa.unparse([
      [invoice ? 'Customer' : 'Payer', 'Reference', 'Date', 'Amount', 'Currency'],
      ...items.map((r) => [r.party, r.ref, r.date, numberString(r.amount, 'USD'), 'USD']),
    ]) + '\r\n'
  )
}
export function download(filename: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
