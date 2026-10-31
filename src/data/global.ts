/**
 * 전세계 전망 리포트(예시). 모든 진단 국가의 데이터셋(dataset.ts)을 같은 글로벌 기준으로 만들어 합친다.
 * 문장은 아래 계산 결과로만 조립하므로 화면 수치와 문장 수치가 어긋나지 않는다.
 */
import { countryStress } from '../lib/country'
import { expectedValue } from '../lib/finance'
import { policyBias, stanceIndex, stanceLabel, type Bias } from '../lib/global'
import { stressLevel, type StressLevel } from '../lib/policy'
import { countries, type CountryCode } from './countries'
import { getPack } from './countryPacks'
import { buildDataset } from './dataset'
import { agents, type OutcomePct } from './mock'

/** 세계 GDP 대비 비중(%, 대략적인 예시 값). 리포트 가중치로만 쓴다. */
export const GDP_SHARE: Record<CountryCode, number> = { US: 26.3, CN: 16.9, EU: 14.8, JP: 3.8, KR: 1.6, BR: 2.0, TR: 1.2 }

export const BIAS_TEXT: Record<Bias, string> = { tightening: '긴축 쪽', neutral: '중립', easing: '완화 쪽' }

export interface CountryRow {
  code: CountryCode
  flag: string
  ko: string
  rateTitle: string
  current: string
  probs: OutcomePct
  bias: Bias
  stress: number
  level: StressLevel
  regime: string
  topRisk: string
  weight: number
}

export interface GlobalReport {
  reference: CountryCode
  rows: CountryRow[]
  coverage: number
  globalStress: number
  globalLevel: StressLevel
  stance: number
  stanceText: string
  counts: Record<Bias, number>
  summary: string[]
  risks: string[]
}

const cache = new Map<CountryCode, GlobalReport>()

export function buildGlobalReport(reference: CountryCode): GlobalReport {
  const hit = cache.get(reference)
  if (hit) return hit

  const rows: CountryRow[] = countries.map((c) => {
    const ds = buildDataset(c.code, reference)
    const t = ds.getTarget('BOK')
    const probs = t.horizons['3M']
    const s = countryStress(c.z)
    return {
      code: c.code,
      flag: c.flag,
      ko: getPack(c.code).ko,
      rateTitle: t.name,
      current: t.current,
      probs,
      bias: policyBias(probs),
      stress: s.score,
      level: s.level,
      regime: ds.diagnosis.regime,
      topRisk: ds.policyTriggers[0]?.condition ?? '',
      weight: GDP_SHARE[c.code],
    }
  })

  const coverage = Math.round(rows.reduce((a, r) => a + r.weight, 0))
  const globalStress = Math.round(expectedValue(rows.map((r) => ({ weight: r.weight, value: r.stress }))))
  const globalLevel = stressLevel(globalStress)
  const stance = stanceIndex(rows)
  const counts: Record<Bias, number> = { tightening: 0, neutral: 0, easing: 0 }
  for (const r of rows) counts[r.bias] += 1
  const names = (b: Bias) => rows.filter((r) => r.bias === b).map((r) => r.ko).join('·') || '없음'
  const sorted = [...rows].sort((a, b) => b.stress - a.stress)
  const top = sorted[0]
  const low = sorted[sorted.length - 1]
  const wti = agents.flatMap((a) => a.indicators).find((i) => i.name === 'WTI 유가')
  const ref = getPack(reference)
  const levelText: Record<StressLevel, string> = { stable: '안정', watch: '주의', warning: '경보' }

  const summary = [
    `주요 ${rows.length}개 경제권(세계 GDP의 약 ${coverage}%)의 GDP 가중 경기 스트레스는 ${globalStress}점(${levelText[globalLevel]})입니다.`,
    `향후 3개월 정책금리 기조는 완화 쪽 ${counts.easing}곳(${names('easing')}), 긴축 쪽 ${counts.tightening}곳(${names('tightening')}), 중립 ${counts.neutral}곳(${names('neutral')})입니다.`,
    `GDP 가중 정책 기조 지수는 ${stance > 0 ? '+' : ''}${stance.toFixed(2)}로 "${stanceLabel(stance)}"입니다. 비중이 큰 ${ref.ko}의 기조가 전세계 금리와 달러 방향을 좌우합니다.`,
    `경기 스트레스가 가장 높은 곳은 ${top.ko}(${top.stress}점, ${top.regime}), 가장 낮은 곳은 ${low.ko}(${low.stress}점, ${low.regime})입니다.`,
    `공통 위험은 유가${wti ? `(WTI ${wti.value}, ${wti.change})` : ''}와 글로벌 기준 ${ref.ko}의 통화정책 경로입니다.`,
  ]
  const risks = rows.filter((r) => r.topRisk).map((r) => `${r.ko}: ${r.topRisk}`)

  const report: GlobalReport = { reference, rows, coverage, globalStress, globalLevel, stance, stanceText: stanceLabel(stance), counts, summary, risks }
  cache.set(reference, report)
  return report
}
