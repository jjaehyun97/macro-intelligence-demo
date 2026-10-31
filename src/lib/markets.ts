/**
 * 자산시장 영향 탭의 결정론적 계산.
 * 시나리오별 예상 변동 범위(%)를 시나리오 확률로 합쳐 "확률 가중 중앙값"과 "상승 확률"을 낸다.
 */

/** [하단, 상단] 예상 변동률(%) */
export type Range = readonly [number, number]

export function midpoint([lo, hi]: Range): number {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) throw new Error('range must be finite')
  if (lo > hi) throw new Error('range lower bound must be <= upper bound')
  return (lo + hi) / 2
}

function checkProbs(probs: Record<string, number>): void {
  const values = Object.values(probs)
  if (values.length === 0) throw new Error('probs must not be empty')
  if (values.some((p) => !Number.isFinite(p) || p < 0)) throw new Error('probabilities must be >= 0')
  if (Math.abs(values.reduce((a, b) => a + b, 0) - 100) > 1e-9) throw new Error('probabilities must sum to 100')
}

/** 시나리오 확률(%)로 가중한 중앙값(%), 소수 첫째 자리 */
export function weightedMidpoint<K extends string>(ranges: Record<K, Range>, probs: Record<K, number>): number {
  checkProbs(probs)
  let sum = 0
  for (const key of Object.keys(probs) as K[]) {
    const range = ranges[key]
    if (!range) throw new Error(`missing range for ${key}`)
    sum += probs[key] * midpoint(range)
  }
  return Math.round((sum / 100) * 10) / 10
}

/** 중앙값이 0보다 큰 시나리오들의 확률 합(%) */
export function upProbability<K extends string>(ranges: Record<K, Range>, probs: Record<K, number>): number {
  checkProbs(probs)
  let up = 0
  for (const key of Object.keys(probs) as K[]) {
    const range = ranges[key]
    if (!range) throw new Error(`missing range for ${key}`)
    if (midpoint(range) > 0) up += probs[key]
  }
  return up
}

/** "+3~+8%" 형식 */
export function formatRange([lo, hi]: Range): string {
  const f = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`
  return `${f(lo)}~${f(hi)}%`
}


/**
 * 기준 자산의 범위로 개별 자산 범위를 추정한다(관심 자산 추가 기능).
 * [lo·β − extra, hi·β + extra]를 정수로 반올림. β는 기준 자산 대비 민감도(> 0), extra는 개별 요인 변동 폭(%p, ≥ 0).
 */
export function deriveRange(range: Range, beta: number, extra: number): Range {
  midpoint(range) // 범위 유효성 검사
  if (!Number.isFinite(beta) || beta <= 0) throw new Error('beta must be > 0')
  if (!Number.isFinite(extra) || extra < 0) throw new Error('extra must be >= 0')
  const [lo, hi] = range
  return [Math.round(lo * beta - extra), Math.round(hi * beta + extra)]
}

export function deriveRanges<K extends string>(ranges: Record<K, Range>, beta: number, extra: number): Record<K, Range> {
  const out = {} as Record<K, Range>
  for (const key of Object.keys(ranges) as K[]) out[key] = deriveRange(ranges[key], beta, extra)
  return out
}
