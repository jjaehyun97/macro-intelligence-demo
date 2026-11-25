import {
  brierScore,
  compareLoanScenarios,
  depositInterestChange,
  expectedValue,
  monthlyPayment,
  policyPressureIndex,
  pressureLabel,
  pressureToProbabilities,
  simulateLoan,
  toPercentages,
  type AgentSignalLike,
  type Direction,
} from './finance'

describe('monthlyPayment', () => {
  it('matches the standard amortization formula', () => {
    // 100,000원, 연 12%(월 1%), 12개월 → 약 8,884.88원
    expect(monthlyPayment(100_000, 12, 12)).toBeCloseTo(8884.88, 2)
  })

  it('splits principal evenly when the rate is 0', () => {
    expect(monthlyPayment(1200, 0, 12)).toBe(100)
  })

  it('returns 0 for a fully repaid loan', () => {
    expect(monthlyPayment(0, 4.2, 360)).toBe(0)
  })

  it.each([
    [-1, 4, 12],
    [100, -0.1, 12],
    [100, 4, 0],
    [100, 4, 1.5],
    [Number.NaN, 4, 12],
    [100, Number.POSITIVE_INFINITY, 12],
  ])('rejects invalid input (%s, %s, %s)', (principal, rate, months) => {
    expect(() => monthlyPayment(principal, rate, months)).toThrow(RangeError)
  })
})

describe('simulateLoan', () => {
  it('equals standard amortization when rates do not change', () => {
    const r = simulateLoan({ principal: 100_000, annualRatePct: 12, totalMonths: 12, rateDeltas: [] })
    expect(r.firstPayment).toBeCloseTo(8884.88, 2)
    expect(r.lastPayment).toBeCloseTo(8884.88, 2)
    expect(r.totalInterest).toBeCloseTo(6618.55, 1)
    expect(r.endingBalance).toBeCloseTo(0, 6)
  })

  it('charges more interest when rates rise and less when they fall', () => {
    const base = { principal: 300_000_000, annualRatePct: 4.2, totalMonths: 360 }
    const flat = simulateLoan({ ...base, rateDeltas: [0] })
    const up = simulateLoan({ ...base, rateDeltas: [0, 0, 0, 0.25] })
    const down = simulateLoan({ ...base, rateDeltas: [0, 0, 0, -0.25] })
    expect(up.totalInterest).toBeGreaterThan(flat.totalInterest)
    expect(down.totalInterest).toBeLessThan(flat.totalInterest)
    expect(up.lastPayment).toBeGreaterThan(up.firstPayment)
    expect(down.lastPayment).toBeLessThan(down.firstPayment)
  })

  it('keeps the last delta when the path is shorter than the horizon', () => {
    const base = { principal: 1_000_000, annualRatePct: 5, totalMonths: 24 }
    const short = simulateLoan({ ...base, rateDeltas: [0.5] })
    const full = simulateLoan({ ...base, rateDeltas: Array<number>(12).fill(0.5) })
    expect(short.totalInterest).toBeCloseTo(full.totalInterest, 6)
  })

  it('floors the rate at 0%', () => {
    const r = simulateLoan({ principal: 1200, annualRatePct: 0.5, totalMonths: 12, rateDeltas: [-2] })
    expect(r.totalInterest).toBe(0)
    expect(r.firstPayment).toBe(100)
  })

  it('stops at the remaining term when it is shorter than the horizon', () => {
    const r = simulateLoan({ principal: 600, annualRatePct: 0, totalMonths: 6, rateDeltas: [] })
    expect(r.totalPayment).toBeCloseTo(600, 9)
    expect(r.endingBalance).toBeCloseTo(0, 9)
  })

  it('rejects invalid input', () => {
    const ok = { principal: 1000, annualRatePct: 4, totalMonths: 12, rateDeltas: [] as number[] }
    expect(() => simulateLoan({ ...ok, rateDeltas: [Number.NaN] })).toThrow(RangeError)
    expect(() => simulateLoan({ ...ok, horizon: 0 })).toThrow(RangeError)
    expect(() => simulateLoan({ ...ok, principal: -1 })).toThrow(RangeError)
    expect(() => simulateLoan({ ...ok, totalMonths: 0 })).toThrow(RangeError)
  })
})

describe('depositInterestChange', () => {
  it('computes the simple interest change over the horizon', () => {
    // 1,200만원, +0.25%p를 12개월 유지 → +30,000원
    expect(depositInterestChange(12_000_000, [0.25])).toBeCloseTo(30_000, 6)
  })

  it('is zero without rate changes', () => {
    expect(depositInterestChange(5_000_000, [])).toBe(0)
  })

  it('follows the path month by month', () => {
    // 첫 6개월 0, 이후 6개월 −0.5%p → −30,000원
    expect(depositInterestChange(12_000_000, [0, 0, 0, 0, 0, 0, -0.5])).toBeCloseTo(-30_000, 6)
  })

  it('rejects invalid input', () => {
    expect(() => depositInterestChange(-1, [])).toThrow(RangeError)
    expect(() => depositInterestChange(1000, [Number.NaN])).toThrow(RangeError)
    expect(() => depositInterestChange(1000, [], 0)).toThrow(RangeError)
  })
})

describe('expectedValue', () => {
  it('weights values by probability', () => {
    expect(expectedValue([{ weight: 55, value: 10 }, { weight: 45, value: 20 }])).toBeCloseTo(14.5, 9)
  })

  it('rejects empty, negative and zero-sum weights', () => {
    expect(() => expectedValue([])).toThrow(RangeError)
    expect(() => expectedValue([{ weight: -1, value: 1 }])).toThrow(RangeError)
    expect(() => expectedValue([{ weight: 0, value: 1 }])).toThrow(RangeError)
  })
})

describe('brierScore', () => {
  it('is 0 for a perfect forecast', () => {
    expect(brierScore([{ probs: [0, 1, 0], outcome: 1 }])).toBe(0)
  })

  it('is 2 for a confident wrong forecast', () => {
    expect(brierScore([{ probs: [1, 0, 0], outcome: 2 }])).toBe(2)
  })

  it('averages over records', () => {
    expect(brierScore([{ probs: [1 / 3, 1 / 3, 1 / 3], outcome: 0 }])).toBeCloseTo(2 / 3, 9)
    expect(
      brierScore([
        { probs: [0, 1, 0], outcome: 1 },
        { probs: [1, 0, 0], outcome: 2 },
      ]),
    ).toBe(1)
  })

  it.each([
    ['empty records', []],
    ['probabilities not summing to 1', [{ probs: [0.5, 0.4, 0], outcome: 0 }]],
    ['outcome out of range', [{ probs: [0.5, 0.5], outcome: 2 }]],
    ['negative probability', [{ probs: [-0.1, 1.1], outcome: 0 }]],
    ['single category', [{ probs: [1], outcome: 0 }]],
  ])('rejects %s', (_label, records) => {
    expect(() => brierScore(records)).toThrow(RangeError)
  })
})

describe('toPercentages', () => {
  it('always sums to 100', () => {
    expect(toPercentages([1, 1, 1])).toEqual([34, 33, 33])
    expect(toPercentages([0.1, 0.55, 0.35])).toEqual([10, 55, 35])
    const odd = toPercentages([0.336, 0.557, 0.107])
    expect(odd.reduce((a, b) => a + b, 0)).toBe(100)
  })

  it('handles a dominant weight', () => {
    expect(toPercentages([0, 5])).toEqual([0, 100])
  })

  it.each([[[]], [[0, 0]], [[-1, 2]], [[Number.NaN, 1]]])('rejects %j', (weights) => {
    expect(() => toPercentages(weights)).toThrow(RangeError)
  })
})

describe('policyPressureIndex', () => {
  const s = (direction: Direction, strength = 1, confidence = 1, weight = 1): AgentSignalLike => ({
    direction,
    strength,
    confidence,
    weight,
  })

  it('is +1 when every axis is fully hawkish and −1 when fully dovish', () => {
    expect(policyPressureIndex([s('HAWKISH'), s('HAWKISH')])).toBe(1)
    expect(policyPressureIndex([s('DOVISH'), s('DOVISH')])).toBe(-1)
  })

  it('is 0 for neutral or balanced signals', () => {
    expect(policyPressureIndex([s('NEUTRAL')])).toBe(0)
    expect(policyPressureIndex([s('HAWKISH', 0.5), s('DOVISH', 0.5)])).toBe(0)
  })

  it('weights by weight × confidence', () => {
    expect(policyPressureIndex([s('HAWKISH', 1, 1, 3), s('DOVISH', 1, 1, 1)])).toBeCloseTo(0.5, 12)
  })

  it('returns 0 when no signal has confidence', () => {
    expect(policyPressureIndex([s('HAWKISH', 1, 0)])).toBe(0)
  })

  it('rejects empty and out-of-range signals', () => {
    expect(() => policyPressureIndex([])).toThrow(RangeError)
    expect(() => policyPressureIndex([s('HAWKISH', 1.2)])).toThrow(RangeError)
    expect(() => policyPressureIndex([s('HAWKISH', 1, -0.1)])).toThrow(RangeError)
    expect(() => policyPressureIndex([s('HAWKISH', 1, 1, -1)])).toThrow(RangeError)
  })
})

describe('pressureToProbabilities', () => {
  const anchor = { p0: -0.05, probs: { up: 10, hold: 55, down: 35 } }

  it('reproduces the anchor at p0', () => {
    const r = pressureToProbabilities(-0.05, anchor)
    expect(r.up).toBeCloseTo(0.1, 9)
    expect(r.hold).toBeCloseTo(0.55, 9)
    expect(r.down).toBeCloseTo(0.35, 9)
  })

  it('moves probability toward hikes when pressure rises', () => {
    const r = pressureToProbabilities(0.25, anchor)
    expect(r.up).toBeGreaterThan(0.1)
    expect(r.down).toBeLessThan(0.35)
    expect(r.up + r.hold + r.down).toBeCloseTo(1, 12)
  })

  it('stays a valid distribution at the extremes', () => {
    for (const p of [-1, 1]) {
      const r = pressureToProbabilities(p, anchor)
      for (const v of [r.up, r.hold, r.down]) {
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThan(1)
      }
      expect(r.up + r.hold + r.down).toBeCloseTo(1, 12)
    }
  })

  it('rejects negative or all-zero anchor probabilities', () => {
    expect(() => pressureToProbabilities(0, { p0: 0, probs: { up: -1, hold: 60, down: 41 } })).toThrow(RangeError)
    expect(() => pressureToProbabilities(0, { p0: 0, probs: { up: 0, hold: 0, down: 0 } })).toThrow(RangeError)
  })

  it('accepts a 0% anchor from a rounded real forecast and keeps it near zero', () => {
    const r = pressureToProbabilities(0, { p0: 0, probs: { up: 42, hold: 58, down: 0 } })
    expect(r.up + r.hold + r.down).toBeCloseTo(1, 12)
    expect(r.down).toBeGreaterThan(0)
    expect(r.down).toBeLessThan(0.002)
    expect(r.up).toBeCloseTo(0.42, 2)
  })
})

describe('pressureLabel', () => {
  it.each([
    [-0.5, '완화 압력 강함'],
    [-0.3, '완화 압력 강함'],
    [-0.1, '완화 우위'],
    [-0.05, '약한 완화 우위'],
    [-0.02, '중립'],
    [0, '중립'],
    [0.02, '중립'],
    [0.05, '약한 긴축 우위'],
    [0.1, '긴축 우위'],
    [0.3, '긴축 압력 강함'],
  ])('maps %s to %s', (p, label) => {
    expect(pressureLabel(p)).toBe(label)
  })
})


describe('compareLoanScenarios', () => {
  const base = { principal: 100_000_000, totalMonths: 360, deposit: 12_000_000 }

  it('marks the variable rate cheaper only where it costs less', () => {
    const r = compareLoanScenarios({ ...base, variableRatePct: 4, fixedRatePct: 4.1 }, [
      { id: 'flat', prob: 60, ratePath: [3, 3] },
      { id: 'hike', prob: 40, ratePath: [3, 4] },
    ])
    expect(r.rows[0].variableCheaper).toBe(true)
    expect(r.rows[1].variableCheaper).toBe(false)
    expect(r.variableFavoredProb).toBeCloseTo(0.6, 12)
    // hike: 11개월간 +1%p → 1,200만 × 1% × 11/12 = 110,000원, 기대값 40% → 44,000원
    expect(r.expectedDepositChange).toBeCloseTo(44_000, 6)
  })

  it('matches the fixed simulation when paths are flat and rates are equal', () => {
    const r = compareLoanScenarios({ ...base, variableRatePct: 4, fixedRatePct: 4 }, [{ id: 'flat', prob: 1, ratePath: [3] }])
    expect(r.rows[0].variable.totalInterest).toBeCloseTo(r.fixed.totalInterest, 6)
    expect(r.expectedVariableInterest).toBeCloseTo(r.fixed.totalInterest, 6)
    expect(r.variableFavoredProb).toBe(0)
  })

  it('rejects empty scenario lists, empty paths and zero probabilities', () => {
    const input = { ...base, variableRatePct: 4, fixedRatePct: 4 }
    expect(() => compareLoanScenarios(input, [])).toThrow(RangeError)
    expect(() => compareLoanScenarios(input, [{ id: 'x', prob: 1, ratePath: [] }])).toThrow(RangeError)
    expect(() => compareLoanScenarios(input, [{ id: 'x', prob: 0, ratePath: [3] }])).toThrow(RangeError)
  })
})
