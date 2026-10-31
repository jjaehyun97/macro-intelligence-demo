/**
 * 국가 선택(진단 국가 vs 글로벌 기준 국가) 계산.
 * 국가별 요약 지표의 Z-score로 경기 스트레스 점수를 내고, 기준 국가 대비 금리차·환율 변화를 계산한다.
 */
import { stressIndex, stressLevel, type BadWhen, type StressLevel } from './policy'

export interface CountryZ {
  inflation: number
  growth: number
  labor: number
  credit: number
  /** 통화가치 Z-score (음수 = 통화 약세) */
  fx: number
}

/** 모든 국가에 같은 규칙을 적용한다. weight 합 1. */
const STRESS_RULES: { key: keyof CountryZ; badWhen: BadWhen; weight: number }[] = [
  { key: 'inflation', badWhen: 'high', weight: 0.25 },
  { key: 'growth', badWhen: 'low', weight: 0.25 },
  { key: 'labor', badWhen: 'low', weight: 0.2 },
  { key: 'credit', badWhen: 'high', weight: 0.15 },
  { key: 'fx', badWhen: 'low', weight: 0.15 },
]

export function countryStress(z: CountryZ): { score: number; level: StressLevel } {
  const score = stressIndex(STRESS_RULES.map((r) => ({ z: z[r.key], badWhen: r.badWhen, weight: r.weight })))
  return { score, level: stressLevel(score) }
}

/** 진단 국가 정책금리 − 기준 국가 정책금리 (%p, 소수 둘째 자리) */
export function rateGapPp(selected: number, reference: number): number {
  if (!Number.isFinite(selected) || !Number.isFinite(reference)) throw new Error('rates must be finite')
  return Math.round((selected - reference) * 100) / 100
}

/**
 * 두 통화의 대미 달러 가치 변화율(%)로 "진단 국가 통화의 기준 국가 통화 대비 변화율"을 계산한다.
 * (1 + s) / (1 + r) − 1. 양수 = 진단 국가 통화 강세.
 */
export function crossFxChangePct(selectedVsUsd: number, referenceVsUsd: number): number {
  for (const v of [selectedVsUsd, referenceVsUsd]) {
    if (!Number.isFinite(v) || v <= -100) throw new Error('change must be finite and > -100%')
  }
  return Math.round(((1 + selectedVsUsd / 100) / (1 + referenceVsUsd / 100) - 1) * 1000) / 10
}
