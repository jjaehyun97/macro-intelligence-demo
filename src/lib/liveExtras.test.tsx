import { renderToString } from 'react-dom/server'
import App, { refreshNote } from '../App'
import { getLive, getViewedAt, parseLive, refreshLive, setLive } from './liveData'
import { EMPTY_EXTRAS, parseExtras, safeUrl } from './liveExtras'

type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const raw = found.length > 0 ? (found[0] as Record<string, unknown>) : null

const DECISION = {
  meetingDate: '2026-11-26', label: 'up', changeBp: 25, rateBefore: 3.0, rateAfter: 3.25, status: 'confirmed',
  statementUrl: 'https://www.bok.or.kr/fileSrc/a.pdf', summary: '기준금리를 3.25%로 상향 조정', vote: '5명 찬성, 2명 동결 의견',
  sections: [{ topic: 'inflation', title: '물가', text: '물가는 목표수준을 상회' }], ratePath: [{ rate: 3.75, count: 7 }, { rate: 3.5, count: 8 }],
  sourceNote: '의결문 원문 발췌',
}
const NEXT = { date: null, probs: { up: 39, hold: 61, down: 0 }, top: 'hold', note: '일정 미공개', method: 'm', modelVersion: 'v' }
const SURVEY = { title: '19명 전문가 중 18명 인상 전망', url: 'https://news.google.com/rss/articles/s1', source: '인포맥스', published: '2026-11-20', label: 'up', sharePct: 94.7, n: 19, reports: 1 }
const EXPERTS = { meetingDate: '2026-11-26', top: 'up', agree: true, surveys: [SURVEY], note: '참고 정보' }
const NEWS = [{ date: '2026-11-26', items: [{ title: '한은, 기준금리 인상', url: 'https://news.google.com/rss/articles/n1', source: '매체' }] }]
const FULL = { latestDecision: DECISION, nextMeeting: NEXT, expertViews: EXPERTS, news: NEWS }

describe('parseExtras', () => {
  it('accepts a well-formed payload', () => {
    const x = parseExtras(FULL)
    expect(x.decision).toMatchObject({ meetingDate: '2026-11-26', label: 'up', changeBp: 25, status: 'confirmed' })
    expect(x.decision!.sections).toHaveLength(1)
    expect(x.decision!.ratePath).toEqual([{ rate: 3.75, count: 7 }, { rate: 3.5, count: 8 }])
    expect(x.nextMeeting).toMatchObject({ date: null, top: 'hold', probs: { up: 39, hold: 61, down: 0 } })
    expect(x.experts!.surveys[0]).toMatchObject({ sharePct: 94.7, n: 19 })
    expect(x.news).toHaveLength(1)
  })

  it('returns empty blocks for missing or non-object input', () => {
    expect(parseExtras(null)).toEqual(EMPTY_EXTRAS)
    expect(parseExtras([])).toEqual(EMPTY_EXTRAS)
    expect(parseExtras({})).toEqual(EMPTY_EXTRAS)
  })

  it('drops only the broken block and keeps the rest', () => {
    const x = parseExtras({ ...FULL, nextMeeting: { ...NEXT, probs: { up: 50, hold: 61, down: 0 } } })
    expect(x.nextMeeting).toBeNull()
    expect(x.decision).not.toBeNull()
    expect(x.news).toHaveLength(1)
  })

  it.each([
    ['direction and change disagree', { ...DECISION, label: 'down' }],
    ['hold with a non-zero change', { ...DECISION, label: 'hold' }],
    ['bad date', { ...DECISION, meetingDate: '2026/11/26' }],
    ['change out of range', { ...DECISION, changeBp: 5000 }],
    ['non-numeric rate', { ...DECISION, rateAfter: '3.25' }],
    ['unknown label', { ...DECISION, label: 'raise' }],
  ])('rejects a decision with %s', (_name, bad) => {
    expect(parseExtras({ ...FULL, latestDecision: bad }).decision).toBeNull()
  })

  it('treats any status other than confirmed as provisional and drops unsafe links', () => {
    const d = parseExtras({ ...FULL, latestDecision: { ...DECISION, status: 'final', statementUrl: 'javascript:alert(1)' } }).decision!
    expect(d.status).toBe('provisional')
    expect(d.statementUrl).toBeNull()
  })

  it('caps long text and skips malformed list entries', () => {
    const d = parseExtras({
      ...FULL,
      latestDecision: { ...DECISION, summary: '가'.repeat(5000), sections: [{ title: '물가' }, 7, { topic: 't', title: '성장', text: '나'.repeat(5000) }], ratePath: [{ rate: 3.5, count: 0 }, { rate: 99, count: 2 }, { rate: 3.25, count: 1.5 }] },
    }).decision!
    expect(d.summary).toHaveLength(1500)
    expect(d.sections).toEqual([{ topic: 't', title: '성장', text: '나'.repeat(1500) }])
    expect(d.ratePath).toEqual([])
  })

  it('rejects next-meeting probabilities that are negative, missing or have no valid top', () => {
    expect(parseExtras({ nextMeeting: { ...NEXT, probs: { up: -1, hold: 101, down: 0 } } }).nextMeeting).toBeNull()
    expect(parseExtras({ nextMeeting: { ...NEXT, probs: { up: 39, hold: 61 } } }).nextMeeting).toBeNull()
    expect(parseExtras({ nextMeeting: { ...NEXT, top: 'maybe' } }).nextMeeting).toBeNull()
    expect(parseExtras({ nextMeeting: { ...NEXT, date: '2027-01-14' } }).nextMeeting!.date).toBe('2027-01-14')
  })

  it('keeps only surveys with a https link and a valid share', () => {
    const surveys = [SURVEY, { ...SURVEY, url: 'http://insecure.example/a' }, { ...SURVEY, url: 'https://x.example/b', sharePct: 140 }, { ...SURVEY, url: 'https://x.example/c', published: 'yesterday' }]
    expect(parseExtras({ expertViews: { ...EXPERTS, surveys } }).experts!.surveys).toHaveLength(1)
    expect(parseExtras({ expertViews: { ...EXPERTS, surveys: [] } }).experts).toBeNull()
    expect(parseExtras({ expertViews: { ...EXPERTS, top: 'x' } }).experts).toBeNull()
  })

  it('drops news items with unsafe links and days that end up empty', () => {
    const news = [
      { date: '2026-11-26', items: [{ title: 'ok', url: 'https://a.example/1', source: 's' }, { title: 'bad', url: 'https://a.example/"><script>' }, { title: '', url: 'https://a.example/2' }] },
      { date: '2026-11-25', items: [{ title: 'x', url: 'ftp://a.example/3' }] },
      { date: 'nope', items: [{ title: 'x', url: 'https://a.example/4' }] },
    ]
    const out = parseExtras({ news }).news
    expect(out).toEqual([{ date: '2026-11-26', items: [{ title: 'ok', url: 'https://a.example/1', source: 's' }] }])
  })

  it('safeUrl allows https only', () => {
    expect(safeUrl('https://a.example/x?y=1')).toBe('https://a.example/x?y=1')
    for (const bad of ['http://a.example', 'javascript:alert(1)', 'https://a.example/ x', "https://a.example/'x", 42, null, `https://a.example/${'a'.repeat(1001)}`]) expect(safeUrl(bad)).toBeNull()
  })
})

describe('refreshNote', () => {
  const at = '2026-11-28T03:00:00.000Z'
  it('explains each outcome', () => {
    expect(refreshNote('ko', null, null, false)).toBe('조회 전')
    expect(refreshNote('ko', at, null, false)).toContain('조회 시각')
    expect(refreshNote('ko', at, { mode: 'snapshot', refreshed: false, retryAfterSec: 0, viewedAt: at }, false)).toContain('수집 서버 미연결')
    expect(refreshNote('ko', at, { mode: 'snapshot', refreshed: false, retryAfterSec: 0, viewedAt: at }, true)).toContain('서버 응답 없음')
    expect(refreshNote('ko', at, { mode: 'server', refreshed: true, retryAfterSec: 600, viewedAt: at }, true)).toContain('다시 실행했습니다')
    expect(refreshNote('ko', at, { mode: 'server', refreshed: false, retryAfterSec: 301, viewedAt: at }, true)).toContain('약 6분')
    expect(refreshNote('ko', at, { mode: 'failed', refreshed: false, retryAfterSec: 0, viewedAt: at }, true)).toContain('이전 화면을 유지')
    expect(refreshNote('en', at, null, false)).toContain('Viewed')
  })
})

const suite = raw ? describe : describe.skip

suite('refreshLive and the live cards (exported snapshot)', () => {
  const ok = (json: unknown) => ({ ok: true, json: async () => json })
  const NOW = () => new Date('2026-11-28T03:00:00Z')
  afterEach(() => setLive(null))

  it('posts to the server and reports a real re-run', async () => {
    const calls: { url: string; method?: string }[] = []
    const res = await refreshLive('https://api.example.com/', async (url, init) => {
      calls.push({ url, method: init?.method })
      return ok({ ...raw, refresh: { refreshed: true, reason: 'ok', retryAfterSec: 600 } })
    }, NOW)
    expect(calls).toEqual([{ url: 'https://api.example.com/v1/refresh', method: 'POST' }])
    expect(res).toEqual({ mode: 'server', refreshed: true, retryAfterSec: 600, viewedAt: '2026-11-28T03:00:00.000Z' })
    expect(getLive()).not.toBeNull()
    expect(getViewedAt()).toBe('2026-11-28T03:00:00.000Z')
  })

  it('polls the status while the server runs in the background, then loads the new dashboard', async () => {
    const calls: string[] = []
    const sleeps: number[] = []
    let polls = 0
    const fresh = JSON.parse(JSON.stringify(raw))
    fresh.forecast.pressureIndex = 0.123
    const res = await refreshLive('https://api.example.com', async (url, init) => {
      calls.push(`${init?.method} ${url.replace('https://api.example.com', '')}`)
      if (url.endsWith('/v1/refresh')) {
        return polls === 0
          ? ok({ ...raw, refresh: { refreshed: false, reason: 'started', running: true, retryAfterSec: 600 } })
          : ok({ ...fresh, refresh: { refreshed: false, reason: 'cooldown', running: false, retryAfterSec: 480 } })
      }
      if (url.endsWith('/v1/refresh/status')) {
        polls += 1
        if (polls === 1) return { ok: false, json: async () => ({}) }          // 상태 조회가 한 번 실패해도 계속 기다린다
        return ok(polls < 3 ? { running: true } : { running: false, lastReason: 'ok', retryAfterSec: 480 })
      }
      return ok(fresh)
    }, NOW, { pollMs: 5000, sleep: async (ms) => { sleeps.push(ms) } })
    expect(calls).toEqual(['POST /v1/refresh', 'GET /v1/refresh/status', 'GET /v1/refresh/status', 'GET /v1/refresh/status', 'POST /v1/refresh'])
    expect(sleeps).toEqual([5000, 5000, 5000])
    expect(res).toMatchObject({ mode: 'server', refreshed: true, retryAfterSec: 480 })
  })

  it('reports a failed background run and a wait that ran out without claiming a re-run', async () => {
    const failed = await refreshLive('https://api.example.com', async (url) => {
      if (url.endsWith('/v1/refresh')) return ok({ ...raw, refresh: { reason: 'running', running: true, retryAfterSec: 300 } })
      if (url.endsWith('/v1/refresh/status')) return ok({ running: false, lastReason: 'run_failed', retryAfterSec: 250 })
      return ok(raw)
    }, NOW, { sleep: async () => {} })
    expect(failed).toMatchObject({ mode: 'server', refreshed: false, retryAfterSec: 250 })
    let polls = 0
    const timedOut = await refreshLive('https://api.example.com', async (url) => {
      if (url.endsWith('/v1/refresh')) return ok({ ...raw, refresh: { reason: 'started', running: true, retryAfterSec: 600 } })
      polls += 1
      return ok({ running: true })
    }, NOW, { pollMs: 1000, maxWaitMs: 3000, sleep: async () => {} })
    expect(polls).toBe(3)                                                      // 끝없이 묻지 않는다
    expect(timedOut).toMatchObject({ mode: 'server', refreshed: false, retryAfterSec: 600 })
  })

  it('reports a cooldown answer as not re-run', async () => {
    const res = await refreshLive('https://api.example.com', async () => ok({ ...raw, refresh: { refreshed: false, retryAfterSec: 120 } }), NOW)
    expect(res).toMatchObject({ mode: 'server', refreshed: false, retryAfterSec: 120 })
  })

  it('falls back to the stored snapshot without a server, with a cache-busting address', async () => {
    const urls: string[] = []
    const res = await refreshLive(undefined, async (url) => { urls.push(url); return ok(raw) }, NOW)
    expect(urls).toEqual([`/data/dashboard-KR.json?t=${NOW().getTime()}`])
    expect(res).toMatchObject({ mode: 'snapshot', refreshed: false })
  })

  it('falls back to the snapshot when the server fails or answers garbage', async () => {
    const res = await refreshLive('https://api.example.com', async (url) => {
      if (url.includes('/v1/refresh')) throw new Error('down')
      return ok(raw)
    }, NOW)
    expect(res.mode).toBe('snapshot')
    const bad = await refreshLive('https://api.example.com', async (url) => (url.includes('/v1/refresh') ? ok({ nope: 1 }) : ok(raw)), NOW)
    expect(bad.mode).toBe('snapshot')
  })

  it('keeps the current data when everything fails', async () => {
    const before = parseLive(raw)
    setLive(before)
    const res = await refreshLive('http://insecure.example', async () => ({ ok: false, json: async () => ({}) }), NOW)
    expect(res.mode).toBe('failed')
    expect(getLive()).toBe(before)
  })

  it('ignores a non-https server address', async () => {
    const urls: string[] = []
    await refreshLive('http://insecure.example', async (url) => { urls.push(url); return ok(raw) }, NOW)
    expect(urls.every((u) => u.startsWith('/data/'))).toBe(true)
  })

  it('shows the refresh button, next meeting, latest decision and experts on the dashboard', () => {
    const live = parseLive(raw)!
    setLive(live)
    const html = renderToString(<App initialTab="dashboard" />)
    expect(html).toContain('지금 새로 조회')
    expect(html).toContain('다음 금통위 결과 확률')
    if (live.extras.decision) {
      expect(html).toContain('최근 금통위 결정')
      expect(html).toContain(live.extras.decision.meetingDate)
    }
    if (live.extras.experts) expect(html).toContain('전문가 설문')
    expect(html).not.toContain('실시간 시뮬레이션 시작')
  })

  it('lists news by date on the news tab and hides it for other countries', () => {
    const live = parseLive(raw)!
    setLive(live)
    const html = renderToString(<App initialTab="news" />)
    expect(html).toContain('뉴스 근거 기록')
    if (live.extras.news.length > 0) {
      expect(html).toContain(live.extras.news[0].date)
      expect(html).toContain('rel="noopener noreferrer"')
    }
    const us = renderToString(<App initialTab="news" initialSettings={{ country: 'US' }} />)
    expect(us).toContain('진단 국가가 한국일 때만')
  })

  it('renders nothing extra on the dashboard without live data', () => {
    setLive(null)
    const html = renderToString(<App initialTab="dashboard" />)
    expect(html).not.toContain('다음 금통위 결과 확률')
    expect(html).toContain('지금 새로 조회')
  })
})
