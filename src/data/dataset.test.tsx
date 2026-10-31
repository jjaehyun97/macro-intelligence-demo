import { renderToString } from 'react-dom/server'
import App, { TABS } from '../App'
import { stressIndex } from '../lib/policy'
import { midpoint } from '../lib/markets'
import { answerQuestion } from '../lib/qa'
import { countries, REFERENCE_CODES } from './countries'
import { buildDataset, horizonsFrom, localizeProbText, ratePath } from './dataset'
import * as base from './mock'
import * as basePolicy from './policy'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const combos = countries.flatMap((c) => REFERENCE_CODES.map((r) => [c.code, r] as const))

describe('helpers', () => {
  it('keeps every horizon summing to 100 with hold >= 10', () => {
    const h = horizonsFrom(40, 35, { '1M': [0.5, 0.4], '6M': [1.15, 1.2], '12M': [1.5, 1.6] })
    for (const p of Object.values(h)) {
      expect(p.up + p.hold + p.down).toBe(100)
      expect(p.hold).toBeGreaterThanOrEqual(10)
    }
    expect(h['3M']).toEqual({ up: 40, hold: 25, down: 35 })
  })

  it('builds 13-point rate paths that never go below zero', () => {
    expect(ratePath(3, 0.25, 'BASE')).toEqual(Array(13).fill(3))
    expect(ratePath(3, 0.25, 'HAWKISH')[12]).toBe(3.25)
    expect(ratePath(0.75, 0.25, 'CRISIS').every((v) => v >= 0)).toBe(true)
    expect(ratePath(39.5, 2.5, 'CRISIS', true)[12]).toBe(49.5)
  })

  it('replaces scenario probabilities inside template text', () => {
    const t = localizeProbText('동결 장기화(55%) · 12개월 46% · 위기 시나리오(8%)', { BASE: 40, HAWKISH: 15, DOVISH: 38, CRISIS: 7 }, 52)
    expect(t).toBe('동결 장기화(40%) · 12개월 52% · 위기 시나리오(7%)')
  })
})

describe('base dataset (KR + US)', () => {
  it('is exactly the original mock data', () => {
    const ds = buildDataset('KR', 'US')
    expect(ds.isBase).toBe(true)
    expect(ds.scenarios).toBe(base.scenarios)
    expect(ds.statements).toBe(basePolicy.statements)
    expect(ds.getTarget('BOK').current).toBe('3.00%')
  })
})

describe.each(combos)('dataset %s + %s', (country, reference) => {
  const ds = buildDataset(country, reference)

  it('has probabilities summing to 100 for every target and horizon', () => {
    for (const t of ds.targets) for (const p of Object.values(t.horizons)) expect(p.up + p.hold + p.down).toBe(100)
    expect(sum(ds.scenarios.map((s) => s.prob))).toBe(100)
  })

  it('matches the domestic 3M probabilities to the scenarios', () => {
    if (ds.isBase) return
    const p = Object.fromEntries(ds.scenarios.map((s) => [s.id, s.prob]))
    const h = ds.getTarget('BOK').horizons['3M']
    expect(h.hold).toBe(p.BASE)
    expect(h.up + h.down).toBe(p.HAWKISH + p.DOVISH + p.CRISIS)
  })

  it('has six agents with weights summing to 1 and valid stress inputs', () => {
    expect(ds.agents.map((a) => a.id).sort()).toEqual(['centralbank', 'financial', 'global', 'growth', 'inflation', 'labor'])
    expect(sum(ds.agents.map((a) => a.weight))).toBeCloseTo(1, 9)
    expect(() => stressIndex(ds.domesticStress)).not.toThrow()
    expect(() => stressIndex(ds.globalStress)).not.toThrow()
  })

  it('uses the selected country and benchmark everywhere', () => {
    const c = countries.find((x) => x.code === country)!
    if (country !== 'KR' && country !== 'US') expect(ds.getTarget('BOK').current).toBe(`${c.policyRate.toFixed(2)}%`)
    expect(ds.statements.every((s) => s.speaker.includes('AI가 쓴 가상 연설'))).toBe(true)
    expect(ds.statements[0].speaker.includes(ds.labels.governor)).toBe(true)
    if (country !== reference) {
      expect(ds.statements.some((s) => s.speaker.includes(ds.labels.refGovernor))).toBe(true)
      expect(ds.govPolicies.some((g) => g.country === reference)).toBe(true)
    }
    expect(ds.govPolicies.some((g) => g.country === country)).toBe(true)
  })

  it('keeps market ranges valid and occupation scores within -2..2', () => {
    for (const a of ds.marketAssets) for (const s of ds.scenarios) expect(() => midpoint(a.scenarios[s.id])).not.toThrow()
    for (const o of ds.occupations) expect(Math.abs(o.now)).toBeLessThanOrEqual(2)
  })
})

describe('switching the benchmark changes the reference parts', () => {
  it('changes the reference rate, global agent and speech (KR + EU vs KR + US)', () => {
    const us = buildDataset('KR', 'US')
    const eu = buildDataset('KR', 'EU')
    expect(eu.getTarget('FED').name).toContain('ECB')
    expect(eu.getTarget('FED').current).toBe('2.00%')
    expect(eu.agents.find((a) => a.id === 'global')!.summary).toContain('유로존')
    expect(eu.statements[1].speaker).toContain('ECB 총재')
    expect(eu.causes.some((c) => c.title.startsWith('미국'))).toBe(false)
    expect(eu.getTarget('USDKRW').name).toBe('KRW/EUR 환율')
    // 국내 부분은 그대로
    expect(eu.getTarget('BOK')).toEqual(us.getTarget('BOK'))
  })
})

describe('App renders per country (SSR)', () => {
  it('shows Türkiye content on every advisory element when TR + CN is selected', () => {
    const html = renderToString(<App initialTab="advisory" initialSettings={{ country: 'TR', reference: 'CN' }} />)
    expect(html).toContain('튀르키예 중앙은행 총재 관점')
    expect(html).toContain('인민은행 총재')
    expect(html).toContain('리라 신뢰 부족')
    expect(html).not.toContain('한국은행 총재 관점')
  })

  it('shows the country policy rate on the dashboard and scenarios', () => {
    expect(renderToString(<App initialTab="dashboard" initialSettings={{ country: 'JP', reference: 'US' }} />)).toContain('일본은행 정책금리')
    expect(renderToString(<App initialTab="scenarios" initialSettings={{ country: 'BR', reference: 'US' }} />)).toContain('Selic 금리')
  })

  it('answers questions with the selected country data', () => {
    const ds = buildDataset('EU', 'US')
    const a = answerQuestion('앞으로 3개월 금리 어떻게 될까?', ds)
    expect(a.text).toContain('ECB 예금금리')
    expect(a.text).toContain('동결 60%')
  })

  it.each(combos)('renders all tabs for %s + %s', (country, reference) => {
    for (const t of TABS) expect(() => renderToString(<App initialTab={t.id} initialSettings={{ country, reference }} />)).not.toThrow()
  })
})
