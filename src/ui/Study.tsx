import { useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import { Modal } from './Dialogs'
import type { Session } from '../core/session'
import { useCopy } from '../lang'

// Only mounted on the opt-in sample route. No identifiers, imported rows or telemetry.
export function Study({ value }: { value: Session }) {
  const t = useCopy()
  const [start, begin] = useState(0),
    [elapsed, finish] = useState(0)
  const [open, show] = useState(false),
    [role, choose] = useState(''),
    [rating, rate] = useState('')
  const tasks = [
    {
      label: t(
        'Link the $4,700 Orbit transfer and retain its shortfall.',
        'Orbit 입금 4,700달러를 연결하고 차액을 남겨 보세요.',
      ),
      ok: value.rows.some((r) => r.i === 0 && r.p === 0 && r.status === 'Approved' && !r.group),
    },
    {
      label: t(
        'Settle Focalpoint using two payments.',
        'Focalpoint 청구서를 두 번의 입금으로 정산해 보세요.',
      ),
      ok: value.rows.some(
        (r) =>
          r.i === 3 &&
          r.group?.payments.length === 2 &&
          r.group.payments.includes(47) &&
          r.group.payments.includes(48),
      ),
    },
    {
      label: t(
        'A receipt confirms Capsule Digitl paid on Nov 28. Link the correct transfer.',
        '영수증에 Capsule Digitl이 11월 28일 입금했다고 적혀 있어요. 맞는 거래를 연결해 보세요.',
      ),
      ok: value.rows.some((r) => r.i === 5 && r.p === 4 && r.status === 'Approved'),
    },
  ]
  const completed = tasks.filter((a) => a.ok).length
  const report = [
    'Reconcile AI v6',
    role,
    rating + ' / 5',
    elapsed + ' s',
    ...tasks.map((task, i) => 'Task ' + (i + 1) + ' ' + (task.ok ? 'complete' : 'open')),
  ].join(' · ')
  return (
    <aside className="study">
      <div>
        <ClipboardCheck />
        <strong>{t('Sample usability test', '샘플 사용성 테스트')}</strong>
      </div>
      {!start ? (
        <>
          <p>
            {t(
              'Three short tasks with fictional data. Start before editing. Timing stays local and nothing is sent.',
              '가상 데이터로 세 가지 과제를 진행해요. 편집 전에 시작하세요. 시간은 이 기기에서만 측정하며 아무 정보도 전송하지 않아요.',
            )}
          </p>
          <button
            className="text"
            disabled={!!value.past.length}
            onClick={() => begin(performance.now())}
          >
            {t('Start tasks', '테스트 시작')}
          </button>
        </>
      ) : (
        <>
          <p>
            {completed}/3 ·{' '}
            {tasks.find((a) => !a.ok)?.label ?? t('All tasks complete.', '모두 완료했어요.')}
          </p>
          <button
            className="text"
            onClick={() => {
              finish(Math.max(1, Math.round((performance.now() - start) / 1000)))
              show(true)
            }}
          >
            {t('Review results', '결과 확인')}
          </button>
        </>
      )}
      {open && (
        <Modal title={t('Review results', '결과 확인')} close={() => show(false)}>
          {tasks.map(({ label, ok }) => (
            <p key={label}>
              {ok ? '✓' : '○'} {label}
            </p>
          ))}
          <label className="field">
            {t('Experience', '경리·회계 경험')}
            <select value={role} onChange={(e) => choose(e.target.value)}>
              <option value="">{t('Choose', '선택')}</option>
              <option value="Accounting experience">
                {t('Accounting or bookkeeping', '경리 또는 회계 경험 있음')}
              </option>
              <option value="Other">{t('Other', '기타')}</option>
              <option value="Skipped">{t('Skip', '응답 안 함')}</option>
            </select>
          </label>
          <label className="field">
            {t('Ease of use · 1 difficult to 5 easy', '사용 편의성 · 1 어려움 ~ 5 쉬움')}
            <select value={rating} onChange={(e) => rate(e.target.value)}>
              <option value="">{t('Choose', '선택')}</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {role && rating && (
            <>
              <p>
                {t(
                  'Copy this summary if you want to share. GitHub issues are public. Omit all personal and financial information.',
                  '공유하려면 아래 요약만 복사하세요. GitHub 이슈는 공개됩니다. 개인정보나 금융정보는 적지 마세요.',
                )}
              </p>
              <textarea
                readOnly
                rows={4}
                aria-label={t('Test summary', '테스트 요약')}
                onFocus={(e) => e.target.select()}
                value={report}
              />
              <a
                target="_blank"
                rel="noreferrer"
                className="text"
                href="https://github.com/jayLrei/reconcile-ai/issues/new?template=usability.yml"
              >
                {t('Open feedback form', '피드백 양식 열기')}
              </a>
            </>
          )}
        </Modal>
      )}
    </aside>
  )
}
