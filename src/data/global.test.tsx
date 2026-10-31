import { renderToString } from 'react-dom/server'
import App from '../App'
import { policyBias } from '../lib/global'
import { countries, REFERENCE_CODES } from './countries'
import { buildDataset } from './dataset'
import { BIAS_TEXT, buildGlobalReport, GDP_SHARE } from './global'

describe.each(REFERENCE_CODES)('global report with benchmark %s', (reference) => {
  const r = buildGlobalReport(reference)

  it('has one row per country, matching each country dataset', () => {
    expect(r.rows.map((x) => x.code).sort()).toEqual(countries.map((c) => c.code).sort())
    for (const row of r.rows) {
      const t = buildDataset(row.code, reference).getTarget('BOK')
      expect(row.current).toBe(t.current)
      expect(row.probs).toEqual(t.horizons['3M'])
      expect(row.bias).toBe(policyBias(t.horizons['3M']))
      expect(row.weight).toBe(GDP_SHARE[row.code])
    }
  })

  it('has consistent aggregates', () => {
    expect(r.counts.easing + r.counts.neutral + r.counts.tightening).toBe(r.rows.length)
    expect(r.globalStress).toBeGreaterThanOrEqual(Math.min(...r.rows.map((x) => x.stress)))
    expect(r.globalStress).toBeLessThanOrEqual(Math.max(...r.rows.map((x) => x.stress)))
    expect(r.stance).toBeGreaterThanOrEqual(-1)
    expect(r.stance).toBeLessThanOrEqual(1)
  })

  it('quotes numbers in the summary that match the aggregates', () => {
    const text = r.summary.join(' ')
    expect(text).toContain(`${r.globalStress}점`)
    expect(text).toContain(`완화 쪽 ${r.counts.easing}곳`)
    expect(text).toContain(`긴축 쪽 ${r.counts.tightening}곳`)
    const top = [...r.rows].sort((a, b) => b.stress - a.stress)[0]
    expect(text).toContain(`${top.ko}(${top.stress}점`)
  })
})

describe('Global tab (SSR)', () => {
  it('renders the report with every country, a PDF button and a disclaimer', () => {
    const html = renderToString(<App initialTab="global" />)
    expect(html).toContain('전세계 경제 전망 리포트')
    expect(html).toContain('PDF로 저장')
    for (const k of ['튀르키예', '브라질', '유로존', BIAS_TEXT.easing]) expect(html).toContain(k)
    expect(html).toContain('투자 권유가 아닙니다')
  })

  it('shows the selected country detail section', () => {
    const html = renderToString(<App initialTab="global" initialSettings={{ country: 'JP', reference: 'EU' }} />)
    expect(html).toContain('일본 상세 진단')
    expect(html).toContain('ECB')
  })
})
