import { useState } from 'react'
import { ChartNoAxesColumn } from 'lucide-react'
import report from '../../evaluation/results.json'
import { useCopy } from '../lang'
import { Modal } from './Dialogs'
import './evidence.css'
import { ReviewResults } from './ReviewResults'

const conditions = ['full', 'noDates', 'noRefs'] as const
const format = (n: number) => n.toFixed(3)
export function Evidence() {
  const t = useCopy()
  const [review, choose] = useState(
    () => new URLSearchParams(location.search).get('case') !== 'evidence',
  )
  const [visible, show] = useState(() => {
    const q = new URLSearchParams(location.search)
    return ['review', 'evidence'].includes(q.get('case') ?? '') && q.get('study') !== '1'
  })
  const [mode, setMode] = useState<(typeof conditions)[number]>('full')
  const { result, ci, delta } = report[mode]
  const labels = {
    weighted: t('Weighted rule', '가중 규칙'),
    dropout: t('ML · date dropout', '모델 · 날짜 마스킹'),
    equal: t('Equal weights', '균등 가중'),
    model: t('Original ML', '기존 모델'),
    rules: t('Amount ratio', '금액 비율'),
  }
  const tabs = {
    full: t('Original', '원본'),
    noDates: t('No dates', '날짜 제외'),
    noRefs: t('No references', '참조번호 제외'),
  }
  return (
    <>
      <button className="text" onClick={() => show(true)}>
        <ChartNoAxesColumn />
        {t('Rules vs ML', '규칙과 모델 비교')}
      </button>
      {visible && (
        <Modal
          title={t('Rules vs machine learning', '규칙과 학습 모델 비교')}
          close={() => show(false)}
          wide
        >
          <section className="experiment">
            <div className="labTabs reportMode">
              <button aria-pressed={review} onClick={() => choose(true)}>
                {t('Review order', '검토 순서')}
              </button>
              <button aria-pressed={!review} onClick={() => choose(false)}>
                {t('Payment matching', '거래 연결')}
              </button>
            </div>
            <div className="labSummary">
              {review ? (
                <div>
                  <b>
                    {t(
                      'Which queue surfaces errors earlier?',
                      '어떤 순서로 봐야 오류가 먼저 보일까요?',
                    )}
                  </b>
                  <p>
                    {t(
                      '400 simulated batches · 19,200 invoices',
                      '가상 장부 400개 · 청구서 19,200건',
                    )}
                  </p>
                </div>
              ) : (
                <div>
                  <b>{t('Weighted rules rank suggestions', '추천 순서는 가중 규칙으로 정해요')}</b>
                  <p>
                    {t(
                      '900 simulated batches · 5,400 invoices · one-to-one links only',
                      '가상 장부 900개 · 청구서 5,400건 · 일대일 연결만 평가',
                    )}
                  </p>
                </div>
              )}
              <div className="labTabs">
                {conditions.map((k) => (
                  <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>
                    {tabs[k]}
                  </button>
                ))}
              </div>
            </div>
            {review ? (
              <ReviewResults mode={mode} />
            ) : (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>{t('Method', '방식')}</th>
                      <th>F1</th>
                      <th>{t('Precision', '정밀도')}</th>
                      <th>{t('Recall', '재현율')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => {
                      const v = result[k]
                      return (
                        <tr key={k} className={k === report.selected ? 'winner' : ''}>
                          <th scope="row">{labels[k]}</th>
                          <td>
                            <div>
                              <span>
                                <i style={{ width: v.f1 * 100 + '%' }} />
                              </span>
                              <strong>{format(v.f1)}</strong>
                            </div>
                          </td>
                          <td>{format(v.precision)}</td>
                          <td>{format(v.recall)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <div className="labDelta">
                  <b>
                    {t('ML minus weighted rule', '날짜 마스킹 모델 − 가중 규칙')} · ΔF1{' '}
                    {format(delta)}
                  </b>
                  <span>
                    {t('Paired 95% interval', '대응 표본 95% 구간')} [{ci.map(format).join(', ')}]
                  </span>
                </div>
                <p>
                  {t(
                    'F1 balances precision and recall. Scores include suggestions awaiting review. All views use the same batches. These results cannot predict accuracy on your files.',
                    'F1은 정밀도와 재현율의 조화평균이에요. 승인 전 제안도 평가했어요. 세 조건 모두 같은 장부를 사용했으며 실제 파일의 정확도는 달라질 수 있어요.',
                  )}
                </p>
                <p className="labWarning">
                  {t(
                    'Even exact matches can fail. On the original data, 8 of 333 automatic links would have been wrong. Imports require review by default.',
                    '원본 조건에서 자동 연결 대상 333건 중 8건이 틀렸어요. 그래서 직접 올린 파일은 기본적으로 승인을 거쳐야 해요.',
                  )}
                </p>
                <a
                  href="https://github.com/jayLrei/reconcile-ai/blob/main/docs/MODEL.md"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('Read the protocol and limitations', '검증 방법과 한계 보기')} ↗
                </a>
              </>
            )}
          </section>
        </Modal>
      )}
    </>
  )
}
