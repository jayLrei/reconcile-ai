import { useState, useMemo } from 'react'
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Landmark,
  ReceiptText,
  Unlink2,
  X,
  Link2,
  Sparkles,
  Search,
} from 'lucide-react'
import { format } from '../core/files'
import type { Entry } from '../core/features'
import { dateLabel, useCopy } from '../lang'
import { signals, score, type Pair } from '../core/match'
import type { Batch } from '../worker/jobs'

import type { Allocation } from '../core/match'
import { form, incompatible } from '../core/identity'
import { outsideWindow } from '../core/ranking'
import { findBundle, optionsIndex } from '../core/options'
import { Allocate, GroupDetails } from './Allocation'
import { ReviewNote } from './ReviewNote'
import { Ranking } from './Ranking'
import { Layers } from 'lucide-react'
export type Action = (r: Pair, p?: number, group?: Allocation) => void
type Props = Batch & {
  ranked: ReturnType<typeof optionsIndex>
  row: Pair
  change: Action
  back: () => void
  move: (step: number) => void
  orderLabel?: string
  priorityCount: number
  position: number
  count: number
}
function Picker({
  data,
  rows,
  row,
  change,
  cancel,
}: Batch & { row: Pair; change: Action; cancel: () => void }) {
  const t = useCopy()
  const [query, search] = useState('')
  const [verified, verify] = useState(false)
  const [choice, setChoice] = useState('')
  const inv = row.i != null
  const choices = useMemo(() => {
    const q = query.trim().toLowerCase()
    const available = []
    for (const r of rows) {
      if (inv ? r.i != null : r.p != null) continue
      const item = inv ? data.payments[r.p!] : data.invoices[r.i!]
      if (
        !q ||
        [item.party, item.id, item.ref, item.date, String(item.amount)]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        available.push({ item, r })
        if (available.length >= 31) break
      }
    }
    return available
  }, [rows, query, inv, data])
  const selected = choices.find((x) => x.item.id === choice)
  const different =
    selected &&
    incompatible(
      form((inv ? data.invoices[row.i!] : data.payments[row.p!]).party),
      form(selected.item.party),
    )
  const unusual =
    selected &&
    (inv
      ? outsideWindow(data.invoices[row.i!], selected.item)
      : outsideWindow(selected.item, data.payments[row.p!]))
  const diff = selected
    ? inv
      ? data.invoices[row.i!].amount - selected.item.amount
      : selected.item.amount - data.payments[row.p!].amount
    : 0
  return (
    <div className="picker">
      <h3>
        {inv ? t('Available payments', '미연결 입금') : t('Available invoices', '미연결 청구서')}
      </h3>
      <label className="search">
        <Search />
        <input
          aria-label={t('Search available records', '연결할 거래 검색')}
          value={query}
          placeholder={t('Name, reference or row ID', '이름, 참조번호, 행 ID')}
          onChange={(e) => {
            verify(false)
            search(e.target.value)
            setChoice('')
          }}
        />
      </label>
      <div className="choices">
        {choices.slice(0, 30).map(({ item }) => (
          <button
            key={item.id}
            aria-pressed={item.id === choice}
            onClick={() => {
              verify(false)
              setChoice(item.id)
            }}
          >
            <span>
              {item.party}
              <small>
                {item.id} · {item.ref || '—'} · {dateLabel(item.date, t)}
              </small>
            </span>
            <b>{format(item.amount, data.currency)}</b>
          </button>
        ))}
      </div>
      {!choices.length ? (
        <p>
          {query
            ? t('No results.', '검색 결과가 없어요.')
            : t(
                'All records on the other side are linked. Unlink one first.',
                '반대쪽 거래가 모두 연결돼 있어요. 연결을 먼저 해제하세요.',
              )}
        </p>
      ) : choices.length > 30 ? (
        <small>
          {t(
            'Showing 30. Search by reference to narrow the list.',
            '30건까지 표시해요. 참조번호로 검색해 보세요.',
          )}
        </small>
      ) : null}
      {unusual && (
        <p role="alert" className="error">
          {t(
            'Outside the 0–120 day window. Check the dates before manually overriding.',
            '입금일이 청구일로부터 0~120일을 벗어났어요. 직접 연결하기 전에 날짜를 확인하세요.',
          )}
        </p>
      )}
      {different && (
        <p role="alert" className="error">
          {t(
            'Legal forms differ. Verify the recipient before overriding.',
            '법인 형태가 달라요. 연결하기 전에 입금 주체를 확인하세요.',
          )}
        </p>
      )}
      {(unusual || different) && (
        <label className="check">
          <input type="checkbox" checked={verified} onChange={(e) => verify(e.target.checked)} />
          {t('I verified the original records', '원본 거래를 확인했어요')}
        </label>
      )}
      {selected && (
        <p>
          {t('Difference', '차액')} <b>{format(diff, data.currency)}</b>
        </p>
      )}
      <div className="actions">
        <button className="btn ghost" onClick={cancel}>
          {t('Cancel', '취소')}
        </button>
        <button
          className="btn primary"
          disabled={!selected || ((unusual || different) && !verified)}
          onClick={() => {
            if (selected) change(inv ? row : selected.r, inv ? selected.r.p : row.p)
          }}
        >
          <Link2 />
          {t('Confirm link', '연결 확정')}
        </button>
      </div>
    </div>
  )
}
function Sheet({
  item,
  source,
  currency,
  invoice,
}: {
  item?: Entry
  source: string
  currency: string
  invoice: boolean
}) {
  const t = useCopy()
  return (
    <div className="sheet">
      <div className="sheetHead">
        {invoice ? <ReceiptText /> : <Landmark />}
        {invoice ? t('Invoice', '청구서') : t('Payment', '입금 내역')}
      </div>
      {item ? (
        <>
          <strong>{format(item.amount, currency)}</strong>
          <dl>
            <dt>{invoice ? t('Customer', '거래처') : t('Payer', '입금자')}</dt>
            <dd>{item.party}</dd>
            <dt>{t('Reference', '참조번호')}</dt>
            <dd>{item.ref || t('No reference', '참조번호 없음')}</dd>
            <dt>{t('Date', '날짜')}</dt>
            <dd>{dateLabel(item.date, t)}</dd>
          </dl>
          <small title={source}>
            {item.id} · {source}
          </small>
        </>
      ) : (
        <p className="blank">
          {invoice
            ? t('No invoice linked', '연결된 청구서 없음')
            : t('No payment linked', '연결된 입금 없음')}
        </p>
      )}
    </div>
  )
}
export function Comparison({
  row,
  data,
  rows,
  change,
  move,
  back,
  position,
  orderLabel,
  priorityCount,
  count,
  ranked,
}: Props) {
  const [picking, pick] = useState(false)
  const t = useCopy()
  const [allocating, open] = useState(false)
  const choices = useMemo(
    () =>
      row.i != null && !row.group && (row.status === 'Review' || row.status === 'Unmatched')
        ? ranked(row)
        : [],
    [row, ranked],
  )
  const bundle = useMemo(() => findBundle(data, rows, row), [data, rows, row])
  const a = row.i == null ? undefined : data.invoices[row.i],
    b = row.p == null ? undefined : data.payments[row.p]
  const both = a && b
  const diff = (a?.amount || 0) - (b?.amount || 0)
  const sum = format(Math.abs(diff), data.currency)
  const reason = row.reason
  const title = bundle
    ? t('Split payment', '분할 입금')
    : reason === 'entity'
      ? t('Legal forms differ', '법인 형태 불일치')
      : !both
        ? a
          ? t('No linked payment', '입금 미연결')
          : t('No linked invoice', '청구서 미연결')
        : diff > 0
          ? t('Short by ' + sum, sum + ' 부족')
          : diff < 0
            ? t('Overpaid by ' + sum, sum + ' 초과')
            : t('Amounts agree', '금액 일치')
  const x = a && b ? signals(a, b) : null
  const desc = bundle
    ? t(
        'The payments total the invoice amount. Verify the payer and each entry before confirming.',
        '입금 합계가 청구액과 일치해요. 입금자와 각 내역을 확인하세요.',
      )
    : reason === 'splitConflict'
      ? t(
          'More than one allocation is possible. Check the original records before choosing a group.',
          '여러 배분이 가능해요. 원본을 대조한 뒤 직접 묶어주세요.',
        )
      : reason === 'entity'
        ? t(
            'Similar names can represent different companies. We excluded a conflicting legal form.',
            '이름이 비슷해도 다른 회사일 수 있어요. 법인 형태가 다른 입금은 추천에서 제외했어요.',
          )
        : reason === 'exact'
          ? t(
              'Name, reference and amount agree in these files. Check the original records for reused references.',
              '파일 안에서 이름·참조번호·금액이 일치해요. 원본에서 참조번호를 재사용했는지 확인하세요.',
            )
          : !x
            ? reason === 'date'
              ? t(
                  'Payment date outside the 0–120 day window. Check the source before linking.',
                  '청구일로부터 0~120일을 벗어난 입금이에요. 원본 날짜를 확인하세요.',
                )
              : reason === 'ambiguous'
                ? t(
                    'Several records compete for this link. Check the originals before assigning it.',
                    '비슷한 후보가 겹쳐요. 원본을 확인하고 직접 연결하세요.',
                  )
                : reason === 'conflict'
                  ? t(
                      'The same reference appears with a conflicting amount or name. Verify it manually.',
                      '참조번호는 같지만 금액이나 이름 차이가 커요. 직접 확인하세요.',
                    )
                  : t(
                      'No reliable link. Search the unlinked records or leave this item open.',
                      '연결할 근거가 부족해요. 미연결 거래를 검색하거나 보류하세요.',
                    )
            : row.status === 'Matched'
              ? t(
                  'Unique reference, normalized customer name and amount all agree.',
                  '고유 참조번호와 정리한 거래처명, 금액이 모두 일치해요.',
                )
              : row.status === 'Approved'
                ? t(
                    'You confirmed this link. Both original amounts remain in the export.',
                    '직접 연결을 확정했어요. 청구액과 입금액을 그대로 내보내요.',
                  )
                : (x[3]
                    ? t('Same reference. ', '참조번호가 같아요. ')
                    : t('Missing reference. ', '참조번호가 비어 있어요. ')) +
                  (x[1]
                    ? t(
                        'Names agree after removing legal suffixes. ',
                        '법인 표기를 정리하면 이름이 같아요. ',
                      )
                    : t('Check the difference in names. ', '이름 차이를 확인하세요. ')) +
                  (diff
                    ? t('Approving keeps the difference visible.', '승인해도 차액은 남아요.')
                    : t('Both amounts agree.', '금액은 일치해요.'))
  return (
    <article className="comparison">
      <div className="bar">
        <button className="text mobileOnly" onClick={back}>
          <ChevronLeft />
          {t('List', '목록')}
        </button>
        <span className="state">
          {bundle
            ? t('Proposed split', '분할 입금 제안')
            : row.status === 'Matched'
              ? t('Exact match', '자동 연결')
              : row.status === 'Approved'
                ? t('Approved', '승인됨')
                : row.status === 'Review'
                  ? t('Suggested match', '연결 제안')
                  : t('Unmatched', '미연결')}
        </span>
        <div className="step">
          <button
            className="icon"
            aria-label={t('Previous record', '이전 거래')}
            disabled={!position}
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <span>
            {position + 1} / {count}
          </span>
          <button
            className="icon"
            aria-label={t('Next record', '다음 거래')}
            disabled={position >= count - 1}
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="reviewTitle">
        <h2>{(a || b)!.party}</h2>
        <span className={!row.group && diff ? 'variance' : 'ok'}>
          {row.group ? t('Balanced', '정산 완료') : title}
        </span>
      </div>
      {row.group ? (
        <>
          <GroupDetails data={data} group={row.group} />
          <div className="actions">
            <button className="btn ghost" onClick={() => change(row)}>
              <Unlink2 />
              {t('Release group', '그룹 해제')}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="paired">
            <Sheet item={a} source={data.files[0]} currency={data.currency} invoice />
            <span className="bridge">
              <ArrowRightLeft />
            </span>
            {bundle ? (
              <div className="sheet">
                <div className="sheetHead">
                  <Landmark />
                  {t('Payments', '입금 내역')} · {bundle.length}
                </div>
                <strong>
                  {format(
                    bundle.reduce((v, p) => v + data.payments[p].amount, 0),
                    data.currency,
                  )}
                </strong>
                <dl>
                  {bundle.map((p) => (
                    <span style={{ display: 'contents' }} key={p}>
                      <dt>{data.payments[p].id}</dt>
                      <dd>{format(data.payments[p].amount, data.currency)}</dd>
                    </span>
                  ))}
                </dl>
                <small>{data.files[1]}</small>
              </div>
            ) : (
              <Sheet item={b} source={data.files[1]} currency={data.currency} invoice={false} />
            )}
          </div>
          {row.hint && priorityCount > 0 ? (
            <ReviewNote
              orderLabel={orderLabel}
              row={row}
              data={data}
              number={position + 1}
              count={priorityCount}
              desc={desc}
            />
          ) : (
            <div className="insight">
              <div>
                <Sparkles />
                <b>{t('Why this result?', '이렇게 판단한 이유')}</b>
                {a && b && row.status === 'Review' && (
                  <span>
                    {t('Rule score', '규칙 점수')} {Math.round(score(a, b) * 100)}/100
                  </span>
                )}
              </div>
              <p>{desc}</p>
            </div>
          )}
          <div className="moreActions">
            {choices.length > 1 && (
              <Ranking
                data={data}
                invoice={row.i!}
                current={row.p}
                choices={choices}
                confirm={(p) => change(row, p)}
              />
            )}
            <button className={bundle ? 'compareLink' : 'text'} onClick={() => open(true)}>
              <Layers />
              {bundle
                ? t(
                    'Review ' + bundle.length + ' payments',
                    '분할 입금 ' + bundle.length + '건 검토',
                  )
                : t('Split, combine or add fee', '분할 · 합산 · 수수료')}
            </button>
          </div>
          {allocating && (
            <Allocate
              data={data}
              rows={rows}
              row={row}
              suggestion={bundle}
              cancel={() => open(false)}
              confirm={(g) => {
                open(false)
                change(row, undefined, g)
              }}
            />
          )}
          {picking ? (
            <Picker data={data} rows={rows} row={row} change={change} cancel={() => pick(false)} />
          ) : (
            <div className="actions">
              <button className="text" onClick={() => pick(true)}>
                <Link2 />
                {both ? t('Change payment', '입금 변경') : t('Link manually', '직접 연결')}
              </button>
              {both &&
                (row.status === 'Review' ? (
                  <>
                    <button className="btn ghost" onClick={() => change(row)}>
                      <X />
                      {t('Reject', '거절')}
                    </button>
                    <button className="btn primary" onClick={() => change(row, row.p)}>
                      <Check />
                      {t('Approve match', '연결 승인')}
                    </button>
                  </>
                ) : (
                  <button className="btn ghost" onClick={() => change(row)}>
                    <Unlink2 />
                    {t('Unlink', '연결 해제')}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
    </article>
  )
}
