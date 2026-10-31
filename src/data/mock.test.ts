import { agents, backtest, crossChecks, getTarget, HORIZONS, scenarios, targets, type TargetId } from './mock'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('mock data contract', () => {
  it('every target horizon sums to 100%', () => {
    for (const t of targets) {
      for (const h of HORIZONS) {
        const p = t.horizons[h]
        expect(p.up + p.hold + p.down, `${t.id} ${h}`).toBe(100)
      }
    }
  })

  it('scenario probabilities sum to 100% and paths start at the current rate', () => {
    expect(sum(scenarios.map((s) => s.prob))).toBe(100)
    for (const s of scenarios) {
      expect(s.ratePath, s.id).toHaveLength(13)
      expect(s.ratePath[0], s.id).toBe(3)
    }
  })

  it('scenario paths at 3 months reproduce the BOK 3M forecast', () => {
    const at3m = { up: 0, hold: 0, down: 0 }
    for (const s of scenarios) {
      const delta = s.ratePath[3] - s.ratePath[0]
      if (delta > 0) at3m.up += s.prob
      else if (delta < 0) at3m.down += s.prob
      else at3m.hold += s.prob
    }
    expect(at3m).toEqual(getTarget('BOK').horizons['3M'])
  })

  it('agent weights sum to 1 and scores stay within [0, 1]', () => {
    expect(sum(agents.map((a) => a.weight))).toBeCloseTo(1, 9)
    for (const a of agents) {
      expect(a.strength, a.id).toBeGreaterThanOrEqual(0)
      expect(a.strength, a.id).toBeLessThanOrEqual(1)
      expect(a.confidence, a.id).toBeGreaterThanOrEqual(0)
      expect(a.confidence, a.id).toBeLessThanOrEqual(1)
      expect(a.indicators.length, a.id).toBeGreaterThan(0)
    }
  })

  it('cross-check weights move in the direction of the verdict', () => {
    for (const c of crossChecks) {
      expect(c.weightBefore).toBeGreaterThanOrEqual(0)
      expect(c.weightAfter).toBeLessThanOrEqual(1)
      if (c.verdict === 'CONSISTENT') expect(c.weightAfter, c.id).toBeGreaterThanOrEqual(c.weightBefore)
      else expect(c.weightAfter, c.id).toBeLessThan(c.weightBefore)
    }
  })

  it('backtest history probabilities sum to 100%', () => {
    for (const r of backtest.history) {
      expect(r.probs.up + r.probs.hold + r.probs.down, r.label).toBe(100)
    }
  })

  it('getTarget rejects unknown ids', () => {
    expect(() => getTarget('XXX' as TargetId)).toThrow()
  })
})
