import { useState } from 'react'
import { FileText, Landmark, Check, Layers, Plus } from 'lucide-react'
import type { Batch } from '../worker/jobs'
import type { Allocation, Pair } from '../core/match'
import { amounts } from '../core/session'
import { format, parseAmount } from '../core/files'
import { outsideWindow } from '../core/ranking'
import { identityKey } from '../core/identity'
import { type Data } from '../core/features'
import { dateLabel, useCopy } from '../lang'
import { Modal } from './Dialogs'
export function GroupDetails({ data, group }: { data: Data; group: Allocation }) {
  const t = useCopy(),
    money = (n: number) => format(n, data.currency)
  const sum = amounts(data, group)
  return (
    <section className="groupReview">
      <div className="paired">
        {[true, false].map((left) => {
          const items = left
            ? group.invoices.map((i) => data.invoices[i])
            : group.payments.map((p) => data.payments[p])
          return (
            <div className="sheet" key={String(left)}>
              <div className="sheetHead">
                {left ? <FileText /> : <Landmark />}
                {left ? t('Invoices', '청구 내역') : t('Payments', '입금 내역')} · {items.length}
              </div>
              <strong>{money(left ? sum.billed : sum.received)}</strong>
              {items.map((x) => (
                <div key={x.id} className="part">
                  <b>{x.party}</b>
                  <small>
                    {x.id} · {x.ref || '—'} · {dateLabel(x.date, t)}
                  </small>
                  {money(x.amount)}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <div className="insight">
        <div>
          <Layers />
          <b>
            {t('Confirmed allocation', '배분 확정')} · G-{data.invoices[group.invoices[0]].id}
          </b>
        </div>
        <p>
          {t('Invoice total', '총 청구액')} {money(sum.billed)} − {t('received', '총 입금액')}{' '}
          {money(sum.received)} − {t('fee', '수수료')} {money(group.fee)} = {money(sum.remaining)}
        </p>
      </div>
    </section>
  )
}
type Props = Batch & {
  row: Pair
  suggestion?: number[]
  cancel: () => void
  confirm: (g: Allocation) => void
}
export function Allocate({ data, rows, row, suggestion, cancel, confirm }: Props) {
  const t = useCopy()
  const [extra, set] = useState<string[]>(() => suggestion?.map((p) => 'P' + p) ?? [])
  const [q, search] = useState(''),
    [raw, charge] = useState(''),
    [verified, verify] = useState(false)
  const invoices = row.i != null ? [row.i] : [],
    payments = row.p != null ? [row.p] : []
  for (const id of extra) (id.startsWith('I') ? invoices : payments).push(+id.slice(1))
  let fee = 0,
    invalid = false
  if (raw.trim() && !/^0(?:\.0+)?$/.test(raw.trim())) {
    try {
      fee = parseAmount(raw, data.currency)
    } catch {
      invalid = true
    }
  }
  const g = { invoices, payments, fee },
    money = (n: number) => format(n, data.currency)
  const { billed, received, remaining } = amounts(data, g)
  const many = invoices.length > 1 && payments.length > 1
  const ready =
    !!invoices.length &&
    !!payments.length &&
    !many &&
    !remaining &&
    !invalid &&
    (invoices.length + payments.length > 2 || fee > 0)
  const badDate =
    !many &&
    invoices.some((i) => payments.some((p) => outsideWindow(data.invoices[i], data.payments[p])))
  const suggested =
    !!suggestion &&
    suggestion.length === payments.length &&
    suggestion.every((p) => payments.includes(p)) &&
    invoices.length === 1
  const mixed =
    new Set([
      ...invoices.map((i) => identityKey(data.invoices[i].party)),
      ...payments.map((p) => identityKey(data.payments[p].party)),
    ]).size > 1
  function toggle(id: string) {
    charge('')
    verify(false)
    set(extra.includes(id) ? extra.filter((k) => k !== id) : [...extra, id])
  }
  const choices = []
  const needle = q.toLowerCase().trim()
  for (const r of rows) {
    if (r === row || r.status !== 'Unmatched') continue
    const left = r.i != null
    if (
      (left && payments.length > 1 && invoices.length) ||
      (!left && invoices.length > 1 && payments.length)
    )
      continue
    const item = left ? data.invoices[r.i!] : data.payments[r.p!],
      id = left ? 'I' + r.i : 'P' + r.p
    if (
      extra.includes(id) ||
      (needle &&
        ![item.party, item.ref, item.id, money(item.amount)]
          .join(' ')
          .toLowerCase()
          .includes(needle))
    )
      continue
    choices.push({ item, left, id })
    if (choices.length === 21) break
  }
  return (
    <Modal
      title={t('Split, combine or record a fee', '분할 입금 · 합산 입금 · 수수료')}
      close={cancel}
      wide
    >
      <p>
        {t(
          'Select the records covered by a single invoice or transfer. Check the original amounts before confirming.',
          '청구서 한 건에 여러 입금을, 또는 입금 한 건에 여러 청구서를 연결하세요. 원본 금액을 대조한 뒤 확정하세요.',
        )}
      </p>
      {suggested && (
        <p className="hint">
          {t(
            'These payments add up to the invoice. Verify each entry before confirming.',
            '입금 합계가 청구액과 같아요. 각 입금 내역을 확인하세요.',
          )}
        </p>
      )}
      <div className="allocGrid">
        {[true, false].map((left) => (
          <div key={String(left)}>
            <h3>{left ? t('Invoices', '청구 내역') : t('Payments', '입금 내역')}</h3>
            {(left ? invoices : payments).map((k) => {
              const item = left ? data.invoices[k] : data.payments[k],
                id = left ? 'I' + k : 'P' + k
              return (
                <div className="chosen" key={id}>
                  <span>
                    {item.party}
                    <small>
                      {item.id} · {item.ref || '—'} · {item.date || '—'}
                    </small>
                    <b>{money(item.amount)}</b>
                  </span>
                  {extra.includes(id) && (
                    <button className="text" onClick={() => toggle(id)}>
                      {t('Remove', '제거')}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {!suggested && (
        <>
          <label className="field">
            {t('Add unlinked records', '미연결 거래 추가')}
            <input
              type="search"
              placeholder={t('Search name, reference or row ID', '거래처명, 참조번호, 행 ID 검색')}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="choices groupChoices">
            {choices.slice(0, 20).map(({ item, left, id }) => (
              <button key={id} onClick={() => toggle(id)}>
                <span>
                  <b>{item.party}</b>
                  <small>
                    {left ? t('Invoice', '청구') : t('Payment', '입금')} · {item.id} ·{' '}
                    {item.ref || '—'} · {item.date || '—'}
                  </small>
                </span>
                <b>{money(item.amount)}</b>
                <Plus />
              </button>
            ))}
          </div>
          {choices.length > 20 && (
            <small>
              {t(
                'First 20 results. Search to narrow the list.',
                '최대 20건을 표시해요. 검색으로 범위를 좁히세요.',
              )}
            </small>
          )}
          <label className="field">
            {t('Documented fee', '증빙된 수수료')} ({data.currency})
            <input
              inputMode="decimal"
              value={raw}
              placeholder="0"
              onChange={(e) => {
                charge(e.target.value)
                verify(false)
              }}
            />
          </label>
        </>
      )}
      <div className="allocationMath" aria-live="polite">
        <span>
          {money(billed)} − {money(received)} − {invalid ? '?' : money(fee)}
        </span>
        <b>
          {t('Remaining', '잔액')} {invalid ? '—' : money(remaining)}
        </b>
      </div>
      {invalid || badDate || many ? (
        <p role="alert" className="error">
          {invalid
            ? t('Check the fee and currency.', '수수료와 통화를 확인하세요.')
            : badDate
              ? t(
                  'A payment falls outside 0–120 days. Check the dates.',
                  '입금일이 청구일로부터 0~120일을 벗어납니다.',
                )
              : t('Keep one side to a single record.', '한쪽은 한 건만 선택하세요.')}
        </p>
      ) : !ready ? (
        <small>
          {t(
            'The balance must be zero. Leave unexplained differences open.',
            '잔액이 0이어야 해요. 근거가 없는 차액은 그대로 두세요.',
          )}
        </small>
      ) : null}
      {(fee > 0 || mixed) && (
        <label className="check">
          <input type="checkbox" checked={verified} onChange={(e) => verify(e.target.checked)} />
          {t(
            'I checked the source for different names or fees.',
            '원본에서 거래처명 차이 또는 수수료 근거를 확인했어요.',
          )}
        </label>
      )}
      <button
        className="btn primary full"
        disabled={!ready || badDate || ((mixed || fee > 0) && !verified)}
        onClick={() => confirm(g)}
      >
        <Check />
        {t('Confirm allocation', '배분 확정')}
      </button>
    </Modal>
  )
}
