import { useId } from 'react'
import { ReceiptText, Landmark, ArrowRightLeft, ChartPie } from 'lucide-react'
import type { Data } from '../core/features'
import { format } from '../core/files'
import { totals, type Pair } from '../core/match'

function Trend({ values, label }: { values: number[]; label: string }) {
  const id = 'g' + useId().replace(/[^a-z0-9]/gi, '')
  if (values.length < 3) return null
  const v = values.slice(-16)
  const min = Math.min(...v),
    range = Math.max(...v) - min || 1
  const y = v.map((t) => 34 - ((t - min) / range) * 27)
  const x = (i: number) => (i * 94) / (v.length - 1) + 1
  const line = y
    .map((value, i) =>
      i === 0
        ? 'M1 ' + value
        : 'C' +
          (x(i - 1) + x(i)) / 2 +
          ' ' +
          y[i - 1] +
          ' ' +
          (x(i - 1) + x(i)) / 2 +
          ' ' +
          value +
          ' ' +
          x(i) +
          ' ' +
          value,
    )
    .join(' ')
  return (
    <svg role="img" className="trend" viewBox="0 0 96 46">
      <title>
        {label} by day · last {v.length} active days
      </title>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + ' L95 46H1Z'} fill={'url(#' + id + ')'} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
export function Metrics({ data, rows }: { data: Data; rows: Pair[] }) {
  const t = totals(data, rows)
  const open = data.invoices.length - t.confirmed
  const daily: Record<string, number[]> = {}
  for (const [k, entries] of [data.invoices, data.payments].entries())
    for (const e of entries) if (e.date) (daily[e.date] ??= [0, 0])[k] += e.amount
  const days = Object.keys(daily)
    .sort()
    .map((k) => daily[k])
  const info = [
    {
      title: 'Match rate',
      icon: ChartPie,
      value: t.rate + '%',
      note:
        t.confirmed +
        ' of ' +
        data.invoices.length +
        (data.invoices.length === 1 ? ' invoice' : ' invoices'),
      color: 'violet',
    },
    {
      title: 'Total invoiced',
      icon: ReceiptText,
      value: format(t.billed, data.currency),
      note: data.invoices.length + (data.invoices.length === 1 ? ' invoice' : ' invoices'),
      color: 'blue',
      trend: days.map((d) => d[0]),
    },
    {
      title: 'Total received',
      icon: Landmark,
      value: format(t.paid, data.currency),
      note: data.payments.length + (data.payments.length === 1 ? ' payment' : ' payments'),
      color: 'green',
      trend: days.map((d) => d[1]),
    },
    {
      title: 'Net difference',
      icon: ArrowRightLeft,
      value: format(t.difference, data.currency),
      note: open + ' open invoice' + (open === 1 ? '' : 's'),
      color: 'orange',
      trend: days.map((d) => d[0] - d[1]),
    },
  ]
  return (
    <div className="stats">
      {info.map(({ title, icon: Icon, value, note, color, trend }) => (
        <div className={'metric card ' + color + (value.length > 11 ? ' big' : '')} key={title}>
          <div className="metric-label">
            <Icon size={16} />
            {title}
          </div>
          <strong>{value}</strong>
          <small>{note}</small>
          {trend ? (
            <Trend values={trend} label={title} />
          ) : (
            <svg viewBox="0 0 72 72" className="donut" aria-hidden>
              <circle
                cx="36"
                cy="36"
                r="30"
                stroke="var(--accent-faint)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="36"
                cy="36"
                r="30"
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                pathLength="100"
                strokeDasharray={t.rate + ' 100'}
                strokeLinecap={t.rate ? 'round' : 'butt'}
                transform="rotate(-90 36 36)"
              />
            </svg>
          )}
        </div>
      ))}
    </div>
  )
}
