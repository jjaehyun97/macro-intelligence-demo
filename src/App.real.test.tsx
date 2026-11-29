/**
 * 통합 시험: real 묶음(운영 응답 스냅샷)을 parseLive 로 읽어 앱 전체를 그렸을 때
 * 탭마다 실데이터 화면과 출처 표시가 맞는지, 블록이 빠진 날에는 그 탭만 예시로 돌아가는지 본다.
 */
import { renderToString } from 'react-dom/server'
import snapshot from '../public/data/dashboard-KR.json'
import App, { TABS } from './App'
import type { TabId } from './components/ui'
import type { Settings } from './components/Settings'
import { parseLive, setLive } from './lib/liveData'
import { parseReal } from './lib/liveReal'

const raw = snapshot as unknown as Record<string, unknown>
/** real 묶음의 일부 블록을 바꾼(주로 null 로 비운) 응답을 실어 놓는다 */
const load = (patch: Record<string, unknown> = {}) => setLive(parseLive({ ...raw, real: { ...(raw.real as Record<string, unknown>), ...patch } }))
const html = (tab: TabId, settings?: Partial<Settings>) => renderToString(<App initialTab={tab} initialSettings={settings} />)
/** 탭 내용(main)만 잘라 낸다. 탭 줄의 점이나 머리말에 걸리지 않게 */
const panel = (h: string) => h.slice(h.indexOf('id="tab-panel"'), h.indexOf('<footer'))

/** 실데이터 화면임을 알리는 표식 */
const REAL_SCREEN: Partial<Record<TabId, string>> = {
  dashboard: 'real-targets',
  global: 'real-global',
  scenarios: 'real-scenarios',
  markets: 'real-markets',
  advisory: 'real-diagnosis',
  occupations: 'real-occupations',
  household: 'real-household',
  simulator: 'sim-real-basis',
}

afterEach(() => setLive(null))

describe('real 묶음이 전부 왔을 때', () => {
  beforeEach(() => load())

  it('아키텍처를 뺀 모든 탭이 실데이터 표시와 실데이터 화면을 그린다', () => {
    for (const t of TABS) {
      const h = html(t.id)
      if (t.id === 'architecture') {
        expect(h).not.toContain('src-strip')
        continue
      }
      expect([t.id, h.includes('src-strip live')]).toEqual([t.id, true])
      const mark = REAL_SCREEN[t.id]
      if (mark) expect([t.id, h.includes(`data-testid="${mark}"`)]).toEqual([t.id, true])
    }
    // 탭 줄의 점: 12개가 초록이고 주황·회색은 없다
    const h = html('dashboard')
    expect(h.match(/data-source="live"/g)).toHaveLength(12)
    expect(h).not.toContain('data-source="mixed"')
    expect(h).not.toContain('data-source="mock"')
  })

  it('대시보드: 예시 대상 대신 기준선을 그리고 신뢰도 숫자를 만들지 않는다', () => {
    const p = panel(html('dashboard'))
    expect(p.match(/data-testid="baseline-card"/g)).toHaveLength(4)
    expect(p.match(/data-testid="model-card"/g)).toHaveLength(1)
    expect(p).toContain('data-testid="baseline-compare"')
    expect(p).toContain('data-testid="learning-card"')
    expect(p).not.toContain('4.00~4.25%') // 예시 미국 금리
    expect(p).not.toContain('1,412.5원') // 예시 환율
    expect(p).not.toContain('동결 장기화') // 예시 시나리오 이름
    expect(p).toContain('3.75~4.00%')
    expect(p).toContain('1,342.7원')
  })

  it('대시보드: 조기경보가 없는 날은 빈 카드 대신 없다고 적는다', () => {
    const p = panel(html('dashboard')) // 스냅샷의 alerts 는 빈 배열이다
    expect(p).toContain('data-testid="alerts-empty"')
    expect(p).not.toContain('리스크 요인') // 붙일 항목이 없으면 이름표도 내린다
    setLive(parseLive({ ...raw, alerts: [{ title: '환율 급등 경계', detail: '원/달러 1개월 변화가 기준을 넘었습니다', delta_pp: 3 }] }))
    const withAlert = panel(html('dashboard'))
    expect(withAlert).not.toContain('data-testid="alerts-empty"')
    expect(withAlert).toContain('환율 급등 경계')
    expect(withAlert).toContain('리스크 요인')
    setLive(null)
    expect(panel(html('dashboard'))).not.toContain('data-testid="alerts-empty"') // 예시 화면에는 예시 경보가 있다
  })

  it('바닥글: 실데이터일 때는 "실제 데이터 연동 전 단계"라고 적지 않는다', () => {
    const foot = (h: string) => h.slice(h.indexOf('data-testid="footer-note"'))
    const live = foot(html('dashboard'))
    expect(live).toContain('한국 화면은 실제 수집 데이터와 모형 결과를 씁니다')
    expect(live).not.toContain('실제 데이터 연동 전 단계')
    expect(live).toContain('투자 권유가 아니') // 면책 고지는 그대로
    expect(foot(html('dashboard', { lang: 'en' }))).toContain('Korea screens use collected data and model output')
    expect(foot(html('dashboard', { country: 'US' }))).toContain('실제 데이터 연동 전 단계') // 다른 나라는 예시 화면이다
    setLive(null)
    expect(foot(html('dashboard'))).toContain('실제 데이터 연동 전 단계')
  })

  it('시나리오: 가정 경로·실제 전파 경로·과거 자산 움직임을 그리고 예시 경로는 내린다', () => {
    const p = panel(html('scenarios'))
    expect(p.match(/data-testid="real-scenario"/g)).toHaveLength(4)
    expect(p).toContain('data-testid="real-transmission"')
    expect(p.match(/data-testid="impact-row"/g)).toHaveLength(4)
    expect(p).toContain('가정 경로')
    for (const sample of ['유가 → 국내 물가', '미국 물가 → 환율', '내수 둔화 → 완화', '동결 장기화']) expect(p).not.toContain(sample)
    // 확률은 '모형의 값 그대로'가 아니다. 식과 규칙값을 적는다
    expect(p).toContain('data-testid="scenario-prob-method"')
    expect(p).toContain('다음 회의 확률에 (1 − 금융 불안 확률)을 곱한 값입니다')
    expect(p).toContain('(0개 5%, 1개 20%, 2개 이상 60%)')
    expect(p).not.toContain('모형의 값입니다(네 시나리오 합 100%)')
    expect(p).not.toContain('모형이 계산한 시나리오 확률')
    // 자산 표: 시세의 출처 기관
    const rows = p.slice(p.indexOf('data-testid="real-impacts"'))
    expect(rows.match(/한국은행 ECOS/g)!.length).toBeGreaterThanOrEqual(4)
  })

  it('시뮬레이션: 금리 칸이 발표된 대출 금리에서 시작한다', () => {
    const p = panel(html('simulator'))
    expect(p).toContain('data-testid="sim-loan-rate"')
    expect(p).toContain('주택담보대출 금리(신규) 4.98%')
    expect(p).not.toContain('value="4.2"') // 예시 변동금리
    expect(p).not.toContain('value="4.3"') // 예시 고정금리
    // 확률의 계산식과, 기대값이 12개월 전망이 아니라 단순 계산이라는 것을 적는다
    expect(p).toContain('data-testid="sim-prob-method"')
    expect(p).toContain('금융 불안 확률은 모형이 추정한 값이 아니라 조건 충족 개수로 정한 규칙값입니다')
    expect(p).toContain('data-testid="sim-expected-note"')
    expect(p).toContain('12개월 가정 경로에 곱한 단순 계산입니다')
    expect(p).not.toContain('확률만 한국은행 금리 모형의 값입니다')
  })

  it('질의응답: 실데이터일 때 탭 설명과 답변 순서가 실제 동작을 적는다', () => {
    const p = panel(html('ask'))
    expect(p).toContain('data-testid="ask-how"')
    expect(p).toContain('이 화면의 답변 순서')
    expect(p).not.toContain('정식 버전의 답변 순서')
    expect(p).not.toContain('교차검증 결과를 근거로')
    expect(p).toContain('통계적 기준선, 실제 지표를 근거로 답합니다')
    load({ scenarios: null }) // 화면 내 답변의 일부가 예시로 남는 날은 예전 설명 그대로
    const mixed = panel(html('ask'))
    expect(mixed).not.toContain('data-testid="ask-how"')
    expect(mixed).toContain('정식 버전의 답변 순서')
  })

  it('정책 진단: 스트레스 지표마다 기준 시점 옆에 출처 기관을 적는다', () => {
    const p = panel(html('advisory'))
    const first = parseReal(raw.real).stress!.domestic[0]
    expect(first.source).not.toBe('')
    expect(p).toContain(`${first.period} · ${first.source}`)
  })

  it('직업군: 발표 통계 화면을 그리고 손으로 정한 점수와 조언은 내린다', () => {
    const h = html('occupations')
    const p = panel(h)
    expect(p.match(/data-testid="sector-row"/g)).toHaveLength(10)
    expect(p.match(/data-testid="sector-group"/g)).toHaveLength(11)
    expect(p).not.toContain('score-bar')
    expect(p).not.toContain('확률 가중 기대') // 예시 화면의 보기 이름
    expect(h).toContain('유리·불리 점수나 전망이 아닙니다') // 출처 줄
    expect(h).not.toContain('민감도 점수')
  })

  it('질의응답: 인사말이 실데이터 근거라고 밝힌다', () => {
    const p = panel(html('ask'))
    expect(p).toContain('실제 수집 데이터와 모형 결과를 근거로 합니다')
    expect(p).not.toContain('미리 준비한 근거 데이터로만 답합니다')
    expect(panel(html('ask', { lang: 'en' }))).toContain('grounded in collected data and model output')
  })

  it('화면에 null·undefined·NaN 이 글자로 새지 않는다', () => {
    for (const t of TABS) {
      for (const lang of ['ko', 'en'] as const) {
        // 태그와 속성을 걷어 내고 보이는 글자만 본다. JSON 예시 코드 블록(<pre>)의 null 은 일부러 보여 주는 것이라 뺀다
        const text = panel(html(t.id, { lang })).replace(/<pre[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]*>/g, ' ')
        expect([t.id, lang, /\b(?:null|undefined|NaN)\b/.exec(text)?.[0] ?? '']).toEqual([t.id, lang, ''])
        expect([t.id, lang, text.includes('[object Object]')]).toEqual([t.id, lang, false])
      }
    }
  })

  it('영어 화면의 출처 줄에는 한글이 섞이지 않는다', () => {
    for (const t of TABS) {
      if (t.id === 'architecture') continue
      const h = html(t.id, { lang: 'en' })
      const strip = h.slice(h.indexOf('class="src-strip'), h.indexOf('</div>', h.indexOf('class="src-strip')))
      expect([t.id, /[가-힣]/.test(strip)]).toEqual([t.id, false])
    }
  })

  it('다른 나라를 고르면 모든 탭이 예시로 돌아간다', () => {
    for (const tab of ['dashboard', 'scenarios', 'simulator', 'occupations', 'ask'] as const) {
      const h = html(tab, { country: 'US' })
      expect([tab, h.includes('src-strip mock')]).toEqual([tab, true])
      for (const mark of Object.values(REAL_SCREEN)) expect(h).not.toContain(`data-testid="${mark}"`)
      expect(h).not.toContain('data-source="live"')
    }
  })
})

describe('블록이 빠진 날: 그 블록을 쓰는 탭만 일부 실데이터로 돌아간다', () => {
  const strip = (tab: TabId) => /src-strip (live|mixed|mock)/.exec(html(tab))?.[1]
  const others = (except: TabId[]) => TABS.map((t) => t.id).filter((id) => id !== 'architecture' && !except.includes(id))

  it('기준선(targets)이 없으면 대시보드와 질의응답', () => {
    load({ targets: null })
    const h = html('dashboard')
    expect(h).toContain('src-strip mixed')
    expect(h).not.toContain('data-testid="real-targets"')
    expect(panel(h)).toContain('4.00~4.25%') // 예시 대상 카드가 다시 나오고, 출처 줄이 예시라고 알린다
    expect(h).toContain('예시: 환율·미국 금리 등 다른 전망 대상')
    expect(strip('ask')).toBe('mixed')
    for (const tab of others(['dashboard', 'ask'])) expect([tab, strip(tab)]).toEqual([tab, 'live'])
  })

  it('가정 경로(scenarios)가 없으면 시나리오·시뮬레이션·질의응답', () => {
    load({ scenarios: null })
    const h = html('scenarios')
    expect(h).toContain('src-strip mixed')
    expect(h).not.toContain('data-testid="real-scenarios"')
    expect(html('simulator')).not.toContain('data-testid="sim-real-basis"')
    for (const tab of ['scenarios', 'simulator', 'ask'] as const) expect([tab, strip(tab)]).toEqual([tab, 'mixed'])
    for (const tab of others(['scenarios', 'simulator', 'ask'])) expect([tab, strip(tab)]).toEqual([tab, 'live'])
  })

  it('직업군 통계(sectors)가 없으면 직업군', () => {
    load({ sectors: null })
    const h = html('occupations')
    expect(h).toContain('src-strip mixed')
    expect(h).not.toContain('data-testid="real-occupations"')
    expect(h).toContain('민감도 점수')
    for (const tab of others(['occupations'])) expect([tab, strip(tab)]).toEqual([tab, 'live'])
  })

  it('대출 금리 통계가 없으면 시뮬레이션과 질의응답(금리 칸이 입력 예시값)', () => {
    load({ household: null, transmission: null })
    const h = html('simulator')
    expect(h).toContain('src-strip mixed')
    expect(h).toContain('대출 금리 통계를 받지 못해 금리 칸은 입력 예시값으로 시작합니다')
    expect(strip('ask')).toBe('mixed')
    expect(strip('scenarios')).toBe('live')
    expect(html('scenarios')).toContain('data-testid="real-transmission-missing"') // 예시 경로 대신 이유를 적는다
  })

  it('경기 스트레스가 없으면 질의응답(인사말도 예전 문구)', () => {
    load({ stress: null })
    expect(strip('ask')).toBe('mixed')
    expect(panel(html('ask'))).toContain('미리 준비한 근거 데이터로만 답합니다')
    expect(strip('dashboard')).toBe('live')
  })

  it('학습 현황(learning)만 없으면 카드만 빠지고 대시보드는 실데이터 그대로', () => {
    load({ learning: null })
    const h = html('dashboard')
    expect(h).toContain('src-strip live')
    expect(h).not.toContain('data-testid="learning-card"')
    expect(h).toContain('data-testid="real-targets"')
  })

  it('real 묶음이 통째로 없으면 예전 분류 그대로', () => {
    setLive(parseLive({ ...raw, real: null }))
    for (const tab of ['dashboard', 'scenarios', 'simulator', 'occupations', 'ask', 'advisory'] as const) expect([tab, strip(tab)]).toEqual([tab, 'mixed'])
    for (const tab of ['global', 'markets', 'household'] as const) expect([tab, strip(tab)]).toEqual([tab, 'mock'])
    for (const tab of ['agents', 'backtest', 'news'] as const) expect([tab, strip(tab)]).toEqual([tab, 'live'])
  })
})
