import { useEffect, useRef, useState } from 'react'
import { AS_OF, type Horizon, type TargetId } from './data/mock'
import { isCountryCode, REFERENCE_CODES } from './data/countries'
import { isLang, LANGS, pick, tabKey, translate } from './data/i18n'
import { sourceLabel, sourceNote, tabSource } from './lib/dataSource'
import { loadLive, useLive, useLiveStatus } from './lib/liveData'
import { Advisory } from './components/Advisory'
import { Agents } from './components/Agents'
import { Architecture } from './components/Architecture'
import { Ask } from './components/Ask'
import { Backtest } from './components/Backtest'
import { Dashboard } from './components/Dashboard'
import { Global } from './components/Global'
import { Household } from './components/Household'
import { Markets } from './components/Markets'
import { Occupations } from './components/Occupations'
import { Scenarios } from './components/Scenarios'
import { Simulator } from './components/Simulator'
import { ApiKeyModal } from './components/ApiKeyModal'
import {
  CountryStrip,
  DEFAULT_SETTINGS,
  readPref,
  SettingsBar,
  SettingsContext,
  writePref,
  type Settings,
} from './components/Settings'
import type { TabId } from './components/ui'

export const TABS: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: '대시보드' },
  { id: 'global', label: '전세계 전망·리포트' },
  { id: 'agents', label: '근거 탐색' },
  { id: 'scenarios', label: '시나리오·전망' },
  { id: 'markets', label: '자산시장 영향' },
  { id: 'advisory', label: '정책 진단·제언' },
  { id: 'occupations', label: '직업군별 영향' },
  { id: 'household', label: '가계·개인 행동 진단' },
  { id: 'simulator', label: '대출·자산 시뮬레이션' },
  { id: 'ask', label: 'AI 질의응답' },
  { id: 'backtest', label: '신뢰도 검증' },
  { id: 'architecture', label: '아키텍처' },
]

function isTabId(value: string): value is TabId {
  return TABS.some((t) => t.id === value)
}

/** URL 해시(#simulator 등)로 탭을 공유할 수 있게 한다. SSR 테스트에서는 window가 없다. */
function readHashTab(): TabId | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash.slice(1)
  return isTabId(hash) ? hash : null
}

/** 저장된 설정을 읽는다. 값이 이상하면 기본값을 쓴다. 테마는 저장값이 없으면 OS 설정을 따른다. */
function loadSettings(initial?: Partial<Settings>): Settings {
  const lang = readPref('lang')
  const country = readPref('country')
  const reference = readPref('reference')
  const theme = readPref('theme')
  const prefersLight =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: light)').matches
  return {
    lang: isLang(lang) ? lang : DEFAULT_SETTINGS.lang,
    country: isCountryCode(country) ? country : DEFAULT_SETTINGS.country,
    reference: isCountryCode(reference) && REFERENCE_CODES.includes(reference) ? reference : DEFAULT_SETTINGS.reference,
    theme: theme === 'light' || theme === 'dark' ? theme : prefersLight ? 'light' : DEFAULT_SETTINGS.theme,
    ...initial,
  }
}

export default function App({ initialTab, initialSettings }: { initialTab?: TabId; initialSettings?: Partial<Settings> }) {
  const [tab, setTab] = useState<TabId>(() => initialTab ?? readHashTab() ?? 'dashboard')
  const [targetId, setTargetId] = useState<TargetId>('BOK')
  const [horizon, setHorizon] = useState<Horizon>('3M')
  const [settings, setSettings] = useState<Settings>(() => loadSettings(initialSettings))
  const t = (key: Parameters<typeof translate>[1]) => translate(settings.lang, key)
  const tabsRef = useRef<HTMLDivElement>(null)
  /** 좁은 화면에서 탭 줄을 좌우로 넘긴다(넓은 화면은 두 줄로 감싸서 버튼이 숨겨진다). */
  const scrollTabs = (dir: -1 | 1) => tabsRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' })

  useEffect(() => {
    const onHashChange = () => {
      const next = readHashTab()
      if (next) setTab(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    root.lang = LANGS.find((l) => l.id === settings.lang)?.htmlLang ?? 'ko'
  }, [settings.theme, settings.lang])

  // 실데이터를 한 번 불러온다. 실패하면 예시 데이터로 계속 동작한다.
  useEffect(() => {
    const env = (import.meta as { env?: Record<string, string | undefined> }).env
    void loadLive(env?.VITE_API_BASE, (url, init) => fetch(url, init))
  }, [])
  const live = useLive()
  const liveStatus = useLiveStatus()
  const liveOn = live !== null && settings.country === 'KR'
  const asOf = liveOn ? live.asOf : AS_OF

  const updateSettings = (next: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...next }))
    for (const [key, value] of Object.entries(next)) writePref(key, String(value))
  }

  const navigate = (next: TabId) => {
    setTab(next)
    if (window.location.hash !== `#${next}`) window.location.hash = next
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <SettingsContext.Provider value={settings}>
      <header className="app-header">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          <div>
            <h1>
              Macro Intelligence <span>{t('brand.sub')}</span>
            </h1>
            <p>{t('tagline')}</p>
          </div>
        </div>
        <div className="header-right">
          <SettingsBar onChange={updateSettings} />
          <ApiKeyModal />
          <div className="asof">
            <span className="chip">
              <span className="dot" />
              {`${t('asof.base')} ${asOf.generatedAt}`}
            </span>
            <span className="chip">{`${t('asof.vintage')} ${asOf.vintage}`}</span>
            <span className="chip">{asOf.runId}</span>
          </div>
        </div>
      </header>

      <div className="sticky-top">
        <div className="demo-banner" role="note">
          {liveOn ? (
            <>
              <strong>
                {pick(settings.lang, { ko: '실데이터 연결', en: 'Live data', ja: '実データ接続', zh: '已连接真实数据', tr: 'Canlı veri', id: 'Data riil terhubung', vi: 'Đã kết nối dữ liệu thực' })}
                {live.stale ? pick(settings.lang, { ko: ' (갱신 지연)', en: ' (stale)', ja: ' (更新遅延)', zh: ' (更新延迟)', tr: ' (gecikmeli)', id: ' (pembaruan tertunda)', vi: ' (cập nhật chậm)' }) : ''}
              </strong>{' '}
              ·{' '}
              {pick(settings.lang, {
                ko: `한국은행 금리 전망·근거·시나리오 확률·신뢰도 검증은 실제 데이터(${live.asOf.vintage} 기준)입니다. 그 밖의 탭과 다른 국가는 예시(Mock) 데이터이며, 투자 권유가 아닙니다.`,
                en: `Bank of Korea rate forecast, evidence, scenario probabilities and track record use real data (as of ${live.asOf.vintage}). Other tabs and countries are sample (mock) data. Not investment advice.`,
                ja: `韓国銀行の金利見通し・根拠・シナリオ確率・信頼性検証は実データ(${live.asOf.vintage}基準)です。その他のタブと他国はサンプル(Mock)データであり、投資勧誘ではありません。`,
                zh: `韩国银行利率预测、依据、情景概率与可信度验证为真实数据(截至 ${live.asOf.vintage})。其他标签页和国家为示例(Mock)数据，并非投资建议。`,
                tr: `Kore Merkez Bankası faiz tahmini, gerekçeler, senaryo olasılıkları ve performans gerçek veridir (${live.asOf.vintage}). Diğer sekmeler ve ülkeler örnek (mock) veridir; yatırım tavsiyesi değildir.`,
                id: `Prakiraan suku bunga Bank of Korea, dasar analisis, probabilitas skenario, dan verifikasi keandalan menggunakan data riil (per ${live.asOf.vintage}). Tab lain dan negara lain memakai data contoh (mock) dan bukan merupakan ajakan berinvestasi.`,
                vi: `Dự báo lãi suất của Ngân hàng Trung ương Hàn Quốc, căn cứ, xác suất kịch bản và kiểm chứng độ tin cậy là dữ liệu thực (tính đến ${live.asOf.vintage}). Các tab khác và các quốc gia khác là dữ liệu ví dụ (mock), không phải khuyến nghị đầu tư.`,
              })}
            </>
          ) : (
            <>
              <strong>{t('banner.title')}</strong> · {t('banner.body')}
            </>
          )}
        </div>
        {settings.country === 'KR' && (liveStatus === 'loading' || liveStatus === 'unavailable') && (
          <div className="load-note" role="status">
            {liveStatus === 'loading'
              ? pick(settings.lang, {
                  ko: '실데이터를 불러오는 중입니다…',
                  en: 'Loading live data…',
                  ja: '実データを読み込み中です…',
                  zh: '正在加载真实数据…',
                  tr: 'Gerçek veriler yükleniyor…',
                  id: 'Memuat data riil…',
                  vi: 'Đang tải dữ liệu thực…',
                })
              : pick(settings.lang, {
                  ko: '실데이터를 불러오지 못해 예시 데이터를 표시합니다.',
                  en: 'Live data could not be loaded. Showing sample data.',
                  ja: '実データを読み込めなかったため、サンプルデータを表示しています。',
                  zh: '无法加载真实数据，当前显示示例数据。',
                  tr: 'Gerçek veriler yüklenemedi. Örnek veriler gösteriliyor.',
                  id: 'Data riil gagal dimuat. Menampilkan data contoh.',
                  vi: 'Không tải được dữ liệu thực. Đang hiển thị dữ liệu mẫu.',
                })}
          </div>
        )}
        <nav className="tabs" aria-label={t('tab.nav')}>
          <div className="tabs-bar">
            <button type="button" className="tab-scroll" aria-label={t('tab.prev')} onClick={() => scrollTabs(-1)}>
              ‹
            </button>
            <div className="tabs-inner" role="tablist" ref={tabsRef}>
              {TABS.map((tb) => (
                <button
                  key={tb.id}
                  id={`tab-${tb.id}`}
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={tb.id === tab}
                  aria-controls="tab-panel"
                  onClick={() => {
                    navigate(tb.id)
                    if (typeof document !== 'undefined') document.getElementById(`tab-${tb.id}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                  }}
                >
                  {t(tabKey(tb.id))}
                  {tabSource(tb.id, liveOn) && (
                    <span
                      className={`src-dot ${tabSource(tb.id, liveOn)}`}
                      data-source={tabSource(tb.id, liveOn)}
                      title={sourceLabel(tabSource(tb.id, liveOn)!, settings.lang)}
                      aria-label={sourceLabel(tabSource(tb.id, liveOn)!, settings.lang)}
                    />
                  )}
                </button>
              ))}
            </div>
            <button type="button" className="tab-scroll" aria-label={t('tab.next')} onClick={() => scrollTabs(1)}>
              ›
            </button>
          </div>
        </nav>
      </div>

      <main key={`${settings.country}-${settings.reference}-${settings.lang}`} className="main" id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <CountryStrip />
        {tabSource(tab, liveOn) && (
          <div className={`src-strip ${tabSource(tab, liveOn)}`} role="note">
            <span className="src-badge">{sourceLabel(tabSource(tab, liveOn)!, settings.lang)}</span>
            <span>
              {sourceNote(tab, tabSource(tab, liveOn)!, settings.lang)}
              {liveOn && tabSource(tab, liveOn) !== 'mock' ? ` (${live.asOf.vintage})` : ''}
            </span>
          </div>
        )}
        {tab === 'dashboard' && (
          <Dashboard
            targetId={targetId}
            horizon={horizon}
            onTargetChange={setTargetId}
            onHorizonChange={setHorizon}
            onNavigate={navigate}
          />
        )}
        {tab === 'global' && <Global />}
        {tab === 'agents' && <Agents />}
        {tab === 'scenarios' && <Scenarios />}
        {tab === 'markets' && <Markets />}
        {tab === 'advisory' && <Advisory />}
        {tab === 'occupations' && <Occupations />}
        {tab === 'household' && <Household />}
        {tab === 'simulator' && <Simulator />}
        {tab === 'ask' && <Ask />}
        {tab === 'backtest' && <Backtest />}
        {tab === 'architecture' && <Architecture />}
      </main>

      <footer className="app-footer">
        <span>{t('footer.demo')}</span>
        <span>{t('footer.disclaimer')}</span>
      </footer>
    </SettingsContext.Provider>
  )
}
