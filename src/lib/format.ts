/** 화면 표시용 숫자 형식. 계산은 finance.ts에서 하고 여기서는 문자열만 만든다. */

const krw = new Intl.NumberFormat('ko-KR')

function sign(value: number): string {
  if (value > 0) return '+'
  if (value < 0) return '−'
  return '±'
}

/** 1234567.4 → "1,234,567원" */
export function formatWon(value: number): string {
  if (!Number.isFinite(value)) return '-'
  return `${krw.format(Math.round(value))}원`
}

/** −45210 → "−45,210원", 0 → "±0원" */
export function formatSignedWon(value: number): string {
  if (!Number.isFinite(value)) return '-'
  const rounded = Math.round(value)
  return `${sign(rounded)}${krw.format(Math.abs(rounded))}원`
}

/** 0.723 → "72%" */
export function formatPct(fraction: number, digits = 0): string {
  if (!Number.isFinite(fraction)) return '-'
  return `${(fraction * 100).toFixed(digits)}%`
}

/** 0.25 → "+0.25%p" */
export function formatPp(delta: number, digits = 2): string {
  if (!Number.isFinite(delta)) return '-'
  return `${sign(delta)}${Math.abs(delta).toFixed(digits)}%p`
}

/** −0.0554 → "−0.06" */
export function formatSigned(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '-'
  const fixed = Math.abs(value).toFixed(digits)
  return Number(fixed) === 0 ? `±${fixed}` : `${sign(value)}${fixed}`
}


/** 통화별 금액 표시. KRW는 기존 "1,234원" 형식을 유지하고, 나머지는 Intl 통화 형식을 쓴다. */
export function formatMoney(value: number, currency: string): string {
  if (currency === 'KRW') return formatWon(value)
  if (!Number.isFinite(value)) return '-'
  try {
    return new Intl.NumberFormat('ko-KR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(value))
  } catch {
    return `${Math.round(value).toLocaleString('ko-KR')} ${currency}`
  }
}

export function formatSignedMoney(value: number, currency: string): string {
  if (currency === 'KRW') return formatSignedWon(value)
  if (!Number.isFinite(value)) return '-'
  const rounded = Math.round(value)
  if (rounded === 0) return `±${formatMoney(0, currency)}`
  return `${rounded > 0 ? '+' : '−'}${formatMoney(Math.abs(rounded), currency)}`
}
