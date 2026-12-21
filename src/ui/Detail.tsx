import {
  ArrowDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Link2,
  Landmark,
  ReceiptText,
  Sparkles,
  Unlink,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { score, signals, type Pair } from '../core/match'
import type { Data, Entry } from '../core/features'
import { format } from '../core/files'

export function shortDate(s: string) {
  return s
    ? new Date(s).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'No date'
}
function Evidence({ a, b, row, currency }: { a?: Entry; b?: Entry; row: Pair; currency: string }) {
  let desc =
    'No candidate met the matching criteria. You can link an available ' +
    (a ? 'payment' : 'invoice') +
    ' manually.'
  let title = 'No match found',
    strength = ''
  if (a && b) {
    const x = signals(a, b)
    title =
      row.status === 'Review'
        ? 'AI suggestion'
        : row.status === 'Approved'
          ? 'Manually approved'
          : 'Exact match'
    const diff = a.amount - b.amount
    strength = Math.round(score(a, b) * 100) + '/100'
    const amount = diff
      ? 'The payment is ' +
        format(Math.abs(diff), currency) +
        (diff > 0 ? ' less' : ' more') +
        ' than the invoice.'
      : 'The amounts match.'
    if (row.status === 'Matched')
      desc =
        'The reference, normalized name and amount match. The reference is unique in both files.'
    else
      desc =
        (x[3]
          ? x[1]
            ? 'The normalized names and references match.'
            : 'The reference matches but the names differ.'
          : x[4]
            ? 'Invoice references differ. Check both records.'
            : x[1]
              ? 'The normalized names match.'
              : 'Check both names and the payment amount.') +
        ' ' +
        amount
    if (row.status === 'Approved') desc = 'You linked these records. ' + amount
  }
  return (
    <div className="insight">
      <div>
        <Sparkles size={16} />
        <strong>{title}</strong>
        {strength && row.status === 'Review' && (
          <span className="score" title="Local similarity score, not a calibrated probability">
            Score {strength}
          </span>
        )}
      </div>
      <p>{desc}</p>
    </div>
  )
}
function RecordLine({
  label,
  entry,
  currency,
}: {
  label: string
  entry?: Entry
  currency: string
}) {
  const icon = label === 'Invoice' ? <ReceiptText size={16} /> : <Landmark size={16} />
  return (
    <div className="record">
      <div className="recordTop">
        {icon}
        {label}
        <b>{entry ? format(entry.amount, currency) : '—'}</b>
      </div>
      <div className="recordName">{entry?.party || 'No ' + label.toLowerCase() + ' linked'}</div>
      {entry && (
        <small>
          {entry.ref || entry.id} <span>·</span> {shortDate(entry.date)}
        </small>
      )}
    </div>
  )
}
export type Props = {
  row: Pair
  data: Data
  rows: Pair[]
  onChange: (r: Pair, p?: number) => void
  onMove: (n: number) => void
  pos: number
  count: number
  close: () => void
  explain: () => void
}
export function Detail({ row, data, rows, onChange, onMove, pos, count, close, explain }: Props) {
  const [picker, setPicker] = useState(false)
  const a = row.i == null ? undefined : data.invoices[row.i],
    b = row.p == null ? undefined : data.payments[row.p]
  const diff = (a?.amount ?? 0) - (b?.amount ?? 0)
  const options = rows
    .filter((x) => (a ? x.i == null : x.p == null))
    .map((pair) => {
      const entry = a ? data.payments[pair.p!] : data.invoices[pair.i!]
      return { entry, pair, value: a ? score(a, entry) : score(entry, b!) }
    })
    .sort((x, y) => y.value - x.value)
  const [choice, setChoice] = useState('')
  const selection = options.find((x) => x.entry.id === choice)
  const both = a && b
  return (
    <aside className="panel card" aria-label="Match details">
      <div className="panelHead">
        <h2>Match details</h2>
        <div className="steps">
          <button
            aria-label="Previous record"
            className="icon"
            disabled={pos <= 0}
            onClick={() => onMove(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            aria-label="Next record"
            className="icon"
            disabled={pos >= count - 1}
            onClick={() => onMove(1)}
          >
            <ChevronRight size={18} />
          </button>
          <button aria-label="Close details" className="icon mobileClose" onClick={close}>
            <X size={17} />
          </button>
        </div>
      </div>
      <div className="panelBody">
        <div className="records">
          <RecordLine label="Invoice" entry={a} currency={data.currency} />
          <div className="between">
            <span>
              <ArrowDown size={14} />
            </span>
          </div>
          <RecordLine label="Payment" entry={b} currency={data.currency} />
        </div>
        <div className="balance">
          Difference<strong className={diff ? 'warn' : 'ok'}>{format(diff, data.currency)}</strong>
        </div>
        <Evidence a={a} b={b} row={row} currency={data.currency} />
        {both && (
          <details className="raw">
            <summary>
              Source records <ChevronDown size={14} />
            </summary>
            {[a, b].map((e, k) => (
              <div key={e.id}>
                <b>
                  {data.files[k]} · {e.id}
                </b>
                <span>
                  {e.party} · {e.ref || 'No reference'} · {shortDate(e.date)} ·{' '}
                  {format(e.amount, data.currency)}
                </span>
              </div>
            ))}
          </details>
        )}
        {picker || !both ? (
          <div className="linkselect">
            {options.length ? (
              <>
                <label className="field">
                  Available {a ? 'payments' : 'invoices'}
                  <select value={choice} onChange={(e) => setChoice(e.target.value)}>
                    <option value="">Select a record</option>
                    {options.map(({ entry }) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.id} · {entry.party} · {format(entry.amount, data.currency)} ·{' '}
                        {entry.ref || entry.date}
                      </option>
                    ))}
                  </select>
                </label>
                {selection && (
                  <small>
                    {selection.entry.party} · {shortDate(selection.entry.date)} · Difference{' '}
                    {format(
                      a ? a.amount - selection.entry.amount : selection.entry.amount - b!.amount,
                      data.currency,
                    )}
                  </small>
                )}
                <button
                  className="btn primary full"
                  disabled={!selection}
                  onClick={() => {
                    if (selection) onChange(a ? row : selection.pair, a ? selection.pair.p : row.p)
                  }}
                >
                  <Link2 size={16} />
                  Confirm link
                </button>
              </>
            ) : (
              <p>
                All {a ? 'payments' : 'invoices'} are linked. Unlink a record first if you need to
                reassign it.
              </p>
            )}
            {both && (
              <button className="text-btn" onClick={() => setPicker(false)}>
                Cancel
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="actions">
              <button className="btn" onClick={() => onChange(row)}>
                {row.status === 'Review' ? (
                  <>
                    <X size={16} />
                    Reject
                  </>
                ) : (
                  <>
                    <Unlink size={16} />
                    Unlink
                  </>
                )}
              </button>
              {row.status === 'Review' ? (
                <button className="btn primary" onClick={() => onChange(row, row.p)}>
                  <Check size={17} />
                  Approve match
                </button>
              ) : (
                <button className="btn" disabled={!options.length} onClick={() => setPicker(true)}>
                  Change payment
                </button>
              )}
            </div>
            {row.status === 'Review' && options.length > 0 && (
              <button className="text-btn change" onClick={() => setPicker(true)}>
                Change payment
              </button>
            )}
          </>
        )}
        <button className="how" onClick={explain}>
          How matching works
        </button>
      </div>
    </aside>
  )
}
