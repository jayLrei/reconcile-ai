import { useMemo, useState } from 'react'
import { ChevronLeft, ArrowRight, Download } from 'lucide-react'
import { ordered } from '../core/orders'
import { format } from '../core/files'
import { useCopy, dateLabel } from '../lang'
import { fixture, labels } from './Orders'
type Answer = 'accept' | 'flag' | 'skip'
type Summary = {
  method: 'ai' | 'context'
  file: number
  elapsedMs: number
  errors: number
  caught: number
  missed: number
  falseAlarms: number
  skips: number
}
function assignment() {
  const files = Math.random() < 0.5 ? [2, 3] : [3, 2]
  const first = Math.random() < 0.5 ? 0 : 1
  return files.map((n, j) => {
    const { data, truth, queue, index } = fixture(n)
    const method = first === j ? ('ai' as const) : ('context' as const)
    const items = ordered(queue, method)
      .slice(0, 5)
      .map(({ i, p }) => {
        const a = data.invoices[i],
          b = data.payments[p]
        return { a, b, actual: data.invoices[truth.indexOf(b.id)], wrong: truth[i] !== b.id }
      })
    return { data, items, method, file: index + 1 }
  })
}
function download(results: Summary[]) {
  const file = new Blob(
    [JSON.stringify({ protocol: 'reconcile-blind-1', rounds: results }, null, 2)],
    { type: 'application/json' },
  )
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'review-trial.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function Trial({ close }: { close: () => void }) {
  const t = useCopy()
  const rounds = useMemo(assignment, [])
  const [start, begin] = useState<number>(),
    [answers, respond] = useState<Answer[]>([]),
    [results, record] = useState<Summary[]>([])
  const block = rounds[results.length]
  const current = block?.items[answers.length]
  function choose(answer: Answer) {
    if (start == null || !block) return
    const all = [...answers, answer]
    if (all.length < block.items.length) {
      respond(all)
      return
    }
    const errors = block.items.filter((v) => v.wrong).length
    const flagged = block.items.filter((_, i) => all[i] === 'flag')
    const caught = flagged.filter((v) => v.wrong).length
    record([
      ...results,
      {
        file: block.file,
        method: block.method,
        elapsedMs: Math.round(performance.now() - start),
        errors,
        caught,
        missed: errors - caught,
        falseAlarms: flagged.length - caught,
        skips: all.filter((a) => a === 'skip').length,
      },
    ])
    respond([])
    begin(undefined)
  }
  return (
    <main className="inner studio trial">
      <div className="orderNav">
        <button className="text" onClick={close}>
          <ChevronLeft />
          {t('Compare orders', '검토 순서 비교')}
        </button>
      </div>
      <div className="folio">
        {t('SIMULATED LEDGERS · LOCAL ONLY', '가상 장부 · 기기 내 테스트')}
      </div>
      <h1>{t('Blind review test', '정렬 방식 가리고 테스트')}</h1>
      <section className="receiptCheck">
        {block ? (
          <>
            <div className="trialCount">
              {t('Round', '라운드')} {results.length + 1} / 2{' '}
              {start != null && ' · ' + (answers.length + 1) + ' / 5'}
            </div>
            {start == null ? (
              <>
                <h2>{t('Check five payment links', '입금 연결 5건 확인하기')}</h2>
                <p>
                  {t(
                    'Compare each proposed invoice to the remittance note. Flag a wrong link, accept a correct one or skip. You’ll see two different files, one per order. Timing starts when you press Start.',
                    '제안된 청구서와 송금 메모를 대조하세요. 맞으면 승인, 틀리면 오류 표시를 누르거나 건너뛰세요. 서로 다른 두 장부를 한 가지 방식씩 검토해요. 시작을 누르면 시간을 측정해요.',
                  )}
                </p>
                <p>
                  {t(
                    'Both orders stay hidden until the end. Only timing and counts are recorded locally. Nothing is sent.',
                    '두 정렬 방식은 마지막에 공개해요. 시간과 건수만 이 기기에서 기록하며 외부로 전송하지 않아요.',
                  )}
                </p>
                <button className="btn primary" onClick={() => begin(performance.now())}>
                  {t('Start round', '라운드 시작')}
                  <ArrowRight />
                </button>
              </>
            ) : (
              <div aria-live="polite">
                <h2>
                  {current.a.party} · {format(current.a.amount, block.data.currency)}
                </h2>
                <p>
                  {t('Proposed invoice', '제안된 청구서')} <b>{current.a.id}</b> ·{' '}
                  {dateLabel(current.a.date, t)}
                </p>
                <div className="noteStub">
                  <b>
                    {t('Remittance note', '송금 메모')} · {current.b.id} ·{' '}
                    {format(current.b.amount, block.data.currency)}
                  </b>
                  <p>
                    {current.actual
                      ? t('Payment for invoice ', '정산 대상 청구서 ') + current.actual.id
                      : t('No invoice in this file.', '이 장부에 해당 청구서가 없습니다.')}
                  </p>
                </div>
                <div className="trialActions">
                  {(['accept', 'flag', 'skip'] as const).map((k, j) => (
                    <button
                      className={'btn ' + (j === 0 ? 'primary' : 'quiet')}
                      key={k}
                      onClick={() => choose(k)}
                    >
                      {
                        [t('Accept', '승인'), t('Flag error', '오류 표시'), t('Skip', '건너뛰기')][
                          j
                        ]
                      }
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <h2>{t('Your two rounds', '두 라운드의 결과')}</h2>
            {results.map((r) => (
              <div key={r.file} className="noteStub">
                <b>
                  {labels(t)[r.method]} · {t('File', '장부')} {r.file} ·{' '}
                  {(r.elapsedMs / 1000).toFixed(1)} s
                </b>
                <p>
                  {t('Errors caught', '오류 발견')} {r.caught}/{r.errors} · {t('Missed', '놓침')}{' '}
                  {r.missed} · {t('False alarms', '오탐')} {r.falseAlarms} ·{' '}
                  {t('Skipped', '건너뜀')} {r.skips}
                </p>
              </div>
            ))}
            <p>
              {t(
                'Two files may differ in difficulty. A single attempt cannot establish which order is faster.',
                '장부별 난이도가 달라 한 번의 결과로 속도 차이를 판단할 수 없어요.',
              )}
            </p>
            <button className="btn primary" onClick={() => download(results)}>
              <Download />
              {t('Save results as JSON', '결과를 JSON으로 저장')}
            </button>
          </>
        )}
      </section>
    </main>
  )
}
