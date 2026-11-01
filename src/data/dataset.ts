/**
 * 진단 국가 × 글로벌 기준 국가 조합별 화면 데이터(Dataset)를 만든다.
 *
 * - 한국 + 미국: 기존 mock.ts·policy.ts·household.ts·markets.ts 원본을 그대로 쓴다(isBase).
 * - 그 밖의 조합: 국가 프로필(countries.ts) 수치 + 국가 서술 팩(countryPacks.ts)으로 같은 모양의 데이터를 만든다.
 *   국가에만 달린 부분(국내 금리·시나리오·원인·가계·지수)과 기준 국가에만 달린 부분(대외 금리·대외 에이전트·대외 원인·연설),
 *   두 나라 조합에 달린 부분(환율·금리차)을 따로 만들어 합친다.
 * 확률은 정수 %이고 기간별 합은 100이다(dataset.test.ts에서 모든 조합 검증).
 */
import { stressLevel } from '../lib/policy'
import { deriveRanges, midpoint } from '../lib/markets'
import { countryStress } from '../lib/country'
import { getCountry, type CountryCode, type CountryProfile } from './countries'
import { getPack, type CountryPack, type DomesticPack } from './countryPacks'
import type { Lang } from './i18n'
import { localizeDataset } from './localize'
import * as base from './mock'
import type {
  AgentCard,
  AlertCard,
  AssetImpact,
  CrossCheck,
  ForecastTarget,
  Horizon,
  IndicatorReading,
  Move,
  OutcomePct,
  Scenario,
  ScenarioId,
  TargetId,
  TransmissionChain,
} from './mock'
import * as basePolicy from './policy'
import type { Cause, Critique, GovPolicy, Occupation, PolicyTrigger, Prescription, Statement, StressRow } from './policy'
import * as baseHousehold from './household'
import type { BehaviorPattern, CheckItem, HouseholdIndicator } from './household'
import * as baseMarkets from './markets'
import type { Linkage, MarketAsset, SectorImpact } from './markets'
import type { Direction } from '../lib/finance'

export interface DatasetLabels {
  countryKo: string
  refKo: string
  cb: string
  cbShort: string
  governor: string
  rateName: string
  refCb: string
  refCbShort: string
  refGovernor: string
  refRateName: string
  fxName: string
}

export interface LoanDefaults {
  principal: number
  years: number
  variableRatePct: number
  fixedRatePct: number
  deposit: number
  income: number
}

export interface Dataset {
  key: string
  isBase: boolean
  country: CountryProfile
  reference: CountryProfile
  currency: string
  labels: DatasetLabels
  loan: LoanDefaults
  targets: ForecastTarget[]
  getTarget: (id: TargetId) => ForecastTarget
  agents: AgentCard[]
  crossChecks: CrossCheck[]
  scenarios: Scenario[]
  assetImpacts: AssetImpact[]
  transmissionChains: TransmissionChain[]
  alerts: AlertCard[]
  briefing: { paragraphs: string[]; risks: string[] }
  domesticStress: StressRow[]
  globalStress: StressRow[]
  diagnosis: { regime: string; headline: string }
  causes: Cause[]
  critiques: Critique[]
  statements: Statement[]
  prescriptions: Prescription[]
  policyTriggers: PolicyTrigger[]
  govPolicies: GovPolicy[]
  occupations: Occupation[]
  householdIndicators: HouseholdIndicator[]
  behaviorPatterns: BehaviorPattern[]
  selfCheck: CheckItem[]
  marketAssets: MarketAsset[]
  sectorImpacts: SectorImpact[]
  linkages: Linkage[]
}

const r2 = (v: number) => Math.round(v * 100) / 100
const r1 = (v: number) => Math.round(v * 10) / 10
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const pct = (v: number) => `${v.toFixed(2)}%`
const signedPct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`

/** 3M 확률을 기준으로 다른 기간 확률을 만든다. 동결 확률은 10% 이상 남긴다. */
export function horizonsFrom(up3: number, down3: number, f: Record<Exclude<Horizon, '3M'>, [number, number]>): Record<Horizon, OutcomePct> {
  const mk = ([fu, fd]: [number, number]): OutcomePct => {
    let up = Math.round(up3 * fu)
    let down = Math.round(down3 * fd)
    if (up + down > 90) {
      const s = 90 / (up + down)
      up = Math.floor(up * s)
      down = 90 - up
    }
    return { up, hold: 100 - up - down, down }
  }
  return { '1M': mk(f['1M']), '3M': { up: up3, hold: 100 - up3 - down3, down: down3 }, '6M': mk(f['6M']), '12M': mk(f['12M']) }
}

const RATE_FACTORS = { '1M': [0.5, 0.4], '6M': [1.15, 1.2], '12M': [1.25, 1.4] } as Record<Exclude<Horizon, '3M'>, [number, number]>
const FX_FACTORS = { '1M': [0.85, 0.85], '6M': [1.05, 1.05], '12M': [1.1, 1.1] } as Record<Exclude<Horizon, '3M'>, [number, number]>

/** 시나리오 대표 금리 경로(13개 값, 0 = 현재) */
export function ratePath(rate: number, step: number, id: ScenarioId, crisisUp = false): number[] {
  const at = (i: number): number => {
    switch (id) {
      case 'BASE':
        return rate
      case 'HAWKISH':
        return i >= 3 ? rate + step : rate
      case 'DOVISH':
        return i >= 8 ? rate - 2 * step : i >= 3 ? rate - step : rate
      case 'CRISIS':
        if (crisisUp) return i >= 2 ? rate + 4 * step : rate
        return i >= 5 ? rate - 3 * step : i >= 2 ? rate - 2 * step : rate
    }
  }
  return Array.from({ length: 13 }, (_, i) => r2(Math.max(0, at(i))))
}

function upDown(d: DomesticPack): { up: number; down: number } {
  const p = d.probs
  return d.crisisUp ? { up: p.HAWKISH + p.CRISIS, down: p.DOVISH } : { up: p.HAWKISH, down: p.DOVISH + p.CRISIS }
}

const RATE_LABELS = { up: '인상', hold: '동결', down: '인하' }

function series(end: number, z: number, scale: number, n = 12): number[] {
  return Array.from({ length: n }, (_, i) => r2(end - z * scale * (1 - i / (n - 1))))
}

function domesticTarget(c: CountryProfile, pack: CountryPack, id: TargetId): ForecastTarget {
  if (c.code === 'KR') return { ...base.getTarget('BOK'), id }
  if (c.code === 'US') return { ...base.getTarget('FED'), id }
  const d = pack.domestic!
  const { up, down } = upDown(d)
  const stress = countryStress(c.z)
  return {
    id,
    name: `${pack.cb} ${pack.rateName}`,
    current: pct(c.policyRate),
    currentNote: `현재 ${pack.rateName}`,
    labels: RATE_LABELS,
    shortLabels: RATE_LABELS,
    horizons: horizonsFrom(up, down, RATE_FACTORS),
    confidence: d.confidence,
    weeklyChange: { label: up >= down ? '인상 확률' : '인하 확률', deltaPp: Math.round((c.z.inflation - c.z.growth) * 2) },
    signal: stress.level,
    headline: d.headline,
    outcomeRule: '예측 기간 말 정책금리와 현재 정책금리의 차이로 인상·동결·인하를 판정합니다.',
  }
}

function fxTarget(c: CountryProfile, r: CountryProfile, cp: CountryPack, rp: CountryPack): ForecastTarget {
  const same = c.code === r.code
  const level = cp.usdLevel / rp.usdLevel
  const name = same ? `${c.currency} 달러 대비 가치` : `${c.currency}/${r.currency} 환율`
  const s = -c.z.fx + 0.5 * r.z.fx
  const up3 = clamp(Math.round(33 + 8 * s), 10, 65)
  const down3 = clamp(Math.round(33 - 8 * s), 10, 65)
  return {
    id: 'USDKRW',
    name,
    current: same ? signedPct(c.fxVsUsd1m) : `${level.toLocaleString('ko-KR', { maximumFractionDigits: level >= 100 ? 1 : 4 })} ${c.currency}`,
    currentNote: same ? '1개월 대미 달러 변화' : `${r.currency} 1단위당`,
    labels: { up: `상승(${c.currency} 약세)`, hold: '보합', down: `하락(${c.currency} 강세)` },
    shortLabels: { up: '상승', hold: '보합', down: '하락' },
    horizons: horizonsFrom(up3, down3, FX_FACTORS),
    confidence: 0.55,
    weeklyChange: { label: '상승 확률', deltaPp: Math.round(s * 3) },
    signal: up3 >= 45 ? 'warning' : up3 >= 35 ? 'watch' : 'stable',
    headline: `${cp.ko} 통화는 ${c.fxVsUsd1m < 0 ? '달러 대비 약세' : '달러 대비 강세'}이고, ${rp.ko} 정책금리와의 차이가 ${r2(c.policyRate - r.policyRate)}%p입니다.`,
    outcomeRule: '기간 말 변화율이 +1.5% 초과면 상승, −1.5% 미만이면 하락, 그 사이는 보합입니다.',
  }
}

function card(id: AgentCard['id'], name: string, role: string, z: number, weight: number, summary: string, indicators: IndicatorReading[]): AgentCard {
  const direction: Direction = z > 0.3 ? 'HAWKISH' : z < -0.3 ? 'DOVISH' : 'NEUTRAL'
  return {
    id, name, role, direction, weight, summary, indicators,
    strength: r2(clamp(Math.abs(z) / 2 + 0.15, 0.15, 0.9)),
    confidence: r2(clamp(0.75 - Math.abs(z) * 0.03, 0.55, 0.8)),
    trend: z > 0.5 ? 'ACCELERATING' : z < -0.5 ? 'DECELERATING' : 'STABLE',
  }
}

function globalAgent(r: CountryProfile, rp: CountryPack): AgentCard {
  if (r.code === 'US') return base.agents.find((a) => a.id === 'global')!
  const wti = base.agents.flatMap((a) => a.indicators).find((i) => i.name === 'WTI 유가')!
  const z = r.z.inflation * 0.6 + r.z.fx * 0.4
  return card('global', '대외·지정학', 'Global & Geopolitical Analyst', z, 0.1,
    `기준 국가 ${rp.ko}의 물가 ${r.cpiPct}%, ${rp.cbShort} 정책금리 ${pct(r.policyRate)}, 통화 1개월 ${signedPct(r.fxVsUsd1m)}가 대외 여건입니다. 유가 상승은 공통 물가 압력입니다.`,
    [
      wti,
      { name: `${rp.ko} 물가 YoY`, value: `${r.cpiPct}%`, change: '예시', zscore: r.z.inflation, series: series(r.cpiPct, r.z.inflation, 0.3) },
      { name: `${rp.cbShort} 정책금리`, value: pct(r.policyRate), change: '예시', zscore: 0, series: series(r.policyRate, 0, 0) },
      { name: `${r.currency} 가치 (1개월)`, value: signedPct(r.fxVsUsd1m), change: '대미 달러', zscore: r.z.fx, series: series(r.fxVsUsd1m, r.z.fx, 0.8) },
    ])
}

function domesticAgents(c: CountryProfile, pack: CountryPack): AgentCard[] {
  const d = pack.domestic!
  const cbZ = (d.probs.HAWKISH - d.probs.DOVISH - (d.crisisUp ? 0 : d.probs.CRISIS)) / 25
  const fx = -c.z.fx * 0.5
  return [
    card('inflation', '물가', 'Inflation Analyst', c.z.inflation, 0.25,
      `소비자물가 상승률 ${c.cpiPct}%로 과거 평균 대비 ${c.z.inflation >= 0 ? '높은' : '낮은'} 수준입니다(Z ${c.z.inflation}).`,
      [{ name: '소비자물가 YoY', value: `${c.cpiPct}%`, change: '예시', zscore: c.z.inflation, series: series(c.cpiPct, c.z.inflation, Math.max(0.3, c.cpiPct * 0.05)) }]),
    card('growth', '성장', 'Growth Analyst', c.z.growth, 0.15,
      `성장률 ${c.gdpPct}%로 ${c.z.growth >= 0 ? '추세를 웃돕니다' : '추세를 밑돕니다'}. ${d.diagnosis.regime} 국면입니다.`,
      [{ name: 'GDP 성장률 YoY', value: `${c.gdpPct}%`, change: '예시', zscore: c.z.growth, series: series(c.gdpPct, c.z.growth, 0.4) }]),
    card('labor', '고용', 'Labor Analyst', c.z.labor, 0.15,
      `실업률 ${c.unemploymentPct}%입니다. 고용 여건은 ${c.z.labor >= 0 ? '견조합니다' : '약해지고 있습니다'}.`,
      [{ name: '실업률', value: `${c.unemploymentPct}%`, change: '예시', zscore: r2(-c.z.labor), series: series(c.unemploymentPct, -c.z.labor, 0.2) }]),
    card('financial', '금융환경', 'Financial Conditions Analyst', r2(c.z.credit + fx), 0.2,
      `${d.credit.name} ${d.credit.value}, 통화가치 1개월 ${signedPct(c.fxVsUsd1m)}입니다. ${c.z.credit + fx > 0.3 ? '금융안정 측면의 긴축 압력이 있습니다.' : '금융 여건은 완화 쪽입니다.'}`,
      [
        { name: d.credit.name, value: d.credit.value, change: '예시', zscore: c.z.credit, series: series(c.z.credit, c.z.credit, 0.5) },
        { name: `${c.currency} 가치 (1개월)`, value: signedPct(c.fxVsUsd1m), change: '대미 달러', zscore: c.z.fx, series: series(c.fxVsUsd1m, c.z.fx, 0.8) },
      ]),
    card('centralbank', '중앙은행', 'Central Bank Analyst', r2(cbZ), 0.15,
      `${pack.cb}의 최근 메시지 톤을 반영했습니다. ${d.speech.title}`,
      [{ name: '의결문 매파 점수 (0~1)', value: r2(clamp(0.5 + cbZ * 0.2, 0, 1)).toFixed(2), change: '예시', zscore: r2(cbZ), series: series(0.5 + cbZ * 0.2, cbZ, 0.05, 9) }]),
  ]
}

function genScenarios(c: CountryProfile, d: DomesticPack): Scenario[] {
  return base.scenarios.map((s) => ({
    ...s,
    prob: d.probs[s.id],
    ko: d.scenarioText[s.id].ko,
    summary: d.scenarioText[s.id].summary,
    triggers: d.scenarioText[s.id].triggers,
    ratePath: ratePath(c.policyRate, d.step, s.id, d.crisisUp),
  }))
}

function stressRows(z: CountryProfile['z'], c: CountryProfile, credit: string): StressRow[] {
  return [
    { label: '물가', value: `${c.cpiPct}%`, z: z.inflation, badWhen: 'high', weight: 0.25 },
    { label: '성장', value: `${c.gdpPct}%`, z: z.growth, badWhen: 'low', weight: 0.25 },
    { label: '고용', value: `실업률 ${c.unemploymentPct}%`, z: z.labor, badWhen: 'low', weight: 0.2 },
    { label: '가계·민간 신용', value: credit, z: z.credit, badWhen: 'high', weight: 0.15 },
    { label: '통화가치', value: signedPct(c.fxVsUsd1m), z: z.fx, badWhen: 'low', weight: 0.15 },
  ]
}

function globalStressFor(r: CountryProfile, rp: CountryPack): StressRow[] {
  if (r.code === 'US') return basePolicy.globalStress
  const wti = basePolicy.globalStress.find((g) => g.label.startsWith('WTI'))!
  return [
    wti,
    { label: `${rp.ko} 물가`, value: `${r.cpiPct}%`, z: r.z.inflation, badWhen: 'high', weight: 0.35 },
    { label: `${r.currency} 강세`, value: signedPct(r.fxVsUsd1m), z: r.z.fx, badWhen: 'high', weight: 0.3 },
  ]
}

/** 문장 속 시나리오 확률을 해당 국가 값으로 바꾼다(한국 원문 템플릿 재사용). */
export function localizeProbText(text: string, probs: Record<ScenarioId, number>, down12: number): string {
  return text
    .replace(/동결 장기화\(\d+%\)/g, `동결 장기화(${probs.BASE}%)`)
    .replace(/인상 시나리오\(\d+%\)/g, `인상 시나리오(${probs.HAWKISH}%)`)
    .replace(/위기 시나리오\(\d+%\)/g, `위기 시나리오(${probs.CRISIS}%)`)
    .replace(/12개월 \d+%/g, `12개월 ${down12}%`)
}

function speeches(cp: CountryPack, rp: CountryPack, sameCountry: boolean, domesticBase: boolean): Statement[] {
  const dom: Statement = domesticBase
    ? basePolicy.statements.find((s) => s.id === 'BOK')!
    : { id: cp.code, speaker: `${cp.governor} 관점 · AI가 쓴 가상 연설`, title: cp.domestic!.speech.title, paragraphs: cp.domestic!.speech.paragraphs }
  if (sameCountry || !rp.reference) return [dom]
  return [
    dom,
    {
      id: rp.code,
      speaker: `${rp.governor} 관점 · AI가 쓴 가상 연설`,
      title: rp.reference.speechTitle,
      paragraphs: [...rp.reference.speechParagraphs, `이 메시지는 ${cp.ko}에 "${rp.reference.implication}"는 전제로 대비하라는 뜻입니다.`],
    },
  ]
}

function localIndexAsset(cp: CountryPack): MarketAsset | null {
  const idx = cp.domestic?.index
  if (!idx) return null
  const kospi = baseMarkets.marketAssets.find((a) => a.id === 'kospi')!
  return {
    ...kospi,
    id: `index-${cp.code}`,
    name: idx.name,
    current: idx.current,
    scenarios: deriveRanges(kospi.scenarios, idx.beta, 0),
    channel: `${cp.cb} 금리 인하 → 할인율 하락·자금 유입 → 지수 상승. 통화가 급격히 약해지면 외국인 자금이 빠져 지수가 약해집니다.`,
    drivers: [`${cp.cb} 정책금리`, '외국인 자금 흐름', '통화가치', '주력 산업 실적'],
    history: '금리 방향 전환기에는 성장주 비중이 큰 지수일수록 변동 폭이 컸습니다(예시).',
    watch: [`${cp.cbShort} 회의 결과`, '외국인 순매수', '통화가치'],
    risk: `민감도 β ${idx.beta}로 코스피 범위를 환산한 예시입니다. 실제 서비스는 지수 시세로 다시 계산합니다.`,
  }
}

const cache = new Map<string, Dataset>()
const localizedCache = new Map<string, Dataset>()

export function buildDataset(countryCode: CountryCode, referenceCode: CountryCode, lang: Lang = 'ko'): Dataset {
  if (lang !== 'ko') {
    const lKey = `${countryCode}-${referenceCode}-${lang}`
    const lHit = localizedCache.get(lKey)
    if (lHit) return lHit
    const koDs = buildDataset(countryCode, referenceCode, 'ko')
    const loc = localizeDataset(koDs, lang)
    localizedCache.set(lKey, loc)
    return loc
  }

  const key = `${countryCode}-${referenceCode}`
  const hit = cache.get(key)
  if (hit) return hit

  const c = getCountry(countryCode)
  const r = getCountry(referenceCode)
  const cp = getPack(countryCode)
  const rp = getPack(referenceCode)
  const same = countryCode === referenceCode
  const domesticBase = countryCode === 'KR'
  const isBase = domesticBase && referenceCode === 'US'

  const labels: DatasetLabels = {
    countryKo: cp.ko, refKo: rp.ko, cb: cp.cb, cbShort: cp.cbShort, governor: cp.governor, rateName: cp.rateName,
    refCb: rp.cb, refCbShort: rp.cbShort, refGovernor: rp.governor, refRateName: rp.rateName,
    fxName: isBase ? '원/달러 환율' : '',
  }

  // 대상 금리·환율
  const tDom = domesticTarget(c, cp, 'BOK')
  const tRef = same ? { ...tDom, id: 'FED' as TargetId } : domesticTarget(r, rp, 'FED')
  const tFx = isBase ? base.getTarget('USDKRW') : fxTarget(c, r, cp, rp)
  labels.fxName = tFx.name
  const targets = [tDom, tRef, tFx]
  const getTarget = (id: TargetId) => {
    const t = targets.find((x) => x.id === id)
    if (!t) throw new Error(`unknown target: ${id}`)
    return t
  }

  if (isBase) {
    const ds: Dataset = {
      key, isBase, country: c, reference: r, currency: c.currency, labels,
      loan: { ...DEFAULT_KR_LOAN },
      targets: base.targets, getTarget: base.getTarget, agents: base.agents, crossChecks: base.crossChecks, scenarios: base.scenarios,
      assetImpacts: base.assetImpacts, transmissionChains: base.transmissionChains, alerts: base.alerts, briefing: base.briefing,
      domesticStress: basePolicy.domesticStress, globalStress: basePolicy.globalStress, diagnosis: basePolicy.diagnosis,
      causes: basePolicy.causes, critiques: basePolicy.critiques, statements: basePolicy.statements, prescriptions: basePolicy.prescriptions,
      policyTriggers: basePolicy.policyTriggers, govPolicies: basePolicy.govPolicies, occupations: basePolicy.occupations,
      householdIndicators: baseHousehold.householdIndicators, behaviorPatterns: baseHousehold.behaviorPatterns, selfCheck: baseHousehold.selfCheck,
      marketAssets: baseMarkets.marketAssets, sectorImpacts: baseMarkets.sectorImpacts, linkages: baseMarkets.linkages,
    }
    cache.set(key, ds)
    return ds
  }

  const d = cp.domestic
  const scenarios = domesticBase ? base.scenarios : genScenarios(c, d!)
  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const down12 = tDom.horizons['12M'].down

  // 에이전트: 국내 5개 + 기준 국가 대외 1개
  const domAgents = domesticBase ? base.agents.filter((a) => a.id !== 'global') : domesticAgents(c, cp)
  const gAgent = globalAgent(r, rp)
  const agents = [...domAgents.slice(0, 4), gAgent, ...domAgents.slice(4)]

  // 정책 진단
  const rc = same ? null : (rp.reference?.cause ?? null)
  const baseCauses = domesticBase ? basePolicy.causes.filter((x) => !x.title.startsWith('미국')) : d!.causes
  const causes = rc ? [...baseCauses, rc] : baseCauses
  const domGov: GovPolicy[] = domesticBase
    ? basePolicy.govPolicies.filter((g) => g.country === 'KR')
    : d!.govPolicies.map((g) => ({ ...g, country: countryCode }))
  const refGov: GovPolicy[] = same
    ? []
    : referenceCode === 'US'
      ? basePolicy.govPolicies.filter((g) => g.country === 'US')
      : (rp.reference?.govPolicies ?? []).map((g) => ({ ...g, country: referenceCode }))

  // 전파 경로
  const oil = base.transmissionChains[0]
  const refChain = rp.reference?.chain
  const chains: TransmissionChain[] = [
    { ...oil, title: `유가 → ${cp.ko} 물가`, steps: oil.steps.map((s) => (s.label === 'BOK 인하 여력' ? { ...s, label: `${cp.cbShort} 인하 여력` } : s)) },
  ]
  if (!same && refChain) {
    chains.push({ title: refChain.title, direction: 'HAWKISH', steps: [...refChain.steps, { label: tFx.name, detail: tFx.current, move: 'up' }], effect: refChain.effect })
  }
  chains.push({
    title: '내수 둔화 → 완화',
    direction: 'DOVISH',
    steps: [
      { label: '성장률', detail: `${c.gdpPct}%`, move: c.z.growth < 0 ? 'down' : 'flat' },
      { label: '실업률', detail: `${c.unemploymentPct}%`, move: c.z.labor < 0 ? 'up' : 'flat' },
      { label: `${cp.cbShort} 인하 압력`, detail: `${probs.DOVISH}%`, move: 'up' },
    ],
    effect: 'Dovish 시나리오의 핵심 경로입니다.',
  })

  // 직업군: 실질금리 수준으로 현재 영향 크기를 조정하고 문장 속 확률을 바꾼다.
  const realRate = c.policyRate - c.cpiPct
  const f = domesticBase ? 1 : clamp(0.5 + (0.5 * realRate) / 0.9, 0.3, 1.5)
  const occupations = basePolicy.occupations.map((o) => ({
    ...o,
    now: r1(clamp(o.now * f, -2, 2)),
    advice: o.advice.map((a) => localizeProbText(a, probs, down12)),
  }))

  // 자산
  const local = domesticBase ? null : localIndexAsset(cp)
  const others = baseMarkets.marketAssets.filter((a) => a.id !== 'kospi' && a.id !== 'kosdaq')
  const marketAssets = domesticBase ? baseMarkets.marketAssets : local ? [local, ...others] : others
  const indexName = domesticBase ? '국내 주식 (KOSPI)' : local ? `${cp.ko} 주식 (${local.name})` : '미국 주식 (S&P 500)'
  const indexAsset = domesticBase ? baseMarkets.marketAssets[0] : local ?? baseMarkets.marketAssets.find((a) => a.id === 'sp500')!
  const sign = (v: number): Move => (v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'flat')
  const rateMove: Record<ScenarioId, Move> = { BASE: 'flat', HAWKISH: 'up', DOVISH: 'down', CRISIS: d?.crisisUp ? 'up' : 'down' }
  const assetImpacts: AssetImpact[] = [
    { asset: tFx.name, note: '▲ = 자국 통화 약세', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'up' } },
    { asset: `${cp.ko} 10년 국채 금리`, note: '', impacts: rateMove },
    { asset: '변동금리 대출 이자', note: '', impacts: rateMove },
    { asset: '예금 이자', note: '', impacts: rateMove },
    { asset: indexName, note: '', impacts: Object.fromEntries(scenarios.map((s) => [s.id, sign(midpoint(indexAsset.scenarios[s.id]))])) as Record<ScenarioId, Move> },
    base.assetImpacts.find((a) => a.asset === '금 가격')!,
    { asset: `${cp.ko} 주택가격`, note: '', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  ]
  const sectorImpacts = domesticBase
    ? baseMarkets.sectorImpacts
    : baseMarkets.sectorImpacts.map((s) =>
        s.region === '한국'
          ? { ...s, region: cp.ko, sector: s.sector === '반도체' ? '주력 수출 제조업' : s.sector === '2차전지·바이오' ? '성장주(기술·바이오)' : s.sector }
          : s,
      )
  const linkages = baseMarkets.linkages.map((l) => {
    if (domesticBase) return l
    if (l.pair.startsWith('원/달러')) return { ...l, pair: `${tFx.name} ↔ ${indexAsset.name}`, meaning: `자국 통화 약세가 길어지면 외국인 매도로 ${indexAsset.name}가 약해질 수 있습니다.` }
    if (l.pair.startsWith('유가')) return { ...l, pair: `유가 ↔ ${cp.ko} 금리 경로`, meaning: `유가가 $90을 넘어 머물면 ${cp.ko}의 인상 시나리오 확률이 올라갑니다.` }
    return l
  })

  // 경보·브리핑·교차검증
  const stress = countryStress(c.z)
  const { up: up3, down: down3 } = { up: tDom.horizons['3M'].up, down: tDom.horizons['3M'].down }
  const alerts: AlertCard[] = [
    { level: tRef.signal === 'stable' ? 'info' : tRef.signal, target: 'FED', title: `${rp.ko} 정책 경계`, detail: tRef.headline, delta: `${rp.cbShort} 3M 인상 ${tRef.horizons['3M'].up}% · 인하 ${tRef.horizons['3M'].down}%` },
    { level: stress.level === 'stable' ? 'info' : stress.level, target: 'BOK', title: `${cp.ko} 경기 스트레스 ${stress.score}점`, detail: domesticBase ? basePolicy.diagnosis.headline : d!.diagnosis.headline, delta: `인상 ${up3}% · 인하 ${down3}%` },
    { level: tFx.signal === 'stable' ? 'info' : tFx.signal, target: 'USDKRW', title: '통화 변동', detail: tFx.headline, delta: `상승 확률 ${tFx.horizons['3M'].up}%` },
  ]
  const briefing = {
    paragraphs: [
      `${tDom.name}는 향후 3개월 동결 ${tDom.horizons['3M'].hold}%, 인상 ${up3}%, 인하 ${down3}%로 봅니다. ${tDom.headline}`,
      same ? `${rp.ko}를 글로벌 기준으로 함께 보고 있습니다.` : `글로벌 기준 ${rp.ko}: ${tRef.name}(${tRef.current}) 3개월 인상 ${tRef.horizons['3M'].up}%, 인하 ${tRef.horizons['3M'].down}%. ${tRef.headline}`,
      `${tFx.name}: ${tFx.headline}`,
    ],
    risks: (domesticBase ? basePolicy.policyTriggers : d!.triggers).map((t) => t.condition).slice(0, 4),
  }
  const crossChecks: CrossCheck[] = domesticBase
    ? base.crossChecks
    : [
        {
          id: 'recession-fear', narrative: '"경기침체 공포 확산"', articles: 120,
          verdict: c.z.growth > -0.5 ? 'CONFLICT' : 'CONSISTENT',
          evidence: [`성장률 ${c.gdpPct}% (Z ${c.z.growth})`, `실업률 ${c.unemploymentPct}%`],
          weightBefore: 0.7, weightAfter: c.z.growth > -0.5 ? 0.35 : 0.75,
          event: { name: '경기침체 우려', channels: ['성장', '고용'], implication: 'DOVISH', duration: '단기', confidence: c.z.growth > -0.5 ? 0.4 : 0.7 },
        },
        { ...base.crossChecks[1], evidence: ['WTI 1개월 +9.0%', `${cp.ko} 물가 ${c.cpiPct}%`] },
      ]

  const ds: Dataset = {
    key, isBase, country: c, reference: r, currency: c.currency, labels,
    loan: domesticBase ? { ...DEFAULT_KR_LOAN } : {
      principal: d!.loan.principal, years: d!.loan.years, variableRatePct: d!.loan.variableRate, fixedRatePct: d!.loan.fixedRate, deposit: d!.loan.deposit, income: d!.loan.income,
    },
    targets, getTarget, agents, crossChecks, scenarios, assetImpacts, transmissionChains: chains, alerts, briefing,
    domesticStress: domesticBase ? basePolicy.domesticStress : stressRows(c.z, c, d!.credit.value),
    globalStress: globalStressFor(r, rp),
    diagnosis: domesticBase ? basePolicy.diagnosis : d!.diagnosis,
    causes,
    critiques: domesticBase ? basePolicy.critiques : d!.critiques,
    statements: speeches(cp, rp, same, domesticBase),
    prescriptions: domesticBase ? basePolicy.prescriptions : d!.prescriptions,
    policyTriggers: domesticBase ? basePolicy.policyTriggers : d!.triggers,
    govPolicies: [...domGov, ...refGov],
    occupations,
    householdIndicators: domesticBase ? baseHousehold.householdIndicators : d!.household,
    behaviorPatterns: baseHousehold.behaviorPatterns.map((p) => ({ ...p, risk: localizeProbText(p.risk, probs, down12) })),
    selfCheck: baseHousehold.selfCheck,
    marketAssets, sectorImpacts, linkages,
  }
  cache.set(key, ds)
  return ds
}

/** 한국 기본 대출 조건(시뮬레이터·질의응답 공통) */
export const DEFAULT_KR_LOAN: LoanDefaults = {
  principal: 300_000_000,
  years: 30,
  variableRatePct: 4.2,
  fixedRatePct: 4.3,
  deposit: 30_000_000,
  income: 70_000_000,
}

export const baseDataset = (): Dataset => buildDataset('KR', 'US')
