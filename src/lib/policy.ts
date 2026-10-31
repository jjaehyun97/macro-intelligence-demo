/**
 * 정책 진단·직업군 영향 탭의 결정론적 계산.
 *
 * 원칙: 경기 스트레스 점수와 직업군 기대 점수는 코드가 계산하고,
 * LLM은 이 결과를 근거로 원인·제언 문장만 쓴다(design.md "확률은 코드, 해석은 LLM").
 */

/** 어느 방향의 움직임이 경기에 나쁜 신호인가 */
export type BadWhen = 'high' | 'low'

export interface StressInput {
  /** 지표의 Z-score (과거 분포 대비 이탈 정도) */
  z: number
  badWhen: BadWhen
  weight: number
}

export type StressLevel = 'stable' | 'watch' | 'warning'

/** Z-score 2를 넘는 이탈은 2로 자른다. 한 지표가 점수를 독식하지 않게 하기 위함. */
const Z_CAP = 2

/** 지표 하나의 "나쁜 방향" 이탈 크기 (0 ~ 2). 좋은 방향 이탈은 0으로 본다. */
export function adverseZ(input: StressInput): number {
  if (!Number.isFinite(input.z)) throw new Error('z must be a finite number')
  const signed = input.badWhen === 'high' ? input.z : -input.z
  return Math.min(Z_CAP, Math.max(0, signed))
}

/** 가중 평균 이탈을 0~100 점수로 바꾼다. 100은 모든 지표가 나쁜 방향으로 2σ 이상 벗어난 상태. */
export function stressIndex(inputs: StressInput[]): number {
  if (inputs.length === 0) throw new Error('inputs must not be empty')
  let total = 0
  let weighted = 0
  for (const input of inputs) {
    if (!Number.isFinite(input.weight) || input.weight < 0) throw new Error('weight must be >= 0')
    total += input.weight
    weighted += input.weight * adverseZ(input)
  }
  if (total <= 0) throw new Error('total weight must be > 0')
  return Math.round((weighted / total / Z_CAP) * 100)
}

/** 0~29 안정, 30~59 주의, 60 이상 경보 */
export function stressLevel(score: number): StressLevel {
  if (score >= 60) return 'warning'
  if (score >= 30) return 'watch'
  return 'stable'
}

export type ImpactLabel = 'favorable' | 'neutral' | 'unfavorable'

/** 직업군 영향 점수 범위: −2(매우 불리) ~ +2(매우 유리) */
export const IMPACT_MIN = -2
export const IMPACT_MAX = 2

export function impactLabel(score: number): ImpactLabel {
  if (score >= 0.75) return 'favorable'
  if (score <= -0.75) return 'unfavorable'
  return 'neutral'
}

/**
 * 시나리오별 점수를 시나리오 확률(%)로 가중 평균한다.
 * 확률 합은 100이어야 하고, 점수는 −2 ~ +2 범위여야 한다.
 */
export function expectedImpact<K extends string>(scores: Record<K, number>, probs: Record<K, number>): number {
  const keys = Object.keys(probs) as K[]
  if (keys.length === 0) throw new Error('probs must not be empty')
  let probSum = 0
  let sum = 0
  for (const key of keys) {
    const p = probs[key]
    const s = scores[key]
    if (!Number.isFinite(p) || p < 0) throw new Error(`invalid probability for ${key}`)
    if (!Number.isFinite(s) || s < IMPACT_MIN || s > IMPACT_MAX) throw new Error(`score out of range for ${key}`)
    probSum += p
    sum += p * s
  }
  if (Math.abs(probSum - 100) > 1e-9) throw new Error('probabilities must sum to 100')
  return Math.round((sum / 100) * 100) / 100
}


/**
 * DSR(총부채원리금상환비율, %) = 연간 원리금 상환액 / 연소득 × 100.
 * 은행권 DSR 규제 기준(40%)을 화면의 경보 기준으로 쓴다.
 */
export function dsrPct(monthlyPayment: number, annualIncome: number): number {
  if (!Number.isFinite(monthlyPayment) || monthlyPayment < 0) throw new Error('monthlyPayment must be >= 0')
  if (!Number.isFinite(annualIncome) || annualIncome <= 0) throw new Error('annualIncome must be > 0')
  return Math.round(((monthlyPayment * 12) / annualIncome) * 1000) / 10
}

/** 30% 미만 안정, 30~40% 미만 주의, 40% 이상 경보 */
export function dsrLevel(dsr: number): StressLevel {
  if (dsr >= 40) return 'warning'
  if (dsr >= 30) return 'watch'
  return 'stable'
}
