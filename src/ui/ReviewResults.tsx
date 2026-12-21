import { useState } from 'react'
import report from '../../evaluation/review-results.json'
import { useCopy } from '../lang'
const pct = (n: number) => (n * 100).toFixed(1) + '%'
const number = (n: number) => n.toLocaleString('en-US')
export function ReviewResults({ mode }: { mode: 'full' | 'noDates' | 'noRefs' }) {
  const t = useCopy()
  const [budget, change] = useState<'at10' | 'primary' | 'at40'>('primary')
  const reportForMode = report[mode],
    { errors, metrics, slots, proposals } = reportForMode[budget]
  const labels = {
    ai: t('AI review', 'AI 검토 순서'),
    context: t('Context rule', '거래 맥락 규칙'),
    manual: t('Risk checklist', '위험 신호 합산'),
    reference: t('Missing references', '참조번호 누락순'),
    weakScore: t('Low match score', '낮은 연결 점수순'),
    difference: t('Largest gap', '큰 차액순'),
    input: t('File order', '입력순'),
  }
  const delta = metrics.ai.found - metrics.context.found
  return (
    <>
      <div className="reviewBudget">
        <b>{t('Review the first', '장부별 검토 비율')}</b>
        <div className="labTabs">
          {(['at10', 'primary', 'at40'] as const).map((v, i) => (
            <button key={v} aria-pressed={v === budget} onClick={() => change(v)}>
              {[10, 20, 40][i]}%
            </button>
          ))}
        </div>
        <small>
          {t(
            number(slots) + ' of ' + number(proposals) + ' proposals',
            number(proposals) + '건 중 ' + number(slots) + '건 검토',
          )}
        </small>
      </div>
      <table className="reviewTable">
        <thead>
          <tr>
            <th>{t('Order', '정렬 기준')}</th>
            <th>{t('Error recall', '오류 포착률')}</th>
            <th>{t('Errors', '오류 수')}</th>
            <th>{t('Precision', '정밀도')}</th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
            const v = metrics[k]
            return (
              <tr key={k} className={k === 'ai' ? 'winner' : ''}>
                <th scope="row">{labels[k]}</th>
                <td>
                  <div>
                    <span>
                      <i style={{ width: pct(v.recall) }} />
                    </span>
                    <strong>{pct(v.recall)}</strong>
                  </div>
                </td>
                <td>{number(v.found)}</td>
                <td>{pct(v.precision)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="labDelta">
        <b>
          {t(
            number(delta) + ' more errors surfaced than the context rule',
            '거래 맥락 규칙보다 오류 ' + number(delta) + '건 더 포함',
          )}
        </b>
        {budget === 'primary' && (
          <span>
            {t('95% interval for lift', '개선 폭 95% 구간')}{' '}
            {reportForMode.ci.map((v) => (v * 100).toFixed(1)).join('–')} {t('points', '%p')}
          </span>
        )}
      </div>
      <p>
        {t(
          'Recall measures how many of the ' +
            number(errors) +
            ' wrong proposals appear in the first review slots. Precision measures how many of those slots contain an error. Slots round up per file.',
          '오류 포착률은 잘못된 제안 ' +
            number(errors) +
            '건 중 검토 범위에 들어온 비율이에요. 정밀도는 검토 범위 중 실제 오류의 비율이에요. 장부마다 건수를 올림해요.',
        )}
      </p>
      <p className="labWarning">
        {t(
          'The proposed links stay identical. No reviewer study or real transaction data was used.',
          '정렬 전후의 연결 결과는 같아요. 실제 거래나 사용자를 대상으로 한 시험은 아직 없어요.',
        )}
      </p>
      <a
        href="https://github.com/jayLrei/reconcile-ai/blob/main/docs/REVIEW.md"
        target="_blank"
        rel="noreferrer"
      >
        {t('Read the review experiment', '검토 순서 실험 보기')} ↗
      </a>
    </>
  )
}
