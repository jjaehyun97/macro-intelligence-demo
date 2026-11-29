/**
 * 실데이터 묶음의 `real.sectors`: 직업군·산업별 발표 통계(사실 카드)와 기준금리 ±0.25%p 단순 계산.
 *
 * 서버가 수집 통계로 만든 값이다(macro/sectors.py). 서버 값도 신뢰하지 않는다. 형식·범위를 검사하고,
 * 기준 시점이나 출처가 없는 값과 공식·입력이 없는 계산은 싣지 않는다(이름만 따로 남긴다).
 * 묶음 전체를 쓸 수 없으면 null 을 돌려주고, 그때 직업군 탭은 예시 화면으로 남는다.
 */
import type { Point } from './liveReal'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e18 ? v : null)
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null => (allowed.includes(v as T) ? (v as T) : null)
const PERIOD = /^\d{4}(?:-\d{2}(?:-\d{2})?|Q[1-4])?$/
const period = (v: unknown): string | null => (typeof v === 'string' && PERIOD.test(v) ? v : null)
/** 지표 ID·계산 ID. 화면에서 key 와 data 속성으로 쓰므로 글자 종류를 제한한다 */
const ID = /^[A-Za-z0-9_.:-]{1,80}$/
const ident = (v: unknown): string | null => (typeof v === 'string' && ID.test(v) ? v : null)

// ── 타입
export type SectorScenarioId = 'cut25' | 'hold' | 'hike25'
/** 화면과 계산의 순서: 인하, 동결, 인상 */
export const SECTOR_SCENARIOS: readonly SectorScenarioId[] = ['cut25', 'hold', 'hike25']

export interface SectorScenario {
  id: SectorScenarioId
  label: string
  /** 기준금리 변화폭(%p). 인하는 음수, 동결은 0 */
  deltaPp: number
}

export type FactKind = 'level' | 'ratio'
const FACT_KINDS: readonly FactKind[] = ['level', 'ratio']
/** pct: 수준 값의 변화율(%), pp: 비율 값의 차이(%p) */
export type ChangeKind = 'pct' | 'pp'
const CHANGE_KINDS: readonly ChangeKind[] = ['pct', 'pp']

export interface SectorChange {
  kind: ChangeKind
  value: number
  /** 견준 과거 시점 */
  from: string
}

/** 발표 통계 한 줄. 값·기준 시점·출처(원통계 또는 수집처)가 모두 있는 것만 남는다 */
export interface SectorFact {
  id: string
  label: string
  /** 원통계 이름과 작성 기관 */
  stat: string
  kind: FactKind
  value: number
  unit: string
  period: string
  /** 수집처(기관 이름) */
  source: string
  change: SectorChange | null
  /** 발표값이 아니라 발표값끼리 계산한 값이면 그 식 */
  formula: string | null
}

export interface SectorInput {
  id: string
  label: string
  value: number
  unit: string
  period: string
  source: string
}

export type CalcMode = 'delta' | 'level'
const CALC_MODES: readonly CalcMode[] = ['delta', 'level']

/** 공식을 밝힌 단순 계산. delta 는 지금 대비 변화분(동결은 0), level 은 그 가정에서의 값 */
export interface SectorCalc {
  id: string
  label: string
  unit: string
  mode: CalcMode
  formula: string
  inputs: SectorInput[]
  byScenario: Record<SectorScenarioId, number | null>
}

export interface SectorGroup {
  id: string
  name: string
  /** 대응시킨 통계 분류(산업분류, 종사상지위) */
  classes: string[]
  /** 직업군과 통계 분류를 그렇게 대응시킨 근거와 빠진 부분 */
  basis: string
  /** 대표로 보여 줄 계산의 id. calcs 안에 있을 때만 값이 있다 */
  headline: string | null
  facts: SectorFact[]
  calcs: SectorCalc[]
  /** 값·기준 시점·출처가 빠져 싣지 않은 통계의 이름 */
  missingFacts: string[]
  /** 입력이 없거나 형식이 맞지 않아 싣지 않은 계산의 이름 */
  skippedCalcs: string[]
}

export interface RealSectors {
  asOf: string
  baseRate: Point | null
  /** 항상 인하·동결·인상 세 개, 이 순서 */
  scenarios: SectorScenario[]
  /** 계산에 깔린 가정(서버 문장) */
  assumption: string
  note: string
  groups: SectorGroup[]
  /** 비교 기준(전산업·전체 가구) */
  baseline: SectorGroup | null
}

// ── 파서
function baseRate(v: unknown): Point | null {
  if (!isObj(v)) return null
  const value = num(v.value)
  const p = period(v.period)
  if (value === null || p === null || value < -5 || value > 100) return null
  return { value, period: p, unit: str(v.unit, 20) ?? '%', source: str(v.source, 60) ?? '' }
}

function scenarios(v: unknown): SectorScenario[] | null {
  const rows = list(v, 6)
  const out: SectorScenario[] = []
  for (const id of SECTOR_SCENARIOS) {
    const s = rows.find((x) => isObj(x) && x.id === id)
    const deltaPp = isObj(s) ? num(s.deltaPp) : null
    if (!isObj(s) || deltaPp === null) return null
    out.push({ id, label: str(s.label, 60) ?? '', deltaPp })
  }
  const [cut, hold, hike] = out
  return cut.deltaPp < 0 && cut.deltaPp >= -5 && hold.deltaPp === 0 && hike.deltaPp > 0 && hike.deltaPp <= 5 ? out : null
}

function change(v: unknown, kind: FactKind): SectorChange | null {
  if (!isObj(v)) return null
  const k = oneOf(v.kind, CHANGE_KINDS)
  const value = num(v.value)
  const from = period(v.from)
  // 수준 값은 변화율(%), 비율 값은 차이(%p)여야 한다. 어긋나면 변화를 싣지 않는다
  return k === (kind === 'level' ? 'pct' : 'pp') && value !== null && from !== null ? { kind: k, value, from } : null
}

function facts(v: unknown): { facts: SectorFact[]; missing: string[] } {
  const out: SectorFact[] = []
  const missing: string[] = []
  const seen = new Set<string>()
  for (const f of list(v, 60)) {
    if (!isObj(f)) continue
    const id = ident(f.id)
    const label = str(f.label, 80)
    const kind = oneOf(f.kind, FACT_KINDS)
    if (!id || !label || !kind || seen.has(id)) continue
    seen.add(id)
    const value = num(f.value)
    const per = period(f.period)
    const stat = str(f.stat, 100) ?? ''
    const source = str(f.source, 60) ?? ''
    if (value === null || per === null || (!stat && !source)) {
      missing.push(label)
      continue
    }
    out.push({ id, label, stat, kind, value, unit: str(f.unit, 20) ?? '', period: per, source, change: change(f.change, kind), formula: str(f.formula, 200) })
  }
  return { facts: out, missing }
}

function input(v: unknown): SectorInput | null {
  if (!isObj(v)) return null
  const id = ident(v.id)
  const label = str(v.label, 80)
  const value = num(v.value)
  const per = period(v.period)
  return id && label && value !== null && per ? { id, label, value, period: per, unit: str(v.unit, 20) ?? '', source: str(v.source, 60) ?? '' } : null
}

function calcs(v: unknown): { calcs: SectorCalc[]; skipped: string[] } {
  const out: SectorCalc[] = []
  const skipped: string[] = []
  const seen = new Set<string>()
  for (const c of list(v, 30)) {
    if (!isObj(c)) continue
    const id = ident(c.id)
    const label = str(c.label, 80)
    if (!id || !label || seen.has(id)) continue
    seen.add(id)
    const mode = oneOf(c.mode, CALC_MODES)
    const formula = str(c.formula, 200)
    const raw = list(c.inputs, 8)
    const inputs = raw.map(input).filter((x): x is SectorInput => x !== null)
    const by = isObj(c.byScenario) ? { cut25: num(c.byScenario.cut25), hold: num(c.byScenario.hold), hike25: num(c.byScenario.hike25) } : null
    const hasValue = by !== null && SECTOR_SCENARIOS.some((s) => by[s] !== null)
    // 공식이나 입력을 밝힐 수 없는 계산, '지금 대비 변화'인데 동결이 0이 아닌 계산은 싣지 않는다
    const holdOk = mode !== 'delta' || by === null || by.hold === null || by.hold === 0
    if (!mode || !formula || inputs.length === 0 || inputs.length !== raw.length || !by || !hasValue || !holdOk) {
      // 서버가 계산하지 않은 사유를 줬으면(예: 영업손실 업종) 이름 옆에 적는다
      const why = str(c.skipped, 120)
      skipped.push(why ? `${label} (${why})` : label)
      continue
    }
    out.push({ id, label, unit: str(c.unit, 20) ?? '', mode, formula, inputs, byScenario: by })
  }
  return { calcs: out, skipped }
}

function group(v: unknown): SectorGroup | null {
  if (!isObj(v)) return null
  const id = ident(v.id)
  const name = str(v.name, 60)
  if (!id || !name) return null
  const f = facts(v.facts)
  const c = calcs(v.calcs)
  if (f.facts.length + c.calcs.length === 0) return null
  return {
    id,
    name,
    classes: list(v.classes, 8).map((x) => str(x, 60)).filter((x): x is string => x !== null),
    basis: str(v.basis, 600) ?? '',
    headline: c.calcs.some((x) => x.id === v.headline) ? (v.headline as string) : null,
    facts: f.facts,
    calcs: c.calcs,
    missingFacts: f.missing,
    skippedCalcs: c.skipped,
  }
}

export function parseSectors(v: unknown): RealSectors | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const sc = scenarios(v.scenarios)
  if (!sc) return null
  const groups: SectorGroup[] = []
  const seen = new Set<string>()
  for (const g of list(v.groups, 20)) {
    const parsed = group(g)
    if (!parsed || seen.has(parsed.id)) continue
    seen.add(parsed.id)
    groups.push(parsed)
  }
  if (groups.length === 0) return null
  const baseline = group(v.baseline)
  return {
    asOf: v.asOf as string,
    baseRate: baseRate(v.baseRate),
    scenarios: sc,
    assumption: str(v.assumption, 600) ?? '',
    note: str(v.note, 600) ?? '',
    groups,
    baseline: baseline && !seen.has(baseline.id) ? baseline : null,
  }
}

// ── 화면이 쓰는 단순 계산
/** 다음 회의 결정 방향에 대한 모형 확률(%). 합은 100 */
export interface DecisionProbs {
  up: number
  hold: number
  down: number
}

/** 보는 기준: 세 가정 가운데 하나, 또는 확률 가중 */
export type SectorView = SectorScenarioId | 'expected'

const PROB_KEY: Record<SectorScenarioId, keyof DecisionProbs> = { cut25: 'down', hold: 'hold', hike25: 'up' }

export function scenarioProb(id: SectorScenarioId, probs: DecisionProbs): number {
  return probs[PROB_KEY[id]]
}

/**
 * 확률 가중 값 = Σ(확률 × 그 가정의 값) ÷ Σ확률.
 * 확률이 0보다 큰 가정의 값이 하나라도 없으면 계산하지 않는다.
 */
export function weighted(by: Record<SectorScenarioId, number | null>, probs: DecisionProbs): number | null {
  let total = 0
  let sum = 0
  for (const id of SECTOR_SCENARIOS) {
    const p = scenarioProb(id, probs)
    if (!(p >= 0)) return null
    if (p === 0) continue
    const value = by[id]
    if (value === null) return null
    total += p
    sum += p * value
  }
  return total > 0 ? sum / total : null
}

export function calcValue(calc: SectorCalc, view: SectorView, probs: DecisionProbs | null): number | null {
  if (view !== 'expected') return calc.byScenario[view]
  return probs ? weighted(calc.byScenario, probs) : null
}

export function headlineCalc(g: SectorGroup): SectorCalc | null {
  return g.calcs.find((c) => c.id === g.headline) ?? null
}

/** 계산 ID 의 점 앞부분이 공식의 종류다. 예: interestToSales.F → interestToSales */
export function calcFamily(id: string): string {
  const dot = id.indexOf('.')
  return dot > 0 ? id.slice(0, dot) : id
}

/** 합계 금액의 단위. 집단의 크기에 따라 달라지는 값이라 비교 기준과 견주지 않는다 */
const TOTAL_UNITS: readonly string[] = ['억원', '조원']

/**
 * 같은 공식·단위로 계산한 비교 기준(전산업·전체 가구) 값. 없으면 null.
 * 매출액 대비·소득 대비·가구당처럼 크기를 맞춘 값만 견준다(업종 합계 금액은 견주지 않는다).
 */
export function baselineCalc(calc: SectorCalc, baseline: SectorGroup | null): SectorCalc | null {
  if (!baseline || TOTAL_UNITS.includes(calc.unit)) return null
  const family = calcFamily(calc.id)
  return baseline.calcs.find((b) => b.id !== calc.id && calcFamily(b.id) === family && b.unit === calc.unit && b.mode === calc.mode && b.formula === calc.formula) ?? null
}

/** 처음 보여 줄 가정: 인상·인하 가운데 다음 회의 모형 확률이 높은 쪽. 확률이 없거나 같으면 인상 */
export function defaultView(probs: DecisionProbs | null): SectorScenarioId {
  return probs && probs.down > probs.up ? 'cut25' : 'hike25'
}

/** 그 가정에서의 기준금리(%). 현재 기준금리를 모르면 null */
export function impliedRate(sectors: RealSectors, id: SectorScenarioId): number | null {
  const s = sectors.scenarios.find((x) => x.id === id)
  if (!sectors.baseRate || !s) return null
  return Math.round((sectors.baseRate.value + s.deltaPp) * 1000) / 1000
}
