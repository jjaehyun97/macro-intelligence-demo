/**
 * 데모용 질의응답 라우터.
 *
 * 실제 서비스는 질문을 분류한 뒤 당일 에이전트 결과를 근거로 LLM이 답한다(design.md 질의응답 흐름).
 * 데모는 LLM 없이 키워드로 주제를 고르고, 답변의 모든 수치를 현재 국가 데이터셋과 finance.ts 계산에서만 가져온다.
 * 투자 권유 요청은 다른 주제보다 먼저 걸러낸다.
 */
import { baseDataset, DEFAULT_KR_LOAN, type Dataset } from '../data/dataset'
import type { AgentId, ChainStep } from '../data/mock'
import { compareLoanScenarios } from './finance'
import { formatMoney, formatPct } from './format'

export interface Answer {
  text: string
  refs: string[]
}

export const MAX_QUESTION_LENGTH = 200

/** 시뮬레이터 기본값과 같은 예시 대출 조건(한국) */
export const DEFAULT_LOAN = DEFAULT_KR_LOAN

function normalize(question: string): string {
  return question.slice(0, MAX_QUESTION_LENGTH).toLowerCase().replace(/\s+/g, '')
}

function includesAny(text: string, words: readonly string[]): boolean {
  return words.some((w) => w.length > 0 && text.includes(w))
}

function chainText(steps: readonly ChainStep[]): string {
  return steps.map((s) => `${s.label}(${s.detail})`).join(' → ')
}

function makeAnswers(ds: Dataset) {
  const L = ds.labels
  const reading = (agentId: AgentId, index: number): string => {
    const indicator = ds.agents.find((a) => a.id === agentId)?.indicators[index]
    return indicator ? `${indicator.name} ${indicator.value}` : ''
  }
  const readings = (pairs: [AgentId, number][]) => pairs.map(([a, i]) => reading(a, i)).filter(Boolean).join(', ')
  const agentNames = (direction: 'HAWKISH' | 'DOVISH') =>
    ds.agents.filter((a) => a.direction === direction).map((a) => a.name).join('·') || '없음'

  const fallback = (): Answer => ({
    text: `데모 버전은 미리 준비한 근거 데이터로 다음 주제에만 답합니다: ${L.countryKo} ${L.rateName} 전망, 대출 이자 비교, 유가·환율, 뉴스 교차검증, ${L.refKo} ${L.refCbShort}. 정식 버전에서는 질문을 분류한 뒤 그날의 에이전트 분석 결과를 근거로 답합니다.`,
    refs: [],
  })

  const invest = (): Answer => ({
    text: '특정 종목이나 금융상품의 매수·매도 판단은 제공하지 않습니다. 매크로 인텔리전스는 거시경제 전망과 근거, 대출 이자 같은 비용 계산을 정보로 제공합니다. 금리 전망이나 시나리오별 이자 변화를 물어봐 주세요.',
    refs: ['Output Validator · 투자 권유 차단'],
  })

  const ref = (): Answer => {
    const t = ds.getTarget('FED')
    const p = t.horizons['3M']
    const name = ds.isBase ? '미국 연방기금금리' : t.name
    return {
      text: `${name}(${t.current})는 향후 3개월 인상 ${p.up}%, 동결 ${p.hold}%, 인하 ${p.down}%로 봅니다(신뢰도 ${formatPct(t.confidence)}). ${t.headline}\n\n근거 지표: ${readings([['global', 1], ['centralbank', 2]])}`,
      refs: [`${L.refCbShort} 3M 전망`, '대외·지정학 에이전트', '중앙은행 에이전트'],
    }
  }

  const loan = (): Answer => {
    const l = ds.loan
    const c = compareLoanScenarios(
      { principal: l.principal, totalMonths: l.years * 12, variableRatePct: l.variableRatePct, fixedRatePct: l.fixedRatePct, deposit: l.deposit },
      ds.scenarios,
    )
    const m = (v: number) => formatMoney(v, ds.currency)
    const diff = c.expectedVariableInterest - c.fixed.totalInterest
    const cheaper = diff < 0 ? `변동금리가 약 ${m(-diff)} 적습니다` : `고정금리가 약 ${m(diff)} 적습니다`
    const worst = c.rows.reduce((a, r) => (r.variable.totalInterest > a.variable.totalInterest ? r : a))
    const worstName = ds.scenarios.find((s) => s.id === worst.id)?.name ?? worst.id
    const amount = ds.currency === 'KRW' ? `${l.principal / 100_000_000}억 원` : m(l.principal)
    const condition = `대출 ${amount}, ${l.years}년, 변동 ${l.variableRatePct.toFixed(2)}% vs 고정 ${l.fixedRatePct.toFixed(2)}%`
    return {
      text: [
        `예시 조건(${condition})으로 12개월 이자를 계산했습니다.`,
        '',
        `· 변동금리 기대값: ${m(c.expectedVariableInterest)}`,
        `· 고정금리: ${m(c.fixed.totalInterest)}`,
        `· 기대값 기준으로는 ${cheaper}.`,
        `· 변동금리가 유리한 시나리오 확률: ${formatPct(c.variableFavoredProb)}`,
        `· 가장 불리한 시나리오(${worstName})의 변동금리 이자: ${m(worst.variable.totalInterest)}`,
        '',
        "본인 조건은 '대출·자산 시뮬레이션' 탭에서 바꿔 볼 수 있습니다. 계산은 정보 제공용이며 상품 가입을 권하지 않습니다.",
      ].join('\n'),
      refs: [`시나리오 확률 (${L.cbShort} 3M)`, '대출 시뮬레이터 · 결정론적 계산'],
    }
  }

  const fx = (): Answer => {
    const chains = ds.transmissionChains.filter((c) => c.direction === 'HAWKISH').slice(0, 2)
    const t = ds.getTarget('USDKRW')
    const p = t.horizons['3M']
    const head = ds.isBase ? '원/달러는 향후 3개월 상승(원화 약세)' : `${t.name}는 향후 3개월 ${t.labels.up}`
    return {
      text: `두 경로로 봅니다.\n\n${chains.map((c, i) => `${i === 0 ? '①' : '②'} ${c.title}: ${chainText(c.steps)}`).join('\n')}\n\n${head} ${p.up}%, 보합 ${p.hold}%, 하락 ${p.down}%로 봅니다. ${t.headline}`,
      refs: ['전파 경로', `${t.name} 3M 전망`, '대외·지정학 에이전트'],
    }
  }

  const news = (): Answer => {
    const c = ds.crossChecks.find((x) => x.verdict === 'CONFLICT') ?? ds.crossChecks[0]
    return {
      text: `${c.narrative} 관련 기사가 7일간 ${c.articles}건 나왔지만 실제 지표와 비교했습니다.\n\n${c.evidence.map((e) => `· ${e}`).join('\n')}\n\n교차검증 결과에 따라 이 뉴스의 가중치를 ${c.weightBefore.toFixed(2)}에서 ${c.weightAfter.toFixed(2)}로 조정했습니다. 뉴스는 숫자를 대신하지 않고 이벤트로만 반영합니다.`,
      refs: ['뉴스-지표 교차검증', '성장 에이전트', '고용 에이전트'],
    }
  }

  const rate = (): Answer => {
    const t = ds.getTarget('BOK')
    const p = t.horizons['3M']
    const name = ds.isBase ? '한국은행 기준금리' : t.name
    return {
      text: [
        `향후 3개월 ${name}(${t.current})는 동결 ${p.hold}%, 인하 ${p.down}%, 인상 ${p.up}%로 봅니다(신뢰도 ${formatPct(t.confidence)}).`,
        '',
        `· 인하 쪽: ${agentNames('DOVISH')} 에이전트가 완화 판단입니다. ${readings([['inflation', 0], ['growth', 1]])}.`,
        `· 인상 쪽: ${agentNames('HAWKISH')} 에이전트가 긴축 판단입니다. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
        '',
        p.hold >= Math.max(p.up, p.down) ? '두 힘이 맞서 동결 가능성이 가장 높습니다.' : p.down > p.up ? '완화 쪽 힘이 더 큽니다.' : '긴축 쪽 힘이 더 큽니다.',
      ].join('\n'),
      refs: [`${L.cbShort} 3M 전망`, '6대 에이전트 판단', '시나리오 확률'],
    }
  }

  const lower = (s: string) => s.toLowerCase().replace(/\s+/g, '')
  /** 위에서부터 먼저 맞는 규칙을 쓴다. 투자 권유 차단이 항상 첫 번째다. */
  const rules: { keywords: readonly string[]; answer: () => Answer }[] = [
    { keywords: ['종목', '매수', '매도', '추천', '사야', '팔아', '살까', '팔까', '코인'], answer: invest },
    { keywords: ['연준', 'fed', 'fomc', '미국', '파월', lower(L.refKo), lower(L.refCbShort), lower(L.refCb)].filter((k) => k !== lower(L.countryKo)), answer: ref },
    { keywords: ['대출', '고정', '변동', '이자', '상환', '주담대'], answer: loan },
    { keywords: ['유가', '환율', '달러', '원화', lower(ds.currency)], answer: fx },
    { keywords: ['뉴스', '침체', '공포', '교차검증', '기사'], answer: news },
    { keywords: ['금리', '한국은행', '한은', '금통위', '인하', '인상', '동결', lower(L.cb), lower(L.cbShort)], answer: rate },
  ]
  return { rules, fallback }
}

export function answerQuestion(question: string, ds: Dataset = baseDataset()): Answer {
  const { rules, fallback } = makeAnswers(ds)
  const q = normalize(question)
  if (q.length === 0) return fallback()
  const rule = rules.find((r) => includesAny(q, r.keywords))
  return rule ? rule.answer() : fallback()
}
