import { expectedImpact, IMPACT_MAX, IMPACT_MIN, stressIndex, stressLevel } from '../lib/policy'
import { getTarget, scenarios } from './mock'
import { causes, domesticStress, globalStress, occupations, policyTriggers, prescriptions, statements } from './policy'

const scenarioProbs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<
  (typeof scenarios)[number]['id'],
  number
>

describe('stress inputs', () => {
  it.each([
    ['domestic', domesticStress],
    ['global', globalStress],
  ])('%s weights sum to 1', (_, rows) => {
    expect(rows.reduce((sum, r) => sum + r.weight, 0)).toBeCloseTo(1, 9)
  })

  it('reads z-scores from the agent indicators', () => {
    const loans = domesticStress.find((r) => r.label === '가계대출 증가')
    expect(loans?.value).toBe('+5.2조 원')
    expect(loans?.z).toBe(1.3)
  })

  it('matches the levels described on screen (국내 주의, 대외 경보)', () => {
    expect(stressLevel(stressIndex(domesticStress))).toBe('watch')
    expect(stressLevel(stressIndex(globalStress))).toBe('warning')
  })
})

describe('advisory content', () => {
  it('has causes for both domestic and global scope', () => {
    expect(causes.some((c) => c.scope === '국내')).toBe(true)
    expect(causes.some((c) => c.scope === '대외')).toBe(true)
    causes.forEach((c) => expect(c.evidence.length).toBeGreaterThan(0))
  })

  it('labels statements as AI-written, not real speeches', () => {
    statements.forEach((s) => expect(s.speaker).toContain('AI가 쓴 가상 연설'))
  })

  it('has unique, consecutive prescription priorities with a KPI', () => {
    expect(prescriptions.map((p) => p.priority)).toEqual(prescriptions.map((_, i) => i + 1))
    prescriptions.forEach((p) => expect(p.kpi.length).toBeGreaterThan(0))
  })

  it('maps every trigger to a known scenario', () => {
    const ids = new Set(scenarios.map((s) => s.id))
    policyTriggers.forEach((t) => expect(ids.has(t.scenario)).toBe(true))
  })
})

describe('occupations', () => {
  it('have unique ids', () => {
    expect(new Set(occupations.map((o) => o.id)).size).toBe(occupations.length)
  })

  it('keep every score within −2 ~ +2 and give at least two pieces of advice', () => {
    for (const o of occupations) {
      for (const s of [o.now, ...Object.values(o.scenarios)]) {
        expect(s).toBeGreaterThanOrEqual(IMPACT_MIN)
        expect(s).toBeLessThanOrEqual(IMPACT_MAX)
      }
      expect(o.advice.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('compute an expected score for every occupation from scenario probabilities', () => {
    occupations.forEach((o) => expect(() => expectedImpact(o.scenarios, scenarioProbs)).not.toThrow())
  })

  it('include both winners and losers under the current rate', () => {
    expect(occupations.some((o) => o.now >= 0.75)).toBe(true)
    expect(occupations.some((o) => o.now <= -0.75)).toBe(true)
  })

  it('quote probabilities that match the forecast data', () => {
    const text = occupations.flatMap((o) => o.advice).join(' ')
    expect(text).toContain(`동결 장기화(${scenarioProbs.BASE}%)`)
    expect(text).toContain(`12개월 ${getTarget('BOK').horizons['12M'].down}%`)
  })
})
