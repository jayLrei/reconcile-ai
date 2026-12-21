import { useEffect, useState, useRef } from 'react'
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Landmark,
  ReceiptText,
  UploadCloud,
  X,
} from 'lucide-react'
import { columns, currencies, guess, sampleCSV, download, type Mapping } from '../core/files'
import { sample } from '../core/demo'
import { useCopy, describeError } from '../lang'
import { FileSession } from '../worker/client'
import { readDocument } from '../core/read'
import type { Preview, Batch } from '../worker/jobs'

type Source = { preview: Preview; map: Mapping }
type SlotProps = {
  session: () => FileSession
  slot: 0 | 1
  source?: Source
  change: (s?: Source) => void
  disabled: boolean
}
function Slot({ slot, source, change, session, disabled }: SlotProps) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false),
    [hover, setHover] = useState(false),
    [error, setError] = useState('')
  const t = useCopy(),
    label = slot ? t('Payments', '입금 내역') : t('Invoices', '청구 내역')
  async function load(file?: File) {
    if (!file || busy || disabled) return
    setBusy(true)
    setError('')
    try {
      const preview = /\.(tsv|csv)$/i.test(file.name)
        ? await session().run({ kind: 'csv', slot, file })
        : await session().run({ kind: 'document', slot, grid: await readDocument(file) })
      change({ preview, map: guess(preview.headers) })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  const labels = [
    slot ? t('Payer', '입금자') : t('Customer', '거래처'),
    t('Amount', '금액'),
    t('Invoice reference', '청구 참조번호'),
    t('Date', '날짜'),
  ]
  return (
    <div className="source">
      <h3>
        {slot ? <Landmark /> : <ReceiptText />}
        {label}
      </h3>
      <input
        ref={input}
        hidden
        aria-label={label}
        type="file"
        accept=".csv,.tsv,.xlsx,.pdf"
        onChange={(e) => load(e.target.files?.[0])}
      />
      {source ? (
        <>
          <div className="file">
            <FileSpreadsheet />
            <div>
              <b>{source.preview.name}</b>
              <small>
                {source.preview.count.toLocaleString()}{' '}
                {t(source.preview.count === 1 ? 'row' : 'rows', '행')}
              </small>
            </div>
            <button
              className="icon"
              disabled={disabled}
              aria-label={t('Remove ', '삭제 ') + label}
              onClick={() => change()}
            >
              <X />
            </button>
          </div>
          {columns.map((key, i) => (
            <label className="field" key={key}>
              {labels[i]}
              {i <= 1 ? ' *' : t(' (optional)', ' (선택)')}
              <select
                disabled={disabled}
                aria-label={label + ' ' + t(key, labels[i])}
                value={source.map[key]}
                onChange={(e) =>
                  change({ ...source, map: { ...source.map, [key]: Number(e.target.value) } })
                }
              >
                <option value="-1">
                  {i <= 1 ? t('Select column', '열 선택') : t('Skip', '건너뛰기')}
                </option>
                {source.preview.headers.map((h, n) => (
                  <option value={n} key={n}>
                    {h} · {String(source.preview.first[n] ?? '').slice(0, 28)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      ) : (
        <button
          className={'drop' + (hover ? ' over' : '')}
          disabled={busy || disabled}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setHover(true)
          }}
          onDragLeave={() => setHover(false)}
          onDrop={(e) => {
            e.preventDefault()
            setHover(false)
            load(e.dataTransfer.files[0])
          }}
        >
          <UploadCloud />
          <b>{busy ? t('Reading…', '읽는 중…') : t('Choose a file', '파일 선택')}</b>
          <small>{t('or drop it here', '또는 여기에 끌어 놓기')}</small>
        </button>
      )}
      {error && (
        <div role="alert" className="error">
          {describeError(error, t)}
        </div>
      )}
      <button
        className="text"
        onClick={() => {
          const d = sample()
          download(d.files[slot], sampleCSV(slot ? d.payments : d.invoices, !slot))
        }}
      >
        <Download />
        {t('Example CSV', '예시 CSV')}
      </button>
    </div>
  )
}
export default function ImportForm({
  start,
  previous,
}: {
  start: (d: Batch) => void
  previous: boolean
}) {
  const t = useCopy()
  const ref = useRef<FileSession | null>(null)
  const session = () => (ref.current ??= new FileSession())
  useEffect(() => () => ref.current?.close(), [])
  const [sources, setSources] = useState<(Source | undefined)[]>([])
  const [autoExact, setAutoExact] = useState(false)
  const [currency, setCurrency] = useState('USD'),
    [replace, setReplace] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function submit() {
    const [a, b] = sources
    if (!a || !b || busy || (previous && !replace)) return
    setBusy(true)
    setError('')
    try {
      start(await session().run({ kind: 'match', autoExact, maps: [a.map, b.map], currency }))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <div className="importForm">
      <p>
        {t(
          'Choose two files in the same currency. Check the columns against the first row.',
          '같은 통화로 작성한 두 파일을 올린 뒤 첫 행의 예시와 열 이름을 확인하세요.',
        )}
      </p>
      <div className="imports">
        {([0, 1] as const).map((i) => (
          <Slot
            key={i}
            slot={i}
            session={session}
            source={sources[i]}
            disabled={busy}
            change={(source) => {
              setSources((old) => {
                const next = old.slice()
                next[i] = source
                return next
              })
              setError('')
            }}
          />
        ))}
      </div>
      <div className="options">
        <label>
          {t('Currency', '통화')}
          <select
            aria-label={t('Currency', '통화')}
            disabled={busy}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <small>
          {t('CSV / TSV · 100,000 rows · 25 MB', 'CSV / TSV · 10만 행 · 25MB')}
          <br />
          {t('XLSX / text PDF · 1,000 rows · 5 MB', 'XLSX / 텍스트 PDF · 1천 행 · 5MB')}
        </small>
      </div>
      <details>
        <summary>{t('File requirements', '파일 작성 방법')}</summary>
        <p>
          {t(
            'Use one header row, positive amounts and optional YYYY-MM-DD dates. Excel reads the first sheet. Use text PDFs with the same simple table on each page, or one record per page with separate Customer, Reference, Date and Amount lines, each followed by a colon and a value. Check every extracted row. No scanned PDFs. Review split payments before confirming.',
            '첫 행은 열 제목, 금액은 양수, 날짜는 YYYY-MM-DD 형식으로 입력하세요. 엑셀은 첫 시트만 읽어요. PDF는 페이지마다 같은 형식의 표를 쓰거나 한 페이지에 거래 한 건씩 거래처, 참조번호, 날짜, 금액 뒤에 콜론과 값을 한 줄씩 적어주세요. 추출한 행을 확인하세요. 스캔본은 지원하지 않아요. 분할 입금은 내역을 직접 확인하세요.',
          )}
        </p>
      </details>
      <label className="check">
        <input
          type="checkbox"
          checked={autoExact}
          onChange={(e) => setAutoExact(e.target.checked)}
        />
        {t(
          'Auto-link exact matches only if references are reliable and never reused',
          '참조번호가 신뢰할 수 있고 재사용되지 않을 때만 일치 항목 자동 연결',
        )}
      </label>
      {previous && (
        <label className="check">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          {t('Replace the current workspace and its history', '현재 작업과 검토 기록 교체')}
        </label>
      )}
      {error && (
        <div className="error" role="alert">
          {describeError(error, t)}
        </div>
      )}
      <button
        className="btn primary full"
        disabled={!sources[0] || !sources[1] || busy || (previous && !replace)}
        onClick={submit}
      >
        {busy ? t('Comparing…', '대조 중…') : t('Reconcile', '대조 시작')}
        <ArrowRight />
      </button>
    </div>
  )
}
