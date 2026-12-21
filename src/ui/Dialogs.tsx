import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, Redo2, Undo2, X, ArrowUpRight } from 'lucide-react'
import { useCopy } from '../lang'
import { FileSession } from '../worker/client'
import type { Session } from '../core/session'
import { download, format } from '../core/files'
import { totals } from '../core/match'

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const t = useCopy()
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-label={title}
      ref={dialog}
      onCancel={close}
      onClick={(event) => {
        if (event.target === dialog.current) close()
      }}
    >
      <div className="popup">
        <div className="modalHead">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label={t('Close', '닫기')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function History({
  value,
  back,
  forward,
}: {
  value: Session
  back: () => void
  forward: () => void
}) {
  const t = useCopy()
  return (
    <>
      <div className="actions">
        <button className="btn ghost" disabled={!value.past.length} onClick={back}>
          <Undo2 />
          {t('Undo last', '실행 취소')}
        </button>
        <button className="btn ghost" disabled={!value.future.length} onClick={forward}>
          <Redo2 />
          {t('Redo', '다시 실행')}
        </button>
      </div>
      {value.past
        .slice(-100)
        .reverse()
        .map((a, n) => (
          <div className="event" key={n}>
            <div>
              <b>{value.data.invoices[a.invoice].party}</b>
              <small>
                {a.group ? (
                  t('Allocation', '배분') +
                  ' · ' +
                  a.group.invoices.map((i) => 'I' + (i + 1)).join(' + ') +
                  ' ↔ ' +
                  a.group.payments.map((p) => 'P' + (p + 1)).join(' + ')
                ) : a.before.group ? (
                  t('Group released', '그룹 해제')
                ) : (
                  <>
                    {a.payment == null ? t('Unlinked', '연결 해제') : t('Confirmed', '연결 확정')} ·
                    I{a.invoice + 1} ↔ P{(a.payment ?? a.before.p!) + 1}
                  </>
                )}
              </small>
            </div>
            <small>{new Date(a.time).toLocaleTimeString(t('en-US', 'ko-KR'))}</small>
          </div>
        ))}
      <p>
        {value.past.length
          ? t('Showing the last 100 decisions at most.', '최근 100개 결정까지 표시해요.')
          : t('No manual decisions yet.', '아직 직접 검토한 기록이 없어요.')}
      </p>
      <small>{value.data.files.join(' · ')}</small>
    </>
  )
}
export function Export({ value, finish }: { value: Session; finish: () => void }) {
  const { rows, data } = value
  const t = useCopy(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  const client = useRef<FileSession | null>(null)
  useEffect(() => () => client.current?.close(), [])
  async function save() {
    setBusy(true)
    try {
      const worker = (client.current = new FileSession())
      const csv = await worker.run({ kind: 'export', data, rows })
      download('reconciliation-' + data.currency + '.csv', csv)
      finish()
    } catch {
      setBusy(false)
      setError(true)
    }
  }
  const { billed, paid, difference, fees } = totals(data, rows)
  const open = rows.filter((r) => r.status === 'Review' || r.status === 'Unmatched').length
  return (
    <>
      <p>
        {t(
          'Exports every record, including pending items and rows outside the current filter.',
          '현재 필터와 관계없이 미검토 거래를 포함한 전체 내역을 저장해요.',
        )}
      </p>
      <div className="sum">
        <div>
          {t('Invoiced', '청구 합계')}
          <b>{format(billed, data.currency)}</b>
        </div>
        <div>
          {t('Received', '입금 합계')}
          <b>{format(paid, data.currency)}</b>
        </div>
        <div>
          {t('Recorded fees', '확인된 수수료')}
          <b>{format(fees, data.currency)}</b>
        </div>
        <div>
          {t('Net difference', '전체 차액')}
          <b>{format(difference, data.currency)}</b>
        </div>
        <div>
          {t('Open records', '남은 검토 건수')}
          <b>{open.toLocaleString()}</b>
        </div>
      </div>
      {error && (
        <p role="alert">
          {t('Export failed. Please try again.', '내보내기에 실패했어요. 다시 시도해 주세요.')}
        </p>
      )}
      <button className="btn primary full" disabled={busy} onClick={save}>
        <Download />
        {busy ? t('Preparing file…', '파일 생성 중…') : t('Download CSV', 'CSV 다운로드')}
      </button>
    </>
  )
}
export function Guide() {
  const t = useCopy()
  return (
    <section className="guide">
      <h3>{t('1. Add two files', '1. 파일 두 개를 준비하세요')}</h3>
      <p>
        {t(
          'Use one invoice list and one incoming payment list. Both need a name and amount in a single currency. A date and a shared reference help narrow matches.',
          '청구 목록과 입금 목록에 같은 통화의 금액과 거래처명이 필요해요. 날짜와 참조번호가 있으면 비교가 쉬워져요.',
        )}
      </p>
      <h3>{t('2. Review differences', '2. 차이를 확인하세요')}</h3>
      <p>
        {t(
          'Imports require review by default. The sample shows optional automatic linking for unique references with matching names and amounts. Reused identifiers can still mislead. Rules suggest pairs. AI review order puts potential mistakes first among pending proposals. Compare orders to view the same proposals side by side, including options for larger invoices. Turn ordering off to restore file order. Verify every pair before approving.',
          '가져온 파일은 기본적으로 직접 승인해요. 샘플은 고유 참조번호·이름·금액이 일치할 때 자동 연결하는 옵션을 보여줘요. 재사용된 번호는 오연결될 수 있어요. 규칙으로 연결 후보를 정해요. AI 검토 순서는 오류 가능성이 있는 제안을 먼저 보여줘요. 검토 순서 비교에서 같은 제안을 나란히 보고 고액 우선순위도 선택할 수 있어요. 끄면 파일 순서로 돌아가요. 승인 전에 모든 거래를 확인하세요.',
        )}
      </p>
      <h3>{t('3. Confirm and export', '3. 연결하고 내보내세요')}</h3>
      <p>
        {t(
          'Compare up to three eligible transfers. Approving one keeps its difference visible. Use Split, combine or add fee for a balanced group. Check fees against the source. Save or export before closing.',
          '후보를 최대 3건까지 비교할 수 있어요. 단건 연결은 차액이 남아요. 여러 건은 분할 · 합산 · 수수료에서 정산하고, 수수료는 증빙과 대조하세요. 종료 전에 저장하거나 내보내세요.',
        )}
      </p>
      <a
        className="text"
        target="_blank"
        rel="noreferrer"
        href="https://github.com/jayLrei/reconcile-ai/issues/new?template=usability.yml"
      >
        {t('Suggest an improvement', '개선 의견 남기기')}
        <ArrowUpRight />
      </a>
    </section>
  )
}
