/**
 * 국가 선택용 예시(Mock) 국가 프로필.
 *
 * 실제 서비스에서는 국가별 지표 카탈로그(중앙은행·통계청 API, IMF/OECD/World Bank)로 같은 필드를 채운다.
 * 국가 이름은 Intl.DisplayNames로 화면 언어에 맞게 표시한다(코드 'EU'는 유로존 데이터).
 */
import type { CountryZ } from '../lib/country'
import { getTarget } from './mock'

export type CountryCode = 'KR' | 'US' | 'JP' | 'CN' | 'EU' | 'TR' | 'BR'

export interface CountryProfile {
  code: CountryCode
  flag: string
  currency: string
  centralBank: string
  policyRate: number
  cpiPct: number
  gdpPct: number
  unemploymentPct: number
  /** 대미 달러 1개월 통화가치 변화율(%). 양수 = 강세. 미국은 0 */
  fxVsUsd1m: number
  z: CountryZ
  headline: { ko: string; en: string }
}

const krRate = Number.parseFloat(getTarget('BOK').current)
const usRate = Number.parseFloat(getTarget('FED').current.split('~')[1])

export const countries: CountryProfile[] = [
  {
    code: 'KR', flag: '🇰🇷', currency: 'KRW', centralBank: '한국은행 (BOK)', policyRate: krRate,
    cpiPct: 2.1, gdpPct: 2.0, unemploymentPct: 2.9, fxVsUsd1m: -2.1,
    z: { inflation: -0.8, growth: -0.4, labor: -0.7, credit: 1.3, fx: -1.6 },
    headline: { ko: '수출은 견조하지만 내수·고용이 약하고 가계대출과 집값이 다시 오르는 불균형 둔화입니다.', en: 'Exports hold up, but weak domestic demand and jobs meet rising household debt and house prices.' },
  },
  {
    code: 'US', flag: '🇺🇸', currency: 'USD', centralBank: 'Federal Reserve', policyRate: usRate,
    cpiPct: 3.4, gdpPct: 2.3, unemploymentPct: 4.1, fxVsUsd1m: 0,
    z: { inflation: 1.2, growth: 0.3, labor: 0.2, credit: 0.4, fx: 1.1 },
    headline: { ko: '고용은 견조하지만 물가가 다시 오르며 인하가 늦어지고 있습니다.', en: 'Jobs remain solid, but re-accelerating inflation is delaying rate cuts.' },
  },
  {
    code: 'JP', flag: '🇯🇵', currency: 'JPY', centralBank: 'Bank of Japan', policyRate: 0.75,
    cpiPct: 2.6, gdpPct: 0.8, unemploymentPct: 2.5, fxVsUsd1m: -1.4,
    z: { inflation: 0.9, growth: -0.3, labor: 0.4, credit: 0.1, fx: -1.0 },
    headline: { ko: '임금 상승과 엔화 약세로 물가가 목표를 웃돌아 점진적 인상을 이어 가고 있습니다.', en: 'Wage gains and a weak yen keep inflation above target, supporting gradual hikes.' },
  },
  {
    code: 'CN', flag: '🇨🇳', currency: 'CNY', centralBank: "People's Bank of China", policyRate: 1.4,
    cpiPct: 0.2, gdpPct: 4.6, unemploymentPct: 5.2, fxVsUsd1m: -0.6,
    z: { inflation: -1.5, growth: -0.9, labor: -0.6, credit: -0.4, fx: -0.5 },
    headline: { ko: '부동산 침체와 저물가로 디플레이션 압력이 이어지며 추가 완화가 논의됩니다.', en: 'A property slump and near-zero inflation keep deflation pressure and easing talk alive.' },
  },
  {
    code: 'EU', flag: '🇪🇺', currency: 'EUR', centralBank: 'European Central Bank', policyRate: 2.0,
    cpiPct: 2.0, gdpPct: 0.9, unemploymentPct: 6.3, fxVsUsd1m: -0.9,
    z: { inflation: 0.0, growth: -0.6, labor: 0.3, credit: -0.2, fx: -0.6 },
    headline: { ko: '물가는 목표에 도달했지만 제조업 부진으로 성장이 약합니다.', en: 'Inflation is at target, but a manufacturing slump keeps growth weak.' },
  },
  {
    code: 'TR', flag: '🇹🇷', currency: 'TRY', centralBank: 'CBRT (Türkiye Cumhuriyet Merkez Bankası)', policyRate: 39.5,
    cpiPct: 33.3, gdpPct: 3.1, unemploymentPct: 8.6, fxVsUsd1m: -2.8,
    z: { inflation: 2.6, growth: -0.4, labor: -0.5, credit: 0.8, fx: -1.9 },
    headline: { ko: '30%대 고물가와 리라 약세가 이어져, 고금리 유지와 신뢰 회복이 최우선 과제입니다.', en: 'Inflation above 30% and a weak lira make tight policy and credibility the top priorities.' },
  },
  {
    code: 'BR', flag: '🇧🇷', currency: 'BRL', centralBank: 'Banco Central do Brasil', policyRate: 15.0,
    cpiPct: 5.2, gdpPct: 2.2, unemploymentPct: 5.8, fxVsUsd1m: 0.7,
    z: { inflation: 1.1, growth: -0.2, labor: 0.6, credit: 0.5, fx: 0.4 },
    headline: { ko: '높은 실질금리로 물가는 둔화 중이지만 재정 우려가 금리 인하를 막고 있습니다.', en: 'High real rates are cooling inflation, but fiscal worries block rate cuts.' },
  },
]

/** 글로벌 기준으로 고를 수 있는 국가 */
export const REFERENCE_CODES: CountryCode[] = ['US', 'CN', 'EU', 'JP']

export function getCountry(code: CountryCode): CountryProfile {
  const c = countries.find((x) => x.code === code)
  if (!c) throw new Error(`unknown country: ${code}`)
  return c
}

export function isCountryCode(value: unknown): value is CountryCode {
  return typeof value === 'string' && countries.some((c) => c.code === value)
}

/** 화면 언어로 국가 이름을 표시한다. Intl을 못 쓰면 코드를 그대로 쓴다. */
export function countryName(code: CountryCode, htmlLang: string): string {
  try {
    return new Intl.DisplayNames([htmlLang], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
