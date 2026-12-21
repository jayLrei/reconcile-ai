import { useState, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { initialLanguage, Language, useCopy, type Lang } from './lang'
import { GithubIcon, Wordmark } from './ui/Identity'
import { Study } from './ui/Study'
import Home from './ui/Home'
import {
  Download,
  History as HistoryIcon,
  Languages,
  Moon,
  Plus,
  Save,
  Sun,
  Undo2,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react'
import ImportForm from './ui/Import'
import Workspace from './ui/Workspace'
import { Modal, History, Export, Guide } from './ui/Dialogs'
import { Evidence } from './ui/Evidence'
import { safetySample } from './core/safetySample'
import { sample } from './core/demo'
import { prioritySample } from './core/prioritySample'
import { withPriority } from './core/review'
import { forImport, reconcile, totals } from './core/match'
import type { Batch } from './worker/jobs'
import { session, decide, allocate, undo, redo, type Session } from './core/session'
import { snapshot } from './core/snapshot'
import './style.css'
import './workspace.css'
import './responsive.css'
import './review.css'
import { Recovery } from './ui/Recovery'
import { Orders, type SortPlan } from './ui/Orders'
import { Trial } from './ui/Trial'
import { QuarterReport } from './ui/QuarterReport'

type Panel = 'import' | 'guide' | 'output' | 'record' | 'save' | 'demo' | 'restore'
function App({ lang, translate }: { lang: Lang; translate: (v: Lang) => void }) {
  const t = useCopy()
  const [value, set] = useState<Session | undefined>(() => {
    const target = new URLSearchParams(location.search).get('case')
    if (
      new URLSearchParams(location.search).get('study') !== '1' &&
      (!target ||
        !['rank', 'split', 'batch', 'fee', 'safety', 'evidence', 'priority', 'review'].includes(
          target,
        ))
    )
      return
    if (target === 'priority' && new URLSearchParams(location.search).get('study') !== '1') {
      const data = prioritySample()
      return session({ data, rows: withPriority(data, forImport(data)) })
    }
    const data =
      target === 'safety' && new URLSearchParams(location.search).get('study') !== '1'
        ? safetySample()
        : sample()
    return session({ data, rows: withPriority(data, reconcile(data)) })
  })
  const [lab, setLab] = useState<'demo' | 'live' | 'trial' | 'quarter' | undefined>(() => {
    const s = new URLSearchParams(location.search)
    if (s.get('study') === '1') return
    const target = s.get('case')
    if (target === 'quarter') return 'quarter'
    return target === 'compare' || target === 'value' || target === 'rule'
      ? 'demo'
      : target === 'trial'
        ? 'trial'
        : undefined
  })
  const [pendingDemo, setPendingDemo] = useState<Session>()
  const [plan, setPlan] = useState<SortPlan>()
  const [key, bump] = useState(0)
  const [home, goHome] = useState(!value)
  const [dark, theme] = useState(false)
  const [panel, show] = useState<Panel>()
  const [stored, storedAt] = useState<number>()
  const [dirty, protect] = useState(false)
  const [message, notify] = useState(''),
    [fault, fail] = useState(false)
  const total = useMemo(() => (value ? totals(value.data, value.rows) : undefined), [value])
  const active = !!value && !home
  const titles = {
    import: t('Compare files', '파일 비교'),
    guide: t('How it works', '사용 방법'),
    output: t('Export results', '결과 내보내기'),
    record: t('Activity', '검토 기록'),
    save: t('Save on this device', '이 기기에 저장'),
    demo: t('Open the sample?', '샘플을 열까요?'),
    restore: t('Saved session', '저장한 작업'),
  }
  useEffect(() => {
    snapshot('check')
      .then((item) => storedAt(item?.at))
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(''), 3200)
    return () => clearTimeout(timer)
  }, [message])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t(
      'Reconcile AI · Match invoices to payments',
      'Reconcile AI · 청구서와 입금 내역 비교',
    )
  }, [lang])
  useEffect(() => {
    const exit = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    if (dirty && value && !value.data.demo) window.addEventListener('beforeunload', exit)
    return () => window.removeEventListener('beforeunload', exit)
  }, [dirty, value])
  function close() {
    setPendingDemo(undefined)
    show(undefined)
    fail(false)
  }
  function load(s: Session) {
    setLab(undefined)
    setPlan(undefined)
    set(s)
    bump((k) => k + 1)
    goHome(false)
    protect(false)
    close()
    window.scrollTo(0, 0)
  }
  function start(d: Batch) {
    load(session(d))
  }
  function demo() {
    const data = sample()
    start({ data, rows: withPriority(data, reconcile(data)) })
  }
  function change(next: Session) {
    set(next)
    protect(true)
  }
  function replay(back: boolean) {
    if (!value) return
    const next = back ? undo(value) : redo(value)
    // A plan ranks the proposals that existed at comparison time. Undo can restore a previously absent pair.
    const restored = back && plan && value.past.at(-1)?.before
    if (restored && restored.status === 'Review' && !plan!.indices.includes(restored.i ?? -1)) {
      setPlan(undefined)
      bump((k) => k + 1)
      notify(
        t(
          'Decision undone. Order reset for the restored pair.',
          '거래를 복원해 검토 순서를 초기화했어요.',
        ),
      )
    } else if (!panel) notify(t('Decision undone', '검토를 취소했어요'))
    change(next)
  }
  async function storage(mode: 'read' | 'remove' | 'save') {
    try {
      const item = await snapshot(mode, value)
      storedAt(item?.at)
      if (mode === 'read' && item?.session) load(item.session)
      if (mode === 'save') protect(false)
      if (mode !== 'read')
        notify(
          mode === 'save'
            ? t('Saved on this device', '이 기기에 저장했어요')
            : t('Saved copy removed', '저장본을 지웠어요'),
        )
      close()
    } catch {
      fail(true)
    }
  }
  const locked = !!value && (dirty || !value.data.demo)
  const flip = () => {
    const next = lang === 'en' ? 'ko' : 'en'
    translate(next)
    try {
      localStorage.setItem('reconcile-language', next)
    } catch {}
  }
  return (
    <div className={'app ' + (active || lab ? 'work' : 'landing') + (dark ? ' dark' : '')}>
      <header>
        <div className="inner head">
          <button
            aria-label={t('Reconcile AI home', 'Reconcile AI 홈')}
            onClick={() => {
              setLab(undefined)
              goHome(true)
              window.scrollTo(0, 0)
            }}
          >
            <Wordmark />
          </button>
          <div className="utilities">
            <button className="language" onClick={flip}>
              <Languages />
              {lang === 'en' ? '한국어' : 'English'}
            </button>
            <button
              className="icon"
              aria-label={dark ? t('Light mode', '라이트 모드') : t('Dark mode', '다크 모드')}
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <a
              className="icon git"
              aria-label="GitHub"
              href="https://github.com/jayLrei/reconcile-ai"
              target="_blank"
              rel="noreferrer"
            >
              <GithubIcon />
            </a>
            {active && !lab && (
              <button
                className="btn primary new"
                aria-label={t('New comparison', '새 비교')}
                onClick={() => show('import')}
              >
                <Plus />
                <span>{t('New comparison', '새 비교')}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {lab === 'quarter' ? (
        <QuarterReport
          close={() => {
            setLab(undefined)
            window.scrollTo(0, 0)
          }}
          compare={() => {
            setLab('demo')
            window.scrollTo(0, 0)
          }}
        />
      ) : lab === 'trial' ? (
        <Trial close={() => setLab('demo')} />
      ) : lab ? (
        <Orders
          results={() => {
            setLab('quarter')
            window.scrollTo(0, 0)
          }}
          key={lab}
          live={lab === 'live' ? value : undefined}
          close={() => {
            setLab(undefined)
            window.scrollTo(0, 0)
          }}
          apply={(p) => {
            setPlan(p)
            bump((k) => k + 1)
            setLab(undefined)
            window.scrollTo(0, 0)
          }}
          open={(s) => {
            if (locked) {
              setPendingDemo(s)
              show('demo')
              return
            }
            load(s)
            protect(true)
          }}
          trial={() => {
            setLab('trial')
            window.scrollTo(0, 0)
          }}
        />
      ) : active && total ? (
        <main className="inner content">
          <div className="heading">
            <div>
              <div className="sourceLabels">
                {value.data.demo ? t('Sample data', '샘플 데이터') : value.data.files.join(' + ')} ·{' '}
                {value.data.currency}
              </div>
              <h1>{t('Review matches', '거래 검토')}</h1>
            </div>
            <div className="workButtons">
              <button
                disabled={!value.past.length}
                className="icon"
                title={t('Undo', '실행 취소')}
                aria-label={t('Undo', '실행 취소')}
                onClick={() => replay(true)}
              >
                <Undo2 />
              </button>
              <button className="btn quiet" onClick={() => show('record')}>
                <HistoryIcon />
                {t('Activity', '기록')}
              </button>
              <button className="btn quiet" onClick={() => show('save')}>
                <Save />
                {t('Save', '저장')}
              </button>
              <button className="btn primary" onClick={() => show('output')}>
                <Download />
                {t('Export', '내보내기')}
              </button>
            </div>
          </div>
          <div className="progress">
            <span>
              {t(
                total.confirmed.toLocaleString() +
                  ' of ' +
                  value.data.invoices.length.toLocaleString() +
                  (value.data.invoices.length === 1 ? ' invoice linked' : ' invoices linked'),
                '청구 ' +
                  value.data.invoices.length.toLocaleString() +
                  '건 중 ' +
                  total.confirmed.toLocaleString() +
                  '건 연결',
              )}
            </span>
            <progress value={total.confirmed} max={value.data.invoices.length} />
            <b>{total.rate}%</b>
          </div>
          {key === 0 &&
            value.data.demo &&
            new URLSearchParams(location.search).get('study') === '1' && <Study value={value} />}
          <Recovery
            key={'recovery-' + value.past.length}
            value={value}
            confirm={(r, p) => {
              change(decide(value, r, p))
              notify(t('Replacement confirmed', '대체 연결을 확정했어요'))
            }}
          />
          <Workspace
            plan={plan}
            compare={() => {
              setLab('live')
              window.scrollTo(0, 0)
            }}
            key={key}
            data={value.data}
            rows={value.rows}
            change={(r, p, g) => {
              if (g) {
                change(allocate(value, r, g))
                notify(t('Allocation confirmed', '배분을 확정했어요'))
                return
              }
              change(decide(value, r, p))
              notify(
                p != null
                  ? t('Link confirmed', '거래를 연결했어요')
                  : t('Payment released', '연결을 해제했어요'),
              )
            }}
          />
          <footer>
            <Evidence />
            <button className="text" onClick={() => show('guide')}>
              {t('How matching works', '대조 방식')}
            </button>
            <a
              className="text"
              href="https://github.com/jayLrei/reconcile-ai/issues/new?template=usability.yml"
              target="_blank"
              rel="noreferrer"
            >
              <MessageSquare />
              {t('Give feedback', '개선 의견 남기기')}
            </a>
          </footer>
        </main>
      ) : (
        <Home
          results={() => {
            setLab('quarter')
            window.scrollTo(0, 0)
          }}
          compare={() => {
            setLab('demo')
            window.scrollTo(0, 0)
          }}
          priority={() => {
            const data = prioritySample()
            start({ data, rows: withPriority(data, forImport(data)) })
          }}
          demo={() => (locked ? show('demo') : demo())}
          upload={() => show('import')}
          resume={value ? () => goHome(false) : undefined}
          restore={stored ? () => show('restore') : undefined}
          guide={() => show('guide')}
        />
      )}
      {panel && (
        <Modal title={titles[panel]} close={close} wide={panel === 'import'}>
          {panel === 'import' && <ImportForm start={start} previous={locked} />}
          {panel === 'guide' && <Guide />}
          {panel === 'demo' && (
            <>
              <p>
                {t(
                  'This will replace your current session. Export it first if you need the results.',
                  '현재 작업이 교체돼요. 필요한 결과를 먼저 내보내세요.',
                )}
              </p>
              <button
                className="btn primary full"
                onClick={() => {
                  if (pendingDemo) {
                    load(pendingDemo)
                    protect(true)
                  } else demo()
                }}
              >
                {t('Open sample', '샘플 열기')}
              </button>
            </>
          )}
          {panel === 'record' && value && (
            <History value={value} back={() => replay(true)} forward={() => replay(false)} />
          )}
          {panel === 'output' && value && (
            <Export
              value={value}
              finish={() => {
                close()
                notify(t('CSV prepared', 'CSV를 만들었어요'))
              }}
            />
          )}
          {(panel === 'save' || panel === 'restore') && (
            <>
              <p>
                {t(
                  'A snapshot includes names, amounts and decisions. It stays in this browser until you remove it or clear site data. Anyone using this browser profile can open it. Changes after saving require another save.',
                  '저장본에는 이름, 금액과 검토 기록이 들어 있어요. 삭제하거나 사이트 데이터를 지울 때까지 이 브라우저 사용자라면 누구나 열 수 있어요. 추가 변경은 다시 저장하세요.',
                )}
              </p>
              {stored && (
                <p>
                  {panel === 'restore' && (
                    <>
                      {t(
                        'Restoring preserves past decisions and suggestions. Import again to apply current safeguards.',
                        '기존 승인과 제안이 유지돼요. 최신 대조 기준을 적용하려면 다시 가져오세요.',
                      )}
                      <br />
                    </>
                  )}
                  {t('Last saved', '마지막 저장')} ·{' '}
                  {new Date(stored).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US')}
                </p>
              )}
              {panel === 'save' && (
                <button className="btn primary full" onClick={() => storage('save')}>
                  {stored
                    ? t('Replace saved copy', '저장본 덮어쓰기')
                    : t('Save a local copy', '기기에 저장')}
                </button>
              )}
              {stored && (
                <div className="actions">
                  <button className="btn ghost" onClick={() => storage('remove')}>
                    {t('Delete saved copy', '저장본 삭제')}
                  </button>
                  {panel === 'restore' && (
                    <button className="btn primary" onClick={() => storage('read')}>
                      {t('Restore', '불러오기')}
                    </button>
                  )}
                </div>
              )}
              {fault && (
                <p role="alert" className="error">
                  {t(
                    'Local storage is unavailable. Export a CSV instead.',
                    '저장 공간에 접근할 수 없어요. CSV로 내보내세요.',
                  )}
                </p>
              )}
            </>
          )}
        </Modal>
      )}
      {message && !panel && (
        <div role="status" className="toast">
          <CheckCircle2 />
          {message}
        </div>
      )}
    </div>
  )
}
function Root() {
  const [lang, translate] = useState(initialLanguage)
  return (
    <Language.Provider value={lang}>
      <App lang={lang} translate={translate} />
    </Language.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
