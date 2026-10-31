/**
 * 전세계 전망 리포트의 결정론적 판정.
 * 국가별 3M 확률로 정책 기조(긴축·중립·완화)를 정하고, GDP 비중으로 가중한 정책 기조 지수를 계산한다.
 */
import type { OutcomePct } from '../data/mock'
import { expectedValue } from './finance'

export type Bias = 'tightening' | 'neutral' | 'easing'

/** 인하 확률 − 인상 확률이 margin(%p) 이상이면 완화 쪽, −margin 이하면 긴축 쪽, 그 사이는 중립. */
export function policyBias(p: OutcomePct, margin = 10): Bias {
  for (const v of [p.up, p.hold, p.down]) if (!Number.isFinite(v) || v < 0) throw new Error('probabilities must be >= 0')
  if (Math.abs(p.up + p.hold + p.down - 100) > 1e-9) throw new Error('probabilities must sum to 100')
  if (!Number.isFinite(margin) || margin < 0) throw new Error('margin must be >= 0')
  const diff = p.down - p.up
  if (diff >= margin) return 'easing'
  if (diff <= -margin) return 'tightening'
  return 'neutral'
}

/**
 * GDP 가중 정책 기조 지수(−1 긴축 ~ +1 완화) = Σ w·(인하 − 인상)/100 ÷ Σ w. 소수 둘째 자리.
 */
export function stanceIndex(items: readonly { weight: number; probs: OutcomePct }[]): number {
  const v = expectedValue(items.map((i) => ({ weight: i.weight, value: (i.probs.down - i.probs.up) / 100 })))
  return Math.round(v * 100) / 100
}

export function stanceLabel(index: number): string {
  if (index >= 0.1) return '전세계 완화 쪽'
  if (index <= -0.1) return '전세계 긴축 쪽'
  return '방향 탐색 (국가별 엇갈림)'
}
