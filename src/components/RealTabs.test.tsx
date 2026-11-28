import { renderToString } from 'react-dom/server'
import App from '../App'
import { tabSource, sourceNote } from '../lib/dataSource'
import { parseLive, setLive } from '../lib/liveData'
import { EMPTY_REAL, parseReal } from '../lib/liveReal'
import type { TabId } from './ui'
import { fmt, fmtValue, signed, weightedMedian } from './RealTabs'
import { realStrip } from './Settings'

type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const raw = found[0] as Record<string, unknown>

const P = (value: number, period = '2026-10') => ({ value, unit: '%', period, source: '한국은행 ECOS' })
const REAL = {
  world: {
    asOf: '2026-11-29',
    stanceRuleBp: 25,
    worldGrowth: P(2.92, '2025'),
    note: '참고',
    countries: [
      { code: 'KR', name: '한국', policyRate: { ...P(3.25, '2026-11-26'), change12mBp: 75, stance: 'tightening', lastChange: { period: '2026-11-26', bp: 25 } }, inflation: P(2.82), growth: P(3.4, '2026Q3'), unemployment: P(2.5), leadingIndex: null },
      { code: 'GB', name: '영국', policyRate: { ...P(3.75), change12mBp: -25, stance: 'easing', lastChange: null }, inflation: null, growth: null, unemployment: null, leadingIndex: null },
      { code: 'VN', name: '베트남', policyRate: null, inflation: P(3.31, '2025'), growth: null, unemployment: null, leadingIndex: null },
    ],
  },
  markets: {
    asOf: '2026-11-29',
    note: '시세',
    assets: [
      { id: 'KR_KOSPI', name: '코스피', cls: 'equity', mode: 'pct', value: 4915.68, unit: '지수', period: '2026-11-27', source: '한국은행 ECOS', change: { w1: 0.94, m1: -18.24, m3: -27.59, y1: 23.3 }, series: [1, 2, 3] },
      { id: 'KR_KTB3Y', name: '국고채 3년', cls: 'rate', mode: 'bp', value: 3.685, unit: '%', period: '2026-11-27', source: '한국은행 ECOS', change: { w1: 4.3, m1: null, m3: -10.3, y1: 67.2 }, series: [] },
    ],
    afterDecision: {
      days: 20,
      minN: 3,
      note: '집계',
      assets: [
        { id: 'KR_KOSPI', name: '코스피', mode: 'pct', from: '2020-01', byDecision: { hike: { n: 12, median: -2, upShare: 33, min: -9.64, max: 9.44 }, hold: { n: 31, median: 1, upShare: 74, min: -11.65, max: 35.38 }, cut: { n: 6, median: 3, upShare: 50, min: -2.93, max: 14.45 } } },
        { id: 'USDKRW', name: '원/달러 환율', mode: 'pct', from: '2020-01', byDecision: { hike: { n: 12, median: 0.47, upShare: 67, min: -5, max: 5 }, hold: null, cut: null } },
      ],
    },
  },
  household: {
    asOf: '2026-11-29',
    note: '가계',
    rule: { watchZ: 0.75, warningZ: 1.5 },
    indicators: [
      { key: 'mortgageRate', id: 'KR_LOAN_RATE_MORTGAGE', name: '주택담보대출 금리(신규)', value: 4.98, unit: '%', period: '2026-10', source: '한국은행 ECOS', change12m: 1.0, z: 1.83, badWhen: 'high', level: 'warning', series: [4, 4.5, 4.98] },
      { key: 'investorDeposit', id: 'X', name: '투자자예탁금', value: 90235105872258, unit: '원', period: '2026-10', source: '한국은행 ECOS', change12m: null, z: null, badWhen: null, level: 'stable', series: [] },
    ],
    patterns: [
      { id: 'housing-rush', title: '주택 매수 쏠림', who: '무주택 실수요자', level: 'warning', met: 2, total: 2, checks: [
        { key: 'a', text: '주택가격전망 CSI가 110 이상', met: true, value: 118, unit: '지수', period: '2026-11' },
        { key: 'b', text: '주택담보대출 금리가 1년 전보다 0.3%p 이상 상승', met: false, value: 1.0, unit: '%p', period: '2026-10' },
      ] },
    ],
  },
  stress: {
    asOf: '2026-11-29',
    note: '표준점수 설명.',
    domestic: [{ id: 'KR_RETAIL', label: '소매판매(전년 대비)', value: 1.94, unit: '%', period: '2026-09', source: 's', z: 0.35, badWhen: 'low', weight: 1 }],
    global: [{ id: 'WTI', label: 'WTI 유가', value: 82.24, unit: '달러/배럴', period: '2026-11-24', source: 's', z: -0.73, badWhen: 'high', weight: 1 }],
  },
  diagnosis: {
    asOf: '2026-11-29',
    createdAt: '2026-11-29T00:00:00Z',
    model: 'test-model',
    regime: '고성장·고물가',
    headline: '기준금리는 3.25%입니다.',
    headlineEvidence: ['rate.KR', 'ghost'],
    dropped: 1,
    note: '모형 의견입니다.',
    facts: [{ id: 'rate.KR', label: '한국 정책금리', value: 3.25, unit: '%', period: '2026-11-26' }],
    causes: [
      { title: '금리 인상', body: '기준금리가 3.25%로 올랐습니다.', evidence: ['rate.KR'] },
      { title: '근거 없는 원인', body: '출처 없음', evidence: ['ghost'] },
    ],
    assessments: [{ title: '정책 평가', body: '인상이 이어졌습니다.', evidence: ['rate.KR'], policies: [
      { title: '시장상황점검회의 개최', url: 'https://www.moef.go.kr/a', date: '2026-11-22', source: '기획재정부' },
      { title: '위험한 주소', url: 'javascript:alert(1)', date: '2026-11-22', source: 'x' },
    ] }],
    prescriptions: [{ who: '가계', action: '상환 계획 점검', why: '금리가 3.25%입니다.', evidence: ['rate.KR'] }, { who: '정부', action: '근거 없음', why: 'x', evidence: [] }],
  },
}

function html(tab: TabId, real: unknown, country?: 'US'): string {
  setLive(parseLive({ ...raw, real }))
  return renderToString(<App initialTab={tab} initialSettings={country ? { country } : undefined} />)
}

afterEach(() => setLive(null))

describe('parseReal', () => {
  it('keeps well-formed blocks and recounts stances itself', () => {
    const r = parseReal(REAL)
    expect(r.world?.countries.map((c) => c.code)).toEqual(['KR', 'GB', 'VN'])
    expect(r.world?.stanceCount).toEqual({ tightening: 1, neutral: 0, easing: 1 })
    expect(r.markets?.assets.map((a) => a.id)).toEqual(['KR_KOSPI', 'KR_KTB3Y'])
    expect(r.markets?.afterDecision?.assets[1].byDecision).toEqual({ hike: { n: 12, median: 0.47, upShare: 67, min: -5, max: 5 }, hold: null, cut: null })
    expect(r.household?.patterns[0]).toMatchObject({ met: 1, total: 2, level: 'warning' }) // 충족 개수는 받은 값이 아니라 직접 센다
    expect(r.stress?.domestic[0].badWhen).toBe('low')
  })

  it('drops diagnosis items whose evidence is not in the fact list, and unsafe links', () => {
    const d = parseReal(REAL).diagnosis
    expect(d?.causes.map((c) => c.title)).toEqual(['금리 인상'])
    expect(d?.headlineEvidence).toEqual(['rate.KR'])
    expect(d?.assessments[0].policies.map((p) => p.url)).toEqual(['https://www.moef.go.kr/a'])
    expect(d?.prescriptions.map((p) => p.who)).toEqual(['가계'])
  })

  it('turns malformed blocks into null one by one', () => {
    expect(parseReal(null)).toBe(EMPTY_REAL)
    expect(parseReal('x')).toBe(EMPTY_REAL)
    const r = parseReal({
      world: { ...REAL.world, countries: [{ code: 'kr', name: '소문자 코드' }, { code: 'KR', name: '값 없음' }, 'x'] },
      markets: { ...REAL.markets, asOf: '어제' },
      household: { ...REAL.household, indicators: [{ ...REAL.household.indicators[0], level: 'panic' }] },
      stress: { ...REAL.stress, domestic: [{ ...REAL.stress.domestic[0], weight: 5 }], global: [{ ...REAL.stress.global[0], z: 'high' }] },
      diagnosis: { ...REAL.diagnosis, causes: [REAL.diagnosis.causes[1]] },
    })
    expect(r).toEqual(EMPTY_REAL)
    const partial = parseReal({ ...REAL, markets: { ...REAL.markets, assets: [{ ...REAL.markets.assets[0], value: Infinity }, { ...REAL.markets.assets[1], cls: 'nft' }] }, diagnosis: { ...REAL.diagnosis, headline: '' } })
    expect(partial.markets).toBeNull()
    expect(partial.diagnosis).toBeNull()
    expect(partial.world).not.toBeNull()
    expect(parseReal({ ...REAL, markets: { ...REAL.markets, afterDecision: { days: 0, assets: REAL.markets.afterDecision.assets } } }).markets?.afterDecision).toBeNull()
  })
})

describe('number formatting', () => {
  it('formats values, signs and large won amounts', () => {
    expect(fmt(4915.678)).toBe('4,915.7')
    expect(fmt(3.685, 2)).toBe('3.69')
    expect(signed(0.94, '%')).toBe('+0.94%')
    expect(signed(-45.2, 'bp', 1)).toBe('-45.2bp')
    expect(signed(0, '%')).toBe('0%')
    expect(fmtValue(90235105872258, '원', 'ko')).toBe('90.2조 원')
    expect(fmtValue(80671000, '원', 'ko')).toBe('80,671,000 원')
    expect(fmtValue(118, '지수', 'ko')).toBe('118')
    expect(fmtValue(4.98, '%', 'ko')).toBe('4.98%')
  })

  it('weights past medians by the next-meeting probabilities only when all three exist', () => {
    const by = REAL.markets.afterDecision.assets[0].byDecision
    expect(weightedMedian(by, { up: 39, hold: 61, down: 0 })).toBeCloseTo(-0.17, 5)
    expect(weightedMedian({ ...by, cut: null }, { up: 39, hold: 61, down: 0 })).toBeNull()
    expect(weightedMedian(by, { up: 0, hold: 0, down: 0 })).toBeNull()
  })
})

describe('real-data tabs', () => {
  it('shows published statistics on the global tab instead of the sample report', () => {
    const h = html('global', REAL)
    expect(h).toContain('data-testid="real-global"')
    expect(h.match(/data-testid="world-row"/g)).toHaveLength(3)
    expect(h).toContain('+75bp')
    expect(h).not.toContain('전세계 경제 전망 리포트') // 예시 리포트는 내린다
    const sample = html('global', { ...REAL, world: null }) // 없으면 예시 리포트
    expect(sample).not.toContain('data-testid="real-global"')
    expect(sample).toContain('전세계 경제 전망 리포트')
  })

  it('shows actual prices and the post-decision table on the markets tab', () => {
    const h = html('markets', REAL)
    expect(h.match(/data-testid="real-asset"/g)).toHaveLength(2)
    expect(h).toContain('4,915.7')
    expect(h).toContain('-10.3bp')
    expect(h).toContain('data-testid="after-decision"')
    expect(h).toContain('사례 3회 미만')
    expect(html('markets', { ...REAL, markets: { ...REAL.markets, afterDecision: null } })).not.toContain('data-testid="after-decision"')
  })

  it('shows household statistics and keeps the calculator and checklist', () => {
    const h = html('household', REAL)
    expect(h.match(/data-testid="real-hh-indicator"/g)).toHaveLength(2)
    expect(h).toContain('90.2조 원')
    expect(h).toContain('data-testid="real-pattern"')
    expect(h).toContain('기준 2개 중 1개 충족')
    expect(h).toContain('영끌 스트레스 테스트')
    expect(h).toContain('대출 전 자가 점검')
    expect(h).not.toContain('지금 나타나는 행동 패턴') // 손으로 쓴 예시 패턴은 내린다
  })

  it('replaces the hand-written diagnosis and fictional speech with the verified model diagnosis', () => {
    const h = html('advisory', REAL)
    expect(h).toContain('data-testid="real-diagnosis"')
    expect(h.match(/data-testid="real-stress"/g)).toHaveLength(2)
    expect(h.match(/data-testid="diag-cause"/g)).toHaveLength(1)
    expect(h).toContain('한국 정책금리')
    expect(h).toContain('수치 검증에서 탈락해 싣지 않은 항목 1개')
    expect(h).not.toContain('speech-title')
    expect(h).not.toContain('javascript:')
    expect(h).toContain('아래 진단은 이 발표와 실제 지표를 근거로 모형이 쓴 의견입니다')
    const pending = html('advisory', { ...REAL, diagnosis: null })
    expect(pending).toContain('data-testid="diagnosis-pending"')
    expect(pending).not.toContain('speech-title')
    expect(html('advisory', { ...REAL, diagnosis: null, stress: null })).toContain('speech-title') // 실데이터가 전혀 없으면 예시
  })

  it('falls back to sample screens for another country', () => {
    for (const tab of ['global', 'markets', 'household', 'advisory'] as const) {
      expect(html(tab, REAL, 'US')).not.toMatch(/data-testid="real-(global|markets|household|diagnosis)"/)
    }
  })

  it('renders the bundled snapshot without sample screens on the four tabs', () => {
    setLive(parseLive(raw))
    for (const [tab, id] of [['global', 'real-global'], ['markets', 'real-markets'], ['household', 'real-household'], ['advisory', 'real-diagnosis']] as const) {
      expect(renderToString(<App initialTab={tab} />)).toContain(`data-testid="${id}"`)
    }
  })
})

describe('country strip', () => {
  it('uses published values and never mixes in sample numbers', () => {
    const real = parseReal(REAL)
    const s = realStrip(real, 'US')
    expect(s).toMatchObject({ policyRate: 3.25, cpi: 2.82, gdp: 3.4, unemployment: 2.5, gap: null, fx: null, headline: '고성장·고물가', asOf: '2026-11-29' })
    expect(s?.stress?.score).toBeGreaterThanOrEqual(0)
    const withJp = parseReal({ ...REAL, world: { ...REAL.world, countries: [REAL.world.countries[0], { ...REAL.world.countries[1], code: 'JP' }] } })
    expect(realStrip(withJp, 'JP')?.gap).toBeCloseTo(-0.5, 5) // 기준 국가의 실제 금리가 있을 때만 금리차
    expect(realStrip({ ...real, world: null }, 'US')).toBeNull()
    const withFx = parseReal({ ...REAL, markets: { ...REAL.markets, assets: [{ ...REAL.markets.assets[0], id: 'USDKRW', change: { w1: 0, m1: 1.39, m3: 0, y1: 0 } }] } })
    expect(realStrip(withFx, 'US')?.fx).toBeCloseTo(-1.371, 2) // 환율 상승 = 원화 가치 하락
    expect(realStrip(withFx, 'JP')?.fx).toBeNull()
    const h = html('dashboard', REAL)
    expect(h).toContain('data-testid="real-country-strip"')
    expect(h).toContain('모형 진단: 고성장·고물가')
    expect(html('dashboard', REAL, 'US')).not.toContain('data-testid="real-country-strip"')
    expect(html('dashboard', { ...REAL, world: null })).not.toContain('data-testid="real-country-strip"')
  })
})

describe('tab source follows what actually arrived', () => {
  it('marks a tab live only when its block is present', () => {
    const real = parseReal(REAL)
    for (const tab of ['global', 'markets', 'household', 'advisory'] as const) expect(tabSource(tab, true, real)).toBe('live')
    expect(tabSource('global', true, EMPTY_REAL)).toBe('mock')
    expect(tabSource('advisory', true, { ...real, diagnosis: null })).toBe('mixed')
    expect(tabSource('global', true)).toBe('mock')
    expect(tabSource('global', false, real)).toBe('mock')
    expect(tabSource('occupations', true, real)).toBe('mixed')
    expect(sourceNote('markets', 'live', 'ko')).toContain('전망이 아닙니다')
    expect(sourceNote('agents', 'live', 'ko')).toContain('실제 수집 데이터')
    expect(sourceNote('occupations', 'mixed', 'ko')).toContain('민감도 점수')
    expect(sourceNote('advisory', 'mixed', 'en')).toContain('Sample')
  })
})
