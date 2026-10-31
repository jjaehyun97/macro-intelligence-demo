import { midpoint, upProbability, weightedMidpoint } from '../lib/markets'
import { assetImpacts, getTarget, scenarios, type ScenarioId } from './mock'
import { linkages, marketAssets, sectorImpacts } from './markets'

const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
const sign = (v: number) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat')

describe('market assets', () => {
  it('have unique ids and cover equity, crypto and commodity', () => {
    expect(new Set(marketAssets.map((a) => a.id)).size).toBe(marketAssets.length)
    for (const cls of ['equity', 'crypto', 'commodity']) expect(marketAssets.some((a) => a.cls === cls)).toBe(true)
  })

  it('have valid ranges for every scenario and compute an expected move', () => {
    for (const a of marketAssets) {
      for (const s of scenarios) expect(() => midpoint(a.scenarios[s.id])).not.toThrow()
      expect(() => weightedMidpoint(a.scenarios, probs)).not.toThrow()
      const up = upProbability(a.scenarios, probs)
      expect(up).toBeGreaterThanOrEqual(0)
      expect(up).toBeLessThanOrEqual(100)
    }
  })

  it('reuse the WTI value from the agent indicators', () => {
    expect(marketAssets.find((a) => a.id === 'wti')?.current).toBe('$86.4')
  })

  it('agree with the summary direction table on the scenarios tab (KOSPI, gold)', () => {
    const pairs: [string, string][] = [
      ['kospi', '국내 주식 (KOSPI)'],
      ['gold', '금 가격'],
    ]
    for (const [id, name] of pairs) {
      const asset = marketAssets.find((a) => a.id === id)!
      const summary = assetImpacts.find((a) => a.asset === name)!
      for (const s of scenarios) {
        if (summary.impacts[s.id] === 'flat') continue // 요약표의 '−'는 범위가 0을 걸치는 경우
        expect(sign(midpoint(asset.scenarios[s.id]))).toBe(summary.impacts[s.id])
      }
    }
  })

  it('give each asset drivers, watch indicators and a risk note', () => {
    for (const a of marketAssets) {
      expect(a.drivers.length).toBeGreaterThan(0)
      expect(a.watch.length).toBeGreaterThan(0)
      expect(a.risk.length).toBeGreaterThan(0)
    }
  })
})

describe('sectors and linkages', () => {
  it('include both Korean and US sectors with all scenarios', () => {
    expect(sectorImpacts.some((s) => s.region === '한국')).toBe(true)
    expect(sectorImpacts.some((s) => s.region === '미국')).toBe(true)
    for (const s of sectorImpacts) for (const sc of scenarios) expect(s.impacts[sc.id]).toMatch(/up|down|flat/)
  })

  it('have linkage notes', () => {
    expect(linkages.length).toBeGreaterThanOrEqual(3)
    expect(getTarget('BOK')).toBeDefined()
  })
})
