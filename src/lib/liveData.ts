/**
 * 실데이터 연결 계층.
 *
 * 백엔드(`/v1/dashboard/KR`) 또는 정적 스냅샷(`/data/dashboard-KR.json`)을 받아,
 * 한국(KR) 데이터셋의 예측 관련 필드만 실제 값으로 덮어쓴다.
 * 받지 못했거나 형식이 틀리면 null 을 돌려주고, 화면은 예시(Mock) 데이터를 그대로 쓴다.
 *
 * 서버에서 온 값은 신뢰하지 않는다. parseLive 가 형식·범위를 검사한 값만 통과시킨다.
 */
import { useSyncExternalStore } from 'react'
import type { Dataset } from '../data/dataset'
import type {
  AgentCard,
  AgentId,
  AlertCard,
  ForecastTarget,
  Horizon,
  IndicatorReading,
  ModelScore,
  OutcomePct,
  Scenario,
  ScenarioId,
  SignalLevel,
  Trend,
} from '../data/mock'
import type { Direction } from './finance'
import { parseExtras, type LiveExtras } from './liveExtras'

const HORIZON_KEYS: Horizon[] = ['1M', '3M', '6M', '12M']
const SCENARIO_IDS: ScenarioId[] = ['BASE', 'HAWKISH', 'DOVISH', 'CRISIS']
const AGENT_IDS: AgentId[] = ['inflation', 'growth', 'labor', 'financial', 'global', 'centralbank']
const DIRECTIONS: Direction[] = ['HAWKISH', 'NEUTRAL', 'DOVISH']
const TRENDS: Trend[] = ['ACCELERATING', 'STABLE', 'DECELERATING']
const SIGNALS: SignalLevel[] = ['stable', 'watch', 'warning']
const MAX_TEXT = 600

export interface LiveAgent {
  id: AgentId
  abstain: boolean
  source: string | null
  direction: Direction
  strength: number
  confidence: number
  trend: Trend
  summary: string
  indicators: IndicatorReading[]
  keyDrivers: { label: string; value: number; unit: string }[]
  warnings: string[]
}

export interface LiveBacktest {
  period: string
  evaluations: number
  rps: number
  bss: number
  ece: number
  models: ModelScore[]
  calibration: { bin: number; observed: number; count: number }[]
  history: { label: string; probs: OutcomePct; actual: keyof OutcomePct }[]
  caveats: string[]
}

export interface LivePayload {
  asOf: { generatedAt: string; vintage: string; runId: string }
  stale: boolean
  meetingDate: string | null
  modelVersion: string
  signalSource: string
  crisisProb: number
  /** 압력 지수(−1~+1). 없으면 null */
  pressureIndex: number | null
  llmModel: string
  payloadHash: string
  target: {
    current: string | null
    currentNote: string
    horizons: Record<Horizon, OutcomePct>
    confidence: number
    weeklyChange: { label: string; deltaPp: number | null }
    signal: SignalLevel
    headline: string
    /** 기간별 확률을 어떻게 만들었는지. 서버가 주지 않으면 빈 문자열 */
    horizonMethod: string
    /** 인상·동결·인하를 무엇으로 판정하는지. 서버가 주지 않으면 빈 문자열(예시 문구로 채우지 않는다) */
    outcomeRule: string
  }
  scenarios: { id: ScenarioId; prob: number; summary: string; ratePath: number[] }[]
  agents: LiveAgent[]
  alerts: AlertCard[]
  backtest: LiveBacktest | null
  disclaimers: string[]
  /** 최근 결정·다음 회의·전문가 설문·뉴스. 서버가 주지 않으면 빈 값 */
  extras: LiveExtras
}

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
const text = (v: unknown): string | null => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : null)
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null

function outcome(v: unknown): OutcomePct | null {
  if (!isObj(v)) return null
  const up = num(v.up, 0, 100)
  const hold = num(v.hold, 0, 100)
  const down = num(v.down, 0, 100)
  if (up === null || hold === null || down === null || up + hold + down !== 100) return null
  return { up, hold, down }
}

function indicator(v: unknown): IndicatorReading | null {
  if (!isObj(v)) return null
  const name = text(v.name)
  const value = text(v.value)
  if (!name || value === null) return null
  const series = Array.isArray(v.series) ? v.series.filter((x): x is number => num(x, -1e15, 1e15) !== null).slice(-24) : []
  const z = num(v.zscore, -50, 50)
  const asOf = text(v.as_of)
  const source = (text(v.source) ?? '').trim().slice(0, 60)
  return {
    name,
    value,
    change: text(v.change) ?? '',
    series,
    ...(z === null ? {} : { zscore: z }),
    ...(asOf && /^\d{4}(-\d{2}(-\d{2})?|Q[1-4])$/.test(asOf) ? { asOf } : {}),
    ...(source ? { source } : {}),
  }
}

/** key_drivers 의 feature_id 를 지표 details 에서 찾아 사람이 읽는 이름·단위를 붙인다 */
function keyDrivers(v: Record<string, unknown>): { label: string; value: number; unit: string }[] {
  const labels = new Map<string, { label: string; unit: string }>()
  for (const ind of Array.isArray(v.indicators) ? v.indicators : []) {
    if (!isObj(ind) || !Array.isArray(ind.details)) continue
    for (const d of ind.details) {
      if (!isObj(d)) continue
      const id = text(d.id)
      const label = text(d.label)
      if (id && label) labels.set(id, { label, unit: text(d.unit) ?? '' })
    }
  }
  const out: { label: string; value: number; unit: string }[] = []
  for (const d of Array.isArray(v.keyDrivers) ? v.keyDrivers.slice(0, 8) : []) {
    if (!isObj(d)) continue
    const id = text(d.feature_id)
    const value = num(d.value, -1e15, 1e15)
    const meta = id ? labels.get(id) : undefined
    if (meta && value !== null) out.push({ label: meta.label, value, unit: meta.unit })
  }
  return out
}

function agent(v: unknown): LiveAgent | null {
  if (!isObj(v)) return null
  const id = oneOf(v.id, AGENT_IDS)
  const direction = oneOf(v.direction, DIRECTIONS)
  const trend = oneOf(v.trend, TRENDS)
  const strength = num(v.strength, 0, 1)
  const confidence = num(v.confidence, 0, 1)
  const summary = text(v.summary)
  if (!id || !direction || !trend || strength === null || confidence === null || summary === null) return null
  const indicators = Array.isArray(v.indicators) ? v.indicators.map(indicator).filter((i): i is IndicatorReading => i !== null) : []
  const warnings = Array.isArray(v.warnings) ? [...new Set(v.warnings.map(text).filter((w): w is string => !!w))].slice(0, 6) : []
  return {
    id,
    abstain: v.abstain === true,
    source: text(v.source),
    direction,
    strength,
    confidence,
    trend,
    summary,
    indicators,
    keyDrivers: keyDrivers(v),
    warnings,
  }
}

function backtest(v: unknown): LiveBacktest | null {
  if (!isObj(v)) return null
  const period = text(v.period)
  const evaluations = num(v.evaluations, 1, 100000)
  const rps = num(v.rps, 0, 1)
  const ece = num(v.ece, 0, 1)
  if (!period || evaluations === null || rps === null || ece === null) return null
  if (!Array.isArray(v.models) || !Array.isArray(v.calibration) || !Array.isArray(v.history)) return null
  const models: ModelScore[] = []
  for (const m of v.models) {
    if (!isObj(m)) return null
    const name = text(m.name)
    const brier = num(m.brier, 0, 2)
    const accuracy = num(m.accuracy, 0, 1)
    const kind = oneOf(m.kind, ['ours', 'baseline'] as const)
    if (!name || brier === null || accuracy === null || !kind) return null
    const mRps = num(m.rps, 0, 1)
    models.push({ name, brier, accuracy, kind, ...(mRps === null ? {} : { rps: mRps }) })
  }
  if (!models.some((m) => m.kind === 'ours')) return null
  const calibration = []
  for (const c of v.calibration) {
    if (!isObj(c)) return null
    const bin = num(c.bin, 0, 1)
    const observed = num(c.observed, 0, 1)
    const count = num(c.count, 0, 1e6)
    if (bin === null || observed === null || count === null) return null
    calibration.push({ bin, observed, count })
  }
  const history = []
  for (const h of v.history) {
    if (!isObj(h)) return null
    const label = text(h.label)
    const probs = outcome(h.probs)
    const actual = oneOf(h.actual, ['up', 'hold', 'down'] as const)
    if (!label || !probs || !actual) return null
    history.push({ label, probs, actual })
  }
  if (history.length === 0) return null
  const caveats = Array.isArray(v.caveats) ? v.caveats.map(text).filter((c): c is string => !!c) : []
  return { period, evaluations, rps, bss: num(v.bss, -100, 1) ?? 0, ece, models, calibration, history, caveats }
}

/** 서버 응답을 검사한다. 하나라도 형식·범위가 틀리면 null(예시 데이터로 대체). */
export function parseLive(json: unknown): LivePayload | null {
  if (!isObj(json) || json.country !== 'KR' || json.dataSource !== 'live') return null
  const asOf = json.asOf
  const forecast = json.forecast
  if (!isObj(asOf) || !isObj(forecast) || !Array.isArray(json.targets)) return null
  const generatedAt = text(asOf.generatedAt)
  const vintage = text(asOf.vintage)
  const runId = text(asOf.runId)
  if (!generatedAt || !vintage || !/^\d{4}-\d{2}-\d{2}$/.test(vintage) || !runId) return null

  const t = json.targets.find((x) => isObj(x) && x.id === 'BOK')
  if (!isObj(t) || !isObj(t.horizons) || !isObj(t.weeklyChange)) return null
  const horizons = {} as Record<Horizon, OutcomePct>
  for (const h of HORIZON_KEYS) {
    const o = outcome(t.horizons[h])
    if (!o) return null
    horizons[h] = o
  }
  const confidence = num(t.confidence, 0, 1)
  const signal = oneOf(t.signal, SIGNALS)
  const headline = text(t.headline)
  const currentNote = text(t.currentNote)
  const weeklyLabel = text(t.weeklyChange.label)
  if (confidence === null || !signal || !headline || currentNote === null || weeklyLabel === null) return null

  if (!Array.isArray(json.scenarios) || !Array.isArray(json.agents)) return null
  const scenarios = []
  for (const id of SCENARIO_IDS) {
    const s = json.scenarios.find((x) => isObj(x) && x.id === id)
    if (!isObj(s)) return null
    const prob = num(s.prob, 0, 100)
    const path = Array.isArray(s.ratePath) ? s.ratePath.map((p) => num(p, 0, 100)) : []
    if (prob === null || path.length !== 13 || path.some((p) => p === null)) return null
    scenarios.push({ id, prob, summary: text(s.summary) ?? '', ratePath: path as number[] })
  }
  if (scenarios.reduce((a, s) => a + s.prob, 0) !== 100) return null

  const agents = []
  for (const id of AGENT_IDS) {
    const a = agent(json.agents.find((x) => isObj(x) && x.id === id))
    if (!a) return null
    agents.push(a)
  }

  const alerts: AlertCard[] = []
  for (const a of Array.isArray(json.alerts) ? json.alerts : []) {
    if (!isObj(a)) continue
    const title = text(a.title)
    const detail = text(a.detail)
    if (!title || detail === null) continue
    const delta = num(a.delta_pp, -100, 100)
    alerts.push({ level: 'warning', target: 'BOK', title, detail, delta: delta === null ? '' : `${delta > 0 ? '+' : ''}${delta}%p` })
  }

  const crisisProb = num(forecast.crisisProb, 0, 1)
  if (crisisProb === null) return null
  return {
    asOf: { generatedAt, vintage, runId },
    stale: json.stale === true,
    meetingDate: text(forecast.meetingDate),
    modelVersion: text(forecast.modelVersion) ?? '',
    signalSource: text(forecast.signalSource) ?? '',
    crisisProb,
    pressureIndex: num(forecast.pressureIndex, -1, 1),
    llmModel: text(forecast.llmModel) ?? '',
    payloadHash: /^sha256:[0-9a-f]{64}$/.test(text(forecast.payloadHash) ?? '') ? (text(forecast.payloadHash) as string) : '',
    target: {
      current: text(t.current),
      currentNote,
      horizons,
      confidence,
      weeklyChange: { label: weeklyLabel, deltaPp: num(t.weeklyChange.deltaPp, -100, 100) },
      signal,
      headline,
      horizonMethod: text(t.horizonMethod) ?? '',
      outcomeRule: text(t.outcomeRule) ?? '',
    },
    scenarios,
    agents,
    alerts,
    backtest: backtest(json.backtest),
    disclaimers: Array.isArray(json.disclaimers) ? json.disclaimers.map(text).filter((d): d is string => !!d) : [],
    extras: parseExtras(json),
  }
}

/** KR 데이터셋의 예측 관련 필드를 실데이터로 덮어쓴다. 다른 국가는 그대로 둔다. */
export function applyLive(ds: Dataset, live: LivePayload | null): Dataset {
  if (!live || ds.country.code !== 'KR') return ds
  const targets: ForecastTarget[] = ds.targets.map((t) =>
    t.id !== 'BOK'
      ? t
      : {
          ...t,
          current: live.target.current ?? t.current,
          currentNote: live.target.currentNote,
          horizons: live.target.horizons,
          confidence: live.target.confidence,
          weeklyChange: { label: live.target.weeklyChange.label, deltaPp: live.target.weeklyChange.deltaPp ?? 0 },
          signal: live.target.signal,
          headline: live.target.headline,
          // 판정 기준과 기간별 확률의 산출 방법은 서버가 준 문장만 쓴다. 없으면 비워 둔다(예시 문구를 실데이터 옆에 두지 않는다)
          outcomeRule: live.target.outcomeRule,
          horizonMethod: live.target.horizonMethod,
        },
  )
  const scenarios: Scenario[] = ds.scenarios.map((s) => {
    const l = live.scenarios.find((x) => x.id === s.id)
    return l ? { ...s, prob: l.prob, summary: l.summary, triggers: [], ratePath: l.ratePath } : s
  })
  const agents: AgentCard[] = ds.agents.map((a) => {
    const l = live.agents.find((x) => x.id === a.id)
    if (!l) return a
    return {
      ...a,
      direction: l.abstain ? 'NEUTRAL' : l.direction,
      strength: l.abstain ? 0 : l.strength,
      confidence: l.confidence,
      trend: l.trend,
      summary: l.summary,
      indicators: l.indicators,
      live: { source: l.source === 'llm' ? 'llm' : 'rules', abstain: l.abstain, keyDrivers: l.keyDrivers, warnings: l.warnings },
    }
  })
  const active = live.agents.filter((a) => !a.abstain).sort((a, b) => b.strength - a.strength)
  const briefing = {
    paragraphs: [live.target.headline, ...active.slice(0, 2).map((a) => a.summary)],
    risks: live.alerts.map((a) => a.title),
  }
  return {
    ...ds,
    targets,
    getTarget: (id) => targets.find((t) => t.id === id)!,
    scenarios,
    agents,
    alerts: live.alerts,
    briefing,
  }
}

// ── 저장소(모듈 수준). 컴포넌트는 useLive() 로 구독한다.
let current: LivePayload | null = null
const listeners = new Set<() => void>()

export function setLive(next: LivePayload | null): void {
  current = next
  listeners.forEach((fn) => fn())
}

export function getLive(): LivePayload | null {
  return current
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useLive(): LivePayload | null {
  return useSyncExternalStore(subscribe, getLive, getLive)
}

/** 실데이터 불러오기 상태. idle: 시도 전, loading: 시도 중, api·snapshot: 성공(출처), unavailable: 전부 실패(예시 데이터 유지) */
export type LiveStatus = 'idle' | 'loading' | 'api' | 'snapshot' | 'unavailable'
let status: LiveStatus = 'idle'

function setStatus(next: LiveStatus): void {
  status = next
  listeners.forEach((fn) => fn())
}

export function getLiveStatus(): LiveStatus {
  return status
}

export function useLiveStatus(): LiveStatus {
  return useSyncExternalStore(subscribe, getLiveStatus, getLiveStatus)
}

/** 불러올 주소 목록: API(설정된 경우) -> 정적 스냅샷. API 주소는 https 만 허용한다(localhost 제외). */
export function liveSources(apiBase: string | undefined): string[] {
  const out: string[] = []
  const base = (apiBase ?? '').trim().replace(/\/+$/, '')
  if (/^https:\/\/[^\s/]+/.test(base) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) out.push(`${base}/v1/dashboard/KR`)
  out.push('/data/dashboard-KR.json')
  return out
}

type Fetcher = (url: string, init?: { signal?: AbortSignal; method?: string; cache?: RequestCache }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>

/** 순서대로 시도해 처음으로 검증을 통과한 응답을 저장한다. 전부 실패하면 null(예시 데이터 유지). */
export async function loadLive(apiBase: string | undefined, fetcher: Fetcher, timeoutMs = 8000): Promise<LivePayload | null> {
  setStatus('loading')
  for (const url of liveSources(apiBase)) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetcher(url, { signal: ctrl.signal })
      if (!res.ok) continue
      const parsed = parseLive(await res.json())
      if (parsed) {
        status = url.startsWith('/') ? 'snapshot' : 'api'
        viewedAt = new Date().toISOString()
        setLive(parsed)
        return parsed
      }
    } catch {
      // 네트워크 오류·시간 초과·JSON 오류는 다음 주소로 넘어간다
    } finally {
      clearTimeout(timer)
    }
  }
  setStatus('unavailable')
  return null
}

/** 서버 API 주소. https 이거나 localhost 일 때만 돌려준다(없으면 null). */
export function apiBaseOf(apiBase: string | undefined): string | null {
  const base = (apiBase ?? '').trim().replace(/\/+$/, '')
  return /^https:\/\/[^\s/]+/.test(base) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base) ? base : null
}

/**
 * "지금 새로 조회" 결과.
 * - server: 서버가 수집·예측을 다시 돌렸다(refreshed) 또는 최소 간격 안이라 방금 결과를 줬다
 * - snapshot: 서버가 없어 저장된 스냅샷 파일을 다시 읽었다(수치는 스냅샷을 만든 시점 그대로)
 * - failed: 아무것도 받지 못했다(화면은 그대로 둔다)
 */
export interface RefreshResult {
  mode: 'server' | 'snapshot' | 'failed'
  refreshed: boolean
  retryAfterSec: number
  viewedAt: string
}

let viewedAt: string | null = null

/** 화면이 마지막으로 데이터를 받은 시각(ISO). 아직 받지 않았으면 null */
export function getViewedAt(): string | null {
  return viewedAt
}

export function useViewedAt(): string | null {
  return useSyncExternalStore(subscribe, getViewedAt, getViewedAt)
}

export interface RefreshOptions {
  /** 요청 1건의 제한 시간 */
  timeoutMs?: number
  /** 서버가 백그라운드로 도는 동안 상태를 묻는 간격 */
  pollMs?: number
  /** 백그라운드 실행을 기다리는 최대 시간. 넘으면 그때까지의 최신 결과를 보여 준다 */
  maxWaitMs?: number
  sleep?: (ms: number) => Promise<void>
}

async function fetchJson(fetcher: Fetcher, url: string, method: string, timeoutMs: number): Promise<unknown | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetcher(url, { signal: ctrl.signal, method, cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 버튼을 눌렀을 때 데이터를 다시 받는다.
 * 서버가 있으면 POST /v1/refresh. 서버가 수집·예측을 백그라운드로 돌리면(running) GET /v1/refresh/status 를
 * 주기적으로 물어 끝난 뒤 POST /v1/refresh 를 한 번 더 불러 새 결과를 받는다(수 분 걸릴 수 있어 요청 하나로 기다리지 않는다).
 * 서버가 없으면 정적 스냅샷을 캐시 없이 다시 읽는다. 실패하면 기존 화면 데이터를 건드리지 않는다.
 */
export async function refreshLive(apiBase: string | undefined, fetcher: Fetcher, now: () => Date = () => new Date(),
  opts: RefreshOptions = {}): Promise<RefreshResult> {
  const timeoutMs = opts.timeoutMs ?? 20000
  const pollMs = opts.pollMs ?? 5000
  const maxWaitMs = opts.maxWaitMs ?? 600000
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const base = apiBaseOf(apiBase)

  if (base) {
    const json = await fetchJson(fetcher, `${base}/v1/refresh`, 'POST', timeoutMs)
    const parsed = parseLive(json)
    if (parsed) {
      const info = (json as { refresh?: Record<string, unknown> }).refresh ?? {}
      let wait = typeof info.retryAfterSec === 'number' && info.retryAfterSec >= 0 ? Math.min(info.retryAfterSec, 86400) : 0
      let refreshed = info.refreshed === true
      let latest = parsed
      if (info.running === true) {
        // 서버가 도는 중: 끝날 때까지 상태를 묻는다. 상태 조회가 실패해도 계속 기다린다
        let finished: Record<string, unknown> | null = null
        for (let waited = 0; waited < maxWaitMs && !finished; waited += pollMs) {
          await sleep(pollMs)
          const st = await fetchJson(fetcher, `${base}/v1/refresh/status`, 'GET', timeoutMs)
          if (typeof st === 'object' && st !== null && (st as Record<string, unknown>).running === false) finished = st as Record<string, unknown>
        }
        if (finished) {
          // 방금 실행한 결과는 서버 메모리에 있다(같은 날 두 번째 실행은 DB 에 저장하지 않는다).
          // 최소 간격 안의 POST /v1/refresh 는 다시 돌리지 않고 그 결과를 준다
          const again = parseLive(await fetchJson(fetcher, `${base}/v1/refresh`, 'POST', timeoutMs))
          if (again) {
            latest = again
            refreshed = finished.lastReason === 'ok'
          }
          if (typeof finished.retryAfterSec === 'number' && finished.retryAfterSec >= 0) wait = Math.min(finished.retryAfterSec, 86400)
        }
      }
      status = 'api'
      viewedAt = now().toISOString()
      setLive(latest)
      return { mode: 'server', refreshed, retryAfterSec: wait, viewedAt }
    }
  }

  const snap = parseLive(await fetchJson(fetcher, `/data/dashboard-KR.json?t=${now().getTime()}`, 'GET', 8000))
  if (snap) {
    status = 'snapshot'
    viewedAt = now().toISOString()
    setLive(snap)
    return { mode: 'snapshot', refreshed: false, retryAfterSec: 0, viewedAt }
  }
  return { mode: 'failed', refreshed: false, retryAfterSec: 0, viewedAt: viewedAt ?? '' }
}
