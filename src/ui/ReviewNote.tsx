import { ListOrdered, FileText } from 'lucide-react'
import type { Data } from '../core/features'
import { score, type Pair } from '../core/match'
import { adviceFile } from '../core/prioritySample'
import { useCopy } from '../lang'
type Props = {
  data: Data
  row: Pair
  orderLabel?: string
  number: number
  count: number
  desc: string
}
export function ReviewNote({ data, row, number, count, desc, orderLabel }: Props) {
  const t = useCopy()
  const hint = row.hint!
  const a = data.invoices[row.i!],
    b = data.payments[row.p!]
  const lag = (Date.parse(b.date) - Date.parse(a.date)) / 86400000
  const sample = data.demo && data.files[0] === adviceFile && b.id === 'P7'
  // Show verifiable source facts separately from model ordering, without invented attributions.
  const fact = hint.shifted
    ? t(
        'The invoice and payment occupy different positions by date among records with the same name and amount. Check the billing period.',
        '같은 거래처·같은 금액을 날짜순으로 놓았을 때 청구와 입금의 순서가 달라요. 청구 기간을 확인하세요.',
      )
    : hint.repeat
      ? t(
          'This customer has another invoice for the same amount. Check the billing period.',
          '이 거래처에 같은 금액의 다른 청구서가 ' +
            hint.repeat +
            '건 있어요. 청구 월을 확인하세요.',
        )
      : hint.duplicate
        ? t(
            'More than one payment has this payer and amount. Check for duplicates.',
            '입금자와 금액이 같은 내역이 더 있어요. 중복 입금인지 확인하세요.',
          )
        : hint.usedRef
          ? t(
              'A reference occurs more than once. Verify the original payment slip.',
              '재사용된 참조번호가 있어요. 원본 입금증을 확인하세요.',
            )
          : !Number.isFinite(lag)
            ? t(
                'A date is missing. Check the original settlement date.',
                '날짜가 누락됐어요. 실제 입금일을 확인하세요.',
              )
            : hint.median != null && Math.abs(hint.median - lag) >= 7
              ? t(
                  'Payment arrived after ' +
                    lag +
                    ' days. The median for unique shared references in this file is ' +
                    hint.median +
                    ' days.',
                  '입금까지 ' +
                    lag +
                    '일이 걸렸어요. 파일에서 고유 참조번호가 일치하는 거래의 중앙값은 ' +
                    hint.median +
                    '일이에요.',
                )
              : ''
  return (
    <section className="insight aiReview">
      <div>
        <ListOrdered size={17} />
        <b>
          {orderLabel ||
            (hint.previous != null
              ? t('AI · sequence', 'AI · 시간 순서')
              : t('AI review', 'AI 검토'))}{' '}
          · {number}/{count}
        </b>
        <span>
          {t('Rule score', '규칙 점수')} {Math.round(score(a, b) * 100)}/100
        </span>
      </div>
      <p>
        {fact && <strong>{fact} </strong>}
        {desc}
      </p>
      {sample ? (
        <details className="advice">
          <summary>
            <FileText size={15} />
            {t('Read the sample remittance note', '샘플 송금 메모 확인')}
          </summary>
          <p>
            {t(
              'Linden · Transfer P7 settles January invoice JAN-07. February is unpaid.',
              'Linden · 입금 P7은 1월 청구서 JAN-07 정산용입니다. 2월분은 미납입니다.',
            )}
          </p>
          <small>
            {t(
              'The model did not see this note. Reject the February suggestion and link P7 to JAN-07.',
              '이 메모는 모델에 제공되지 않았어요. 2월 제안을 거절한 뒤 JAN-07에 P7을 연결하세요.',
            )}
          </small>
        </details>
      ) : null}
      <small>
        {t(
          'Only the review order changes. Check the source before approving.',
          '검토 순서만 바뀌어요. 승인 전에 원본을 확인하세요.',
        )}
      </small>
    </section>
  )
}
