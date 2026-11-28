/**
 * 백엔드 질의응답(`POST /v1/ask`) 클라이언트.
 *
 * - API 주소가 설정돼 있고 https(또는 localhost)일 때만 호출한다.
 * - 응답은 신뢰하지 않는다. 모양·길이를 검사하고, 링크는 https 만 남긴다.
 * - 실패(네트워크·시간 초과·한도 초과·형식 오류)하면 null 을 돌려주고, 호출한 쪽이 화면 내 답변으로 대체한다.
 */

export interface EvidenceCard {
  title: string
  detail: string
  source: string
  url: string
}

export interface RemoteAnswer {
  text: string
  cards: EvidenceCard[]
  asOf: string
  refusedAdvice: boolean
  disclaimers: string[]
  /** 웹 검색 보조 근거(Grounding). 요청하지 않았거나 실패하면 null */
  web: WebGrounding | null
  /** 서버가 알려 준 웹 검색 보조 상태(ok, off, limit, paused, blocked, unavailable, not_requested) */
  webStatus: string
}

export interface WebSource {
  title: string
  url: string
  domain: string
}

export interface WebGrounding {
  text: string
  sources: WebSource[]
  /** Google 검색 제안 HTML. 스크립트가 꺼진 sandbox iframe 안에서만 그린다 */
  searchEntryHtml: string
}

export interface AskOptions {
  /** 탭 단위 세션 식별자(일일 상한용). 서버는 해시해서만 쓴다 */
  sessionId?: string
  /** 웹 검색 보조를 함께 요청 */
  web?: boolean
}

const SESSION_KEY = 'macro.ask.session'
const SESSION_RE = /^[A-Za-z0-9_-]{16,64}$/

/** 탭이 닫히면 사라지는 무작위 세션 식별자. 저장소를 못 쓰면 빈 문자열(서버는 IP 상한만 적용) */
export function askSessionId(): string {
  try {
    const store = window.sessionStorage
    const saved = store.getItem(SESSION_KEY) ?? ''
    if (SESSION_RE.test(saved)) return saved
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    store.setItem(SESSION_KEY, id)
    return id
  } catch {
    return ''
  }
}

const WEB_STATUSES = ['ok', 'off', 'limit', 'paused', 'blocked', 'unavailable', 'not_requested']
const HTTPS_RE = /^https:\/\/[^\s"'<>]+$/

export function parseWeb(raw: unknown): WebGrounding | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  const text = str(o.text, 1500).trim()
  if (!text) return null
  const sources: WebSource[] = []
  for (const s of Array.isArray(o.sources) ? o.sources.slice(0, 5) : []) {
    if (typeof s !== 'object' || s === null) continue
    const c = s as Record<string, unknown>
    const url = str(c.url, 1000)
    if (HTTPS_RE.test(url)) sources.push({ title: str(c.title, 120), url, domain: str(c.domain, 80) })
  }
  const html = typeof o.search_entry_html === 'string' && o.search_entry_html.length <= 20_000 ? o.search_entry_html : ''
  return { text, sources, searchEntryHtml: html }
}

type PostFetcher = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; json: () => Promise<unknown> }>

const MAX_ANSWER = 2000
const MAX_CARDS = 8

/** 질의응답 주소. 허용되지 않는 API 주소면 null */
export function askUrl(apiBase: string | undefined): string | null {
  const base = (apiBase ?? '').trim().replace(/\/+$/, '')
  if (/^https:\/\/[^\s/]+/.test(base) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) return `${base}/v1/ask`
  return null
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

export function parseAnswer(json: unknown): RemoteAnswer | null {
  if (typeof json !== 'object' || json === null) return null
  const o = json as Record<string, unknown>
  const text = str(o.answer, MAX_ANSWER).trim()
  if (!text || !Array.isArray(o.evidence)) return null
  const cards: EvidenceCard[] = []
  for (const raw of o.evidence.slice(0, MAX_CARDS)) {
    if (typeof raw !== 'object' || raw === null) continue
    const c = raw as Record<string, unknown>
    const title = str(c.title, 120).trim()
    if (!title) continue
    const url = str(c.url, 500)
    cards.push({ title, detail: str(c.detail, 300), source: str(c.source, 120), url: /^https:\/\/[^\s"'<>]+$/.test(url) ? url : '' })
  }
  const asOf = str(o.as_of, 10)
  return {
    text,
    cards,
    asOf: /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf : '',
    refusedAdvice: o.refused_advice === true,
    disclaimers: Array.isArray(o.disclaimers) ? o.disclaimers.filter((d): d is string => typeof d === 'string').slice(0, 5).map((d) => d.slice(0, 200)) : [],
    web: parseWeb(o.grounding),
    webStatus: typeof o.grounding_status === 'string' && WEB_STATUSES.includes(o.grounding_status) ? o.grounding_status : 'not_requested',
  }
}

export async function askRemote(
  apiBase: string | undefined,
  question: string,
  fetcher: PostFetcher,
  timeoutMs?: number,
  opts: AskOptions = {},
): Promise<RemoteAnswer | null> {
  const url = askUrl(apiBase)
  if (!url) return null
  const ctrl = new AbortController()
  // 웹 검색 보조는 외부 호출이 끼어 더 오래 걸린다
  const timer = setTimeout(() => ctrl.abort(), timeoutMs ?? (opts.web ? 20_000 : 8000))
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (opts.sessionId && SESSION_RE.test(opts.sessionId)) headers['X-Session-Id'] = opts.sessionId
  try {
    const res = await fetcher(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(opts.web ? { question, web: true } : { question }),
      signal: ctrl.signal,
    })
    return res.ok ? parseAnswer(await res.json()) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
