import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

import assert from 'node:assert/strict'
import Papa from 'papaparse'

import { rng } from '../evaluation/review-batches'
import type { Entry, Data } from '../src/core/features'
export const base = 'evaluation/private/weho-v6'
export const archive = ['7kgt-b5t8', 'yai6-dpmb', 'e46y-98wp', 'b8ph-69yc', 'y2yz-icwv']
const date = (s: string) => {
  const m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  const t = m ? m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : s.slice(0, 10)
  return /^\d{4}-\d\d-\d\d$/.test(t) &&
    Number.isFinite(Date.parse(t)) &&
    new Date(t).toISOString().startsWith(t)
    ? t
    : ''
}
function cents(s: string) {
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN
  return Math.round(Number(s) * 100)
}
type Row = {
  source: string
  check: string
  key: string
  party: string
  ref: string
  code: string
  paid: number
  invoice: number
  day: string
  issued: string
}
function group<T>(rows: T[], k: (r: T) => string) {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const v = k(r)
    if (!m.has(v)) m.set(v, [])
    m.get(v)!.push(r)
  }
  return [...m.values()]
}
export const earlier = ['jaed-p39k', 'cz69-a684', 'by9g-vc9g', 'yjid-9pyh']
export const later = ['5d72-njxw']
export function readRegisters(ids: string[], start: string, end: string) {
  const meta: unknown[] = []
  const all: Row[] = ids.flatMap((source) => {
    const buf = readFileSync(join(base, source + '.csv'))
    const p = Papa.parse<Record<string, string>>(buf.toString('utf8'), {
      header: true,
      skipEmptyLines: 'greedy',
    })
    assert.equal(p.errors.length, 0)
    assert.ok(p.data.length && p.data.length < 50000)
    assert.ok(p.meta.fields?.includes('vendor_name'))
    const sourceRows = p.data.map((r) => ({
      ...r,
      check: r.check,
      check_status: r.check_status ?? r.status,
      check_date: r.check_date ?? r.date,
      invoice_amount: r.invoice_amount ?? r.inv_amt,
      invoice_date: r.invoice_date ?? r.inv_date,
      invoice_number: r.invoice_number ?? r.inv_no,
      amount_paid: r.amount_paid ?? r.amt_paid,
      vendor_code: r.vendor_code,
      vendor_name: r.vendor_name,
    }))
    const rows = sourceRows
      .filter((r) => r.check_status.trim().toLowerCase() === 'issued')
      .map((r) => ({
        source,
        check: r.check.trim(),
        key: JSON.stringify([r.vendor_code.trim(), r.invoice_number.trim().toUpperCase()]),
        code: r.vendor_code.trim(),
        party: r.vendor_name.trim(),
        ref: r.invoice_number.trim(),
        paid: cents(r.amount_paid),
        invoice: cents(r.invoice_amount),
        day: date(r.invoice_date),
        issued: date(r.check_date),
      }))
    meta.push({
      source,
      raw: p.data.length,
      issued: rows.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
    })
    return rows
  })
  const checks = group(all, (r) => r.check)
  assert.ok(all.every((r) => r.check && r.issued))
  assert.ok(
    checks.every((g) => g.every((r) => r.issued === g[0].issued && r.code === g[0].code)),
    'Ambiguous check batch',
  )
  const inWindow = checks.filter((g) => g[0].issued >= start && g[0].issued <= end)
  const unique = new Set(
    group(inWindow.flat(), (r) => r.key)
      .filter((g) => g.length === 1)
      .map((g) => g[0].key),
  )
  const eligible = inWindow.filter((g) =>
    g.every(
      (r) =>
        r.check &&
        r.code &&
        r.party &&
        r.ref &&
        r.day &&
        r.issued &&
        r.paid > 0 &&
        r.invoice > 0 &&
        r.code === g[0].code &&
        r.party === g[0].party &&
        r.issued === g[0].issued &&
        r.source === g[0].source &&
        unique.has(r.key),
    ),
  )
  const clean = eligible.filter((g) => g.length === 1)
  const info = {
    meta,
    issuedRows: all.length,
    checks: checks.length,
    windowChecks: inWindow.length,
    single: inWindow.filter((g) => g.length === 1).length,
    eligible: eligible.length,
    clean: clean.length,
    differentAmounts: clean.filter(([r]) => r.invoice !== r.paid).length,
    lateOrPrepaid: clean.filter(
      ([r]) => r.day > r.issued || Date.parse(r.issued) - Date.parse(r.day) > 120 * 86400000,
    ).length,
  }
  return { info, clean, eligible }
}
export function periodBatches(set: Row[][], quarter = false, byDocumentDate = false) {
  const period = (d: string) =>
    quarter ? d.slice(0, 4) + 'Q' + Math.ceil(+d.slice(5, 7) / 3) : d.slice(0, 7)
  const sourceByDate = new Map(
    group(set.flat(), (r) => period(r.day)).map((g) => [period(g[0].day), g]),
  )
  const batches = group(set, (g) => period(g[0].issued)).sort((a, b) =>
    a[0][0].issued.localeCompare(b[0][0].issued),
  )
  return batches.map((gs) => {
    const name = period(gs[0][0].issued)
    const seed = (s: string) => rng([...s].reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, 33))
    function dated<T>(input: T[], date: (v: T) => string, lane: string) {
      const rand = seed(name + lane)
      return input
        .map((v) => ({ v, tie: rand() }))
        .sort((a, b) => date(a.v).localeCompare(date(b.v)) || a.tie - b.tie)
        .map((x) => x.v)
    }
    const payGroups = dated(gs, (g) => g[0].issued, 'B'),
      source = dated(byDocumentDate ? (sourceByDate.get(name) ?? []) : gs.flat(), (r) => r.day, 'A')
    const payments: Entry[] = payGroups.map((g, i) => ({
      id: 'P' + i,
      date: g[0].issued,
      amount: g.reduce((a, r) => a + r.paid, 0),
      party: g[0].party,
      ref: '',
    }))
    const invoices: Entry[] = source.map((r, i) => ({
      id: 'I' + i,
      date: r.day,
      amount: r.invoice,
      party: r.party,
      ref: r.ref,
    }))
    const truth = new Map(
      payGroups.flatMap((g, p) => g.map((r) => [r, g.length === 1 ? p : -1] as const)),
    )
    const expected = source.map((r) => truth.get(r) ?? -1)
    assert.equal(
      new Set(expected.filter((i) => i >= 0)).size,
      payGroups.filter((g) => g.length === 1 && (!byDocumentDate || period(g[0].day) === name))
        .length,
    )
    const data: Data = { files: ['', ''], demo: false, currency: 'USD', invoices, payments }
    return {
      name,
      data,
      expected,
      sourceKeys: source.map((r) => [r.check, r.key, r.issued].join('/')),
      multi: payGroups.map((g) => g.length > 1),
    }
  })
}
export function development() {
  return readRegisters(archive, '2020-07-01', '2025-06-30')
}
export type RegisterBatch = ReturnType<typeof periodBatches>[number]
