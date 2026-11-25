import { renderToString } from 'react-dom/server'
import App, { TABS } from './App'
import { parseLive, setLive } from './lib/liveData'

// 백엔드가 내보낸 실제 스냅샷(public/data/dashboard-KR.json)으로 전 탭을 그려 본다.
// 파일이 없으면(백엔드를 돌리지 않은 환경) 건너뛴다. import.meta.glob 은 파일이 없으면 빈 객체를 준다.
type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const raw = found.length > 0 ? found[0] : null
const suite = raw ? describe : describe.skip

suite('App with the exported live snapshot', () => {
  const live = raw ? parseLive(raw) : null

  beforeAll(() => setLive(live))
  afterAll(() => setLive(null))

  it('the exported snapshot passes validation', () => {
    expect(live).not.toBeNull()
    expect(live!.agents).toHaveLength(6)
    expect(live!.backtest).not.toBeNull()
  })

  it.each(TABS.map((t) => t.id))('renders the %s tab with live data', (tab) => {
    const html = renderToString(<App initialTab={tab} />)
    expect(html).toContain('실데이터 연결')
    expect(html).toContain(live!.asOf.runId)
    expect(html).not.toContain('화면의 모든 수치는 예시(Mock) 데이터이며')
  })

  it('shows the real forecast, agents and backtest', () => {
    const dash = renderToString(<App initialTab="dashboard" />)
    expect(dash).toContain(live!.target.headline.slice(0, 12))
    const agents = renderToString(<App initialTab="agents" />)
    expect(agents).toContain(live!.agents[0].summary.slice(0, 15))
    const bt = renderToString(<App initialTab="backtest" />)
    expect(bt).toContain('실제 백테스트')
    expect(bt).toContain(live!.backtest!.period)
  })
})
