import { askRemote, askUrl, parseAnswer } from './askApi'

const good = () => ({
  answer: '동결 58%, 인상 42% 입니다.',
  evidence: [
    { title: '모형 확률', detail: '인하 0%, 동결 58%, 인상 42%', source: '예측 fc_1', url: '' },
    { title: '결정문', detail: '물가 점검', source: '2026-10-22', url: 'https://www.bok.or.kr/a.pdf' },
  ],
  as_of: '2026-11-25',
  refused_advice: false,
  disclaimers: ['투자 권유가 아닙니다.'],
})

describe('askUrl', () => {
  it('accepts only https or localhost bases', () => {
    expect(askUrl('https://api.example.com/')).toBe('https://api.example.com/v1/ask')
    expect(askUrl('http://localhost:8000')).toBe('http://localhost:8000/v1/ask')
    for (const bad of [undefined, '', 'http://evil.example.com', 'javascript:alert(1)', '//x', 'ftp://a']) expect(askUrl(bad)).toBeNull()
  })
})

describe('parseAnswer', () => {
  it('accepts a valid answer', () => {
    const a = parseAnswer(good())!
    expect(a.text).toContain('동결 58%')
    expect(a.cards).toHaveLength(2)
    expect(a.cards[1].url).toBe('https://www.bok.or.kr/a.pdf')
    expect(a.asOf).toBe('2026-11-25')
  })

  it.each([null, 'x', {}, { answer: '', evidence: [] }, { answer: '   ', evidence: [] }, { answer: 'a' }, { answer: 5, evidence: [] }])(
    'rejects %j',
    (bad) => {
      expect(parseAnswer(bad)).toBeNull()
    },
  )

  it('drops unsafe links, malformed cards and oversize text', () => {
    const p = good() as Record<string, any>
    p.answer = '가'.repeat(5000)
    p.as_of = '<script>'
    p.refused_advice = 'yes'
    p.disclaimers = ['a', 3, null]
    p.evidence = [
      { title: 'js', url: 'javascript:alert(1)' },
      { title: 'http', url: 'http://insecure.example.com' },
      { title: 'quote', url: 'https://a.example.com/"onmouseover=' },
      { title: '', url: 'https://a.example.com' },
      null,
      'x',
      ...Array.from({ length: 20 }, (_, i) => ({ title: `t${i}` })),
    ]
    const a = parseAnswer(p)!
    expect(a.text).toHaveLength(2000)
    expect(a.asOf).toBe('')
    expect(a.refusedAdvice).toBe(false)
    expect(a.disclaimers).toEqual(['a'])
    expect(a.cards.length).toBeLessThanOrEqual(8)
    expect(a.cards.every((c) => c.url === '')).toBe(true)
  })
})

describe('askRemote', () => {
  it('posts the question as JSON and returns the parsed answer', async () => {
    const calls: { url: string; body: string; method: string }[] = []
    const out = await askRemote('https://api.example.com', '금리 전망', async (url, init) => {
      calls.push({ url, body: init.body, method: init.method })
      return { ok: true, json: async () => good() }
    })
    expect(calls).toEqual([{ url: 'https://api.example.com/v1/ask', body: '{"question":"금리 전망"}', method: 'POST' }])
    expect(out?.cards).toHaveLength(2)
  })

  it('returns null without calling when the base is not allowed', async () => {
    const fetcher = vi.fn()
    expect(await askRemote('http://evil.example.com', 'q', fetcher)).toBeNull()
    expect(await askRemote(undefined, 'q', fetcher)).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('returns null on HTTP errors, network errors, bad JSON and timeouts', async () => {
    const base = 'https://api.example.com'
    expect(await askRemote(base, 'q', async () => ({ ok: false, json: async () => good() }))).toBeNull()
    expect(
      await askRemote(base, 'q', async () => {
        throw new Error('down')
      }),
    ).toBeNull()
    expect(
      await askRemote(base, 'q', async () => ({
        ok: true,
        json: async () => {
          throw new SyntaxError('bad')
        },
      })),
    ).toBeNull()
    const slow = (_u: string, init: { signal?: AbortSignal }) =>
      new Promise<never>((_res, rej) => init.signal?.addEventListener('abort', () => rej(new Error('aborted'))))
    expect(await askRemote(base, 'q', slow as never, 10)).toBeNull()
  })
})
