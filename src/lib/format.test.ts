import { formatPct, formatPp, formatSigned, formatSignedWon, formatWon } from './format'

describe('format', () => {
  it('formats won with thousands separators', () => {
    expect(formatWon(1234567.4)).toBe('1,234,567원')
    expect(formatWon(Number.NaN)).toBe('-')
  })

  it('formats signed won with a true minus sign', () => {
    expect(formatSignedWon(-45210)).toBe('−45,210원')
    expect(formatSignedWon(1500.6)).toBe('+1,501원')
    expect(formatSignedWon(0)).toBe('±0원')
    expect(formatSignedWon(-0.4)).toBe('±0원')
  })

  it('formats percentages and percentage points', () => {
    expect(formatPct(0.723)).toBe('72%')
    expect(formatPct(0.7256, 1)).toBe('72.6%')
    expect(formatPp(0.25)).toBe('+0.25%p')
    expect(formatPp(-0.5, 1)).toBe('−0.5%p')
  })

  it('formats signed decimals', () => {
    expect(formatSigned(-0.0554)).toBe('−0.06')
    expect(formatSigned(0.12)).toBe('+0.12')
    expect(formatSigned(0.001)).toBe('±0.00')
  })
})
