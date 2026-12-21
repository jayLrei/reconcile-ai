import { useMemo, useState } from 'react'
import { ArrowRight, Check, CornerDownRight, X } from 'lucide-react'
import { alternatives } from '../core/rescue'
import type { Decision, Session } from '../core/session'
import type { Pair } from '../core/match'
import { dateLabel, useCopy } from '../lang'
import { format } from '../core/files'

export function Recovery({
  value,
  confirm,
}: {
  value: Session
  confirm: (r: Pair, p: number) => void
}) {
  const { rows, data, past } = value,
    t = useCopy(),
    last = past.at(-1)
  const [dismissed, dismiss] = useState<Decision>(),
    [choice, select] = useState('')
  const i = last?.before.i,
    p = last?.before.p
  const options = useMemo(
    () =>
      !last ||
      last === dismissed ||
      last.before.status !== 'Review' ||
      last.payment != null ||
      last.group ||
      i == null ||
      p == null
        ? []
        : alternatives(data, rows, i, p),
    [data, rows, last, dismissed, i, p],
  )
  if (!options.length || i == null || p == null) return null
  const target = options.find((o) => o.i + '/' + o.p === choice)
  const original = data.payments[p]
  const money = (v: number) => format(v, data.currency)
  return (
    <aside className="recover" aria-label={t('Correction options', '대체 후보')}>
      <div className="recoverTop">
        <CornerDownRight size={19} />
        <b>{t('Check an alternative', '대체 후보를 확인하세요')}</b>
        <small>
          {data.invoices[i].id} × {original.id} · {t('Rejected', '거절됨')}
        </small>
        <button className="icon" aria-label={t('Leave open', '보류')} onClick={() => dismiss(last)}>
          <X />
        </button>
      </div>
      <div className="recoverGrid">
        {options.map((o) => {
          const a = data.invoices[o.i],
            b = data.payments[o.p],
            key = o.i + '/' + o.p
          return (
            <button key={key} aria-pressed={choice === key} onClick={() => select(key)}>
              <span>
                <b>
                  {a.party} · {a.ref || a.id}
                </b>
                <small>
                  {a.id} · {dateLabel(a.date, t)} · {money(a.amount)}
                </small>
              </span>
              <ArrowRight size={16} />
              <span>
                <b>
                  {b.party} · {b.ref || b.id}
                </b>
                <small>
                  {b.id} · {dateLabel(b.date, t)} · {money(b.amount)}
                </small>
              </span>
            </button>
          )
        })}
      </div>
      <div className="recoverEnd">
        <small>
          {target
            ? t('Difference', '차액') +
              ' ' +
              money(data.invoices[target.i].amount - data.payments[target.p].amount) +
              ' · '
            : ''}
          {t('Verify the original before linking.', '원본을 확인하고 연결하세요.')}
        </small>
        <button
          className="btn primary"
          disabled={!target}
          onClick={() => {
            if (target) {
              const row = rows.find((r) => r.i === target.i && r.status === 'Unmatched')
              if (row) confirm(row, target.p)
            }
          }}
        >
          <Check />
          {t('Confirm replacement', '대체 연결 확정')}
        </button>
      </div>
    </aside>
  )
}
