import { useState, useMemo, useDeferredValue, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, CheckCircle2, Search, SlidersHorizontal } from 'lucide-react'
import { Comparison, type Action } from './Comparison'
import { format } from '../core/files'
import type { Batch } from '../worker/jobs'
import { identifier, type Pair } from '../core/match'
import { useCopy } from '../lang'

import { optionsIndex } from '../core/options'
import { priorityOrder } from '../core/review'
import { adviceFile } from '../core/prioritySample'
import './priority.css'
import { labels, type SortPlan } from './Orders'
import { ArrowRightLeft } from 'lucide-react'
import { amounts } from '../core/session'
const PAGE = 7
const approved = (r: Pair) => r.status === 'Matched' || r.status === 'Approved'
export default function Workspace({
  data,
  rows,
  change,
  plan,
  compare,
}: {
  plan?: SortPlan
  compare: () => void
  data: Batch['data']
  rows: Pair[]
  change: Action
}) {
  const t = useCopy()
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>(() =>
    rows.some((r) => !approved(r)) ? 'open' : 'all',
  )
  const [prioritize, setPriority] = useState(!!plan || !data.demo || data.files[0] === adviceFile)
  const enabled = prioritize && filter === 'open'
  const [term, search] = useState(''),
    query = useDeferredValue(term.toLowerCase().trim())
  const [pos, select] = useState(() => {
      if (plan) return plan.focus == null ? 0 : Math.max(0, plan.indices.indexOf(plan.focus))
      if (data.files[0] === adviceFile) return 0
      const query = new URLSearchParams(location.search).get('case')
      if (!data.demo || !query || new URLSearchParams(location.search).get('study') === '1')
        return 0
      const target = (
        { safety: 0, evidence: 0, review: 0, rank: 5, split: 3, batch: 16, fee: 9 } as Record<
          string,
          number
        >
      )[query]
      return Math.max(
        0,
        rows.filter((r) => !approved(r)).findIndex((r) => r.i === target),
      )
    }),
    [view, setView] = useState(() => (data.demo || plan?.focus != null) && innerWidth <= 800),
    [menu, options] = useState(false)
  const [sort, sortBy] = useState(false),
    [differences, onlyDiff] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const invoice = (r: Pair) => (r.i == null ? undefined : data.invoices[r.i])
  const payment = (r: Pair) => (r.p == null ? undefined : data.payments[r.p])
  const gap = (r: Pair) =>
    r.group
      ? amounts(data, r.group).remaining
      : (invoice(r)?.amount || 0) - (payment(r)?.amount || 0)
  const done = useMemo(() => rows.filter(approved).length, [rows])
  const free = useMemo(() => new Set(rows.filter((r) => r.i == null).map((r) => r.p)), [rows])
  const ranked = useMemo(() => optionsIndex(data, rows), [data, rows])
  const positions = useMemo(
    () => (plan ? new Map(plan.indices.map((i, j) => [i, j])) : null),
    [plan],
  )
  const shown = useMemo(() => {
    const keep = (r: Pair) =>
      (filter === 'all' || approved(r) === (filter === 'done')) &&
      (!differences || gap(r) !== 0) &&
      (!query ||
        (r.group
          ? [
              ...r.group.invoices.map((i) => data.invoices[i]),
              ...r.group.payments.map((p) => data.payments[p]),
            ]
          : [invoice(r), payment(r)]
        ).some((e) => e && [e.party, e.ref, e.date, e.id].join(' ').toLowerCase().includes(query)))
    const result = rows.filter(keep)
    if (enabled && positions) {
      const rank = (r: Pair) =>
        r.status === 'Review'
          ? (positions.get(r.i ?? -1) ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER
      result.sort((a, b) => rank(a) - rank(b))
    } else if (enabled) result.sort(priorityOrder)
    else if (sort) result.sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)))
    return result
  }, [data, rows, filter, differences, sort, query, enabled, positions])
  const scored = useMemo(() => shown.reduce((n, r) => n + Number(!!r.hint), 0), [shown])
  const current = Math.min(pos, Math.max(0, shown.length - 1)),
    row = shown[current]
  const start = Math.floor(current / PAGE) * PAGE
  const reset = () => {
    select(0)
    setView(false)
  }
  const activate = (i: number) => {
    select(i)
    setView(true)
    if (innerWidth <= 800) window.scrollTo(0, 0)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') {
        setView(false)
        options(false)
      }
      if ((e.target as Element)?.matches('input,select,textarea,button')) return
      if (e.key === '/' && (!view || innerWidth > 800)) {
        e.preventDefault()
        searchRef.current?.focus()
      }
      if (e.key === 'ArrowDown' && current + 1 < shown.length) {
        e.preventDefault()
        select(current + 1)
      }
      if (e.key === 'ArrowUp' && current > 0) {
        e.preventDefault()
        select(current - 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [view, current, shown.length])
  const tabs = [
    ['open', t('To review', '검토할 항목'), rows.length - done],
    ['done', t('Linked', '연결됨'), done],
    ['all', t('All', '전체'), rows.length],
  ] as const
  return (
    <div className={'desk' + (view && row ? ' focused' : '')}>
      <section className="queue">
        <div className="tabs">
          {tabs.map(([k, label, num]) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => {
                setFilter(k)
                reset()
              }}
            >
              {label} <span>{num.toLocaleString()}</span>
            </button>
          ))}
        </div>
        <div className="tools">
          <label className="search">
            <Search />
            <input
              ref={searchRef}
              type="search"
              placeholder={t('Search name or reference', '거래처명, 참조번호 검색')}
              aria-label={t('Search transactions', '거래 검색')}
              value={term}
              onChange={(e) => {
                search(e.target.value)
                reset()
              }}
            />
          </label>
          <button
            className="icon frame"
            aria-expanded={menu}
            aria-label={t('Sort and filter', '정렬 및 필터')}
            onClick={() => options(!menu)}
          >
            <SlidersHorizontal />
          </button>
        </div>
        {menu && (
          <div className="filter">
            <label>
              <input
                type="checkbox"
                checked={differences}
                onChange={(e) => {
                  onlyDiff(e.target.checked)
                  reset()
                }}
              />
              {t('Differences only', '차액만 보기')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={sort}
                onChange={(e) => {
                  if (e.target.checked) setPriority(false)
                  sortBy(e.target.checked)
                  reset()
                }}
              />
              {t('Largest difference first', '차액 큰 순')}
            </label>
          </div>
        )}
        {filter === 'open' && scored > 0 && (
          <button
            type="button"
            className="reviewSwitch"
            aria-pressed={enabled}
            onClick={() => {
              setPriority(!prioritize)
              sortBy(false)
              reset()
            }}
          >
            <span className="queueMark" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {plan ? labels(t)[plan.mode] : t('AI review order', 'AI 검토 순서')}
            <span className="switchKnob" aria-hidden="true" />
          </button>
        )}
        {filter === 'open' && rows.some((r) => r.status === 'Review') && (
          <button className="compareNow" onClick={compare}>
            <ArrowRightLeft />
            {t('Compare orders', '검토 순서 비교')}
          </button>
        )}
        <div className="items">
          {shown.slice(start, start + PAGE).map((r, i) => {
            const item = (invoice(r) || payment(r))!,
              diff = gap(r),
              count = r.status === 'Review' || r.status === 'Unmatched' ? ranked(r).length : 0
            return (
              <button
                key={identifier(r)}
                aria-pressed={i + start === current}
                aria-label={
                  (r.i == null
                    ? t('Inspect payment ' + item.id + ' from ', '입금 ' + item.id + ' 확인 ')
                    : t('Inspect ', '거래 확인 ')) + item.party
                }
                onClick={() => activate(i + start)}
              >
                <span className="itemName">
                  <b>
                    {enabled && r.hint && <span className="queueNumber">{i + start + 1}</span>}
                    {item.party}
                  </b>
                  <small>
                    {r.group ? 'G-' + item.id : item.ref || item.id} ·{' '}
                    {format(r.group ? amounts(data, r.group).billed : item.amount, data.currency)}
                  </small>
                </span>
                <span className={'tag ' + r.status}>
                  {r.group
                    ? t('Allocated', '배분 완료')
                    : r.split?.every((p) => free.has(p))
                      ? t(r.split.length + ' payments', '입금 ' + r.split.length + '건')
                      : r.reason === 'entity'
                        ? t('Verify name', '법인 확인')
                        : r.reason === 'splitConflict'
                          ? t('Verify split', '분할 확인')
                          : enabled && r.hint?.repeat
                            ? t('Check period', '청구 월 확인')
                            : r.reason === 'exact'
                              ? t('Verify link', '일치 확인')
                              : count > 1
                                ? t(count + ' candidates', '후보 ' + count + '건')
                                : r.status === 'Unmatched'
                                  ? r.i == null
                                    ? t('No invoice', '청구 없음')
                                    : t('No payment', '입금 없음')
                                  : diff
                                    ? (diff > 0 ? '−' : '+') + format(Math.abs(diff), data.currency)
                                    : approved(r)
                                      ? t('Linked', '연결됨')
                                      : t('Check name', '이름 확인')}
                </span>
              </button>
            )
          })}
        </div>
        {!shown.length ? (
          <div className="empty">
            <CheckCircle2 />
            {filter === 'open' && done === rows.length
              ? t('All records reviewed', '모든 검토가 끝났어요')
              : t('No results', '조건에 맞는 거래가 없어요')}
            <button
              className="text"
              onClick={() => {
                search('')
                onlyDiff(false)
                setFilter('all')
                reset()
              }}
            >
              {t('View all records', '전체 거래 보기')}
            </button>
          </div>
        ) : (
          <div className="pages">
            <span>
              {start + 1}–{Math.min(shown.length, start + PAGE)} / {shown.length.toLocaleString()}
            </span>
            <button
              aria-label={t('Previous page', '이전 페이지')}
              className="icon"
              disabled={!start}
              onClick={() => select(start - PAGE)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label={t('Next page', '다음 페이지')}
              className="icon"
              disabled={start + PAGE >= shown.length}
              onClick={() => select(start + PAGE)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
      {row ? (
        <Comparison
          orderLabel={enabled && plan ? labels(t)[plan.mode] : undefined}
          row={row}
          ranked={ranked}
          key={identifier(row) + row.status + row.p}
          rows={rows}
          data={data}
          count={shown.length}
          priorityCount={enabled ? scored : 0}
          position={current}
          move={(n) => activate(current + n)}
          back={() => setView(false)}
          change={(invoice, p, group) => {
            change(invoice, p, group)
            setView(false)
            if (innerWidth <= 800) window.scrollTo(0, 0)
          }}
        />
      ) : (
        <div className="empty end">
          <CheckCircle2 />
          <h2>
            {done === rows.length
              ? t('Ready to export', '내보낼 준비가 됐어요')
              : t('No records in view', '표시할 거래가 없어요')}
          </h2>
        </div>
      )}
    </div>
  )
}
