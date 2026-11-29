/**
 * 실데이터 묶음의 `real` 블록: 세계 현황, 자산시장, 가계, 경기 스트레스, 정책 진단.
 * 여기에 직업군·산업 통계(liveSectors.ts)와 기준선·전파 경로·가정 경로·학습 현황(liveTargets.ts)을 합쳐 한 묶음(LiveReal)으로 내보낸다.
 *
 * 서버가 수집 지표로 계산해 준 값이다(macro/realviews.py, macro/diagnosis.py).
 * 서버 값도 신뢰하지 않는다. 형식·범위를 검사하고, 부분이 잘못되면 그 부분만 null 로 둔다(그 탭은 예시로 남는다).
 */
import { safeUrl } from './liveExtras'
// 두 모듈은 이 파일에서 타입만 가져가므로(import type) 실행 시 순환 참조가 없다
import { parseSectors, type RealSectors } from './liveSectors'
import { EMPTY_MORE, parseRealMore, type RealMore } from './liveTargets'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e18 ? v : null)
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null => (allowed.includes(v as T) ? (v as T) : null)
const PERIOD = /^\d{4}(?:-\d{2}(?:-\d{2})?|Q[1-4])?$/
const period = (v: unknown): string | null => (typeof v === 'string' && PERIOD.test(v) ? v : null)
const series = (v: unknown, max: number): number[] => list(v, max).filter((x): x is number => num(x) !== null)

export interface Point {
  value: number
  unit: string
  period: string
  source: string
}

function point(v: unknown): Point | null {
  if (!isObj(v)) return null
  const value = num(v.value)
  const p = period(v.period)
  return value === null || p === null ? null : { value, period: p, unit: str(v.unit, 20) ?? '', source: str(v.source, 60) ?? '' }
}

// ── 세계 현황
export type Stance = 'tightening' | 'neutral' | 'easing'
const STANCES: readonly Stance[] = ['tightening', 'neutral', 'easing']

export interface PolicyRate extends Point {
  change12mBp: number | null
  stance: Stance | null
  lastChange: { period: string; bp: number } | null
}

export interface WorldCountry {
  code: string
  name: string
  policyRate: PolicyRate | null
  inflation: Point | null
  growth: Point | null
  unemployment: Point | null
  leadingIndex: Point | null
}

export interface RealWorld {
  asOf: string
  countries: WorldCountry[]
  stanceCount: Record<Stance, number>
  stanceRuleBp: number
  worldGrowth: Point | null
  note: string
}

function world(v: unknown): RealWorld | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const countries: WorldCountry[] = []
  for (const c of list(v.countries, 30)) {
    if (!isObj(c)) continue
    const code = str(c.code, 3)
    const name = str(c.name, 30)
    if (!code || !/^[A-Z]{2}$/.test(code) || !name) continue
    const base = point(c.policyRate)
    let policyRate: PolicyRate | null = null
    if (base && isObj(c.policyRate)) {
      const lc = c.policyRate.lastChange
      const lcPeriod = isObj(lc) ? period(lc.period) : null
      const lcBp = isObj(lc) ? num(lc.bp) : null
      policyRate = {
        ...base,
        change12mBp: num(c.policyRate.change12mBp),
        stance: oneOf(c.policyRate.stance, STANCES),
        lastChange: lcPeriod !== null && lcBp !== null ? { period: lcPeriod, bp: lcBp } : null,
      }
    }
    const row = { code, name, policyRate, inflation: point(c.inflation), growth: point(c.growth), unemployment: point(c.unemployment), leadingIndex: point(c.leadingIndex) }
    if (row.policyRate || row.inflation || row.growth || row.unemployment || row.leadingIndex) countries.push(row)
  }
  if (countries.length === 0) return null
  const count = (s: Stance) => countries.filter((c) => c.policyRate?.stance === s).length
  return {
    asOf: v.asOf as string,
    countries,
    stanceCount: { tightening: count('tightening'), neutral: count('neutral'), easing: count('easing') },
    stanceRuleBp: num(v.stanceRuleBp) ?? 25,
    worldGrowth: point(v.worldGrowth),
    note: str(v.note, 400) ?? '',
  }
}

// ── 자산시장
export type AssetCls = 'equity' | 'crypto' | 'commodity' | 'fx' | 'rate' | 'vol'
const CLASSES: readonly AssetCls[] = ['equity', 'crypto', 'commodity', 'fx', 'rate', 'vol']
export type ChangeMode = 'pct' | 'bp'
const MODES: readonly ChangeMode[] = ['pct', 'bp']
export type Span = 'w1' | 'm1' | 'm3' | 'y1'
export const SPANS: readonly Span[] = ['w1', 'm1', 'm3', 'y1']
export type DecisionKey = 'hike' | 'hold' | 'cut'
export const DECISIONS: readonly DecisionKey[] = ['hike', 'hold', 'cut']

export interface RealAsset extends Point {
  id: string
  name: string
  cls: AssetCls
  mode: ChangeMode
  change: Record<Span, number | null>
  series: number[]
}

export interface DecisionStat {
  n: number
  median: number
  upShare: number
  min: number
  max: number
}

export interface AfterDecisionAsset {
  id: string
  name: string
  mode: ChangeMode
  from: string
  byDecision: Record<DecisionKey, DecisionStat | null>
}

export interface RealMarkets {
  asOf: string
  assets: RealAsset[]
  afterDecision: { days: number; minN: number; assets: AfterDecisionAsset[]; note: string } | null
  note: string
}

function stat(v: unknown): DecisionStat | null {
  if (!isObj(v)) return null
  const [n, median, upShare, min, max] = [num(v.n), num(v.median), num(v.upShare), num(v.min), num(v.max)]
  if (n === null || median === null || upShare === null || min === null || max === null) return null
  return n >= 1 && upShare >= 0 && upShare <= 100 ? { n, median, upShare, min, max } : null
}

function markets(v: unknown): RealMarkets | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const assets: RealAsset[] = []
  for (const a of list(v.assets, 40)) {
    const base = point(a)
    if (!base || !isObj(a)) continue
    const id = str(a.id, 40)
    const name = str(a.name, 40)
    const cls = oneOf(a.cls, CLASSES)
    const mode = oneOf(a.mode, MODES)
    if (!id || !name || !cls || !mode) continue
    const ch = isObj(a.change) ? a.change : {}
    assets.push({ ...base, id, name, cls, mode, change: { w1: num(ch.w1), m1: num(ch.m1), m3: num(ch.m3), y1: num(ch.y1) }, series: series(a.series, 120) })
  }
  if (assets.length === 0) return null
  let afterDecision: RealMarkets['afterDecision'] = null
  if (isObj(v.afterDecision)) {
    const rows: AfterDecisionAsset[] = []
    for (const a of list(v.afterDecision.assets, 12)) {
      if (!isObj(a) || !isObj(a.byDecision)) continue
      const id = str(a.id, 40)
      const name = str(a.name, 40)
      const mode = oneOf(a.mode, MODES)
      const byDecision = { hike: stat(a.byDecision.hike), hold: stat(a.byDecision.hold), cut: stat(a.byDecision.cut) }
      if (id && name && mode && (byDecision.hike || byDecision.hold || byDecision.cut)) rows.push({ id, name, mode, from: str(a.from, 10) ?? '', byDecision })
    }
    const days = num(v.afterDecision.days)
    if (rows.length > 0 && days !== null && days > 0) {
      afterDecision = { days, minN: num(v.afterDecision.minN) ?? 3, assets: rows, note: str(v.afterDecision.note, 400) ?? '' }
    }
  }
  return { asOf: v.asOf as string, assets, afterDecision, note: str(v.note, 400) ?? '' }
}

// ── 가계
export type Level = 'stable' | 'watch' | 'warning'
const LEVELS: readonly Level[] = ['stable', 'watch', 'warning']

export interface HouseholdIndicator extends Point {
  key: string
  name: string
  change12m: number | null
  z: number | null
  level: Level
  series: number[]
}

export interface PatternCheck {
  text: string
  met: boolean
  value: number
  unit: string
  period: string
}

export interface RealPattern {
  id: string
  title: string
  who: string
  level: Level
  met: number
  total: number
  checks: PatternCheck[]
}

export interface RealHousehold {
  asOf: string
  indicators: HouseholdIndicator[]
  patterns: RealPattern[]
  watchZ: number
  warningZ: number
  note: string
}

function household(v: unknown): RealHousehold | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const indicators: HouseholdIndicator[] = []
  for (const i of list(v.indicators, 30)) {
    const base = point(i)
    if (!base || !isObj(i)) continue
    const key = str(i.key, 40)
    const name = str(i.name, 60)
    const level = oneOf(i.level, LEVELS)
    if (key && name && level) indicators.push({ ...base, key, name, level, change12m: num(i.change12m), z: num(i.z), series: series(i.series, 60) })
  }
  if (indicators.length === 0) return null
  const patterns: RealPattern[] = []
  for (const p of list(v.patterns, 10)) {
    if (!isObj(p)) continue
    const id = str(p.id, 40)
    const title = str(p.title, 60)
    const level = oneOf(p.level, LEVELS)
    const checks: PatternCheck[] = []
    for (const c of list(p.checks, 8)) {
      if (!isObj(c)) continue
      const text = str(c.text, 120)
      const value = num(c.value)
      const per = period(c.period)
      if (text && value !== null && per && typeof c.met === 'boolean') checks.push({ text, value, period: per, met: c.met, unit: str(c.unit, 10) ?? '' })
    }
    if (id && title && level && checks.length > 0) {
      patterns.push({ id, title, level, who: str(p.who, 80) ?? '', checks, met: checks.filter((c) => c.met).length, total: checks.length })
    }
  }
  const rule = isObj(v.rule) ? v.rule : {}
  return { asOf: v.asOf as string, indicators, patterns, watchZ: num(rule.watchZ) ?? 0.75, warningZ: num(rule.warningZ) ?? 1.5, note: str(v.note, 400) ?? '' }
}

// ── 경기 스트레스
export interface StressItem {
  id: string
  label: string
  value: number
  unit: string
  period: string
  /** 출처 기관 이름. 서버가 주지 않으면 빈 문자열 */
  source: string
  z: number
  badWhen: 'high' | 'low'
  weight: number
}

export interface RealStress {
  asOf: string
  domestic: StressItem[]
  global: StressItem[]
  note: string
}

function stressRows(v: unknown): StressItem[] {
  const out: StressItem[] = []
  for (const r of list(v, 12)) {
    if (!isObj(r)) continue
    const [id, label, value, per, z, weight] = [str(r.id, 40), str(r.label, 60), num(r.value), period(r.period), num(r.z), num(r.weight)]
    const badWhen = oneOf(r.badWhen, ['high', 'low'] as const)
    if (id && label && value !== null && per && z !== null && weight !== null && weight > 0 && weight <= 1 && badWhen) {
      out.push({ id, label, value, period: per, z, weight, badWhen, unit: str(r.unit, 20) ?? '', source: str(r.source, 60) ?? '' })
    }
  }
  return out
}

function stress(v: unknown): RealStress | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const domestic = stressRows(v.domestic)
  const global = stressRows(v.global)
  return domestic.length + global.length === 0 ? null : { asOf: v.asOf as string, domestic, global, note: str(v.note, 400) ?? '' }
}

// ── 정책 진단(모형 의견, 수치 검증됨)
export interface Fact {
  id: string
  label: string
  value: number
  unit: string
  period: string | null
}

export interface DiagItem {
  title: string
  body: string
  evidence: string[]
}

export interface DiagPolicyRef {
  title: string
  url: string
  date: string
  source: string
}

export interface DiagPrescription {
  who: string
  action: string
  why: string
  evidence: string[]
}

export interface RealDiagnosis {
  asOf: string
  createdAt: string
  model: string | null
  regime: string
  headline: string
  headlineEvidence: string[]
  causes: DiagItem[]
  assessments: (DiagItem & { policies: DiagPolicyRef[] })[]
  prescriptions: DiagPrescription[]
  facts: Record<string, Fact>
  dropped: number
  note: string
}

function diagnosis(v: unknown): RealDiagnosis | null {
  if (!isObj(v) || !period(v.asOf)) return null
  const regime = str(v.regime, 40)
  const headline = str(v.headline, 700)
  if (!regime || !headline) return null
  const facts: Record<string, Fact> = {}
  for (const f of list(v.facts, 200)) {
    if (!isObj(f)) continue
    const [id, label, value] = [str(f.id, 60), str(f.label, 80), num(f.value)]
    if (id && label && value !== null) facts[id] = { id, label, value, unit: str(f.unit, 20) ?? '', period: period(f.period) }
  }
  // 근거 id 는 함께 온 사실 목록에 있는 것만 남긴다. 근거가 하나도 안 남는 항목은 버린다.
  const evidence = (e: unknown): string[] => list(e, 12).filter((x): x is string => typeof x === 'string' && x in facts)
  const item = (x: unknown): DiagItem | null => {
    if (!isObj(x)) return null
    const [title, body, ev] = [str(x.title, 100), str(x.body, 500), evidence(x.evidence)]
    return title && body && ev.length > 0 ? { title, body, evidence: ev } : null
  }
  const causes = list(v.causes, 6).map(item).filter((x): x is DiagItem => x !== null)
  if (causes.length === 0) return null
  const assessments: RealDiagnosis['assessments'] = []
  for (const x of list(v.assessments, 6)) {
    const base = item(x)
    if (!base || !isObj(x)) continue
    const policies: DiagPolicyRef[] = []
    for (const p of list(x.policies, 5)) {
      if (!isObj(p)) continue
      const [title, url, date] = [str(p.title, 200), safeUrl(p.url), period(p.date)]
      if (title && url && date) policies.push({ title, url, date, source: str(p.source, 60) ?? '' })
    }
    assessments.push({ ...base, policies })
  }
  const prescriptions: DiagPrescription[] = []
  for (const x of list(v.prescriptions, 8)) {
    if (!isObj(x)) continue
    const [who, action, why, ev] = [str(x.who, 20), str(x.action, 500), str(x.why, 500), evidence(x.evidence)]
    if (who && action && why && ev.length > 0) prescriptions.push({ who, action, why, evidence: ev })
  }
  return {
    asOf: v.asOf as string,
    createdAt: str(v.createdAt, 30) ?? '',
    model: str(v.model, 60),
    regime,
    headline,
    headlineEvidence: evidence(v.headlineEvidence),
    causes,
    assessments,
    prescriptions,
    facts,
    dropped: num(v.dropped) ?? 0,
    note: str(v.note, 400) ?? '',
  }
}

/** real 묶음 전체. 블록마다 따로 검사하므로 각각 null 일 수 있다(그 블록을 쓰는 화면만 예시로 남는다) */
export interface LiveReal extends RealMore {
  world: RealWorld | null
  markets: RealMarkets | null
  household: RealHousehold | null
  stress: RealStress | null
  diagnosis: RealDiagnosis | null
  /** 직업군·산업별 발표 통계와 금리 가정별 단순 계산(직업군 탭) */
  sectors: RealSectors | null
}

export const EMPTY_REAL: LiveReal = { ...EMPTY_MORE, world: null, markets: null, household: null, stress: null, diagnosis: null, sectors: null }

export function parseReal(v: unknown): LiveReal {
  if (!isObj(v)) return EMPTY_REAL
  return {
    ...parseRealMore(v), // targets, transmission, scenarios, learning
    world: world(v.world),
    markets: markets(v.markets),
    household: household(v.household),
    stress: stress(v.stress),
    diagnosis: diagnosis(v.diagnosis),
    sectors: parseSectors(v.sectors),
  }
}
