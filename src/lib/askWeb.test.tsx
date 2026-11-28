import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebEvidence } from '../components/Ask'
import { askRemote, askSessionId, parseAnswer, parseWeb } from './askApi'

const base = { answer: '동결 58% 입니다.', evidence: [], as_of: '2026-11-25' }
const web = () => ({
  text: '한국은행은 10월 기준금리를 유지했다.',
  sources: [
    { title: '한국은행', url: 'https://www.bok.or.kr/a', domain: 'bok.or.kr' },
    { title: 'bad', url: 'http://insecure.example/a', domain: 'x' },
    { title: 'js', url: 'javascript:alert(1)', domain: 'y' },
    'junk',
  ],
  search_entry_html: '<div class="g">Google</div><script>alert(1)</script>',
})

class FakeStorage {
  private m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('parseWeb', () => {
  it('keeps https sources only and caps sizes', () => {
    const w = parseWeb(web())!
    expect(w.sources).toEqual([{ title: '한국은행', url: 'https://www.bok.or.kr/a', domain: 'bok.or.kr' }])
    expect(w.searchEntryHtml).toContain('Google')
    expect(parseWeb({ ...web(), search_entry_html: 'x'.repeat(20_001) })!.searchEntryHtml).toBe('')
    expect(parseWeb({ ...web(), text: '가'.repeat(5000) })!.text).toHaveLength(1500)
    expect(parseWeb({ ...web(), sources: Array.from({ length: 9 }, (_, i) => ({ url: `https://e.example/${i}` })) })!.sources).toHaveLength(5)
  })

  it.each([null, 'x', {}, { text: '' }, { text: 3 }])('rejects %j', (bad) => {
    expect(parseWeb(bad)).toBeNull()
  })
})

describe('parseAnswer web fields', () => {
  it('reads grounding and status, defaulting safely', () => {
    const a = parseAnswer({ ...base, grounding: web(), grounding_status: 'ok' })!
    expect(a.web?.sources).toHaveLength(1)
    expect(a.webStatus).toBe('ok')
    const none = parseAnswer(base)!
    expect(none.web).toBeNull()
    expect(none.webStatus).toBe('not_requested')
    expect(parseAnswer({ ...base, grounding: 'x', grounding_status: '<b>weird</b>' })!.webStatus).toBe('not_requested')
  })
})

describe('askSessionId', () => {
  it('creates a random id once per tab and reuses it', () => {
    vi.stubGlobal('window', { sessionStorage: new FakeStorage() })
    const id = askSessionId()
    expect(id).toMatch(/^[0-9a-f]{32}$/)
    expect(askSessionId()).toBe(id)
  })

  it('replaces a malformed stored id and returns empty when storage is unavailable', () => {
    const store = new FakeStorage()
    store.setItem('macro.ask.session', 'bad id!')
    vi.stubGlobal('window', { sessionStorage: store })
    expect(askSessionId()).toMatch(/^[0-9a-f]{32}$/)
    vi.stubGlobal('window', {
      get sessionStorage(): Storage {
        throw new Error('blocked')
      },
    })
    expect(askSessionId()).toBe('')
  })
})

describe('askRemote options', () => {
  const ok = { ok: true, json: async () => ({ ...base, grounding: web(), grounding_status: 'ok' }) }

  it('sends the session header and web flag only when given and valid', async () => {
    const seen: { headers: Record<string, string>; body: string }[] = []
    const fetcher = async (_u: string, init: { headers: Record<string, string>; body: string }) => {
      seen.push(init)
      return ok
    }
    const sid = 'a'.repeat(32)
    const out = await askRemote('https://api.example.com', 'q', fetcher as never, undefined, { sessionId: sid, web: true })
    expect(out?.web?.text).toContain('한국은행')
    expect(seen[0].headers['X-Session-Id']).toBe(sid)
    expect(JSON.parse(seen[0].body)).toEqual({ question: 'q', web: true })

    await askRemote('https://api.example.com', 'q', fetcher as never, undefined, { sessionId: 'bad id\r\nX-Evil: 1' })
    expect(seen[1].headers['X-Session-Id']).toBeUndefined()
    expect(JSON.parse(seen[1].body)).toEqual({ question: 'q' })
  })
})

describe('WebEvidence', () => {
  it('labels the block as auxiliary and isolates the Google widget in a script-less sandbox', () => {
    const html = renderToStaticMarkup(<WebEvidence web={parseWeb(web())!} />)
    expect(html).toContain('보조 웹 검색')
    expect(html).toContain('모형 확률의 근거가 아니며')
    expect(html).toContain('href="https://www.bok.or.kr/a"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toMatch(/<iframe[^>]*sandbox="allow-popups allow-popups-to-escape-sandbox"/)
    expect(html).not.toMatch(/sandbox="[^"]*allow-scripts/)
    expect(html).not.toMatch(/sandbox="[^"]*allow-same-origin/)
    // 위젯 HTML 은 srcdoc 속성 값으로만 들어가고(이스케이프됨) 페이지 DOM 에 직접 들어가지 않는다
    expect(html).not.toContain('<script>alert(1)</script>')
  })

  it('omits the widget frame and source list when absent', () => {
    const html = renderToStaticMarkup(<WebEvidence web={{ text: '요약', sources: [], searchEntryHtml: '' }} />)
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('출처:')
  })
})
