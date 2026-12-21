import { useState } from 'react'
import { ArrowRight, ChevronLeft, ArrowUpRight, CalendarDays } from 'lucide-react'
import result from '../../evaluation/register-results.json'
import { useCopy } from '../lang'
import './quarter.css'

type Range = 'holdout' | 'older' | 'recent' | 'development'
type View = 'quarterly' | 'byDate' | 'mixed' | 'monthly'
const num = (n: number) => n.toLocaleString('en-US')
export function QuarterReport({ close, compare }: { close: () => void; compare: () => void }) {
  const t = useCopy()
  const [range, pick] = useState<Range>('holdout'),
    [view, choose] = useState<View>('quarterly'),
    [budget, set] = useState(1)
  const periods: Record<Range, string> = {
    holdout: t('All reserved periods', '별도 검증 기간 전체'),
    recent: t('Later · Jul 2025 – Jun 2026', '이후 · 2025.07 – 2026.06'),
    older: t('Earlier · Jul 2016 – Jun 2020', '이전 · 2016.07 – 2020.06'),
    development: t('Development · Jul 2020 – Jun 2025', '개발용 · 2020.07 – 2025.06'),
  }
  const views: Record<View, string> = {
    quarterly: t('Same payment quarter', '지급 분기 기준'),
    byDate: t('Separate dates', '청구일·지급일 각각'),
    mixed: t('Grouped payments', '묶음 지급 포함'),
    monthly: t('Monthly', '월별'),
  }
  const intro: Record<View, string> = {
    quarterly: t(
      'Each check covers one invoice. Both records use the payment quarter, so the correct counterpart is always present.',
      '수표 한 장에 청구서 한 건인 거래를 지급 분기로 묶었어요. 두 목록에 항상 정답이 있는 조건이에요.',
    ),
    byDate: t(
      'Each document uses its own date. A payment may arrive next quarter, leaving one side without a match.',
      '청구서와 수표를 각 문서의 날짜로 나눴어요. 지급이 다음 분기로 넘어가면 같은 분기에 짝이 없을 수 있어요.',
    ),
    mixed: t(
      'Some checks cover several invoices. Linking an entire grouped payment to only one bill counts as a mistake.',
      '여러 청구서를 한 번에 지급한 수표도 포함해요. 그 전액을 청구서 하나에 연결하면 오류로 집계해요.',
    ),
    monthly: t(
      'One month at a time. Short windows use the original AI order. You can choose the sequence rule on eligible files.',
      '한 달씩 나누면 기존 AI 순서를 유지해요. 조건에 맞는 장부는 시간 순서 규칙도 선택할 수 있어요.',
    ),
  }
  const run = result[range][view],
    slice = run.budgets[budget],
    hits = slice.hits
  const methods = {
    previous: 'v6 AI',
    manual: t('Risk checklist', '위험 신호 합산'),
    chronology: t('Sequence rule', '시간 순서 규칙'),
    ai: 'v7 AI',
  }
  const pct = (v: number) => ((100 * v) / run.errors).toFixed(2) + '%'
  const delta = hits.ai - hits.chronology
  const count = t(
    view === 'monthly' ? 'months' : 'quarters',
    view === 'monthly' ? '개월' : '개 분기',
  )
  const old = result.development.quarterly
  return (
    <main className="inner studio quarter">
      <div className="orderNav">
        <button className="text" onClick={close}>
          <ChevronLeft />
          {t('Home', '홈으로')}
        </button>
        <button className="text" onClick={compare}>
          {t('Try a sample', '샘플로 체험하기')}
          <ArrowRight />
        </button>
      </div>
      <div className="folio">WEST HOLLYWOOD / {t('PUBLIC PAYMENT RECORDS', '공개 지급 대장')}</div>
      <h1>{t('Which errors surface first?', '어떤 오류가 먼저 보일까요?')}</h1>
      <p className="orderLead">
        {t(
          'We separated invoices and payments from a city register, then compared the app’s proposed links with the original records.',
          '미국 웨스트할리우드 시의 지급 대장에서 청구와 지급을 분리한 뒤, 앱의 연결 제안을 원래 기록과 대조했어요.',
        )}
      </p>
      <div className="reportFilters">
        <label>
          <CalendarDays />
          <select
            aria-label={t('Evaluation period', '검증 기간')}
            value={range}
            onChange={(e) => pick(e.target.value as Range)}
          >
            {(Object.keys(periods) as Range[]).map((k) => (
              <option key={k} value={k}>
                {periods[k]}
              </option>
            ))}
          </select>
        </label>
        <div className="segments">
          {(Object.keys(views) as View[]).map((k) => (
            <button key={k} aria-pressed={view === k} onClick={() => choose(k)}>
              {views[k]}
            </button>
          ))}
        </div>
      </div>
      <section className="registerCard">
        <div className="reportTop">
          <div>
            <h2>{t('Errors in the review window', '검토 범위에 들어온 오류')}</h2>
            <p>
              {`${num(run.periods)}${t(' ', '')}${count}`} ·{' '}
              {t(
                num(slice.slots) + ' of ' + num(run.proposed) + ' proposals reviewed',
                '제안 ' + num(run.proposed) + '건 중 ' + num(slice.slots) + '건 검토',
              )}
            </p>
          </div>
          <div className="segments">
            {run.budgets.map((s, j) => (
              <button key={s.percent} aria-pressed={j === budget} onClick={() => set(j)}>
                {s.percent}%
              </button>
            ))}
          </div>
        </div>
        <div className="reportBars" aria-live="polite">
          {(Object.keys(methods) as (keyof typeof methods)[]).map((k) => (
            <div className={'reportRow rr-' + k} key={k}>
              <b>{methods[k]}</b>
              <div aria-hidden="true">
                <i style={{ width: pct(hits[k]) }} />
              </div>
              <span>
                {num(hits[k])} / {num(run.errors)}
              </span>
              <strong>{pct(hits[k])}</strong>
            </div>
          ))}
        </div>
        <div className="reportFoot">
          <b>
            {delta === 0
              ? t('Tied with the sequence rule', '시간 순서 규칙과 동률')
              : delta > 0
                ? t(
                    'AI surfaced ' + num(delta) + ' more errors than the sequence rule.',
                    'AI가 시간 순서 규칙보다 ' + num(delta) + '건 더 잡았어요.',
                  )
                : t(
                    'The sequence rule surfaced ' + num(-delta) + ' more errors than AI.',
                    '시간 순서 규칙이 AI보다 ' + num(-delta) + '건 더 잡았어요.',
                  )}
          </b>
          <p>
            {t(
              'Percentages measure the share of all wrong proposals in the first ' +
                slice.percent +
                '% of each list, rounded up.',
              '비율은 각 목록의 상위 ' +
                slice.percent +
                '%(올림)에 포함된 오류를 전체 오추천 건수로 나눈 값이에요.',
            )}
          </p>
          {budget === 1 && (
            <p className="reportBand">
              {t(
                'v7 minus sequence rule, 95% interval ',
                'v7과 시간 순서 규칙의 포착률 차이 95% 구간 ',
              )}
              {run.vsChronology.interval
                .map((v) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2)))
                .join(' ~ ')}
              %p
              {(run.vsChronology.interval[0] ?? 0) <= 0 && (run.vsChronology.interval[1] ?? 0) >= 0
                ? t(' · No clear winner', ' · 우위 불확실')
                : ''}
            </p>
          )}
        </div>
      </section>
      <div className="reportNotes">
        <div>
          <h3>{views[view]}</h3>
          <p>{intro[view]}</p>
          <p>
            {range === 'development'
              ? t(
                  'Earlier results informed model development.',
                  '개발 과정에서 이미 확인한 자료예요.',
                )
              : t(
                  'Reserved for evaluation. The same vendors may recur across years.',
                  '모델을 고정한 뒤 확인한 자료예요. 같은 거래처가 여러 연도에 나타날 수 있어요.',
                )}
          </p>
        </div>
        <div>
          <h3>{t('Why the quarter mattered', '분기로 묶으면 달라지는 점')}</h3>
          <p>
            {t(
              'In the original replay, ' +
                num(old.cross) +
                ' of ' +
                num(old.errors) +
                ' wrong proposals crossed payment months. v7 checks whether recurring bills and payments with the same name and amount appear in the same date order.',
              '기존 분기 검증의 오류 ' +
                num(old.errors) +
                '건 중 ' +
                num(old.cross) +
                '건은 실제 지급월이 다른 수표에 연결됐어요. v7은 같은 거래처·같은 금액의 청구와 지급 순서가 어긋나는지 확인해요.',
            )}
          </p>
        </div>
      </div>
      <p className="orderHelp">
        {t(
          'These are errors in the app’s reconstruction. One city register cannot establish bank-feed accuracy, savings or actual review time. August 2019 had no eligible single-check records.',
          '오류는 앱이 장부를 다시 연결하면서 발생했어요. 한 도시의 지급 대장만으로 실제 은행 내역의 정확도나 시간 절감 효과를 알 수 없어요. 2019년 8월에는 조건을 충족한 단일 지급이 없었어요.',
        )}
      </p>
      <a
        className="text"
        target="_blank"
        rel="noreferrer"
        href="https://github.com/jayLrei/reconcile-ai/blob/main/docs/QUARTERLY.md"
      >
        {t('Data, method and limitations', '데이터 출처와 검증 방법')}
        <ArrowUpRight />
      </a>
    </main>
  )
}
