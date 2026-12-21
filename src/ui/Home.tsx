import {
  ArrowUpRight,
  ArrowRight,
  Check,
  UploadCloud,
  Landmark,
  FileText,
  ShieldCheck,
  WifiOff,
  ChevronRight,
  FolderOpen,
} from 'lucide-react'
import { useCopy } from '../lang'
import { sample } from '../core/demo'
import { format } from '../core/files'
const source = sample()

function Receipts({ tryDemo }: { tryDemo: () => void }) {
  const t = useCopy()
  const invoice = source.invoices[0],
    payment = source.payments[0]
  return (
    <button
      className="scene"
      type="button"
      aria-label={t('Inspect the $150 short payment', '150달러가 부족한 샘플 거래 확인')}
      onClick={tryDemo}
    >
      <svg viewBox="0 0 600 516" className="tracks" fill="none" aria-hidden>
        <g transform="rotate(-24 300 260)" stroke="currentColor">
          {[0, 1, 2, 3, 4].map((n) => (
            <ellipse
              key={n}
              cx="300"
              cy="260"
              rx={255 + n * 19}
              ry={148 + n * 17}
              opacity={0.36 - 0.05 * n}
              strokeDasharray={n === 2 ? '5 8' : ''}
            />
          ))}
        </g>
        <g fill="currentColor">
          <circle cx="49" cy="274" r="4" />
          <circle cx="478" cy="55" r="3" />
          <circle cx="564" cy="292" r="4" />
        </g>
      </svg>
      {[invoice, payment].map((x, i) => (
        <span className={'paper paper' + i} key={x.id}>
          <span className="paperHead">
            {i ? <Landmark /> : <FileText />}
            <b>{i ? t('Payment', '입금 내역') : t('Invoice', '청구서')}</b>
          </span>
          <span className="paperParty">{x.party}</span>
          <strong>{format(x.amount, 'USD')}</strong>
          <span className="paperRef">
            {x.ref} <Check size={14} />
          </span>
          <span className="paperDate">{x.date}</span>
          <span className="barcode" />
          <span className="micro">0 2 1 8 9 5 1 0 4 8</span>
        </span>
      ))}
      <span className="sticker">
        <span>{t('Short by', '부족한 금액')}</span>
        <b>{format(invoice.amount - payment.amount, 'USD')}</b>
        <svg viewBox="0 0 130 12" width="130" height="12" aria-hidden>
          <path
            d="M2 8Q45 -1 127 5Q56 6 26 11"
            stroke="#ed733b"
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </button>
  )
}
type Props = {
  upload: () => void
  compare: () => void
  results: () => void
  priority: () => void
  demo: () => void
  resume?: () => void
  restore?: () => void
  guide: () => void
}
export default function Home({
  results,
  compare,
  upload,
  priority,
  demo,
  resume,
  restore,
  guide,
}: Props) {
  const t = useCopy()
  return (
    <main className="home inner">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <span className="pulse" />
            {t('Invoice reconciliation', '청구 · 입금 대조')}
          </div>
          <h1>
            {t('Match invoices', '청구서와 입금 내역,')}
            <br />
            {t('to ', '')}
            <em>{t('payments.', '어디가 다를까요?')}</em>
          </h1>
          <p>
            {t(
              'Compare two files to spot missing or partial payments. AI brings potential matching errors to the top of your review list.',
              '두 파일을 비교해 미입금과 금액 차이를 찾아요. 잘못 연결됐을 수 있는 거래는 AI가 검토 목록 위로 올려줘요.',
            )}
          </p>
          <button className="compareHero" onClick={compare}>
            <span className="heroGlyph" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>
              <strong>{t('Try AI vs rules', 'AI와 규칙 직접 비교')}</strong>
              <small>
                {t(
                  'One payment. Which invoice did it settle?',
                  '220달러 입금 한 건, 어느 청구서가 맞을까요?',
                )}
              </small>
            </span>
            <ArrowRight />
          </button>
          <div className="heroButtons">
            <button className="btn primary" onClick={resume || upload}>
              {resume ? (
                <>
                  <ArrowRight />
                  {t('Resume review', '검토 계속하기')}
                </>
              ) : (
                <>
                  <UploadCloud />
                  {t('Compare files', '내 파일 비교하기')}
                </>
              )}
            </button>
            <button className="btn ghost" onClick={resume ? upload : demo}>
              {resume
                ? t('New comparison', '새 파일 비교')
                : t('Try sample data', '샘플로 체험하기')}
              <ArrowUpRight />
            </button>
          </div>
          {restore && !resume ? (
            <button className="restore" onClick={restore}>
              <FolderOpen size={16} />
              {t('Open saved session', '저장한 작업 열기')}
              <ChevronRight size={14} />
            </button>
          ) : (
            <div className="formats">CSV · TSV · Excel · PDF</div>
          )}
          {!resume && (
            <div className="extraCases">
              <button className="tryPriority" onClick={results}>
                {t('Public data results', '공개 데이터 검증 결과')}
                <ArrowUpRight />
              </button>
              <button className="tryPriority" onClick={priority}>
                {t('Try AI review on a recurring bill', 'AI로 잘못 연결된 입금 찾기')}
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
        <Receipts tryDemo={demo} />
      </section>
      <div className="trust">
        <span>
          <ShieldCheck />
          {t('Files stay on your device', '파일은 이 기기에서만 처리돼요')}
        </span>
        <span>
          <WifiOff />
          {t('Works offline', '오프라인 지원')}
        </span>
        <button onClick={guide}>
          {t('How it works', '사용 방법')}
          <ArrowRight size={15} />
        </button>
      </div>
    </main>
  )
}
