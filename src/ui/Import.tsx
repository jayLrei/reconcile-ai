import { useRef, useState } from 'react'
import {
  ReceiptText,
  Landmark,
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  ArrowRight,
  Download,
  X,
  ShieldCheck,
} from 'lucide-react'
import {
  columns,
  currencies,
  download,
  entries,
  guess,
  readFile,
  sampleCSV,
  type Grid,
  type Mapping,
} from '../core/files'
import { sample } from '../core/demo'
import type { Data } from '../core/features'
type Source = { grid: Grid; map: Mapping }
function Slot({
  invoice,
  source,
  change,
}: {
  invoice: boolean
  source?: Source
  change: (s?: Source) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [hover, setHover] = useState(false)
  const label = invoice ? 'Invoices' : 'Payments'
  async function load(file?: File) {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const g = await readFile(file)
      change({ grid: g, map: guess(g.headers) })
    } catch (e) {
      setError((e as Error).message || 'Cannot read this spreadsheet.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <section className="source">
      <h3>
        {invoice ? <ReceiptText size={17} /> : <Landmark size={17} />} {label}
      </h3>
      <input
        hidden
        ref={input}
        type="file"
        aria-label={label}
        accept=".csv,.tsv,.xlsx,.pdf"
        onChange={(e) => load(e.target.files?.[0])}
      />
      {source ? (
        <>
          <div className="file">
            <FileSpreadsheet size={20} />
            <div>
              <strong title={source.grid.name}>{source.grid.name}</strong>
              <small>
                {source.grid.rows.length} {source.grid.rows.length === 1 ? 'row' : 'rows'}
              </small>
            </div>
            <button aria-label={'Remove ' + label} className="icon" onClick={() => change()}>
              <X size={15} />
            </button>
          </div>
          {columns.map((key, index) => (
            <label className="field" key={key}>
              {[invoice ? 'Customer' : 'Payer', 'Amount', 'Invoice reference', 'Date'][index]}
              {index <= 1 ? ' *' : ' (optional)'}
              <select
                aria-label={label + ' ' + key}
                value={source.map[key]}
                onChange={(e) =>
                  change({ ...source, map: { ...source.map, [key]: Number(e.target.value) } })
                }
              >
                <option value={-1}>{index <= 1 ? 'Select column' : 'Skip'}</option>
                {source.grid.headers.map((h, n) => (
                  <option key={n} value={n}>
                    {h} · {String(source.grid.rows[0]?.[n] ?? '').slice(0, 26)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      ) : (
        <button
          className={'drop' + (hover ? ' hover' : '')}
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setHover(true)
          }}
          onDragLeave={() => setHover(false)}
          onDrop={(e) => {
            e.preventDefault()
            setHover(false)
            load(e.dataTransfer.files[0])
          }}
        >
          <UploadCloud size={25} />
          <strong>{busy ? 'Reading…' : 'Upload ' + label.toLowerCase()}</strong>
          <small>Drop a file here or browse</small>
        </button>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <button
        className="text-btn example"
        onClick={() => {
          const d = sample()
          download(d.files[invoice ? 0 : 1], sampleCSV(invoice ? d.invoices : d.payments, invoice))
        }}
      >
        <Download size={13} />
        Example CSV
      </button>
    </section>
  )
}
export function ImportForm({
  start,
  previous,
}: {
  start: (data: Data) => void
  previous: boolean
}) {
  const [left, setLeft] = useState<Source>(),
    [right, setRight] = useState<Source>(),
    [currency, setCurrency] = useState('USD'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [replace, setReplace] = useState(false)
  const ready = !!left && !!right && (!previous || replace)
  function submit() {
    if (!left || !right || !ready) return
    setBusy(true)
    setError('')
    setTimeout(() => {
      try {
        const invoices = entries(left.grid, left.map, currency, 'I'),
          payments = entries(right.grid, right.map, currency, 'P')
        start({
          invoices,
          payments,
          currency,
          demo: false,
          files: [left.grid.name, right.grid.name],
        })
      } catch (e) {
        setError((e as Error).message)
        setBusy(false)
      }
    }, 40)
  }
  return (
    <>
      <p>
        Use two files in the same currency. Check the column mapping and first row before matching.
      </p>
      <div className="imports">
        <Slot
          source={left}
          invoice
          change={(s) => {
            setLeft(s)
            setError('')
          }}
        />
        <Slot
          source={right}
          invoice={false}
          change={(s) => {
            setRight(s)
            setError('')
          }}
        />
      </div>
      <div className="importOptions">
        <label>
          Currency{' '}
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <small>CSV, TSV, XLSX (first sheet) or text PDF · 1,000 rows · 5 MB each</small>
      </div>
      <details className="raw">
        <summary>Supported formats and PDF limits</summary>
        <p>
          Use positive amounts with a decimal point and optional thousands commas. Dates use
          YYYY-MM-DD. For PDFs, use a simple left-aligned table with the same headers on every page,
          or one record per page with Customer, Reference, Date and Amount on separate lines
          followed by a colon and the value. Check extracted rows carefully. Scanned PDFs are
          unsupported.
        </p>
      </details>
      <p className="localNote">
        <ShieldCheck size={16} />
        Files stay in this tab. Export before closing or starting over.
      </p>
      {previous && (
        <label className="check">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          Replace this workspace and its activity history
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="modalFoot">
        <button
          className="btn"
          disabled={busy || (previous && !replace)}
          onClick={() => start(sample())}
        >
          <CheckCircle2 size={16} />
          Load sample
        </button>
        <button className="btn primary" disabled={!ready || busy} onClick={submit}>
          {busy ? 'Matching…' : 'Reconcile'}
          <ArrowRight size={16} />
        </button>
      </div>
    </>
  )
}
