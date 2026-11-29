import { buildDataset } from '../data/dataset'
import { applyLive, getLiveStatus, liveSources, loadLive, parseLive, setLive, getLive } from './liveData'

const AGENT_IDS = ['inflation', 'growth', 'labor', 'financial', 'global', 'centralbank']

function payload(): Record<string, any> {
  return {
    asOf: { generatedAt: '2026-11-25T00:10:00Z', vintage: '2026-11-25', runId: 'run_BOK_20261125' },
    dataSource: 'live',
    country: 'KR',
    stale: false,
    forecast: { meetingDate: '2026-11-26', crisisProb: 0.2, modelVersion: 'ord_logit@loo-n46', signalSource: 'mixed' },
    targets: [
      {
        id: 'BOK',
        current: '3.00%',
        currentNote: '다음 회의 2026-11-26',
        horizons: {
          '1M': { up: 41, hold: 56, down: 3 },
          '3M': { up: 60, hold: 33, down: 7 },
          '6M': { up: 75, hold: 17, down: 8 },
          '12M': { up: 86, hold: 7, down: 7 },
        },
        horizonMethod: '가정',
        outcomeRule: '회의 전날과 다음 날의 기준금리 값을 비교',
        confidence: 0.85,
        weeklyChange: { label: '동결', deltaPp: null },
        signal: 'watch',
        headline: '다음 회의 동결 확률 56%',
      },
    ],
    scenarios: [
      { id: 'BASE', prob: 45, summary: '유지', ratePath: Array(13).fill(3) },
      { id: 'HAWKISH', prob: 33, summary: '긴축', ratePath: [3, ...Array(12).fill(3.25)] },
      { id: 'DOVISH', prob: 2, summary: '완화', ratePath: [3, ...Array(12).fill(2.75)] },
      { id: 'CRISIS', prob: 20, summary: '위기', ratePath: [3, ...Array(12).fill(2.5)] },
    ],
    agents: AGENT_IDS.map((id, i) => ({
      id,
      abstain: id === 'labor',
      source: 'rules',
      direction: i % 2 ? 'HAWKISH' : 'DOVISH',
      strength: 0.1 * (i + 1),
      confidence: 0.9,
      trend: 'STABLE',
      summary: `${id} 요약`,
      indicators: [{ id: 'X', name: '지표', value: '2.4%', change: '+0.1%p', zscore: 1.2, series: [1, 2, 3] }],
    })),
    alerts: [{ level: 'warning', target: 'BOK', title: '인상 확률 +12.0%p', detail: '전일 대비', delta_pp: 12 }],
    backtest: {
      period: '2021-01-15 ~ 2026-10-22',
      evaluations: 46,
      rps: 0.09,
      bss: 0.21,
      ece: 0.06,
      models: [
        { name: '우리 모형', brier: 0.31, rps: 0.09, accuracy: 0.74, kind: 'ours' },
        { name: 'B1', brier: 0.42, rps: 0.13, accuracy: 0.65, kind: 'baseline' },
      ],
      calibration: [{ bin: 0.1, predicted: 0.08, observed: 0.07, count: 60 }],
      history: [{ label: '2026-10-22', probs: { up: 20, hold: 70, down: 10 }, actual: 'hold' }],
      caveats: ['주의'],
    },
    disclaimers: ['투자 권유가 아닙니다.'],
  }
}

describe('parseLive', () => {
  it('accepts a valid payload', () => {
    const live = parseLive(payload())!
    expect(live.asOf.vintage).toBe('2026-11-25')
    expect(live.target.horizons['3M']).toEqual({ up: 60, hold: 33, down: 7 })
    expect(live.agents).toHaveLength(6)
    expect(live.alerts[0].delta).toBe('+12%p')
    expect(live.backtest?.evaluations).toBe(46)
    expect(live.target.weeklyChange.deltaPp).toBeNull()
  })

  it.each([
    ['not an object', () => 'x'],
    ['mock data source', (p: any) => ((p.dataSource = 'mock'), p)],
    ['other country', (p: any) => ((p.country = 'US'), p)],
    ['bad vintage', (p: any) => ((p.asOf.vintage = '<script>'), p)],
    ['horizon not summing to 100', (p: any) => ((p.targets[0].horizons['1M'].up = 50), p)],
    ['missing horizon', (p: any) => (delete p.targets[0].horizons['12M'], p)],
    ['negative probability', (p: any) => ((p.targets[0].horizons['1M'] = { up: -10, hold: 100, down: 10 }), p)],
    ['scenario sum', (p: any) => ((p.scenarios[0].prob = 50), p)],
    ['short rate path', (p: any) => ((p.scenarios[1].ratePath = [3, 3.25]), p)],
    ['missing scenario', (p: any) => (p.scenarios.pop(), p)],
    ['missing agent', (p: any) => (p.agents.pop(), p)],
    ['bad direction', (p: any) => ((p.agents[0].direction = 'BUY NOW'), p)],
    ['strength out of range', (p: any) => ((p.agents[0].strength = 7), p)],
    ['NaN crisis', (p: any) => ((p.forecast.crisisProb = Number.NaN), p)],
    ['bad signal', (p: any) => ((p.targets[0].signal = 'panic'), p)],
  ])('rejects %s', (_name, mutate) => {
    expect(parseLive(mutate(payload()))).toBeNull()
  })

  it('drops a malformed backtest but keeps the forecast', () => {
    const p = payload()
    p.backtest.models = [{ name: 'B1', brier: 0.4, accuracy: 0.6, kind: 'baseline' }]
    const live = parseLive(p)!
    expect(live.backtest).toBeNull()
    expect(live.scenarios).toHaveLength(4)
  })

  it('truncates long text and ignores malformed indicators and alerts', () => {
    const p = payload()
    p.agents[0].summary = '가'.repeat(5000)
    p.agents[0].indicators.push({ name: 3 }, null)
    p.alerts.push('x', { title: '', detail: 'd' })
    const live = parseLive(p)!
    expect(live.agents[0].summary).toHaveLength(600)
    expect(live.agents[0].indicators).toHaveLength(1)
    expect(live.alerts).toHaveLength(1)
  })
})

describe('applyLive', () => {
  const base = buildDataset('KR', 'US', 'ko')
  const live = parseLive(payload())!

  it('returns the dataset unchanged without live data', () => {
    expect(applyLive(base, null)).toBe(base)
  })

  it('overlays KR forecast fields and keeps the rest', () => {
    const ds = applyLive(base, live)
    const bok = ds.getTarget('BOK')
    expect(bok.horizons['1M']).toEqual({ up: 41, hold: 56, down: 3 })
    expect(bok.current).toBe('3.00%')
    expect(bok.weeklyChange.deltaPp).toBe(0)
    expect(ds.getTarget('FED')).toBe(base.getTarget('FED'))
    expect(ds.scenarios.reduce((a, s) => a + s.prob, 0)).toBe(100)
    expect(ds.scenarios.every((s) => s.ratePath.length === 13 && s.color)).toBe(true)
    expect(ds.agents.find((a) => a.id === 'labor')).toMatchObject({ direction: 'NEUTRAL', strength: 0 })
    expect(ds.agents.reduce((a, x) => a + x.weight, 0)).toBeCloseTo(1)
    expect(ds.alerts).toHaveLength(1)
    expect(ds.briefing.paragraphs[0]).toBe('다음 회의 동결 확률 56%')
    expect(ds.occupations).toBe(base.occupations)
    expect(base.getTarget('BOK').horizons).not.toEqual(bok.horizons)
  })

  it('판정 기준과 기간별 확률의 산출 방법은 서버 문장으로 바꾸고, 없으면 예시 문구를 남기지 않는다', () => {
    const bok = applyLive(base, live).getTarget('BOK')
    expect(bok.outcomeRule).toBe('회의 전날과 다음 날의 기준금리 값을 비교')
    expect(bok.horizonMethod).toBe('가정')
    expect(bok.outcomeRule).not.toBe(base.getTarget('BOK').outcomeRule)
    const raw = payload()
    delete raw.targets[0].outcomeRule
    delete raw.targets[0].horizonMethod
    const bare = applyLive(base, parseLive(raw)!).getTarget('BOK')
    expect(bare.outcomeRule).toBe('') // 손으로 쓴 예시 문구를 실데이터 옆에 두지 않는다
    expect(bare.horizonMethod).toBe('')
  })

  it('지표의 출처 기관은 서버가 줄 때만 싣는다', () => {
    const raw = payload()
    raw.agents[0].indicators[0].source = '한국은행 ECOS'
    raw.agents[1].indicators[0].source = 7
    const parsed = parseLive(raw)!
    expect(parsed.agents[0].indicators[0].source).toBe('한국은행 ECOS')
    expect(parsed.agents[1].indicators[0]).not.toHaveProperty('source')
    expect(parsed.agents[2].indicators[0]).not.toHaveProperty('source')
  })

  it('does not touch other countries', () => {
    const us = buildDataset('US', 'CN', 'ko')
    expect(applyLive(us, live)).toBe(us)
  })
})

describe('liveSources / loadLive', () => {
  afterEach(() => setLive(null))

  it('only accepts https or localhost API bases', () => {
    expect(liveSources(undefined)).toEqual(['/data/dashboard-KR.json'])
    expect(liveSources('https://api.example.com/')).toEqual(['https://api.example.com/v1/dashboard/KR', '/data/dashboard-KR.json'])
    expect(liveSources('http://localhost:8000')[0]).toBe('http://localhost:8000/v1/dashboard/KR')
    expect(liveSources('http://evil.example.com')).toEqual(['/data/dashboard-KR.json'])
    expect(liveSources('javascript:alert(1)')).toEqual(['/data/dashboard-KR.json'])
  })

  it('falls back to the static snapshot when the API fails', async () => {
    const calls: string[] = []
    const fetcher = async (url: string) => {
      calls.push(url)
      if (url.startsWith('https://')) throw new Error('network down')
      return { ok: true, json: async () => payload() }
    }
    const live = await loadLive('https://api.example.com', fetcher)
    expect(calls).toHaveLength(2)
    expect(live?.asOf.runId).toBe('run_BOK_20261125')
    expect(getLive()).toBe(live)
    expect(getLiveStatus()).toBe('snapshot')
    await loadLive('https://api.example.com', async () => ({ ok: true, json: async () => payload() }))
    expect(getLiveStatus()).toBe('api')
  })

  it('returns null and keeps mock data when nothing is valid', async () => {
    const bad = async () => ({ ok: true, json: async () => ({ dataSource: 'live', country: 'KR' }) })
    expect(await loadLive(undefined, bad)).toBeNull()
    expect(await loadLive(undefined, async () => ({ ok: false, json: async () => payload() }))).toBeNull()
    expect(getLive()).toBeNull()
    expect(getLiveStatus()).toBe('unavailable')
  })

  it('reports loading while a request is in flight', async () => {
    let seen = ''
    await loadLive(undefined, async () => {
      seen = getLiveStatus()
      return { ok: false, json: async () => ({}) }
    })
    expect(seen).toBe('loading')
  })
})
