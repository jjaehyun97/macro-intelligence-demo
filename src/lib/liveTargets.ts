/**
 * 실데이터 묶음 `real` 의 새 블록 4개.
 *
 * - targets: 통계적 기준선(과거 경험 빈도)과 그 워크포워드 채점. 전망 모형이 아니다
 * - transmission: 기준금리 변경 전후로 실제 발표값이 얼마나 달라졌는지(전파 경로)
 * - scenarios: 시나리오 정의에 따른 가정 금리 경로와, 과거 같은 결정 뒤 자산의 실제 움직임
 * - learning: 예측 기록·채점·승격(자기개선) 현황
 *
 * 서버가 계산해 준 값이다(macro/realviews.py, macro/api.py). 서버 값도 신뢰하지 않는다.
 * 형식·범위를 검사하고, 블록이 잘못되면 그 블록만 null 로 둔다(그 화면은 예시로 남는다).
 * 화면이 "기준선", "가정"이라고 적어 보여 주므로 isBaseline·isAssumption 표시가 없는 값은 받지 않는다.
 */
import type { Horizon, Move, OutcomeLabels, OutcomePct, ScenarioId, SignalLevel } from '../data/mock'
import type { LiveReal } from './liveReal'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown, lo = -1e15, hi = 1e15): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null)
const int = (v: unknown, lo: number, hi: number): number | null => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : null)
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null => (allowed.includes(v as T) ? (v as T) : null)
const texts = (v: unknown, maxItems: number, maxLen: number): string[] => list(v, maxItems).map((x) => str(x, maxLen)).filter((x): x is string => x !== null)
const PERIOD = /^\d{4}(?:-\d{2}(?:-\d{2})?|Q[1-4])?$/
const period = (v: unknown): string | null => (typeof v === 'string' && PERIOD.test(v) ? v : null)
const date = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export const HORIZON_KEYS: readonly Horizon[] = ['1M', '3M', '6M', '12M']
const byHorizon = <T>(v: unknown, parse: (x: unknown) => T | null): Record<Horizon, T | null> => {
  const o = isObj(v) ? v : {}
  return { '1M': parse(o['1M']), '3M': parse(o['3M']), '6M': parse(o['6M']), '12M': parse(o['12M']) }
}

export interface ValuePoint {
  value: number
  unit: string
  period: string
  source: string
}

function valuePoint(v: unknown): ValuePoint | null {
  if (!isObj(v)) return null
  const value = num(v.value)
  const p = period(v.period)
  return value === null || p === null ? null : { value, period: p, unit: str(v.unit, 20) ?? '', source: str(v.source, 60) ?? '' }
}

// ── 통계적 기준선(targets)
export type BaselineId = 'BOK' | 'FED' | 'USDKRW' | 'KTB3Y' | 'KOSPI'
export const BASELINE_IDS: readonly BaselineId[] = ['BOK', 'FED', 'USDKRW', 'KTB3Y', 'KOSPI']

export interface PolicyDetail {
  kind: 'policy'
  days: number
  /** 전체 과거 구간 수 */
  n: number
  /** 지금과 같은 상태(직전 변경 방향)였던 구간 수 */
  nState: number | null
  state: string
  /** 그 구간들에서 실제로 센 비율(%, 보정 전). 확률은 이 비율을 전체 빈도 쪽으로 당긴 값이라 서로 다르다 */
  share: OutcomePct | null
  /** 표본에 든 금리 변경 횟수와 방향 전환 횟수. 겹치는 구간 수보다 이 횟수가 독립 사례에 가깝다 */
  changes: number | null
  turns: number | null
}

export interface PriceDetail {
  kind: 'price'
  days: number
  n: number
  /** 겹치지 않는 구간으로 환산한 표본 수 */
  nIndependent: number | null
  changeUnit: '%' | 'bp'
  p10: number
  median: number
  p90: number
  levelP10: number | null
  levelMedian: number | null
  levelP90: number | null
}

export type BaselineDetail = PolicyDetail | PriceDetail

/** 워크포워드 채점. RPS·Brier 는 낮을수록 좋다 */
export interface BaselineScore {
  n: number
  nIndependent: number | null
  from: string
  to: string
  rps: number
  rpsNoChange: number
  rpsUniform: number
  brier: number | null
  brierNoChange: number | null
  brierUniform: number | null
  skillVsNoChange: number | null
  skillVsUniform: number | null
  /** 서버가 준 판정이 아니라 RPS 를 직접 견줘 정한다 */
  beatsNoChange: boolean
  beatsUniform: boolean
  /** 채점 구간에서 실제로 나온 결과의 비율(%) */
  outcomeShare: OutcomePct | null
}

/** 선택일 뒤에 낸 예측만의 점수 */
export interface AfterScore {
  n: number
  from: string
  to: string
  rps: number
  rpsNoChange: number
  rpsUniform: number
}

/** 자기개선 루프가 점수로 고른(승격한) 설정일 때만 온다. 그 설정의 전체 이력 점수는 순수한 표본 외 점수가 아니다 */
export interface BaselineSelection {
  /** 이 설정이 처음 승격된 날 */
  selectedOn: string
  note: string
  /** 선택일 뒤 시점만의 점수(표본 외). 그 예측의 결과가 아직 없으면 null */
  scoreAfter: Record<Horizon, AfterScore | null>
}

export interface BaselineTarget {
  id: BaselineId
  name: string
  indicator: string
  kind: 'policy' | 'price'
  core: boolean
  /** 따로 전망 모형이 있는 대상(한국은행 기준금리). 이때 기준선은 그 모형과 견줄 값이다 */
  modelCovered: boolean
  version: string
  current: string
  currentValue: number
  unit: string
  period: string
  source: string
  currentNote: string
  labels: OutcomeLabels
  shortLabels: OutcomeLabels
  horizons: Record<Horizon, OutcomePct | null>
  detail: Record<Horizon, BaselineDetail | null>
  score: Record<Horizon, BaselineScore | null>
  verdict: string
  weeklyChange: { label: string; horizon: Horizon | null; deltaPp: number | null } | null
  signal: SignalLevel
  signalRule: string
  headline: string
  /** headline 이 어느 기간의 요약인지. 서버가 주지 않으면 null */
  headlineHorizon: Horizon | null
  outcomeRule: string
  selection: BaselineSelection | null
}

export interface RealTargets {
  asOf: string
  horizonDays: Record<Horizon, number | null>
  method: string
  scoreMethod: string
  caveats: string[]
  targets: BaselineTarget[]
}

/** 세 결과의 확률(정수 %, 합 100). 하나라도 어긋나면 그 기간은 없는 것으로 본다 */
function probs(v: unknown): OutcomePct | null {
  if (!isObj(v)) return null
  const [down, hold, up] = [int(v.down, 0, 100), int(v.hold, 0, 100), int(v.up, 0, 100)]
  return down === null || hold === null || up === null || down + hold + up !== 100 ? null : { up, hold, down }
}

/** 실제 결과 비율(소수 %, 합이 100 근처) */
function share(v: unknown): OutcomePct | null {
  if (!isObj(v)) return null
  const [down, hold, up] = [num(v.down, 0, 100), num(v.hold, 0, 100), num(v.up, 0, 100)]
  if (down === null || hold === null || up === null || Math.abs(down + hold + up - 100) > 1) return null
  return { up, hold, down }
}

function labels(v: unknown): OutcomeLabels | null {
  if (!isObj(v)) return null
  const [down, hold, up] = [str(v.down, 30), str(v.hold, 30), str(v.up, 30)]
  return down && hold && up ? { up, hold, down } : null
}

function score(v: unknown): BaselineScore | null {
  if (!isObj(v)) return null
  const [n, from, to] = [int(v.n, 1, 1e7), date(v.from), date(v.to)]
  const [rps, rpsNoChange, rpsUniform] = [num(v.rps, 0, 1), num(v.rpsNoChange, 0, 1), num(v.rpsUniform, 0, 1)]
  if (n === null || !from || !to || rps === null || rpsNoChange === null || rpsUniform === null) return null
  return {
    n, from, to, rps, rpsNoChange, rpsUniform,
    nIndependent: num(v.nIndependent, 0, 1e7),
    brier: num(v.brier, 0, 2), brierNoChange: num(v.brierNoChange, 0, 2), brierUniform: num(v.brierUniform, 0, 2),
    skillVsNoChange: num(v.skillVsNoChange, -1e3, 1), skillVsUniform: num(v.skillVsUniform, -1e3, 1),
    beatsNoChange: rps < rpsNoChange,
    beatsUniform: rps < rpsUniform,
    outcomeShare: share(v.outcomeShare),
  }
}

function detail(kind: 'policy' | 'price'): (v: unknown) => BaselineDetail | null {
  return (v) => {
    if (!isObj(v)) return null
    const [days, n] = [int(v.days, 1, 4000), int(v.n, 1, 1e7)]
    if (days === null || n === null) return null
    if (kind === 'policy') {
      const state = str(v.state, 60)
      return state ? { kind, days, n, nState: int(v.nState, 0, 1e7), state, share: share(v.share), changes: int(v.changes, 0, 1e5), turns: int(v.turns, 0, 1e5) } : null
    }
    const changeUnit = oneOf(v.changeUnit, ['%', 'bp'] as const)
    const [p10, median, p90] = [num(v.p10), num(v.median), num(v.p90)]
    if (!changeUnit || p10 === null || median === null || p90 === null || p10 > median || median > p90) return null
    return { kind, days, n, changeUnit, p10, median, p90, nIndependent: num(v.nIndependent, 0, 1e7), levelP10: num(v.levelP10), levelMedian: num(v.levelMedian), levelP90: num(v.levelP90) }
  }
}

function afterScore(v: unknown): AfterScore | null {
  if (!isObj(v)) return null
  const [n, from, to] = [int(v.n, 1, 1e7), date(v.from), date(v.to)]
  const [rps, rpsNoChange, rpsUniform] = [num(v.rps, 0, 1), num(v.rpsNoChange, 0, 1), num(v.rpsUniform, 0, 1)]
  return n === null || !from || !to || rps === null || rpsNoChange === null || rpsUniform === null ? null : { n, from, to, rps, rpsNoChange, rpsUniform }
}

function selection(v: unknown): BaselineSelection | null {
  if (!isObj(v)) return null
  const selectedOn = date(v.selectedOn)
  return selectedOn ? { selectedOn, note: str(v.note, 400) ?? '', scoreAfter: byHorizon(v.scoreAfter, afterScore) } : null
}

function baselineTarget(v: unknown): BaselineTarget | null {
  if (!isObj(v) || v.isBaseline !== true) return null
  const id = oneOf(v.id, BASELINE_IDS)
  const kind = oneOf(v.kind, ['policy', 'price'] as const)
  const [name, current, currentValue, per, source] = [str(v.name, 40), str(v.current, 30), num(v.currentValue), period(v.period), str(v.source, 60)]
  const full = labels(v.labels)
  const signal = oneOf(v.signal, ['stable', 'watch', 'warning'] as const)
  if (!id || !kind || !name || !current || currentValue === null || !per || !source || !full || !signal) return null
  const horizons = byHorizon(v.horizons, probs)
  if (HORIZON_KEYS.every((h) => horizons[h] === null)) return null
  const wc = isObj(v.weeklyChange) ? v.weeklyChange : null
  const wcLabel = wc ? str(wc.label, 30) : null
  return {
    id, kind, name, current, currentValue, source, signal, horizons,
    period: per,
    indicator: str(v.indicator, 60) ?? '',
    core: v.core === true,
    modelCovered: v.modelCovered === true,
    version: str(v.version, 80) ?? '',
    unit: str(v.unit, 20) ?? '',
    currentNote: str(v.currentNote, 80) ?? '',
    labels: full,
    shortLabels: labels(v.shortLabels) ?? full,
    detail: byHorizon(v.detail, detail(kind)),
    score: byHorizon(v.score, score),
    verdict: str(v.verdict, 400) ?? '',
    weeklyChange: wc && wcLabel ? { label: wcLabel, horizon: oneOf(wc.horizon, HORIZON_KEYS), deltaPp: num(wc.deltaPp, -100, 100) } : null,
    signalRule: str(v.signalRule, 200) ?? '',
    headline: str(v.headline, 400) ?? '',
    headlineHorizon: oneOf(v.headlineHorizon, HORIZON_KEYS),
    outcomeRule: str(v.outcomeRule, 400) ?? '',
    selection: selection(v.selection),
  }
}

export function parseTargets(v: unknown): RealTargets | null {
  if (!isObj(v) || v.isBaseline !== true) return null
  const asOf = date(v.asOf)
  if (!asOf) return null
  const targets: BaselineTarget[] = []
  for (const t of list(v.targets, 12)) {
    const parsed = baselineTarget(t)
    if (parsed && !targets.some((x) => x.id === parsed.id)) targets.push(parsed)
  }
  if (targets.length === 0) return null
  return {
    asOf,
    targets,
    horizonDays: byHorizon(v.horizonDays, (x) => int(x, 1, 4000)),
    method: str(v.method, 500) ?? '',
    scoreMethod: str(v.scoreMethod, 500) ?? '',
    caveats: texts(v.caveats, 8, 300),
  }
}

// ── 전파 경로(transmission)
export type StageKey = 'policy' | 'market' | 'lending' | 'credit' | 'housing' | 'consumption'
export const STAGE_ORDER: readonly StageKey[] = ['policy', 'market', 'lending', 'credit', 'housing', 'consumption']
export type DecisionLabel = 'hike' | 'hold' | 'cut'
const DECISION_LABELS: readonly DecisionLabel[] = ['hike', 'hold', 'cut']
const MOVES: readonly Move[] = ['up', 'down', 'flat']

export interface ChainValue {
  value: number
  period: string
}

export interface ChainIndicator {
  id: string
  name: string
  /** bp: 금리 변화(0.01%p), pct: 변화율, diff: 지수 포인트 차이 */
  mode: 'bp' | 'pct' | 'diff'
  /** change 의 단위 */
  unit: 'bp' | '%' | 'p'
  cycle: string
  source: string
  before: ChainValue | null
  latest: ChainValue | null
  change: number | null
  move: Move | null
  /** ok: 변경 전후 값이 모두 있다. no_data_after: 변경 뒤 발표값이 아직 없다. no_before: 변경 전 값이 없다 */
  status: 'ok' | 'no_data_after' | 'no_before'
}

export interface ChainStage {
  key: StageKey
  label: string
  indicators: ChainIndicator[]
}

export interface ChainWindow {
  since: string
  stages: ChainStage[]
  /** 변경 전후 값이 모두 있는 지표 수 / 전체 지표 수 */
  ok: number
  total: number
}

export interface RealTransmission {
  asOf: string
  lastChange: { date: string; label: 'hike' | 'cut'; bp: number; from: number; to: number }
  cycle: { start: string; label: 'hike' | 'cut'; changes: number; totalBp: number; from: number; to: number } | null
  decisions: { date: string; label: DecisionLabel }[]
  sinceLastChange: ChainWindow
  sinceCycleStart: ChainWindow | null
  rule: string
  note: string
}

function chainValue(v: unknown): ChainValue | null {
  if (!isObj(v)) return null
  const [value, per] = [num(v.value), period(v.period)]
  return value === null || per === null ? null : { value, period: per }
}

const MODE_UNIT = { bp: 'bp', pct: '%', diff: 'p' } as const

function chainIndicator(v: unknown): ChainIndicator | null {
  if (!isObj(v)) return null
  const [id, name] = [str(v.id, 60), str(v.name, 60)]
  const mode = oneOf(v.mode, ['bp', 'pct', 'diff'] as const)
  if (!id || !name || !mode) return null
  const [before, latest, change] = [chainValue(v.before), chainValue(v.latest), num(v.change)]
  // 전후 값과 변화가 모두 있을 때만 ok 로 본다. 서버가 ok 라고 해도 값이 비면 받지 않는다
  const ok = before !== null && latest !== null && change !== null
  return {
    id, name, mode, before,
    unit: MODE_UNIT[mode],
    cycle: str(v.cycle, 4) ?? '',
    source: str(v.source, 60) ?? '',
    latest: ok ? latest : null,
    change: ok ? change : null,
    // 방향은 서버 값이 아니라 변화의 부호로 정한다(화살표와 숫자가 어긋나지 않게)
    move: ok ? (change > 0 ? 'up' : change < 0 ? 'down' : 'flat') : null,
    status: ok ? 'ok' : before === null ? 'no_before' : 'no_data_after',
  }
}

function chainWindow(v: unknown): ChainWindow | null {
  if (!isObj(v)) return null
  const since = date(v.since)
  if (!since) return null
  const found = new Map<StageKey, ChainStage>()
  for (const s of list(v.stages, 12)) {
    if (!isObj(s)) continue
    const key = oneOf(s.key, STAGE_ORDER)
    const label = str(s.label, 30)
    const indicators = list(s.indicators, 12).map(chainIndicator).filter((i): i is ChainIndicator => i !== null)
    if (key && label && indicators.length > 0 && !found.has(key)) found.set(key, { key, label, indicators })
  }
  // 단계 순서는 서버 순서가 아니라 정해 둔 전파 순서를 따른다
  const stages = STAGE_ORDER.map((k) => found.get(k)).filter((s): s is ChainStage => s !== undefined)
  if (stages.length === 0) return null
  const all = stages.flatMap((s) => s.indicators)
  return { since, stages, ok: all.filter((i) => i.status === 'ok').length, total: all.length }
}

export function parseTransmission(v: unknown): RealTransmission | null {
  if (!isObj(v) || !isObj(v.lastChange)) return null
  const asOf = date(v.asOf)
  const lc = v.lastChange
  const [lcDate, lcLabel, lcBp, lcFrom, lcTo] = [date(lc.date), oneOf(lc.label, ['hike', 'cut'] as const), int(lc.bp, -500, 500), num(lc.from, -5, 50), num(lc.to, -5, 50)]
  if (!asOf || !lcDate || !lcLabel || lcBp === null || lcFrom === null || lcTo === null) return null
  // 방향과 변동폭이 어긋나면 버린다
  if (lcBp === 0 || (lcLabel === 'hike') !== lcBp > 0) return null
  const sinceLastChange = chainWindow(v.sinceLastChange)
  if (!sinceLastChange) return null
  let cycle: RealTransmission['cycle'] = null
  if (isObj(v.cycle)) {
    const c = v.cycle
    const [start, label, changes, totalBp, from, to] = [date(c.start), oneOf(c.label, ['hike', 'cut'] as const), int(c.changes, 1, 100), int(c.totalBp, -2000, 2000), num(c.from, -5, 50), num(c.to, -5, 50)]
    if (start && label && changes !== null && totalBp !== null && totalBp !== 0 && (label === 'hike') === totalBp > 0 && from !== null && to !== null) {
      cycle = { start, label, changes, totalBp, from, to }
    }
  }
  const decisions: RealTransmission['decisions'] = []
  for (const d of list(v.decisions, 40)) {
    if (!isObj(d)) continue
    const [dDate, dLabel] = [date(d.date), oneOf(d.label, DECISION_LABELS)]
    if (dDate && dLabel) decisions.push({ date: dDate, label: dLabel })
  }
  return {
    asOf,
    lastChange: { date: lcDate, label: lcLabel, bp: lcBp, from: lcFrom, to: lcTo },
    cycle,
    decisions,
    sinceLastChange,
    sinceCycleStart: cycle ? chainWindow(v.sinceCycleStart) : null,
    rule: str(v.rule, 500) ?? '',
    note: str(v.note, 500) ?? '',
  }
}

// ── 시나리오(가정 경로, 과거 자산 반응)
export const SCENARIO_KEYS: readonly ScenarioId[] = ['BASE', 'HAWKISH', 'DOVISH', 'CRISIS']

export interface RealScenario {
  id: ScenarioId
  name: string
  ko: string
  /** 기준금리 가정 경로(%). 0 = 지금, 12 = 12개월 뒤 */
  ratePath: number[]
  /** 달마다의 변화(bp). 경로에서 직접 계산한다 */
  stepsBp: number[]
  /** 이 시나리오의 첫 결정 종류. 과거 사례와 견줄 수 없는 시나리오는 null */
  decision: DecisionLabel | null
  assumption: string
}

export interface ImpactStat {
  decision: DecisionLabel
  n: number
  median: number
  /** 올랐던 사례의 비율(%) */
  upShare: number
  move: Move
}

export interface RealAssetImpact {
  id: string
  name: string
  mode: 'pct' | 'bp'
  unit: '%' | 'bp'
  from: string
  /** 시세의 출처 기관. 서버가 주지 않으면 빈 문자열 */
  source: string
  impacts: Record<ScenarioId, ImpactStat | null>
}

/** 금융 불안 확률을 고르는 규칙값(조건 충족 0개·1개·2개 이상) */
export interface CrisisRule {
  none: number
  one: number
  multi: number
}

export interface RealScenarios {
  asOf: string
  currentRate: ValuePoint
  scenarios: RealScenario[]
  assetImpacts: RealAssetImpact[]
  impactDays: number | null
  impactRule: { flatBandPct: number | null; flatBandBp: number | null; minN: number | null }
  /** 시나리오 확률의 계산에 쓰는 금융 불안 규칙값. 서버가 주지 않으면 null(문장에서 숫자를 뺀다) */
  crisisRule: CrisisRule | null
  note: string
}

function realScenario(v: unknown, id: ScenarioId, start: number): RealScenario | null {
  if (!isObj(v) || v.isAssumption !== true || !Array.isArray(v.ratePath) || v.ratePath.length !== 13) return null
  const path = v.ratePath.map((p) => num(p, -5, 50))
  if (path.some((p) => p === null)) return null
  const ratePath = path as number[]
  // 경로는 실제 현재 금리에서 출발해야 한다
  if (Math.abs(ratePath[0] - start) > 1e-9) return null
  const [name, ko] = [str(v.name, 30), str(v.ko, 30)]
  if (!name || !ko) return null
  return {
    id, name, ko, ratePath,
    stepsBp: ratePath.slice(1).map((p, i) => Math.round((p - ratePath[i]) * 100)),
    decision: oneOf(v.decision, DECISION_LABELS),
    assumption: str(v.assumption, 200) ?? '',
  }
}

function impactStat(v: unknown): ImpactStat | null {
  if (!isObj(v)) return null
  const decision = oneOf(v.decision, DECISION_LABELS)
  const move = oneOf(v.move, MOVES)
  const [n, median, upShare] = [int(v.n, 1, 1e5), num(v.median, -1e4, 1e4), num(v.upShare, 0, 100)]
  if (!decision || !move || n === null || median === null || upShare === null) return null
  // 방향과 중앙값의 부호가 어긋나면 버린다(중앙값이 작아 flat 인 경우는 부호와 무관하다)
  if ((move === 'up' && median <= 0) || (move === 'down' && median >= 0)) return null
  return { decision, move, n, median, upShare }
}

function crisisRule(v: unknown): CrisisRule | null {
  const c = isObj(v) && isObj(v.crisisByCount) ? v.crisisByCount : null
  if (!c) return null
  const [none, one, multi] = [num(c.none, 0, 1), num(c.one, 0, 1), num(c.multi, 0, 1)]
  return none === null || one === null || multi === null ? null : { none, one, multi }
}

/**
 * 시나리오 확률이 어떻게 나온 값인지(시나리오·대시보드·시뮬레이션·질의응답이 같은 문장을 쓴다).
 * 모형이 내는 값은 다음 회의 결정 확률뿐이고, 금융 불안 확률은 규칙값이다. 3개월 확률이 아니다.
 */
export function scenarioProbText(rule: CrisisRule | null, ko: boolean): string {
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const nums = rule ? (ko ? `(0개 ${pct(rule.none)}, 1개 ${pct(rule.one)}, 2개 이상 ${pct(rule.multi)})` : ` (0 met: ${pct(rule.none)}, 1: ${pct(rule.one)}, 2 or more: ${pct(rule.multi)})`) : ''
  return ko
    ? `시나리오 확률 = 다음 회의 결정 방향(동결·인상·인하)의 모형 확률 × (1 − 금융 불안 확률). 금융 불안 확률은 모형이 추정한 값이 아니라 조건 충족 개수로 정한 규칙값입니다${nums}. 3개월 확률이 아닙니다.`
    : `Scenario probability = the model's next-meeting probability for that decision (hold, hike or cut) × (1 − financial-stress probability). The financial-stress probability is not a model estimate but a rule value set by the number of conditions met${nums}. These are not 3-month probabilities.`
}

export function parseScenarios(v: unknown): RealScenarios | null {
  if (!isObj(v)) return null
  const asOf = date(v.asOf)
  const currentRate = valuePoint(v.currentRate)
  if (!asOf || !currentRate) return null
  const raw = list(v.scenarios, 8)
  const scenarios: RealScenario[] = []
  for (const id of SCENARIO_KEYS) {
    const s = realScenario(raw.find((x) => isObj(x) && x.id === id), id, currentRate.value)
    if (!s) return null // 네 시나리오가 모두 온전해야 한다(확률과 짝을 맞춘다)
    scenarios.push(s)
  }
  const assetImpacts: RealAssetImpact[] = []
  for (const a of list(v.assetImpacts, 12)) {
    if (!isObj(a) || !isObj(a.impacts)) continue
    const [id, name] = [str(a.id, 40), str(a.name, 40)]
    const mode = oneOf(a.mode, ['pct', 'bp'] as const)
    if (!id || !name || !mode) continue
    const im = a.impacts
    const impacts = { BASE: impactStat(im.BASE), HAWKISH: impactStat(im.HAWKISH), DOVISH: impactStat(im.DOVISH), CRISIS: impactStat(im.CRISIS) }
    if (SCENARIO_KEYS.some((k) => impacts[k] !== null)) assetImpacts.push({ id, name, mode, impacts, unit: mode === 'bp' ? 'bp' : '%', from: str(a.from, 10) ?? '', source: str(a.source, 60) ?? '' })
  }
  const rule = isObj(v.impactRule) ? v.impactRule : {}
  return {
    asOf, currentRate, scenarios, assetImpacts,
    impactDays: int(v.impactDays, 1, 400),
    impactRule: { flatBandPct: num(rule.flatBandPct, 0, 100), flatBandBp: num(rule.flatBandBp, 0, 1000), minN: int(rule.minN, 1, 1000) },
    crisisRule: crisisRule(v.probMethod),
    note: str(v.note, 500) ?? '',
  }
}

/** 시나리오 목록의 금리 경로를 정의된 가정 경로로 바꾼다. 확률·이름·색은 그대로 둔다 */
export function withRealPaths<T extends { id: string; ratePath: number[] }>(scenarios: readonly T[], real: RealScenarios): T[] {
  return scenarios.map((s) => {
    const r = real.scenarios.find((x) => x.id === s.id)
    return r ? { ...s, ratePath: r.ratePath } : s
  })
}

// ── 자기개선 현황(learning)
export type ModelStatus = 'seed' | 'promoted' | 'rollback'
export type LearnAction = 'promote' | 'hold' | 'rollback'

export interface LearnDecision {
  date: string
  action: LearnAction
  reason: string
  candidate: string | null
  /** 모형마다 키가 다르다. 숫자 값만 남긴다 */
  metrics: Record<string, number>
}

export interface LearnModel {
  key: string
  name: string
  version: string
  status: ModelStatus
  since: string | null
  /** 건수는 서버가 주지 않았거나 형식이 틀리면 null 이다(0 으로 바꾸지 않는다). 아래 건수 필드도 같다 */
  versions: number | null
  promotions: number | null
  rollbacks: number | null
  lastDecision: LearnDecision | null
}

/** 실시간 채점(기록해 둔 예측을 실제 결과로 채점) 요약. 0건이면 점수는 null, 건수를 받지 못했으면 n 이 null */
export interface LiveScore {
  n: number | null
  rps: number | null
  rpsNoChange: number | null
  rpsUniform: number | null
}

export interface LearnTrendPoint {
  date: string
  recorded: number | null
  scored: number | null
  totalScored: number | null
  liveRps: number | null
  liveRpsNoChange: number | null
  bokLiveRps: number | null
  bokWalkForwardRps: number | null
  baselineWalkForwardRps: number | null
}

export interface RealLearning {
  asOf: string
  cycles: number
  firstCycle: string | null
  models: LearnModel[]
  lastCycle: { date: string; recorded: number | null; scored: number | null; waiting: number | null; bokPending: number | null; promoted: string[]; rolledBack: string[]; errors: string[] } | null
  scored: { n: number | null; bok: LiveScore; baseline: LiveScore; byTarget: (LiveScore & { name: string })[] }
  trend: LearnTrendPoint[]
  lastPromotion: { model: string; name: string; date: string; version: string; reason: string } | null
  nextScoring: { baselineDue: string | null; open: number | null; bokMeeting: string | null; note: string } | null
  rule: Record<string, number>
  limits: string[]
  note: string
}

/** 건수. 없거나 형식이 틀리면 null(0 으로 바꾸면 "0건"이라는 사실처럼 보인다) */
const count = (v: unknown): number | null => int(v, 0, 1e7)
const rpsOf = (v: unknown): number | null => num(v, 0, 1)

function liveScore(v: unknown): LiveScore {
  const o = isObj(v) ? v : {}
  const n = count(o.n)
  // 0건이면 점수가 있을 수 없다. 건수를 받지 못했으면(null) 점수는 받은 대로 둔다
  return n === 0 ? { n: 0, rps: null, rpsNoChange: null, rpsUniform: null } : { n, rps: rpsOf(o.rps), rpsNoChange: rpsOf(o.rpsNoChange), rpsUniform: rpsOf(o.rpsUniform) }
}

function numbers(v: unknown, max: number): Record<string, number> {
  const out: Record<string, number> = {}
  if (!isObj(v)) return out
  for (const k of Object.keys(v).slice(0, max)) {
    const n = num(v[k])
    if (n !== null && /^[A-Za-z][A-Za-z0-9]{0,40}$/.test(k)) out[k] = n
  }
  return out
}

function learnModel(v: unknown): LearnModel | null {
  if (!isObj(v)) return null
  const [key, name, version] = [str(v.key, 60), str(v.name, 60), str(v.version, 80)]
  const status = oneOf(v.status, ['seed', 'promoted', 'rollback'] as const)
  if (!key || !name || !version || !status) return null
  let lastDecision: LearnDecision | null = null
  if (isObj(v.lastDecision)) {
    const d = v.lastDecision
    const [dDate, action, reason] = [date(d.date), oneOf(d.action, ['promote', 'hold', 'rollback'] as const), str(d.reason, 400)]
    if (dDate && action && reason) lastDecision = { date: dDate, action, reason, candidate: str(d.candidate, 80), metrics: numbers(d.metrics, 40) }
  }
  return { key, name, version, status, lastDecision, since: date(v.since), versions: count(v.versions), promotions: count(v.promotions), rollbacks: count(v.rollbacks) }
}

export function parseLearning(v: unknown): RealLearning | null {
  if (!isObj(v)) return null
  const asOf = date(v.asOf)
  const cycles = int(v.cycles, 1, 1e6)
  const models: LearnModel[] = []
  for (const m of list(v.models, 20)) {
    const parsed = learnModel(m)
    if (parsed && !models.some((x) => x.key === parsed.key)) models.push(parsed)
  }
  if (!asOf || cycles === null || models.length === 0) return null

  let lastCycle: RealLearning['lastCycle'] = null
  if (isObj(v.lastCycle)) {
    const c = v.lastCycle
    const cDate = date(c.date)
    if (cDate) {
      lastCycle = {
        date: cDate, recorded: count(c.recorded), scored: count(c.scored), waiting: count(c.waiting), bokPending: count(c.bokPending),
        promoted: texts(c.promoted, 20, 80), rolledBack: texts(c.rolledBack, 20, 80), errors: texts(c.errors, 10, 160),
      }
    }
  }
  const sc = isObj(v.scored) ? v.scored : {}
  const byTarget: RealLearning['scored']['byTarget'] = []
  if (isObj(sc.byTarget)) {
    for (const name of Object.keys(sc.byTarget).slice(0, 20)) {
      const s = liveScore(sc.byTarget[name])
      if (s.n !== null && s.n > 0 && /^[A-Za-z0-9_:.-]{1,40}$/.test(name)) byTarget.push({ name, ...s })
    }
  }
  const trend: LearnTrendPoint[] = []
  for (const t of list(v.trend, 60)) {
    if (!isObj(t)) continue
    const tDate = date(t.date)
    if (!tDate) continue
    trend.push({
      date: tDate, recorded: count(t.recorded), scored: count(t.scored), totalScored: count(t.totalScored),
      liveRps: rpsOf(t.liveRps), liveRpsNoChange: rpsOf(t.liveRpsNoChange), bokLiveRps: rpsOf(t.bokLiveRps),
      bokWalkForwardRps: rpsOf(t.bokWalkForwardRps), baselineWalkForwardRps: rpsOf(t.baselineWalkForwardRps),
    })
  }
  let lastPromotion: RealLearning['lastPromotion'] = null
  if (isObj(v.lastPromotion)) {
    const p = v.lastPromotion
    const [model, name, pDate, version] = [str(p.model, 60), str(p.name, 60), date(p.date), str(p.version, 80)]
    if (model && name && pDate && version) lastPromotion = { model, name, version, date: pDate, reason: str(p.reason, 400) ?? '' }
  }
  const ns = isObj(v.nextScoring) ? v.nextScoring : null
  return {
    asOf, cycles, models, lastCycle, trend, lastPromotion,
    firstCycle: date(v.firstCycle),
    scored: { n: count(sc.n), bok: liveScore(sc.bok), baseline: liveScore(sc.baseline), byTarget },
    nextScoring: ns ? { baselineDue: date(ns.baselineDue), open: int(ns.open, 0, 1e7), bokMeeting: date(ns.bokMeeting), note: str(ns.note, 400) ?? '' } : null,
    rule: numbers(v.rule, 20),
    limits: texts(v.limits, 10, 300),
    note: str(v.note, 500) ?? '',
  }
}

// ── 묶음
export interface RealMore {
  targets: RealTargets | null
  transmission: RealTransmission | null
  scenarios: RealScenarios | null
  learning: RealLearning | null
}

export const EMPTY_MORE: RealMore = { targets: null, transmission: null, scenarios: null, learning: null }

/** 서버 응답의 `real` 원본에서 새 블록 4개를 검사해 꺼낸다 */
export function parseRealMore(real: unknown): RealMore {
  if (!isObj(real)) return EMPTY_MORE
  return { targets: parseTargets(real.targets), transmission: parseTransmission(real.transmission), scenarios: parseScenarios(real.scenarios), learning: parseLearning(real.learning) }
}

/** 이미 검사를 거친 real 묶음(LiveReal, parseReal 의 결과)에서 이 파일의 블록 4개만 꺼낸다. 묶음이 없으면 전부 null */
export function moreOf(real: LiveReal | null): RealMore {
  if (!real) return EMPTY_MORE
  return { targets: real.targets, transmission: real.transmission, scenarios: real.scenarios, learning: real.learning }
}

/** 대출 금리 기본값으로 쓸 실제 통계: 가계 지표의 주택담보대출 금리(신규), 없으면 전파 경로의 같은 지표 */
export function realLoanRate(real: LiveReal | null, transmission: RealTransmission | null): (ValuePoint & { name: string }) | null {
  const hh = real?.household?.indicators.find((i) => i.key === 'mortgageRate' && i.unit === '%')
  if (hh && hh.value > 0 && hh.value < 30) return { name: hh.name, value: hh.value, unit: '%', period: hh.period, source: hh.source }
  for (const w of [transmission?.sinceCycleStart, transmission?.sinceLastChange]) {
    const ind = w?.stages.find((s) => s.key === 'lending')?.indicators.find((i) => i.id === 'KR_LOAN_RATE_MORTGAGE' && i.mode === 'bp')
    const v = ind?.latest ?? ind?.before
    if (ind && v && v.value > 0 && v.value < 30) return { name: ind.name, value: v.value, unit: '%', period: v.period, source: ind.source }
  }
  return null
}
