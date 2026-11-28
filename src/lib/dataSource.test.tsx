import { renderToString } from 'react-dom/server'
import App, { TABS } from '../App'
import { LANGS } from '../data/i18n'
import { sourceLabel, sourceNote, tabSource, type SourceKind } from './dataSource'
import { parseLive, setLive } from './liveData'
import snapshot from '../../public/data/dashboard-KR.json'

describe('tabSource', () => {
  it('marks every tab as sample when live data is off', () => {
    for (const t of TABS) expect(tabSource(t.id, false)).toBe(t.id === 'architecture' ? null : 'mock')
  })

  it('separates live, partly live and sample tabs when live data is on', () => {
    const by = (kind: SourceKind) => TABS.filter((t) => tabSource(t.id, true) === kind).map((t) => t.id).sort()
    expect(by('live')).toEqual(['agents', 'backtest', 'news'])
    expect(by('mixed')).toEqual(['advisory', 'ask', 'dashboard', 'occupations', 'scenarios', 'simulator'])
    expect(by('mock')).toEqual(['global', 'household', 'markets'])
    expect(tabSource('architecture', true)).toBeNull()
  })
})

describe('labels and notes', () => {
  it('exist in every language without Hangul outside Korean', () => {
    for (const l of LANGS) {
      for (const t of TABS) {
        for (const on of [true, false]) {
          const kind = tabSource(t.id, on)
          if (!kind) continue
          const texts = [sourceLabel(kind, l.id), sourceNote(t.id, kind, l.id)]
          for (const text of texts) {
            expect(text.length).toBeGreaterThan(3)
            if (l.id !== 'ko') expect(text).not.toMatch(/[가-힣]/)
          }
        }
      }
    }
  })

  it('tells partly live tabs what is real and what is sample', () => {
    expect(sourceNote('dashboard', 'mixed', 'ko')).toMatch(/실데이터:.*예시:/)
    expect(sourceNote('simulator', 'mixed', 'en')).toMatch(/Live:.*Sample/)
  })
})

describe('rendered badges', () => {
  afterEach(() => setLive(null))

  it('shows sample badges everywhere without live data', () => {
    const html = renderToString(<App initialTab="agents" />)
    expect(html).toContain('data-source="mock"')
    expect(html).not.toContain('data-source="live"')
    expect(html).toContain('예시 데이터')
  })

  it('shows live, partly live and sample badges with live data for Korea', () => {
    setLive(parseLive(snapshot))
    expect(renderToString(<App initialTab="agents" />)).toContain('src-strip live')
    expect(renderToString(<App initialTab="dashboard" />)).toContain('src-strip mixed')
    expect(renderToString(<App initialTab="markets" />)).toContain('src-strip live') // 실제 시세 묶음이 스냅샷에 있다
    setLive(parseLive({ ...(snapshot as Record<string, unknown>), real: null }))
    const markets = renderToString(<App initialTab="markets" />) // 묶음이 없으면 예시로 남는다
    expect(markets).toContain('src-strip mock')
    expect(markets).toContain('이 탭의 수치와 서술은 화면 시안용 예시입니다')
    expect(renderToString(<App initialTab="architecture" />)).not.toContain('src-strip')
  })

  it('explains where each live agent assessment comes from', () => {
    const live = parseLive(snapshot)!
    setLive(live)
    const html = renderToString(<App initialTab="agents" />)
    // 예측 단위 출처: 회의일, 기준일, 모형, LLM, 해시
    expect(html).toContain('data-testid="provenance"')
    // 다음 회의일은 한국은행이 일정을 공개하기 전에는 null 이다(화면에는 '—')
    if (live.meetingDate) expect(html).toContain(live.meetingDate)
    // LLM 모형 이름은 규칙 기반으로만 돈 날에는 비어 있다(그날 실행에 따라 다르다)
    const llmModel = live.llmModel ? [live.llmModel] : []
    for (const s of [live.asOf.vintage, live.asOf.generatedAt, live.modelVersion, ...llmModel, live.payloadHash.slice(0, 19)]) {
      expect(s.length).toBeGreaterThan(3)
      expect(html).toContain(s)
    }
    // 에이전트 단위: 출처 배지, 근거 수치, 점수 계산, 지표 기준 시점
    expect(html.match(/data-testid="agent-provenance"/g)).toHaveLength(6)
    // 배지는 그날 실행에 따라 다르다(LLM 이 전부 성공하면 규칙 기반 배지는 없다). 실제 출처와 일치하는지 본다
    if (live.agents.some((a) => a.source === 'llm')) expect(html).toContain('LLM 판단')
    if (live.agents.some((a) => a.source !== 'llm' && !a.abstain)) expect(html).toContain('규칙 기반 신호')
    expect(html).toContain('판단에 쓴 수치')
    expect(html).toContain('점수 계산')
    const inflation = live.agents.find((a) => a.id === 'inflation')!
    expect(inflation.keyDrivers.length).toBeGreaterThan(0)
    expect(html).toContain(inflation.keyDrivers[0].label)
    expect(html).toMatch(/\d{4}-\d{2}(-\d{2})? 기준/)
    expect(live.agents.every((a) => a.indicators.every((i) => i.asOf))).toBe(true)
  })

  it('shows no provenance for sample data', () => {
    const html = renderToString(<App initialTab="agents" />)
    expect(html).not.toContain('data-testid="provenance"')
    expect(html).not.toContain('data-testid="agent-provenance"')
  })

  it('falls back to sample badges for other countries even when live data is loaded', () => {
    setLive(parseLive(snapshot))
    const html = renderToString(<App initialTab="agents" initialSettings={{ country: 'US', reference: 'CN' }} />)
    expect(html).toContain('src-strip mock')
    expect(html).not.toContain('data-source="live"')
  })
})
