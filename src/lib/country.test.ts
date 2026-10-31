import { countryStress, crossFxChangePct, rateGapPp } from './country'

describe('countryStress', () => {
  it('is 0 when everything is in a good direction', () => {
    expect(countryStress({ inflation: -1, growth: 1, labor: 1, credit: -1, fx: 1 })).toEqual({ score: 0, level: 'stable' })
  })

  it('is 100 when everything is 2σ or more in a bad direction', () => {
    expect(countryStress({ inflation: 3, growth: -2, labor: -2, credit: 2, fx: -5 })).toEqual({ score: 100, level: 'warning' })
  })

  it('weights growth and inflation more than credit and fx', () => {
    const growthOnly = countryStress({ inflation: 0, growth: -2, labor: 0, credit: 0, fx: 0 }).score
    const fxOnly = countryStress({ inflation: 0, growth: 0, labor: 0, credit: 0, fx: -2 }).score
    expect(growthOnly).toBe(25)
    expect(fxOnly).toBe(15)
  })

  it('rejects non-finite z', () => {
    expect(() => countryStress({ inflation: Number.NaN, growth: 0, labor: 0, credit: 0, fx: 0 })).toThrow()
  })
})

describe('rateGapPp', () => {
  it('subtracts the reference rate', () => {
    expect(rateGapPp(3, 4.25)).toBe(-1.25)
    expect(rateGapPp(39.5, 4.25)).toBe(35.25)
  })
  it('rejects non-finite input', () => {
    expect(() => rateGapPp(Number.POSITIVE_INFINITY, 1)).toThrow()
  })
})

describe('crossFxChangePct', () => {
  it('equals the USD change when the reference is the dollar', () => {
    expect(crossFxChangePct(-2.1, 0)).toBe(-2.1)
  })
  it('compounds two dollar changes', () => {
    // (1 - 0.021) / (1 - 0.009) - 1 = -1.21%
    expect(crossFxChangePct(-2.1, -0.9)).toBe(-1.2)
    expect(crossFxChangePct(0, -0.9)).toBe(0.9)
  })
  it('rejects changes of -100% or less', () => {
    expect(() => crossFxChangePct(-100, 0)).toThrow()
    expect(() => crossFxChangePct(1, Number.NaN)).toThrow()
  })
})
