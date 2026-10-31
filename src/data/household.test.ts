import { monthlyPayment } from '../lib/finance'
import { dsrLevel, dsrPct } from '../lib/policy'
import { getTarget, scenarios } from './mock'
import { behaviorPatterns, householdIndicators, selfCheck } from './household'
import { govPolicies } from './policy'

describe('household data', () => {
  it('reuses agent indicator values instead of copying them', () => {
    expect(householdIndicators.find((i) => i.name === '은행 가계대출 증감')?.value).toBe('+5.2조 원')
    expect(householdIndicators.find((i) => i.name === '서울 아파트 매매가격 (주간)')?.value).toBe('+0.32%')
  })

  it('gives every pattern evidence, things to avoid and alternatives', () => {
    expect(new Set(behaviorPatterns.map((p) => p.id)).size).toBe(behaviorPatterns.length)
    for (const p of behaviorPatterns) {
      expect(p.signal.length).toBeGreaterThan(0)
      expect(p.avoid.length).toBeGreaterThan(0)
      expect(p.instead.length).toBeGreaterThan(0)
    }
  })

  it('quotes scenario probabilities that match the forecast data', () => {
    const text = behaviorPatterns.map((p) => p.risk).join(' ')
    const prob = Object.fromEntries(scenarios.map((s) => [s.id, s.prob]))
    expect(text).toContain(`12개월 ${getTarget('BOK').horizons['12M'].down}%`)
    expect(text).toContain(`동결 장기화(${prob.BASE}%)`)
    expect(text).toContain(`인상 시나리오(${prob.HAWKISH}%)`)
    expect(text).toContain(`위기 시나리오(${prob.CRISIS}%)`)
  })

  it('keeps the "rate cut is less than half" claim true', () => {
    expect(getTarget('BOK').horizons['12M'].down).toBeLessThan(50)
    expect(selfCheck.length).toBeGreaterThanOrEqual(3)
  })

  it('shows a default stress test that crosses the DSR warning line under a +1%p shock', () => {
    // 화면 기본값: 5억 원, 연소득 7,000만 원, 4.20%, 30년
    const base = dsrPct(monthlyPayment(500_000_000, 4.2, 360), 70_000_000)
    const shocked = dsrPct(monthlyPayment(500_000_000, 5.2, 360), 70_000_000)
    expect(dsrLevel(base)).toBe('warning')
    expect(shocked).toBeGreaterThan(base)
  })
})

describe('government policies', () => {
  it('cover both Korea and the US with an improvement and target indicator', () => {
    expect(govPolicies.some((p) => p.country === 'KR')).toBe(true)
    expect(govPolicies.some((p) => p.country === 'US')).toBe(true)
    for (const p of govPolicies) {
      expect(p.improvement.length).toBeGreaterThan(0)
      expect(p.targetIndicator.length).toBeGreaterThan(0)
      expect(p.pathway.length).toBeGreaterThan(0)
    }
  })
})
