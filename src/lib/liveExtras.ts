/**
 * 실데이터 묶음의 추가 블록: 최근 금통위 결정, 다음 회의 확률, 전문가 설문, 날짜별 뉴스.
 *
 * 서버에서 온 값은 신뢰하지 않는다. 형식·범위를 검사하고 길이를 자른다.
 * 블록 하나가 잘못됐으면 그 블록만 null(또는 빈 목록)로 두고 나머지는 쓴다.
 * 링크는 https 만 받는다. 문자열은 React 가 이스케이프해 그린다.
 */
import { EMPTY_REAL, parseReal, type LiveReal } from './liveReal'

export type Outcome3 = 'up' | 'hold' | 'down'

export interface LiveDecision {
  meetingDate: string
  label: Outcome3
  changeBp: number
  rateBefore: number
  rateAfter: number
  /** provisional: 회의 다음 날 금리 값이 아직 없어 당일 값으로 본 잠정 판정 */
  status: 'confirmed' | 'provisional'
  statementUrl: string | null
  summary: string | null
  vote: string | null
  sections: { topic: string; title: string; text: string }[]
  /** 금통위원의 6개월 후 조건부 금리전망 점 분포 */
  ratePath: { rate: number; count: number }[]
  sourceNote: string
}

export interface LiveNextMeeting {
  date: string | null
  probs: Record<Outcome3, number>
  top: Outcome3
  note: string | null
  method: string
  modelVersion: string
}

export interface LiveSurvey {
  title: string
  url: string
  source: string
  published: string
  label: Outcome3
  sharePct: number
  n: number | null
  reports: number
}

export interface LiveExperts {
  meetingDate: string
  top: Outcome3
  agree: boolean
  surveys: LiveSurvey[]
  note: string
}

export interface NewsDay {
  date: string
  items: { title: string; url: string; source: string }[]
}

/** 실제 정책 발표(공식 보도자료 제목·링크). 분야별 최신 순 */
export interface PolicyArea {
  area: string
  total: number
  items: { date: string; title: string; source: string; url: string }[]
}

export interface LivePolicies {
  asOf: string
  windowDays: number
  count: number
  areas: PolicyArea[]
}

export interface LiveExtras {
  decision: LiveDecision | null
  nextMeeting: LiveNextMeeting | null
  experts: LiveExperts | null
  news: NewsDay[]
  policies: LivePolicies | null
  /** 수집 지표로 만든 세계·자산시장·가계·스트레스·진단. 부분마다 없으면 null */
  real: LiveReal
}

export const EMPTY_EXTRAS: LiveExtras = { decision: null, nextMeeting: null, experts: null, news: [], policies: null, real: EMPTY_REAL }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const OUTCOMES: readonly Outcome3[] = ['up', 'hold', 'down']
const outcome = (v: unknown): Outcome3 | null => (OUTCOMES.includes(v as Outcome3) ? (v as Outcome3) : null)

/** https 로 시작하고 공백·따옴표·꺾쇠가 없는 주소만 통과시킨다 */
export function safeUrl(v: unknown): string | null {
  return typeof v === 'string' && v.length <= 1000 && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : null
}

function decision(v: unknown): LiveDecision | null {
  if (!isObj(v) || !isDate(v.meetingDate)) return null
  const label = outcome(v.label)
  const changeBp = num(v.changeBp, -300, 300)
  const rateBefore = num(v.rateBefore, 0, 30)
  const rateAfter = num(v.rateAfter, 0, 30)
  if (!label || changeBp === null || rateBefore === null || rateAfter === null) return null
  // 방향과 변동폭이 어긋나면 버린다
  if ((label === 'up') !== changeBp > 0 || (label === 'down') !== changeBp < 0) return null
  const sections: LiveDecision['sections'] = []
  for (const s of Array.isArray(v.sections) ? v.sections.slice(0, 8) : []) {
    if (!isObj(s)) continue
    const title = str(s.title, 40)
    const text = str(s.text, 1500)
    if (title && text) sections.push({ topic: str(s.topic, 20) ?? '', title, text })
  }
  const ratePath: LiveDecision['ratePath'] = []
  for (const d of Array.isArray(v.ratePath) ? v.ratePath.slice(0, 12) : []) {
    if (!isObj(d)) continue
    const rate = num(d.rate, 0, 30)
    const count = num(d.count, 1, 100)
    if (rate !== null && count !== null && Number.isInteger(count)) ratePath.push({ rate, count })
  }
  return {
    meetingDate: v.meetingDate,
    label,
    changeBp,
    rateBefore,
    rateAfter,
    status: v.status === 'confirmed' ? 'confirmed' : 'provisional',
    statementUrl: safeUrl(v.statementUrl),
    summary: str(v.summary, 1500),
    vote: str(v.vote, 600),
    sections,
    ratePath,
    sourceNote: str(v.sourceNote, 200) ?? '',
  }
}

function nextMeeting(v: unknown): LiveNextMeeting | null {
  if (!isObj(v) || !isObj(v.probs)) return null
  const up = num(v.probs.up, 0, 100)
  const hold = num(v.probs.hold, 0, 100)
  const down = num(v.probs.down, 0, 100)
  const top = outcome(v.top)
  if (up === null || hold === null || down === null || !top || up + hold + down !== 100) return null
  return {
    date: isDate(v.date) ? v.date : null,
    probs: { up, hold, down },
    top,
    note: str(v.note, 300),
    method: str(v.method, 300) ?? '',
    modelVersion: str(v.modelVersion, 80) ?? '',
  }
}

function experts(v: unknown): LiveExperts | null {
  if (!isObj(v) || !isDate(v.meetingDate)) return null
  const top = outcome(v.top)
  if (!top) return null
  const surveys: LiveSurvey[] = []
  for (const s of Array.isArray(v.surveys) ? v.surveys.slice(0, 8) : []) {
    if (!isObj(s) || !isDate(s.published)) continue
    const title = str(s.title, 160)
    const url = safeUrl(s.url)
    const label = outcome(s.label)
    const sharePct = num(s.sharePct, 0, 100)
    if (!title || !url || !label || sharePct === null) continue
    surveys.push({
      title,
      url,
      source: str(s.source, 60) ?? '',
      published: s.published,
      label,
      sharePct,
      n: num(s.n, 1, 100000),
      reports: num(s.reports, 1, 1000) ?? 1,
    })
  }
  if (surveys.length === 0) return null
  return { meetingDate: v.meetingDate, top, agree: v.agree === true, surveys, note: str(v.note, 300) ?? '' }
}

function news(v: unknown): NewsDay[] {
  const out: NewsDay[] = []
  for (const d of Array.isArray(v) ? v.slice(0, 60) : []) {
    if (!isObj(d) || !isDate(d.date)) continue
    const items: NewsDay['items'] = []
    for (const it of Array.isArray(d.items) ? d.items.slice(0, 20) : []) {
      if (!isObj(it)) continue
      const title = str(it.title, 160)
      const url = safeUrl(it.url)
      if (title && url) items.push({ title, url, source: str(it.source, 60) ?? '' })
    }
    if (items.length > 0) out.push({ date: d.date, items })
  }
  return out
}

/** 정책 발표 묶음. 제목·날짜·https 링크가 온전한 항목만 받고, 남는 분야가 없으면 null */
function policies(v: unknown): LivePolicies | null {
  if (!isObj(v) || !isDate(v.asOf)) return null
  const areas: PolicyArea[] = []
  for (const a of Array.isArray(v.areas) ? v.areas.slice(0, 12) : []) {
    if (!isObj(a)) continue
    const area = str(a.area, 40)
    const items: PolicyArea['items'] = []
    for (const it of Array.isArray(a.items) ? a.items.slice(0, 12) : []) {
      if (!isObj(it) || !isDate(it.date)) continue
      const title = str(it.title, 200)
      const url = safeUrl(it.url)
      if (title && url) items.push({ date: it.date, title, url, source: str(it.source, 60) ?? '' })
    }
    if (!area || items.length === 0) continue
    const total = typeof a.total === 'number' && Number.isInteger(a.total) && a.total >= items.length ? Math.min(a.total, 9999) : items.length
    areas.push({ area, total, items })
  }
  if (areas.length === 0) return null
  const days = typeof v.windowDays === 'number' && v.windowDays > 0 && v.windowDays <= 366 ? Math.round(v.windowDays) : 60
  return { asOf: v.asOf, windowDays: days, count: areas.reduce((n, a) => n + a.total, 0), areas }
}

export function parseExtras(json: unknown): LiveExtras {
  if (!isObj(json)) return EMPTY_EXTRAS
  return {
    decision: decision(json.latestDecision),
    nextMeeting: nextMeeting(json.nextMeeting),
    experts: experts(json.expertViews),
    news: news(json.news),
    policies: policies(json.policies),
    real: parseReal(json.real),
  }
}
