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
  }
}

export async function askRemote(
  apiBase: string | undefined,
  question: string,
  fetcher: PostFetcher,
  timeoutMs = 8000,
): Promise<RemoteAnswer | null> {
  const url = askUrl(apiBase)
  if (!url) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
      signal: ctrl.signal,
    })
    return res.ok ? parseAnswer(await res.json()) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
