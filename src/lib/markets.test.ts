import { deriveRange, deriveRanges, formatRange, midpoint, upProbability, weightedMidpoint } from './markets'

const probs = { A: 50, B: 30, C: 20 }
const ranges = { A: [2, 6] as const, B: [-8, -2] as const, C: [-1, 1] as const }

describe('midpoint', () => {
  it('averages bounds', () => {
    expect(midpoint([-4, 10])).toBe(3)
  })
  it('rejects reversed or non-finite ranges', () => {
    expect(() => midpoint([5, 1])).toThrow()
    expect(() => midpoint([Number.NaN, 1])).toThrow()
  })
})

describe('weightedMidpoint', () => {
  it('weights scenario midpoints by probability', () => {
    // 0.5*4 + 0.3*(-5) + 0.2*0 = 0.5
    expect(weightedMidpoint(ranges, probs)).toBe(0.5)
  })
  it('rejects bad probabilities and missing ranges', () => {
    expect(() => weightedMidpoint(ranges, { A: 50, B: 30, C: 10 })).toThrow()
    expect(() => weightedMidpoint(ranges, { A: 110, B: -10, C: 0 })).toThrow()
    expect(() => weightedMidpoint({ A: [1, 2] } as unknown as typeof ranges, probs)).toThrow()
    expect(() => weightedMidpoint({}, {})).toThrow()
  })
})

describe('upProbability', () => {
  it('sums probabilities of scenarios with a positive midpoint (zero is not up)', () => {
    expect(upProbability(ranges, probs)).toBe(50)
  })
})

describe('deriveRange', () => {
  it('scales by beta and widens by the idiosyncratic band', () => {
    expect(deriveRange([-10, 4], 1.5, 2)).toEqual([-17, 8])
  })
  it('keeps lower <= upper and rounds to integers', () => {
    const [lo, hi] = deriveRange([-3, 4], 1.25, 0.4)
    expect(lo).toBeLessThanOrEqual(hi)
    expect(Number.isInteger(lo) && Number.isInteger(hi)).toBe(true)
  })
  it('rejects non-positive beta, negative extra and reversed ranges', () => {
    expect(() => deriveRange([-1, 1], 0, 1)).toThrow()
    expect(() => deriveRange([-1, 1], -1, 1)).toThrow()
    expect(() => deriveRange([-1, 1], 1, -1)).toThrow()
    expect(() => deriveRange([2, 1], 1, 0)).toThrow()
  })
  it('applies to every scenario', () => {
    expect(deriveRanges({ A: [0, 2] as const, B: [-4, -2] as const }, 2, 1)).toEqual({ A: [-1, 5], B: [-9, -3] })
  })
})

describe('formatRange', () => {
  it('formats signs', () => {
    expect(formatRange([-8, -2])).toBe('−8~−2%')
    expect(formatRange([0, 5])).toBe('0~+5%')
    expect(formatRange([-3, 4])).toBe('−3~+4%')
  })
})
