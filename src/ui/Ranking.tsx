import { useState } from 'react'
import { ChartNoAxesColumn, Check } from 'lucide-react'
import { type optionsIndex } from '../core/options'
import type { Data } from '../core/features'
import { dateLabel, useCopy } from '../lang'
import { format } from '../core/files'
import { Modal } from './Dialogs'

export type Options = ReturnType<ReturnType<typeof optionsIndex>>
export function Ranking({
  data,
  invoice,
  current,
  choices,
  confirm,
}: {
  data: Data
  invoice: number
  current?: number
  choices: Options
  confirm: (p: number) => void
}) {
  const t = useCopy(),
    [open, show] = useState(false),
    [chosen, select] = useState<number>()
  const money = (v: number) => format(v, data.currency)
  const a = data.invoices[invoice]
  return (
    <>
      <button
        className="compareLink"
        onClick={() => {
          select(undefined)
          show(true)
        }}
      >
        <ChartNoAxesColumn />
        {t('Compare ' + choices.length + ' candidates', '후보 ' + choices.length + '건 비교')}
      </button>
      {open && (
        <Modal title={t('Compare payments', '입금 후보 비교')} wide close={() => show(false)}>
          <p>
            {a.party} · {a.ref || a.id} · {money(a.amount)} · {dateLabel(a.date, t)}
          </p>
          <div className="ranking">
            {choices.map((c, n) => {
              const item = data.payments[c.p],
                points = Math.round(c.weight * 100)
              return (
                <button key={c.p} aria-pressed={chosen === c.p} onClick={() => select(c.p)}>
                  <div className="rankTop">
                    <span>0{n + 1}</span>
                    {current === c.p ? <small>{t('Suggested', '현재 제안')}</small> : null}
                  </div>
                  <strong>{item.party}</strong>
                  <small>
                    {item.id} · {dateLabel(item.date, t)}
                  </small>
                  <b>{money(item.amount)}</b>
                  <div className="rankScore">
                    <progress value={points} max={100} />
                    <b>{points}/100</b>
                  </div>
                  <div className="evidence">
                    {t('Name similarity', '이름 유사도')} <b>{Math.round(c.name * 100)}%</b>
                  </div>
                  <div className="evidence">
                    {t('Days later', '입금까지')}{' '}
                    <b>{c.lag == null ? '—' : c.lag + t(' days', '일')}</b>
                  </div>
                  <div className="evidence">
                    {t('Reference', '참조번호')}{' '}
                    <b>{c.ref ? t('Same', '일치') : t('Missing', '없음')}</b>
                  </div>
                  <div className="evidence">
                    {t('Difference', '차액')} <b>{money(a.amount - item.amount)}</b>
                  </div>
                </button>
              )
            })}
          </div>
          <p>
            {t(
              'Matching references take priority. The score combines names, amounts, references and timing. A higher score can still be wrong. Select a payment only after checking the source.',
              '일치하는 참조번호가 우선이에요. 이름·금액·참조번호·날짜를 비교한 점수예요. 점수가 높아도 틀릴 수 있으니 원본을 확인하고 선택하세요.',
            )}
          </p>
          <div className="actions">
            <button className="btn ghost" onClick={() => show(false)}>
              {t('Back', '돌아가기')}
            </button>
            <button
              className="btn primary"
              disabled={chosen == null}
              onClick={() => {
                if (chosen != null) {
                  show(false)
                  confirm(chosen)
                }
              }}
            >
              <Check />
              {t('Confirm selected', '선택한 입금 연결')}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
