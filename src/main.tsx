import { useState, useEffect, useRef, useMemo, useLayoutEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  CircleHelp,
  Clock3,
  Database,
  Download,
  History,
  LayoutGrid,
  LockKeyhole,
  Moon,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Undo2,
  X,
} from 'lucide-react'
import { Mark, Wordmark, GithubIcon } from './ui/Identity'
import { Metrics } from './ui/Metrics'
import { ImportForm } from './ui/Import'
import { Detail } from './ui/Detail'
import { sample } from './core/demo'
import type { Data } from './core/features'
import { download, exportCSV, format } from './core/files'
import { type Pair, identifier, reconcile, updateLink } from './core/match'
import './style.css'
import './responsive.css'

const tabs = ['All', 'Review', 'Matched', 'Unmatched'] as const
type Filter = (typeof tabs)[number]
type Change = { row: Pair; next?: number; index: number; when: string; what: string; label: string }
type Popup =
  | 'New reconciliation'
  | 'How matching works'
  | 'Local processing'
  | 'Export results'
  | 'Reset sample'
  | null
const pageSize = 8
function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={title === 'New reconciliation' ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalContent">
        <div className="modalHead">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function State({ row }: { row: Pair }) {
  const label = row.status
  const Icon = label === 'Review' ? Clock3 : label === 'Unmatched' ? CircleDashed : CheckCircle2
  return (
    <span className={'state ' + label}>
      <Icon size={13} />
      {label === 'Review' ? 'Review' : label}
    </span>
  )
}
function App() {
  const [data, setData] = useState(sample)
  const [rows, setRows] = useState(() => reconcile(data))
  const [log, setLog] = useState<Change[]>([])
  const [query, setQuery] = useState(''),
    [tab, setTab] = useState<Filter>('All')
  const [popup, setPopup] = useState<Popup>(null),
    [activity, setActivity] = useState(false)
  const [selected, select] = useState('i0'),
    [mobile, setMobile] = useState(false)
  const [page, setPage] = useState(0),
    [dark, theme] = useState(false),
    [sort, sorting] = useState('Original order')
  const [toast, notify] = useState(''),
    [tick, setTick] = useState(0)
  const [filters, openFilters] = useState(false),
    [diffOnly, showDiff] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  const filterRef = useRef<HTMLDivElement>(null)
  const money = (n: number) => format(n, data.currency)
  function tell(message: string) {
    notify(message)
    setTick((t) => t + 1)
  }
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(''), 3600)
    return () => clearTimeout(t)
  }, [toast, tick])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobile(false)
        openFilters(false)
      }
      if (e.key === '/' && !popup && !activity && !mobile && e.target !== search.current) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    function outside(e: MouseEvent) {
      if (!filterRef.current?.contains(e.target as Node)) openFilters(false)
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', onKey)
    }
  }, [popup, mobile, activity])
  useEffect(() => {
    function exit(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    if (!data.demo && log.length) window.addEventListener('beforeunload', exit)
    return () => window.removeEventListener('beforeunload', exit)
  }, [data, log])
  function resetFilters() {
    setQuery('')
    setTab('All')
    showDiff(false)
    sorting('Original order')
    setPage(0)
    openFilters(false)
  }
  function start(d: Data) {
    const fresh = reconcile(d)
    setData(d)
    setRows(fresh)
    select('i0')
    setLog([])
    resetFilters()
    setPopup(null)
    setActivity(false)
    setMobile(false)
    tell(d.demo ? 'Sample loaded' : 'Reconciliation ready')
  }
  const a = (r: Pair) => (r.i == null ? undefined : data.invoices[r.i])
  const b = (r: Pair) => (r.p == null ? undefined : data.payments[r.p])
  const gap = (r: Pair) => (a(r)?.amount || 0) - (b(r)?.amount || 0)
  const matches = (r: Pair, t: Filter) =>
    t === 'All' || r.status === t || (t === 'Matched' && r.status === 'Approved')
  const shown = useMemo(() => {
    const results = rows.filter(
      (r) =>
        matches(r, tab) &&
        (!diffOnly || gap(r) !== 0) &&
        [a(r), b(r)].some(
          (e) =>
            e &&
            [e.party, e.ref, e.date, e.id]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase().trim()),
        ),
    )
    if (sort === 'Largest difference') results.sort((x, y) => Math.abs(gap(y)) - Math.abs(gap(x)))
    if (sort === 'Highest invoice')
      results.sort((x, y) => (a(y)?.amount || 0) - (a(x)?.amount || 0))
    if (sort === 'Name A–Z')
      results.sort((x, y) => (a(x) || b(x))!.party.localeCompare((a(y) || b(y))!.party))
    return results
  }, [rows, query, sort, diffOnly, tab, data])
  const current = Math.min(page, Math.max(0, Math.ceil(shown.length / pageSize) - 1))
  const startAt = current * pageSize
  const slice = shown.slice(startAt, startAt + pageSize)
  const focus = slice.find((r) => identifier(r) === selected) ?? slice[0]
  const pos = focus ? shown.indexOf(focus) : -1
  function move(to: number) {
    if (!shown[to]) return
    setPage(Math.floor(to / pageSize))
    select(identifier(shown[to]))
  }
  function change(r: Pair, p?: number) {
    const same = p != null && r.p === p
    const what =
      p == null
        ? r.status === 'Review'
          ? 'Rejected suggestion'
          : 'Unlinked payment'
        : same
          ? 'Approved match'
          : 'Linked payment'
    const next = updateLink(rows, r, p)
    const event = {
      row: r,
      next: p,
      index: rows.findIndex((y) => y.i == null && y.p === p),
      when: new Date().toLocaleTimeString('en-US'),
      what,
      label: [a(r)?.party, a(r)?.ref, (p == null ? b(r) : data.payments[p])?.id]
        .filter(Boolean)
        .join(' · '),
    }
    setLog((prev) => [...prev, event])
    setRows(next)
    tell(what)
    setMobile(false)
    if (tab === 'Review' || tab === 'Unmatched') {
      select('')
      setPage(0)
    } else if (shown[pos + 1]) move(pos + 1)
  }
  function undo() {
    const last = log.at(-1)
    if (!last) return
    const restored = rows
      .filter((y) => !(y.i == null && y.p === last.row.p))
      .map((y) => (y.i === last.row.i ? last.row : y))
    if (last.index !== -1 && last.next != null)
      restored.splice(last.index, 0, { p: last.next, status: 'Unmatched' })
    setLog(log.slice(0, -1))
    setRows(restored)
    select(identifier(last.row))
    tell('Last decision undone')
  }
  const close = () => setPopup(null)
  const protectedData = !data.demo || log.length > 0
  const [small, smallScreen] = useState(() => innerWidth <= 960)
  useLayoutEffect(() => {
    const resize = () => smallScreen(innerWidth <= 960)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const drawer = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (mobile && small && drawer.current && !drawer.current.open) drawer.current.showModal()
  }, [mobile, small, focus])
  const detail = focus ? (
    <Detail
      key={identifier(focus) + '-' + focus.status}
      data={data}
      rows={rows}
      row={focus}
      onChange={change}
      pos={pos}
      count={shown.length}
      onMove={(n) => move(pos + n)}
      close={() => setMobile(false)}
      explain={() => setPopup('How matching works')}
    />
  ) : (
    <div className="card empty">
      <CircleHelp />
      Select a transaction to inspect the match.
    </div>
  )
  const isFiltered = diffOnly || sort !== 'Original order'
  return (
    <div className={'app' + (dark ? ' dark' : '')}>
      <header>
        <div className="wrap top">
          <Wordmark />
          <nav>
            {['Workspace', 'Activity'].map((n, i) => {
              const Icon = i ? History : LayoutGrid
              return (
                <button
                  key={n}
                  className={activity === !!i ? 'active' : ''}
                  onClick={() => setActivity(!!i)}
                >
                  <Icon size={16} />
                  {n}
                </button>
              )
            })}
          </nav>
          <div className="utilities">
            <button
              className="local"
              onClick={() => setPopup('Local processing')}
              title="Files stay in this tab"
            >
              <ShieldCheck size={16} />
              <span>Local only</span>
            </button>
            <div className="line" />
            <button
              className="icon"
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              title="Toggle theme"
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a
              className="icon"
              aria-label="GitHub repository"
              title="View on GitHub"
              href="https://github.com/jayLrei/reconcile-ai"
              target="_blank"
              rel="noreferrer"
            >
              <GithubIcon />
            </a>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="titleBar">
          <div className="title">
            <h1>{activity ? 'Activity' : 'Reconciliation'}</h1>
            {data.demo ? (
              <span className="sample">
                <Database size={13} />
                Sample data
              </span>
            ) : (
              <span className="sample">{data.currency}</span>
            )}
          </div>
          <div className="buttons">
            <button className="btn" onClick={() => setPopup('Export results')}>
              <Download size={16} />
              Export
            </button>
            <button className="btn primary" onClick={() => setPopup('New reconciliation')}>
              <Plus size={18} />
              New reconciliation
            </button>
          </div>
        </div>
        {activity ? (
          <section className="card history">
            <div className="panelHead">
              <h2>Session history</h2>
              <button className="btn" onClick={undo} disabled={!log.length}>
                <Undo2 size={15} />
                Undo last
              </button>
            </div>
            {[...log].reverse().map((l, i) => (
              <div className="event" key={i}>
                <Clock3 size={18} />
                <div>
                  <strong>{l.what}</strong>
                  <small>{l.label}</small>
                </div>
                <small>{l.when}</small>
              </div>
            ))}
            <div className="event">
              <Database size={18} />
              <div>
                <strong>{data.demo ? 'Sample loaded' : 'Imported files'}</strong>
                <small>{data.files.join(' · ')}</small>
              </div>
            </div>
            <button className="text-btn" onClick={() => setActivity(false)}>
              Back to workspace <ArrowUpRight size={15} />
            </button>
          </section>
        ) : (
          <>
            <Metrics data={data} rows={rows} />
            <div className="workspace">
              <section className="card ledger">
                <div className="toolbar">
                  <div className="tabs">
                    {tabs.map((t) => (
                      <button
                        key={t}
                        className={tab === t ? 'chosen' : ''}
                        onClick={() => {
                          setTab(t)
                          setPage(0)
                          select('')
                        }}
                      >
                        {t}
                        <span>{rows.filter((r) => matches(r, t)).length}</span>
                      </button>
                    ))}
                  </div>
                  <div className="tools">
                    <label className="search">
                      <Search size={15} />
                      <input
                        ref={search}
                        placeholder="Search"
                        aria-label="Search transactions"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value)
                          setPage(0)
                          select('')
                        }}
                      />
                      {query ? (
                        <button
                          className="clear"
                          aria-label="Clear search"
                          onClick={() => setQuery('')}
                        >
                          <X size={13} />
                        </button>
                      ) : (
                        <kbd>/</kbd>
                      )}
                    </label>
                    <div className="filterBox" ref={filterRef}>
                      <button
                        className={'icon bordered' + (isFiltered ? ' applied' : '')}
                        title="Sort and filter"
                        aria-label="Sort and filter"
                        aria-expanded={filters}
                        onClick={() => openFilters(!filters)}
                      >
                        <SlidersHorizontal size={16} />
                      </button>
                      {filters && (
                        <div className="menu">
                          <strong>Sort by</strong>
                          {[
                            'Original order',
                            'Highest invoice',
                            'Largest difference',
                            'Name A–Z',
                          ].map((s) => (
                            <button
                              key={s}
                              onClick={() => {
                                sorting(s)
                                setPage(0)
                                select('')
                                openFilters(false)
                              }}
                            >
                              {s}
                              {s === sort && <Check size={14} />}
                            </button>
                          ))}
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={diffOnly}
                              onChange={(e) => {
                                showDiff(e.target.checked)
                                setPage(0)
                              }}
                            />
                            Differences only
                          </label>
                          <button className="text-btn" onClick={resetFilters}>
                            Reset filters
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Invoice</th>
                        <th>Payment</th>
                        <th>Status</th>
                        <th aria-label="Open"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {slice.map((r) => {
                        const id = identifier(r),
                          inv = a(r),
                          pay = b(r),
                          e = inv || pay!
                        return (
                          <tr
                            key={id}
                            className={focus === r ? 'selected' : ''}
                            onClick={() => {
                              select(id)
                              if (small) setMobile(true)
                            }}
                          >
                            <td>
                              <button className="who" aria-label={'Inspect ' + e.party}>
                                <Mark n={r.i ?? r.p!} name={e.party} demo={data.demo} />
                                <span>
                                  <b title={e.party}>{e.party}</b>
                                  <small>{e.ref || e.id}</small>
                                </span>
                              </button>
                            </td>
                            <td>{inv ? money(inv.amount) : '—'}</td>
                            <td className={inv && pay && gap(r) ? 'warn' : ''}>
                              {pay ? money(pay.amount) : '—'}
                            </td>
                            <td>
                              <State row={r} />
                            </td>
                            <td>
                              <ChevronRight size={16} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {!slice.length && (
                  <div className="empty">
                    <Search size={22} />
                    No records match these filters.
                    <button className="text-btn" onClick={resetFilters}>
                      View all records
                    </button>
                  </div>
                )}
                <div className="pagination">
                  <span>
                    {shown.length ? startAt + 1 : 0}–{startAt + slice.length} of {shown.length}{' '}
                    records
                  </span>
                  <div>
                    <button
                      className="icon bordered"
                      aria-label="Previous page"
                      disabled={current === 0}
                      onClick={() => move(startAt - pageSize)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span>
                      {current + 1} / {Math.max(1, Math.ceil(shown.length / pageSize))}
                    </span>
                    <button
                      className="icon bordered"
                      aria-label="Next page"
                      disabled={startAt + pageSize >= shown.length}
                      onClick={() => move(startAt + pageSize)}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </section>
              {small
                ? mobile && (
                    <dialog
                      ref={drawer}
                      className="drawer"
                      onCancel={() => setMobile(false)}
                      onClick={(e) => {
                        if (e.target === drawer.current) setMobile(false)
                      }}
                    >
                      {detail}
                    </dialog>
                  )
                : detail}
            </div>
          </>
        )}
        <footer>
          <span>
            <LockKeyhole size={13} />
            Your files stay in this browser tab.
          </span>
          {data.demo && (
            <button onClick={() => (log.length ? setPopup('Reset sample') : start(sample()))}>
              <RotateCcw size={13} />
              Reset sample
            </button>
          )}
        </footer>
      </main>
      {popup && (
        <Modal title={popup} close={close}>
          {popup === 'New reconciliation' && <ImportForm start={start} previous={protectedData} />}
          {popup === 'How matching works' && (
            <>
              <p>
                Only a unique shared reference with the same normalized name and amount gets an
                automatic match.
              </p>
              <p>
                For other pairs, a logistic regression model trained on synthetic examples ranks
                candidates using names, references, amounts and dates. Its score is a ranking
                signal. Check the original records before approving a link.
              </p>
              <p>
                Each payment can be used once. Approving links two records and keeps any difference
                visible. Rejecting frees the payment for another invoice. Undo decisions in
                Activity.
              </p>
              <p>
                Match rate counts exact and approved links per invoice. Net difference equals all
                invoices minus all payments, including unlinked items.
              </p>
            </>
          )}
          {popup === 'Local processing' && (
            <>
              <p>
                Files and decisions are kept in this tab’s memory. The model runs locally, without a
                server or API key.
              </p>
              <p>
                Use Export before reloading or closing this tab. Nothing is saved automatically.
              </p>
            </>
          )}
          {popup === 'Reset sample' && (
            <>
              <p>Discard the current sample decisions and restore the original rows?</p>
              <button className="btn primary" onClick={() => start(sample())}>
                Reset sample
              </button>
            </>
          )}
          {popup === 'Export results' && (
            <>
              <p>
                Download all {rows.length} records, including unresolved pairs, as a CSV. Active
                filters do not limit the export.
              </p>
              <div className="report">
                {['Matched', 'Approved', 'Review', 'Unmatched'].map((s) => (
                  <div key={s}>
                    {s}
                    <strong>{rows.filter((r) => r.status === s).length}</strong>
                  </div>
                ))}
              </div>
              <button
                className="btn primary full"
                onClick={() => {
                  download('reconciliation-' + data.currency + '.csv', exportCSV(data, rows))
                  close()
                  tell('CSV prepared')
                }}
              >
                <Download size={16} />
                Download CSV
              </button>
            </>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {toast}
          {log.length > 0 && toast === log.at(-1)?.what && <button onClick={undo}>Undo</button>}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
