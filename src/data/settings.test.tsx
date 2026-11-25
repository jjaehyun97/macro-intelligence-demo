import { renderToString } from 'react-dom/server'
import App, { TABS } from '../App'
import { countryStress } from '../lib/country'
import { midpoint } from '../lib/markets'
import { countries, countryName, getCountry, isCountryCode, REFERENCE_CODES } from './countries'
import { DICTS, isLang, LANGS, tabKey, translate, type Lang } from './i18n'
import { buildWatchAsset, marketAssets, searchCatalog, watchCatalog } from './markets'
import { scenarios } from './mock'

describe('i18n', () => {
  it('has every key translated (non-empty) in every language', () => {
    const keys = Object.keys(DICTS.ko)
    for (const l of LANGS) {
      expect(Object.keys(DICTS[l.id]).sort()).toEqual([...keys].sort())
      for (const k of keys) expect(DICTS[l.id][k as keyof typeof DICTS.ko].trim().length).toBeGreaterThan(0)
    }
  })

  it('has a label for every tab', () => {
    for (const tab of TABS) for (const l of LANGS) expect(translate(l.id, tabKey(tab.id))).not.toMatch(/^tab\./)
  })

  it('validates language ids', () => {
    expect(isLang('tr')).toBe(true)
    expect(isLang('xx')).toBe(false)
    expect(isLang(null)).toBe(false)
  })
})

describe('countries', () => {
  it('have unique codes, valid stress inputs and headlines in all languages', () => {
    expect(new Set(countries.map((c) => c.code)).size).toBe(countries.length)
    for (const c of countries) {
      expect(() => countryStress(c.z)).not.toThrow()
      for (const l of LANGS) {
        expect(c.headline[l.id].length).toBeGreaterThan(0)
        if (l.id !== 'ko') expect(c.headline[l.id]).not.toMatch(/[가-힣]/)
      }
    }
  })

  it('reuse the BOK and Fed rates from the forecast data', () => {
    expect(getCountry('KR').policyRate).toBe(3)
    expect(getCountry('US').policyRate).toBe(4.25)
    expect(getCountry('US').fxVsUsd1m).toBe(0)
  })

  it('only offer known countries as the global benchmark', () => {
    for (const code of REFERENCE_CODES) expect(isCountryCode(code)).toBe(true)
    expect(isCountryCode('XX')).toBe(false)
    expect(() => getCountry('XX' as never)).toThrow()
  })

  it('localizes country names with Intl and falls back to the code', () => {
    expect(countryName('TR', 'en')).toMatch(/T(u|ü)rk/i)
    expect(countryName('TR', 'invalid-locale-tag-@@')).toBe('TR')
  })
})

describe('watchlist catalog', () => {
  it('references existing benchmark assets and builds valid ranges', () => {
    const baseIds = new Set(marketAssets.map((a) => a.id))
    for (const w of watchCatalog) {
      expect(baseIds.has(w.base)).toBe(true)
      const asset = buildWatchAsset(w)
      for (const s of scenarios) expect(() => midpoint(asset.scenarios[s.id])).not.toThrow()
      const enAsset = buildWatchAsset(w, 'en')
      expect(JSON.stringify(enAsset)).not.toMatch(/[가-힣]/)
    }
  })

  it('searches by name or ticker, case-insensitively, and trims long input', () => {
    expect(searchCatalog('nvda').map((w) => w.id)).toEqual(['nvda'])
    expect(searchCatalog('삼성').map((w) => w.id)).toEqual(['samsung'])
    expect(searchCatalog('Samsung', 'en').map((w) => w.id)).toEqual(['samsung'])
    expect(searchCatalog('   ')).toHaveLength(watchCatalog.length)
    expect(searchCatalog('zzzz-not-listed')).toHaveLength(0)
    expect(searchCatalog('a'.repeat(500))).toHaveLength(0)
  })

  it('throws for an unknown benchmark', () => {
    expect(() => buildWatchAsset({ ...watchCatalog[0], base: 'nope' })).toThrow()
  })
})

describe('App with settings (SSR)', () => {
  it('renders English UI text when the language is English', () => {
    const html = renderToString(<App initialTab="markets" initialSettings={{ lang: 'en' }} />)
    expect(html).toContain('sample (mock) data')
    expect(html).toContain('Add to watchlist')
    expect(html).toContain('All tabs and analysis texts are displayed in English.')
  })

  it('shows the selected country against the benchmark', () => {
    const html = renderToString(<App initialTab="dashboard" initialSettings={{ country: 'TR', reference: 'US' }} />)
    expect(html).toContain('CBRT')
    expect(html).toContain('39.5%')
    expect(html).toContain('35.25%p')
    expect(html).toContain('국가 조합의 예시(Mock) 데이터')
  })

  it.each(LANGS.map((l) => l.id))('renders every tab in %s without throwing', (lang) => {
    for (const tab of TABS) expect(() => renderToString(<App initialTab={tab.id} initialSettings={{ lang, country: 'JP' }} />)).not.toThrow()
  })

  it.each(['en', 'ja', 'zh', 'tr', 'id', 'vi'] as Lang[])(
    'leaves zero Hangul characters in any tab when lang is %s',
    (lang) => {
      const pairs = [
        { country: 'KR', reference: 'US' },
        { country: 'JP', reference: 'US' },
        { country: 'TR', reference: 'EU' },
        { country: 'ID', reference: 'US' },
        { country: 'VN', reference: 'JP' },
        { country: 'US', reference: 'US' },
      ] as const
      for (const pair of pairs) {
        for (const tab of TABS) {
          const html = renderToString(
            <App initialTab={tab.id} initialSettings={{ lang, country: pair.country, reference: pair.reference }} />,
          ).replace(/<option value="ko">한국어<\/option>/g, '')
          const match = html.match(/[가-힣]+/g)
          expect(match, `Hangul found in lang=${lang} tab=${tab.id} (${pair.country}/${pair.reference}): ${match?.slice(0, 5).join(', ')}`).toBeNull()
        }
      }
    },
  )
})
