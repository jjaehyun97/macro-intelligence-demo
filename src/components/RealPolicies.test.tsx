import { renderToString } from 'react-dom/server'
import App from '../App'
import { tabSource } from '../lib/dataSource'
import { parseLive, setLive } from '../lib/liveData'
import { parseExtras } from '../lib/liveExtras'
import { dropStalePct } from './Occupations'

type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const raw = found[0] as Record<string, unknown>

const POLICIES = {
  asOf: '2026-11-29',
  windowDays: 60,
  count: 3,
  areas: [
    {
      area: '금융시장·외환',
      total: 2,
      items: [
        { date: '2026-11-27', title: '시장상황점검회의 개최', source: '기획재정부', url: 'https://www.moef.go.kr/a' },
        { date: '2026-11-22', title: '긴급 시장상황점검회의 개최', source: '기획재정부', url: 'https://www.moef.go.kr/b' },
      ],
    },
    { area: '미국 통화정책', total: 1, items: [{ date: '2026-10-29', title: 'Federal Reserve issues FOMC statement', source: 'Federal Reserve', url: 'https://www.federalreserve.gov/x.htm' }] },
  ],
}

function advisoryHtml(json: unknown, country?: 'US'): string {
  setLive(json === null ? null : parseLive(json))
  return renderToString(<App initialTab="advisory" initialSettings={country ? { country } : undefined} />)
}

afterEach(() => setLive(null))

describe('parseExtras: policies', () => {
  it('keeps well-formed areas and items', () => {
    const p = parseExtras({ policies: POLICIES }).policies
    expect(p?.areas.map((a) => a.area)).toEqual(['금융시장·외환', '미국 통화정책'])
    expect(p).toMatchObject({ asOf: '2026-11-29', windowDays: 60, count: 3 })
  })

  it('drops unsafe links, bad dates and empty areas, and returns null when nothing is left', () => {
    const dirty = {
      ...POLICIES,
      areas: [
        {
          area: '재정·세제',
          total: 5,
          items: [
            { date: '2026-11-01', title: '안전하지 않은 주소', source: 'x', url: 'javascript:alert(1)' },
            { date: '2026-11-02', title: 'http 주소', source: 'x', url: 'http://insecure.example/a' },
            { date: '어제', title: '날짜 오류', source: 'x', url: 'https://ok.example/a' },
            { date: '2026-11-03', title: '', source: 'x', url: 'https://ok.example/b' },
            { date: '2026-11-04', title: '정상 항목', source: 'x', url: 'https://ok.example/c' },
          ],
        },
        { area: '빈 분야', total: 3, items: [] },
        { area: '', total: 1, items: [{ date: '2026-11-04', title: '분야 없음', source: 'x', url: 'https://ok.example/d' }] },
        'not an object',
      ],
    }
    const p = parseExtras({ policies: dirty }).policies
    expect(p?.areas).toHaveLength(1)
    expect(p?.areas[0].items.map((i) => i.title)).toEqual(['정상 항목'])
    expect(p?.areas[0].total).toBe(5)
    expect(parseExtras({ policies: { ...POLICIES, areas: [] } }).policies).toBeNull()
    expect(parseExtras({ policies: { ...POLICIES, asOf: 'x' } }).policies).toBeNull()
    expect(parseExtras({ policies: null }).policies).toBeNull()
    expect(parseExtras({ policies: 'text' }).policies).toBeNull()
  })

  it('falls back to counted items and a default window when numbers are wrong', () => {
    const p = parseExtras({ policies: { ...POLICIES, windowDays: -5, areas: [{ ...POLICIES.areas[0], total: 'many' }] } }).policies
    expect(p?.windowDays).toBe(60)
    expect(p?.areas[0].total).toBe(2)
  })
})

describe('RealPolicies on the policy tab', () => {
  it('lists real announcements by area with safe external links', () => {
    const html = advisoryHtml({ ...raw, policies: POLICIES, real: null }) // 진단이 없을 때: 아래는 예시라고 밝힌다
    expect(html).toContain('data-testid="real-policies"')
    expect(html.match(/data-testid="policy-area"/g)).toHaveLength(2)
    expect(html).toMatch(/<a href="https:\/\/www\.moef\.go\.kr\/a" target="_blank" rel="noopener noreferrer">시장상황점검회의 개최<\/a>/)
    expect(html).toContain('Federal Reserve issues FOMC statement')
    expect(html).toContain('실제 정책에 대한 평가가 아닙니다')
    expect(html.indexOf('data-testid="real-policies"')).toBeLessThan(html.indexOf('speech-title')) // 예시 연설보다 위
  })

  it('still shows the actual Bank of Korea decision when no press releases are stored', () => {
    const html = advisoryHtml({ ...raw, policies: null })
    expect(html).toContain('data-testid="real-policies"')
    expect(html).toMatch(/기준금리 \d\.\d{2}% → \d\.\d{2}%/)
    expect(html).not.toContain('data-testid="policy-area"')
  })

  it('renders nothing without live data, for another country, or with nothing real to show', () => {
    expect(advisoryHtml(null)).not.toContain('data-testid="real-policies"')
    expect(advisoryHtml({ ...raw, policies: POLICIES }, 'US')).not.toContain('data-testid="real-policies"')
    expect(advisoryHtml({ ...raw, policies: null, latestDecision: null })).not.toContain('data-testid="real-policies"')
  })
})

describe('occupation text and tab source', () => {
  it('removes stale scenario percentages baked into sample sentences', () => {
    expect(dropStalePct('위기 시나리오(8%)에서는 변동성이 크므로')).toBe('위기 시나리오에서는 변동성이 크므로')
    expect(dropStalePct('인하 가능성(12개월 46%)을 고려해')).toBe('인하 가능성을 고려해')
    expect(dropStalePct('Kriz senaryosunda (%8) oynaklık')).toBe('Kriz senaryosunda oynaklık')
    expect(dropStalePct('under Extended Hold (55%) as the base case')).toBe('under Extended Hold as the base case')
    expect(dropStalePct('금리 3.25%에서 (참고) 유지')).toBe('금리 3.25%에서 (참고) 유지') // 괄호 밖 수치와 숫자 없는 괄호는 그대로
  })

  it('shows occupation advice without the stale percentages only when live data is on', () => {
    // 통계 묶음(real.sectors)이 없는 날에만 예시 화면이 나온다. 묶음이 있으면 실데이터 화면이 대신한다(RealOccupations.test.tsx)
    setLive(parseLive({ ...raw, real: { ...(raw.real as Record<string, unknown>), sectors: null } }))
    const liveHtml = renderToString(<App initialTab="occupations" />)
    expect(liveHtml).not.toContain('시나리오(8%)')
    expect(liveHtml).toContain('위기 시나리오에서는 변동성이 크므로')
    expect(liveHtml).toContain('src-strip mixed')
    setLive(parseLive(raw))
    const realHtml = renderToString(<App initialTab="occupations" />)
    expect(realHtml).toContain('data-testid="real-occupations"')
    expect(realHtml).not.toContain('위기 시나리오에서는 변동성이 크므로') // 손으로 쓴 조언 문구는 내린다
    setLive(null)
    expect(renderToString(<App initialTab="occupations" />)).toContain('위기 시나리오(8%)에서는') // 예시 모드는 원문 그대로
  })

  it('marks the policy and occupation tabs as partly live', () => {
    expect(tabSource('advisory', true)).toBe('mixed')
    expect(tabSource('occupations', true)).toBe('mixed')
    expect(tabSource('advisory', false)).toBe('mock')
  })
})
