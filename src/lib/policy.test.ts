import { adverseZ, dsrLevel, dsrPct, expectedImpact, impactLabel, stressIndex, stressLevel } from './policy'

describe('dsrPct / dsrLevel', () => {
  it('computes annual payment over income in %', () => {
    // 월 250만 원 × 12 / 연 7,500만 원 = 40%
    expect(dsrPct(2_500_000, 75_000_000)).toBe(40)
    expect(dsrPct(0, 50_000_000)).toBe(0)
  })

  it('rejects zero/negative income and negative payment', () => {
    expect(() => dsrPct(1_000_000, 0)).toThrow()
    expect(() => dsrPct(1_000_000, -1)).toThrow()
    expect(() => dsrPct(-1, 50_000_000)).toThrow()
    expect(() => dsrPct(Number.NaN, 50_000_000)).toThrow()
  })

  it.each([
    [29.9, 'stable'],
    [30, 'watch'],
    [39.9, 'watch'],
    [40, 'warning'],
  ])('%d%% → %s', (dsr, level) => {
    expect(dsrLevel(dsr)).toBe(level)
  })
})

describe('adverseZ', () => {
  it('counts only the bad direction', () => {
    expect(adverseZ({ z: 1.2, badWhen: 'high', weight: 1 })).toBe(1.2)
    expect(adverseZ({ z: -1.2, badWhen: 'high', weight: 1 })).toBe(0)
    expect(adverseZ({ z: -0.7, badWhen: 'low', weight: 1 })).toBeCloseTo(0.7)
    expect(adverseZ({ z: 0.6, badWhen: 'low', weight: 1 })).toBe(0)
  })

  it('caps extreme deviations at 2', () => {
    expect(adverseZ({ z: 5, badWhen: 'high', weight: 1 })).toBe(2)
  })

  it('rejects non-finite z', () => {
    expect(() => adverseZ({ z: Number.NaN, badWhen: 'high', weight: 1 })).toThrow()
  })
})

describe('stressIndex', () => {
  it('is 0 when every indicator moves in a good direction', () => {
    expect(stressIndex([{ z: -1, badWhen: 'high', weight: 1 }, { z: 1, badWhen: 'low', weight: 1 }])).toBe(0)
  })

  it('is 100 when every indicator is 2σ or more in the bad direction', () => {
    expect(stressIndex([{ z: 3, badWhen: 'high', weight: 0.5 }, { z: -2, badWhen: 'low', weight: 0.5 }])).toBe(100)
  })

  it('uses weights', () => {
    // (0.75 * 2 + 0.25 * 0) / 1 / 2 = 0.75
    expect(stressIndex([{ z: 2, badWhen: 'high', weight: 0.75 }, { z: 0, badWhen: 'high', weight: 0.25 }])).toBe(75)
  })

  it('rejects empty input, negative weights and zero total weight', () => {
    expect(() => stressIndex([])).toThrow()
    expect(() => stressIndex([{ z: 1, badWhen: 'high', weight: -1 }])).toThrow()
    expect(() => stressIndex([{ z: 1, badWhen: 'high', weight: 0 }])).toThrow()
  })
})

describe('stressLevel', () => {
  it.each([
    [0, 'stable'],
    [29, 'stable'],
    [30, 'watch'],
    [59, 'watch'],
    [60, 'warning'],
    [100, 'warning'],
  ])('%i → %s', (score, level) => {
    expect(stressLevel(score)).toBe(level)
  })
})

describe('impactLabel', () => {
  it.each([
    [2, 'favorable'],
    [0.75, 'favorable'],
    [0.74, 'neutral'],
    [0, 'neutral'],
    [-0.74, 'neutral'],
    [-0.75, 'unfavorable'],
    [-2, 'unfavorable'],
  ])('%d → %s', (score, label) => {
    expect(impactLabel(score)).toBe(label)
  })
})

describe('expectedImpact', () => {
  it('weights scenario scores by probability', () => {
    expect(expectedImpact({ A: 1, B: -1 }, { A: 75, B: 25 })).toBe(0.5)
  })

  it('returns the score itself when one scenario is certain', () => {
    expect(expectedImpact({ A: -1.4, B: 2 }, { A: 100, B: 0 })).toBe(-1.4)
  })

  it('rejects probabilities that do not sum to 100', () => {
    expect(() => expectedImpact({ A: 1, B: 0 }, { A: 60, B: 30 })).toThrow()
  })

  it('rejects negative probabilities, out-of-range or missing scores', () => {
    expect(() => expectedImpact({ A: 1, B: 0 }, { A: 110, B: -10 })).toThrow()
    expect(() => expectedImpact({ A: 2.5, B: 0 }, { A: 50, B: 50 })).toThrow()
    expect(() => expectedImpact({ A: 1 } as Record<'A' | 'B', number>, { A: 50, B: 50 })).toThrow()
  })

  it('rejects empty probabilities', () => {
    expect(() => expectedImpact({}, {})).toThrow()
  })
})
