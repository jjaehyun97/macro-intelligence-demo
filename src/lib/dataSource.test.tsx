import { renderToString } from 'react-dom/server'
import App, { TABS } from '../App'
import { LANGS } from '../data/i18n'
import { sourceLabel, sourceNote, tabSource, type SourceKind } from './dataSource'
import { parseLive, setLive } from './liveData'
import { EMPTY_REAL, type LiveReal } from './liveReal'
import snapshot from '../../public/data/dashboard-KR.json'

/** 운영 응답 스냅샷의 real 묶음(10개 블록이 모두 있다) */
const REAL: LiveReal = parseLive(snapshot)!.extras.real

describe('tabSource', () => {
  it('marks every tab as sample when live data is off', () => {
    for (const t of TABS) expect(tabSource(t.id, false)).toBe(t.id === 'architecture' ? null : 'mock')
    for (const t of TABS) expect(tabSource(t.id, false, REAL)).toBe(t.id === 'architecture' ? null : 'mock') // 묶음이 있어도 꺼져 있으면 예시
  })

  it('separates live, partly live and sample tabs when live data is on', () => {
    const by = (kind: SourceKind) => TABS.filter((t) => tabSource(t.id, true) === kind).map((t) => t.id).sort()
    expect(by('live')).toEqual(['agents', 'backtest', 'news'])
    expect(by('mixed')).toEqual(['advisory', 'ask', 'dashboard', 'occupations', 'scenarios', 'simulator'])
    expect(by('mock')).toEqual(['global', 'household', 'markets'])
    expect(tabSource('architecture', true)).toBeNull()
  })

  it('real 묶음이 전부 오면 아키텍처를 뺀 모든 탭이 실데이터다', () => {
    for (const t of TABS) expect([t.id, tabSource(t.id, true, REAL)]).toEqual([t.id, t.id === 'architecture' ? null : 'live'])
  })

  it('real 묶음이 비어 있으면 새 탭들은 일부 실데이터로 남는다', () => {
    for (const tab of ['dashboard', 'scenarios', 'simulator', 'occupations', 'ask', 'advisory'] as const) expect(tabSource(tab, true, EMPTY_REAL)).toBe('mixed')
    for (const tab of ['dashboard', 'scenarios', 'simulator', 'occupations', 'ask'] as const) expect(tabSource(tab, true, null)).toBe('mixed')
  })

  it('대시보드·시나리오·직업군: 그 탭이 쓰는 블록이 왔을 때만 실데이터', () => {
    expect(tabSource('dashboard', true, { ...REAL, targets: null })).toBe('mixed')
    expect(tabSource('dashboard', true, { ...EMPTY_REAL, targets: REAL.targets })).toBe('live')
    expect(tabSource('dashboard', true, { ...REAL, learning: null, scenarios: null })).toBe('live') // 자기개선 카드와 시나리오 이름은 없어도 예시가 섞이지 않는다
    expect(tabSource('scenarios', true, { ...REAL, scenarios: null })).toBe('mixed')
    expect(tabSource('scenarios', true, { ...REAL, transmission: null })).toBe('live') // 전파 경로가 없으면 예시 대신 이유를 적는다
    expect(tabSource('occupations', true, { ...REAL, sectors: null })).toBe('mixed')
    expect(tabSource('occupations', true, { ...EMPTY_REAL, sectors: REAL.sectors })).toBe('live')
    // 한 블록이 빠져도 다른 탭은 그대로다
    const noTargets = { ...REAL, targets: null }
    for (const tab of ['scenarios', 'simulator', 'occupations', 'global', 'markets', 'household', 'advisory'] as const) expect(tabSource(tab, true, noTargets)).toBe('live')
  })

  it('시뮬레이션: 가정 경로와 대출 금리 통계가 모두 있을 때만 실데이터', () => {
    expect(tabSource('simulator', true, { ...REAL, scenarios: null })).toBe('mixed')
    expect(tabSource('simulator', true, { ...REAL, household: null })).toBe('live') // 전파 경로의 같은 통계를 쓴다
    expect(tabSource('simulator', true, { ...REAL, transmission: null })).toBe('live') // 가계 지표의 통계를 쓴다
    expect(tabSource('simulator', true, { ...REAL, household: null, transmission: null })).toBe('mixed') // 금리 칸이 입력 예시값이다
    const noMortgage = { ...REAL, transmission: null, household: { ...REAL.household!, indicators: REAL.household!.indicators.filter((i) => i.key !== 'mortgageRate') } }
    expect(tabSource('simulator', true, noMortgage)).toBe('mixed')
  })

  it('질의응답: 화면 내 답변에 쓰는 블록이 하나라도 없으면 일부 실데이터', () => {
    const t = REAL.targets!
    const without = (id: string) => ({ ...REAL, targets: { ...t, targets: t.targets.filter((x) => x.id !== id) } })
    expect(tabSource('ask', true, { ...REAL, targets: null })).toBe('mixed')
    expect(tabSource('ask', true, without('FED'))).toBe('mixed')
    expect(tabSource('ask', true, without('USDKRW'))).toBe('mixed')
    expect(tabSource('ask', true, without('KOSPI'))).toBe('live') // 답변에 쓰지 않는 대상
    expect(tabSource('ask', true, { ...REAL, scenarios: null })).toBe('mixed')
    expect(tabSource('ask', true, { ...REAL, stress: null })).toBe('mixed')
    expect(tabSource('ask', true, { ...REAL, household: null, transmission: null })).toBe('mixed') // 대출 비교의 금리가 예시값이 된다
    expect(tabSource('ask', true, { ...REAL, sectors: null, learning: null, world: null, markets: null, diagnosis: null })).toBe('live')
  })
})

describe('labels and notes', () => {
  it('exist in every language without Hangul outside Korean', () => {
    for (const l of LANGS) {
      for (const t of TABS) {
        if (t.id === 'architecture') continue
        // 탭이 실제로 가질 수 있는 구분뿐 아니라 세 구분 모두 문구가 있어야 한다
        for (const kind of ['live', 'mixed', 'mock'] as const) {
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
    expect(sourceNote('ask', 'mixed', 'ko')).toMatch(/실데이터:.*예시:/)
  })

  it('실데이터 탭은 무엇이 모형·기준선·가정·입력값인지 밝힌다', () => {
    expect(sourceNote('dashboard', 'live', 'ko')).toMatch(/전망 모형.*다음 회의.*가정 누적값.*통계적 기준선.*전망이 아니고.*금융 불안 확률.*규칙값/)
    expect(sourceNote('scenarios', 'live', 'ko')).toMatch(/다음 회의 확률.*금융 불안 확률.*3개월 확률이 아닙니다.*가정\(예측 아님\).*발표값의 차이.*중앙값/)
    expect(sourceNote('simulator', 'live', 'ko')).toMatch(/다음 회의 확률.*정의된 가정.*주택담보대출 금리.*단순 계산.*입력 예시값/)
    // 시나리오 확률을 '모형의 값'이라고만 적지 않고, 받지 못할 수 있는 대상·블록을 있다고 단정하지 않는다
    for (const tab of ['dashboard', 'scenarios', 'simulator'] as const) {
      expect([tab, sourceNote(tab, 'live', 'ko').includes('모형의 값입니다')]).toEqual([tab, false])
      expect([tab, /금융 불안 확률|financial-stress/.test(sourceNote(tab, 'live', 'en'))]).toEqual([tab, true])
    }
    expect(sourceNote('dashboard', 'live', 'ko')).not.toContain('미국 금리·환율·국고채·코스피는')
    expect(sourceNote('scenarios', 'live', 'ko')).toContain('값을 받은 경우에만')
    expect(sourceNote('ask', 'live', 'ko')).toMatch(/수치가 든 답변에는 근거 카드.*다음 회의 확률/)
    expect(sourceNote('occupations', 'live', 'ko')).toMatch(/발표 통계.*가정해.*점수나 전망이 아닙니다/)
    expect(sourceNote('ask', 'live', 'ko')).toMatch(/통계적 기준선.*입력 예시값/)
    expect(sourceNote('dashboard', 'live', 'en')).toMatch(/statistical baselines.*not forecasts/)
    expect(sourceNote('simulator', 'live', 'en')).toMatch(/assumptions.*sample inputs/)
    // 따로 적을 것이 없는 실데이터 탭은 공통 문구
    expect(sourceNote('agents', 'live', 'ko')).toContain('실제 수집 데이터')
    // 일곱 언어의 문구가 서로 다르다(영어로 대신하지 않는다)
    for (const tab of ['dashboard', 'scenarios', 'simulator', 'occupations', 'ask', 'global', 'markets', 'household', 'advisory'] as const) {
      expect(new Set(LANGS.map((l) => sourceNote(tab, 'live', l.id))).size).toBe(LANGS.length)
    }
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
    const dashboard = renderToString(<App initialTab="dashboard" />) // 기준선 묶음이 스냅샷에 있다
    expect(dashboard).toContain('src-strip live')
    expect(dashboard).toContain('통계적 기준선(과거에 실제로 나타난 비율)입니다')
    expect(dashboard).not.toContain('data-source="mixed"') // 탭 이름 옆 점도 주황이 없다
    expect(dashboard).not.toContain('data-source="mock"')
    expect(renderToString(<App initialTab="markets" />)).toContain('src-strip live') // 실제 시세 묶음이 스냅샷에 있다
    setLive(parseLive({ ...(snapshot as Record<string, unknown>), real: null }))
    const markets = renderToString(<App initialTab="markets" />) // 묶음이 없으면 예시로 남는다
    expect(markets).toContain('src-strip mock')
    expect(markets).toContain('이 탭의 수치와 서술은 화면 시안용 예시입니다')
    const mixed = renderToString(<App initialTab="dashboard" />) // 묶음이 없으면 대시보드는 일부 실데이터로 남는다
    expect(mixed).toContain('src-strip mixed')
    expect(mixed).toContain('예시: 환율·미국 금리 등 다른 전망 대상')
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
