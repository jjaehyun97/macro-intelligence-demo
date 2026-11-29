import { useEffect, useRef, useState } from 'react'
import { AS_OF, type Horizon, type TargetId } from './data/mock'
import { isCountryCode, REFERENCE_CODES } from './data/countries'
import { isLang, LANGS, pick, tabKey, translate } from './data/i18n'
import { sourceLabel, sourceNote, tabSource } from './lib/dataSource'
import { apiBaseOf, loadLive, refreshLive, useLive, useLiveStatus, useViewedAt, type RefreshResult } from './lib/liveData'
import { Advisory } from './components/Advisory'
import { Agents } from './components/Agents'
import { Architecture } from './components/Architecture'
import { Ask } from './components/Ask'
import { Backtest } from './components/Backtest'
import { Dashboard } from './components/Dashboard'
import { Global } from './components/Global'
import { Household } from './components/Household'
import { Markets } from './components/Markets'
import { News } from './components/News'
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
  { id: 'news', label: '뉴스 근거' },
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

/** 조회 시각과 방금 누른 결과를 한 줄로 설명한다. 서버가 없으면 수치가 스냅샷 시점 그대로임을 알린다. */
export function refreshNote(lang: Settings['lang'], viewedAt: string | null, result: RefreshResult | null, hasServer: boolean): string {
  const ko = lang === 'ko'
  if (!viewedAt) return ko ? '조회 전' : 'Not loaded yet'
  const at = new Date(viewedAt)
  const time = Number.isNaN(at.getTime()) ? viewedAt : at.toLocaleString(ko ? 'ko-KR' : 'en-GB', { hour12: false })
  const head = ko ? `조회 시각 ${time}` : `Viewed ${time}`
  if (!result) return head
  if (result.mode === 'failed') return ko ? `${head} · 새로 받지 못해 이전 화면을 유지합니다` : `${head} · refresh failed, keeping previous data`
  if (result.mode === 'snapshot')
    return ko
      ? `${head} · ${hasServer ? '서버 응답 없음' : '수집 서버 미연결'}: 저장된 최신 스냅샷을 다시 읽었습니다`
      : `${head} · ${hasServer ? 'server unreachable' : 'no data server'}: reloaded the latest stored snapshot`
  if (result.refreshed) return ko ? `${head} · 방금 수집·예측을 다시 실행했습니다` : `${head} · data collected and forecast re-run just now`
  const min = Math.ceil(result.retryAfterSec / 60)
  return ko ? `${head} · 최근 실행 결과입니다(약 ${min}분 뒤 다시 실행 가능)` : `${head} · latest run shown (re-run available in about ${min} min)`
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
  const apiBase = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE
  useEffect(() => {
    void loadLive(apiBase, (url, init) => fetch(url, init))
  }, [apiBase])
  const live = useLive()
  const liveStatus = useLiveStatus()
  const viewedAt = useViewedAt()
  const [refreshing, setRefreshing] = useState(false)
  const [refreshResult, setRefreshResult] = useState<RefreshResult | null>(null)
  /** "지금 새로 조회": 서버가 있으면 수집·예측을 다시 돌리고, 없으면 저장된 스냅샷을 다시 읽는다 */
  const onRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      setRefreshResult(await refreshLive(apiBase, (url, init) => fetch(url, init)))
    } finally {
      setRefreshing(false)
    }
  }
  const liveOn = live !== null && settings.country === 'KR'
  const real = liveOn ? live.extras.real : null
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
        <div className="refresh-box">
          <button type="button" className="refresh-btn" onClick={() => void onRefresh()} disabled={refreshing} data-testid="refresh">
            <span aria-hidden="true">{refreshing ? '⏳' : '↻'}</span>{' '}
            {refreshing
              ? pick(settings.lang, { ko: '조회 중…', en: 'Refreshing…', ja: '照会中…', zh: '查询中…', tr: 'Yenileniyor…', id: 'Memuat…', vi: 'Đang tải…' })
              : pick(settings.lang, { ko: '지금 새로 조회', en: 'Refresh now', ja: '今すぐ再照会', zh: '立即刷新', tr: 'Şimdi yenile', id: 'Muat ulang', vi: 'Làm mới ngay' })}
          </button>
          <span className="tiny muted" role="status" data-testid="viewed-at">
            {refreshing && apiBaseOf(apiBase) !== null
              ? (settings.lang === 'ko'
                ? '서버가 수집·예측을 다시 실행하는 중입니다(보통 1~5분). 끝나면 수치가 바뀝니다. 그동안 화면은 그대로 볼 수 있습니다'
                : 'The server is collecting data and re-running the forecast (usually 1–5 min). Numbers update when it finishes')
              : refreshNote(settings.lang, viewedAt, refreshResult, apiBaseOf(apiBase) !== null)}
          </span>
        </div>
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
                ko: `한국 화면은 실제 수집 데이터(${live.asOf.vintage} 기준)를 씁니다. 탭 이름 옆 점이 초록이면 실데이터, 주황이면 일부만 실데이터, 회색이면 예시입니다. 다른 국가는 예시(Mock) 데이터이며, 투자 권유가 아닙니다.`,
                en: `Korea screens use collected real data (as of ${live.asOf.vintage}). The dot next to each tab is green for live data, orange for partly live and grey for sample. Other countries are sample (mock) data. Not investment advice.`,
                ja: `韓国の画面は実際の収集データ(${live.asOf.vintage}基準)を使います。タブ名の横の点が緑なら実データ、オレンジなら一部実データ、灰色ならサンプルです。他国はサンプル(Mock)データであり、投資勧誘ではありません。`,
                zh: `韩国页面使用实际采集的数据(截至 ${live.asOf.vintage})。标签名旁的圆点为绿色表示真实数据，橙色表示部分真实，灰色表示示例。其他国家为示例(Mock)数据，并非投资建议。`,
                tr: `Kore ekranları toplanan gerçek veriyi kullanır (${live.asOf.vintage}). Sekme adının yanındaki nokta yeşilse gerçek veri, turuncuysa kısmen gerçek, griyse örnektir. Diğer ülkeler örnek (mock) veridir; yatırım tavsiyesi değildir.`,
                id: `Layar Korea memakai data riil yang dikumpulkan (per ${live.asOf.vintage}). Titik di samping nama tab berwarna hijau untuk data riil, oranye untuk sebagian riil, dan abu-abu untuk contoh. Negara lain memakai data contoh (mock) dan bukan merupakan ajakan berinvestasi.`,
                vi: `Màn hình Hàn Quốc dùng dữ liệu thực đã thu thập (tính đến ${live.asOf.vintage}). Chấm cạnh tên tab màu xanh là dữ liệu thực, màu cam là một phần thực, màu xám là ví dụ. Các quốc gia khác là dữ liệu ví dụ (mock), không phải khuyến nghị đầu tư.`,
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
                  {tabSource(tb.id, liveOn, real) && (
                    <span
                      className={`src-dot ${tabSource(tb.id, liveOn, real)}`}
                      data-source={tabSource(tb.id, liveOn, real)}
                      title={sourceLabel(tabSource(tb.id, liveOn, real)!, settings.lang)}
                      aria-label={sourceLabel(tabSource(tb.id, liveOn, real)!, settings.lang)}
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
        {tabSource(tab, liveOn, real) && (
          <div className={`src-strip ${tabSource(tab, liveOn, real)}`} role="note">
            <span className="src-badge">{sourceLabel(tabSource(tab, liveOn, real)!, settings.lang)}</span>
            <span>
              {sourceNote(tab, tabSource(tab, liveOn, real)!, settings.lang)}
              {liveOn && tabSource(tab, liveOn, real) !== 'mock' ? ` (${live.asOf.vintage})` : ''}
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
        {tab === 'news' && <News />}
        {tab === 'architecture' && <Architecture />}
      </main>

      <footer className="app-footer">
        {/* 실데이터가 켜져 있으면 "실제 데이터 연동 전 단계"라는 예시용 문구 대신 지금 상태를 적는다 */}
        <span data-testid="footer-note">
          {liveOn
            ? pick(settings.lang, {
                ko: 'Macro Intelligence · 한국 화면은 실제 수집 데이터와 모형 결과를 씁니다. 가정·기준선·단순 계산은 그 자리에 그렇게 적습니다. 다른 국가는 예시 데이터입니다.',
                en: 'Macro Intelligence · Korea screens use collected data and model output. Assumptions, baselines and simple calculations are labelled where they appear. Other countries show sample data.',
                ja: 'Macro Intelligence・韓国の画面は実際の収集データとモデル結果を使います。仮定・ベースライン・単純計算はその場所にそう明記します。他国はサンプルデータです。',
                zh: 'Macro Intelligence · 韩国页面使用实际采集的数据与模型结果。假设、基准线与简单计算均在相应位置注明。其他国家为示例数据。',
                tr: 'Macro Intelligence · Kore ekranları toplanan verileri ve model çıktısını kullanır. Varsayımlar, baz çizgiler ve basit hesaplar yerinde belirtilir. Diğer ülkeler örnek veridir.',
                id: 'Macro Intelligence · Layar Korea memakai data yang dikumpulkan dan hasil model. Asumsi, garis dasar, dan perhitungan sederhana diberi keterangan di tempatnya. Negara lain memakai data contoh.',
                vi: 'Macro Intelligence · Màn hình Hàn Quốc dùng dữ liệu thu thập thực tế và kết quả mô hình. Giả định, đường cơ sở và phép tính đơn giản được ghi rõ tại chỗ. Các quốc gia khác là dữ liệu ví dụ.',
              })
            : t('footer.demo')}
        </span>
        <span>{t('footer.disclaimer')}</span>
      </footer>
    </SettingsContext.Provider>
  )
}
