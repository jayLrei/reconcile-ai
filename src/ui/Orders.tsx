import { useState, useEffect, useMemo } from 'react'
import {
  ChevronLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  Undo2,
  ListOrdered,
  Scale,
} from 'lucide-react'
import type { Data } from '../core/features'
import { type Pair, forImport } from '../core/match'
import { withPriority } from '../core/review'
import { inspectQueue, type Ranked } from '../core/inspectQueue'
import { ordered, type Order, rules } from '../core/orders'
import { type Session, session, decide, undo } from '../core/session'
import examples from '../core/case-files.json'
import report from '../../evaluation/order-results.json'
import { format } from '../core/files'
import { dateLabel, useCopy, type Copy } from '../lang'
import { FileSession } from '../worker/client'
import './orders.css'

export type SortPlan = { indices: number[]; mode: Order; focus?: number }
export function labels(t: Copy): Record<Order, string> {
  return {
    ai: t('AI review', 'AI 검토'),
    previous: t('v6 AI', 'v6 AI'),
    chronology: t('Sequence rule', '시간 순서 규칙'),
    context: t('Context rule', '거래 맥락 규칙'),
    manual: t('Risk checklist', '위험 신호 합산'),
    difference: t('Largest gap', '차액 큰 순'),
    weakScore: t('Lowest score', '낮은 점수순'),
    reference: t('Missing reference', '참조번호 누락순'),
    input: t('File order', '파일 순서'),
    hybrid: t('Hybrid', '혼합 정렬'),
    value: t('AI × amount', 'AI × 청구액'),
    amount: t('Largest invoice', '청구액 큰 순'),
  }
}
export function fixture(n: number) {
  const c = examples[n],
    data: Data = { ...c.data, files: [c.data.files[0], c.data.files[1]] }
  const rows = withPriority(data, forImport(data))
  return { data, rows, truth: c.truth, queue: inspectQueue(data, rows), focus: c.i, index: c.index }
}
export function OrderResults() {
  const t = useCopy(),
    names = labels(t),
    f = report.full
  const percent = (v: number) => (100 * v).toFixed(1) + '%'
  return (
    <details className="orderResults">
      <summary>
        {t('Check the hybrid and high-value study', '혼합·고액 정렬 검증 결과 보기')}
      </summary>
      <p>
        {t(
          '480 new simulated files · first 20% per file, rounded up · ' +
            f.budget +
            ' review slots',
          '새 가상 장부 480개 · 장부별 상위 20% 올림 · ' + f.budget + '건 검토',
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>{t('Order', '방식')}</th>
            <th>{t('Errors', '오류 건수')}</th>
            <th>{t('Error recall', '오류 포착률')}</th>
            <th>{t('Amount recall', '청구액 포착률')}</th>
          </tr>
        </thead>
        <tbody>
          {(['context', 'ai', 'hybrid', 'amount', 'value'] as const).map((k) => (
            <tr key={k}>
              <th>{names[k]}</th>
              <td>{f.metrics[k].caught}</td>
              <td>{percent(f.metrics[k].recall)}</td>
              <td>{percent(f.metrics[k].face)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'Share of all wrong proposals and of the invoice amounts attached to those errors. Face amounts do not measure actual losses. Hybrid gained less than the required two points, so AI remains the default.',
          '전체 오추천 중 먼저 본 건수와 해당 청구액의 비율이에요. 청구액은 실제 손실액을 의미하지 않아요. 혼합 정렬은 채택 기준인 2%p에 못 미쳐 AI 정렬을 기본으로 유지했어요.',
        )}
      </p>
    </details>
  )
}
type Props = {
  live?: Session
  close: () => void
  apply: (v: SortPlan) => void
  open: (s: Session) => void
  trial: () => void
  results: () => void
}
export function Orders({ live, close, apply, open, trial, results }: Props) {
  const t = useCopy()
  const [n, change] = useState(() => {
    const s = new URLSearchParams(location.search).get('case')
    return s === 'value' ? 2 : s === 'rule' ? 1 : 0
  })
  const sample = useMemo(() => (live ? null : fixture(n === 2 ? 4 : n)), [live, n])
  const [q, set] = useState<Ranked[]>(),
    [failed, fail] = useState(false)
  useEffect(() => {
    if (!live) return
    let current = true
    const worker = new FileSession()
    worker
      .run({ kind: 'compare', data: live.data, rows: live.rows })
      .then((v) => {
        if (current) set(v)
      })
      .catch(() => {
        if (current) fail(true)
      })
    return () => {
      current = false
      worker.close()
    }
  }, [live])
  const entries = sample?.queue ?? q
  return (
    <main className="inner studio">
      <div className="orderNav">
        <button className="text" onClick={close}>
          <ChevronLeft size={17} />
          {live ? t('Back to review', '거래 검토로') : t('Home', '홈으로')}
        </button>
        {!live && (
          <button className="text" onClick={trial}>
            {t('Blind review test', '정렬 방식 가리고 테스트')}
            <ArrowUpRight size={15} />
          </button>
        )}
      </div>
      <div className="orderTitle">
        <div>
          <div className="folio">
            {live
              ? t('YOUR FILES · LOCAL', '내 파일 · 기기 내 분석')
              : t('SIMULATED LEDGER', '가상 검증 장부') +
                ' / ' +
                String(sample!.index + 1).padStart(3, '0')}
          </div>
          <h1>{t('AI vs rules', 'AI와 규칙 비교')}</h1>
        </div>
        {!live && (
          <div className="segments">
            {[
              t('AI finds it first', 'AI가 먼저 찾은 사례'),
              t('Rules find it first', '규칙이 먼저 찾은 사례'),
              t('High value', '고액 거래'),
            ].map((v, i) => (
              <button key={v} aria-pressed={n === i} onClick={() => change(i)}>
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
      {entries?.length ? (
        <Workbench
          key={n}
          q={entries}
          batch={live ?? sample!}
          example={sample}
          open={open}
          apply={apply}
        />
      ) : (
        <p role="status">
          {failed
            ? t(
                'Could not compute orders. Your data is unchanged.',
                '비교에 실패했어요. 원본은 그대로예요.',
              )
            : entries
              ? t('No pending one-to-one suggestions.', '대기 중인 일대일 제안이 없어요.')
              : t('Calculating orders locally…', '이 기기에서 정렬을 비교하고 있어요…')}
        </p>
      )}
      <OrderResults />
      {!live && (
        <button className="text" onClick={results}>
          {t('Results on public records', '공개 지급 대장 검증 결과')}
          <ArrowRight />
        </button>
      )}
    </main>
  )
}
type Board = {
  q: Ranked[]
  batch: { data: Data; rows: Pair[] }
  example: ReturnType<typeof fixture> | null
  open: Props['open']
  apply: Props['apply']
}
function Workbench({ batch, q, example, open, apply }: Board) {
  const t = useCopy(),
    names = labels(t),
    { data } = batch
  const [mode, setMode] = useState<Order>(example?.index === 87 ? 'value' : 'context'),
    [budget, size] = useState(20)
  const [pick, choose] = useState<number | undefined>(example?.focus)
  const [query, search] = useState('')
  const left = useMemo(() => ordered(q, 'ai'), [q]),
    right = useMemo(() => ordered(q, mode), [mode, q])
  const focus = useMemo(() => q.find((r) => r.i === pick) ?? left[0], [q, pick, left])
  const a = data.invoices[focus.i],
    b = data.payments[focus.p],
    limit = Math.ceil((q.length * budget) / 100)
  const money = (v: number) => format(v, data.currency)
  const ranks = useMemo(
    () => (example ? rules.map((k) => ({ k, rank: ordered(q, k).indexOf(focus) + 1 })) : []),
    [example, q, focus],
  )
  const matches = useMemo(() => {
    const v = query.toLowerCase().trim()
    return !v
      ? []
      : q
          .filter((r) => {
            const x = data.invoices[r.i]
            return [x.party, x.ref, x.id, data.payments[r.p].id].join(' ').toLowerCase().includes(v)
          })
          .slice(0, 6)
  }, [q, data, query])
  const select = (r: Ranked) => {
    choose(r.i)
    search('')
  }
  const pane = (items: Ranked[], kind: Order) => {
    const rank = items.indexOf(focus) + 1,
      inside = rank <= limit
    const count = Math.min(q.length, 44)
    return (
      <section className={'orderPane ' + (kind === 'ai' ? 'forest' : 'challenger')}>
        <div className="paneHead">
          <b>
            {kind === 'ai' ? <ListOrdered size={18} /> : <Scale size={18} />}
            {names[kind]}
          </b>
          <span className={inside ? 'inside' : 'outside'}>
            {inside ? t('Inside budget', '검토 범위 안') : t('Outside budget', '검토 범위 밖')}
          </span>
        </div>
        <div className="orderPosition">
          <strong>#{rank.toLocaleString()}</strong>
          <span>/ {q.length.toLocaleString()}</span>
        </div>
        <div className="rankRibbon" aria-hidden="true">
          {Array.from({ length: count }, (_, j) => (
            <i
              key={j}
              className={
                Math.floor(((rank - 1) * count) / q.length) === j
                  ? 'pointer'
                  : j < (count * limit) / q.length
                    ? 'in'
                    : ''
              }
            />
          ))}
        </div>
        <small>
          {t(
            'First ' + limit.toLocaleString() + ' reviewed',
            '먼저 검토할 ' + limit.toLocaleString() + '건',
          )}{' '}
          ·{' '}
          {inside
            ? t('Included', '포함')
            : t(
                'Missed by ' + (rank - limit).toLocaleString(),
                (rank - limit).toLocaleString() + '순위 밖',
              )}
        </small>
        {example ? (
          <details className="queuePreview">
            <summary>
              {t('See first ' + limit, '상위 ' + limit + '건 보기')} · {t('Errors', '오류')}{' '}
              {
                items.slice(0, limit).filter((r) => example.truth[r.i] !== data.payments[r.p].id)
                  .length
              }
            </summary>
            {items.slice(0, limit).map((r, j) => {
              const wrong = example.truth[r.i] !== data.payments[r.p].id
              return (
                <div key={r.i} className={focus.i === r.i ? 'chosen' : ''}>
                  <span>
                    #{j + 1} · {data.invoices[r.i].id} → {data.payments[r.p].id}
                  </span>
                  <b>{wrong ? t('Wrong', '오류') : t('OK', '일치')}</b>
                </div>
              )
            })}
          </details>
        ) : (
          <>
            <div className="firstThree">
              {items.slice(0, 3).map((r, j) => (
                <button key={r.i} aria-pressed={r.i === focus.i} onClick={() => select(r)}>
                  <b>{j + 1}</b>
                  <span>
                    {data.invoices[r.i].party} · {data.invoices[r.i].id}
                  </span>
                  {money(r.amount)}
                </button>
              ))}
            </div>
            <button
              className="btn applyOrder"
              onClick={() => apply({ mode: kind, indices: items.map((r) => r.i) })}
            >
              {t('Use this order', '이 순서 적용')}
              <ArrowRight size={15} />
            </button>
          </>
        )}
      </section>
    )
  }
  return (
    <>
      {example && (
        <p className="orderLead">
          {t(
            'No reference, several invoices for the same amount. Can you catch this error in the first ' +
              limit +
              ' of ' +
              q.length +
              ' proposals?',
            '금액은 같고 입금 참조번호는 없어요. 제안 ' +
              q.length +
              '건 중 ' +
              limit +
              '건만 보면 이 오류를 찾을 수 있을까요?',
          )}
        </p>
      )}
      <div className="orderControls">
        <label>
          {t('Compare AI with', 'AI와 비교할 기준')}
          <select value={mode} onChange={(e) => setMode(e.target.value as Order)}>
            {(
              [
                ...(q[0]?.sequenceAI ? (['previous'] as const) : []),
                ...(q[0]?.shifted != null ? (['chronology'] as const) : []),
                'context',
                'input',
                'manual',
                'reference',
                'difference',
                'weakScore',
                'hybrid',
                'amount',
                'value',
              ] as const
            ).map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </label>
        <div>
          <b>{t('Review budget', '검토 범위')}</b>
          <div className="segments">
            {[10, 20, 40].map((v) => (
              <button key={v} aria-pressed={v === budget} onClick={() => size(v)}>
                {v}%
              </button>
            ))}
          </div>
        </div>
      </div>
      {!q[0]?.sequenceAI && q[0]?.shifted != null && (
        <p className="orderHelp">
          {t(
            'Short window. The original AI order is active. Try the sequence rule for repeated amounts and date conflicts.',
            '짧은 기간에는 기존 AI를 유지해요. 같은 금액의 거래가 반복되면 시간 순서 규칙을 선택할 수 있어요.',
          )}
        </p>
      )}
      {q[0]?.sequenceAI && (
        <p className="orderHelp">
          {t(
            'Sequence review is active. Compare the new AI with v6 or a rule that prioritizes date-order conflicts and amount gaps. Check each link against your records.',
            '시간 순서를 반영한 검토가 켜져 있어요. v6 AI 또는 날짜 순서가 어긋나거나 금액이 다른 거래를 먼저 보는 규칙과 비교할 수 있어요.',
          )}
        </p>
      )}
      {mode === 'value' || mode === 'hybrid' || mode === 'amount' ? (
        <p className="orderHelp">
          {mode === 'hybrid'
            ? t(
                'Combines AI and context-rule ranks with weights of 3 to 1.',
                'AI와 거래 맥락 규칙의 순위를 3대 1로 합산해요.',
              )
            : mode === 'value'
              ? t(
                  'Weights invoice size by a model signal. This is not an estimate of financial loss.',
                  '청구액에 AI의 위험 신호를 곱해요. 실제 손실액을 추정하는 기능은 아니에요.',
                )
              : t(
                  'Prioritizes the largest invoices regardless of the model.',
                  '청구액이 큰 순서대로 검토해요.',
                )}
        </p>
      ) : null}
      {!example && (
        <div className="orderSearch">
          <input
            type="search"
            aria-label={t('Find a proposal', '비교할 제안 찾기')}
            placeholder={t('Find a name, reference or ID', '거래처, 참조번호 또는 ID 검색')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <div>
              {matches.length
                ? matches.map((r) => (
                    <button key={r.i} onClick={() => select(r)}>
                      {data.invoices[r.i].party} · {data.invoices[r.i].id} · {data.payments[r.p].id}
                    </button>
                  ))
                : t('No results', '검색 결과 없음')}
            </div>
          )}
        </div>
      )}
      <div className="orderFocus">
        <b>{a.party}</b>
        <span>
          {t('Proposed', '연결 제안')} · {a.id} → {b.id} · {dateLabel(a.date, t)}
        </span>
        <strong>{money(b.amount)}</strong>
      </div>
      <div className="duel">
        {pane(left, 'ai')}
        {pane(right, mode)}
      </div>
      {example ? (
        <>
          <p className="ruleCount" aria-live="polite">
            {left.indexOf(focus) < limit
              ? t('AI includes this error. ', 'AI 검토 범위에 이 오류가 포함돼요. ')
              : t('AI misses this error. ', 'AI 검토 범위에서 이 오류가 빠져요. ')}
            {t('Rules that include it', '이 오류를 포함한 규칙')}{' '}
            <b>{ranks.filter((r) => r.rank <= limit).length} / 6</b>
          </p>
          <Correction key={focus.i} example={example} focus={focus} open={open} />
          <div className="ruleRanks">
            {ranks.map(({ k, rank }) => (
              <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k}>
                <span>{names[k]}</span>
                <b>#{rank}</b>
              </button>
            ))}
          </div>

          <p className="orderHelp">
            {t(
              'Selected after the simulation to illustrate a disagreement. Rankings are recalculated on the full simulated file. Only the review order changes.',
              '검증 후 판단이 엇갈린 사례를 골랐어요. 가상 장부 전체에서 순위를 다시 계산하며 연결 결과는 그대로예요.',
            )}
          </p>
        </>
      ) : (
        <div className="liveFoot">
          <p>
            {t(
              'Orders use pending one-to-one suggestions. Unmatched records remain available after these pairs. Your files have no known answer key.',
              '승인 대기 중인 일대일 제안을 비교해요. 미연결 거래는 그 뒤에 남아요. 내 파일에는 정답을 가정하지 않아요.',
            )}
          </p>
          <button
            className="btn primary"
            onClick={() => apply({ indices: left.map((r) => r.i), mode: 'ai', focus: focus.i })}
          >
            {t('Inspect selected pair', '선택한 거래 확인')}
            <ArrowRight size={16} />
          </button>
        </div>
      )}
    </>
  )
}
function Correction({
  example,
  focus,
  open,
}: {
  example: ReturnType<typeof fixture>
  focus: Ranked
  open: Props['open']
}) {
  const t = useCopy(),
    { data, truth } = example
  const [reveal, show] = useState(false),
    [selected, pick] = useState<number>(),
    [s, set] = useState(() => session({ data, rows: example.rows }))
  useEffect(() => {
    if (reveal) document.querySelector('.receiptCheck')?.scrollIntoView({ block: 'nearest' })
  }, [reveal, selected, s])
  const pay = data.payments[focus.p],
    correct = truth.indexOf(pay.id),
    target = data.invoices[correct]
  const done = s.rows.some((r) => r.i === correct && r.p === focus.p && r.status === 'Approved')
  const reset = () => {
    set(undo(undo(s)))
    pick(undefined)
    show(false)
  }
  const fix = () => {
    if (selected !== correct) return
    const released = decide(
      s,
      s.rows.find((r) => r.i === focus.i)!,
    )
    const row = released.rows.find((r) => r.i === correct && r.status === 'Unmatched')
    if (row) set(decide(released, row, focus.p))
  }
  return (
    <section className="receiptCheck">
      <div className="checkHeader">
        <FileText size={21} />
        <div>
          <h2>
            {done
              ? t('Payment reassigned', '입금 연결을 수정했어요')
              : t('Which invoice did this payment settle?', '어느 청구서에 들어온 입금일까요?')}
          </h2>
          <p>
            {pay.party} · {dateLabel(pay.date, t)} · {pay.id}
          </p>
        </div>
        {!done && !reveal && (
          <button className="btn primary" onClick={() => show(true)}>
            {t('Open remittance note', '송금 메모 열기')}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      {done ? (
        <div className="fixed" role="status">
          <b>
            <Check size={17} />
            {pay.id} → {target.id} · {t('Confirmed', '확정')}
          </b>
          <button className="text" onClick={reset}>
            <Undo2 />
            {t('Retry', '다시 풀기')}
          </button>
          <button className="btn primary" onClick={() => open(s)}>
            {t('Open corrected ledger', '수정한 장부 열기')}
          </button>
        </div>
      ) : (
        reveal && (
          <>
            <div className="noteStub">
              <b>{t('Simulated remittance advice', '가상 송금 메모')}</b>
              <p>
                {t(
                  'Payment ' +
                    pay.id +
                    ' covers invoice ' +
                    target.id +
                    ' dated ' +
                    dateLabel(target.date, t) +
                    '.',
                  '입금 ' +
                    pay.id +
                    '은 ' +
                    dateLabel(target.date, t) +
                    '자 청구서 ' +
                    target.id +
                    ' 정산분입니다.',
                )}
              </p>
              <small>
                {t(
                  'Generated from the source label. Hidden from all rankers.',
                  '가상 정답을 메모로 표시했어요. 정렬에는 쓰지 않아요.',
                )}
              </small>
            </div>
            <div className="billChoices">
              {[focus.i, correct]
                .sort((a, b) => a - b)
                .map((i) => (
                  <button key={i} aria-pressed={selected === i} onClick={() => pick(i)}>
                    <b>
                      {data.invoices[i].id} · {dateLabel(data.invoices[i].date, t)}
                    </b>
                    <span>
                      {format(data.invoices[i].amount, data.currency)} ·{' '}
                      {i === focus.i
                        ? t('Current proposal', '기존 제안')
                        : t('Unassigned', '미연결')}
                    </span>
                  </button>
                ))}
            </div>
            <div className="fixed">
              <span aria-live="polite">
                {selected === focus.i
                  ? t(
                      'Check the invoice ID on the note again.',
                      '메모의 청구서 번호를 다시 확인하세요.',
                    )
                  : t('Choose the invoice on the note.', '메모에 적힌 청구서를 선택하세요.')}
              </span>
              <button disabled={selected !== correct} className="btn primary" onClick={fix}>
                {t('Confirm correction', '수정 확정')}
              </button>
            </div>
          </>
        )
      )}
    </section>
  )
}
