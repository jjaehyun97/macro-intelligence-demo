/**
 * 질의응답 탭의 화면 내 답변을 실데이터로 답한다(한국·실데이터일 때).
 *
 * 화면 내 답변(lib/qa.ts)은 서버 답변을 못 쓸 때(서버 미연결, 한국어가 아닌 언어, 서버 오류)의 대체 답변이다.
 * 예시 데이터용 답변기는 미국 금리·환율에 예시 전망을, 뉴스 교차검증에 예시 판정을, 대출 비교에 예시 금리와 예시 경로를 쓰고,
 * 한국은행 금리 답변에는 손으로 정한 자리에 지표를 붙인다(에이전트의 실제 판단 방향과 무관하다).
 * 여기서는 주제마다 모형의 다음 회의 확률, 통계적 기준선, 실제 지표로 계산한 경기 스트레스, 정의된 가정 경로로 답하고
 * 근거 카드에 기준 시점과 출처를 싣는다. 필요한 블록이 없으면 null 을 돌려주고, 부르는 쪽이 기존 답변을 쓴다.
 */
import type { Dataset } from '../data/dataset'
import type { Lang } from '../data/i18n'
import { levelLabel } from '../data/i18n'
import type { OutcomePct } from '../data/mock'
import type { EvidenceCard } from './askApi'
import type { LiveAgent, LivePayload } from './liveData'
import type { LiveReal, StressItem } from './liveReal'
import { realLoanRate, scenarioProbText, withRealPaths, type BaselineId, type RealMore } from './liveTargets'
import { adverseZ, stressIndex, stressLevel } from './policy'
import { answerQuestion, questionTopic, type Topic } from './qa'

export interface RealLocalAnswer {
  text: string
  cards: EvidenceCard[]
  asOf: string
}

export type LocalTopic = Topic

/** 화면 내 답변기가 이 질문을 어느 주제로 분류하는지(qa.ts 의 규칙과 우선순위 그대로) */
export function localTopic(question: string, ds: Dataset, lang: Lang): LocalTopic {
  return questionTopic(question, ds, lang)
}

const ko = (lang: Lang) => lang === 'ko'
const rps3 = (v: number) => v.toFixed(3)
const norm = (q: string) => q.toLowerCase().replace(/\s+/g, '')
const hasAny = (q: string, words: readonly string[]) => words.some((w) => q.includes(w))

/** 예시 답변기에는 없는 기준선 대상. 금리(rate)나 미분류로 떨어지는 질문에서만 본다 */
const KOSPI_WORDS = ['코스피', 'kospi', '주가지수', '증시'] as const
const KTB_WORDS = ['국고채', '국채', '시장금리', 'ktb', 'treasurybond', 'governmentbond', 'bondyield'] as const
/** 기준 국가가 미국이 아니어도 미국 연준을 직접 물은 질문 */
const FED_WORDS = ['연준', 'fed', 'fomc', '미국', '파월', 'powell'] as const

function baselineAnswer(more: RealMore, id: BaselineId, lang: Lang, extra: [string, string] | null): RealLocalAnswer | null {
  const t = more.targets?.targets.find((x) => x.id === id)
  const p = t?.horizons['3M']
  if (!more.targets || !t || !p) return null
  const s = t.score['3M']
  const freq = `${t.labels.up} ${p.up}% · ${t.labels.hold} ${p.hold}% · ${t.labels.down} ${p.down}%`
  // 서버의 한 줄 요약은 정해진 기간(보통 3M)의 값이다. 3M 요약일 때만 쓴다
  const summary = t.headline && (t.headlineHorizon === null || t.headlineHorizon === '3M') ? t.headline : ''
  const lines = ko(lang)
    ? [
        `${t.name}: 현재 ${t.current} (${t.period} 기준, ${t.source})`,
        '이 대상은 전망 모형이 없어 통계적 기준선만 제공합니다.',
        `3개월 기준선 확률: ${freq}`,
        summary,
        t.verdict,
        extra?.[0] ?? '',
        '기준선은 과거에 실제로 나타난 빈도로 만든 값이며 앞으로의 방향을 단정하지 않습니다.',
      ]
    : [
        `${t.name}: currently ${t.current} (as of ${t.period}, ${t.source})`,
        'There is no forecast model for this target; only a statistical baseline is provided.',
        `3-month baseline probabilities: ${freq}.`,
        s ? `Past walk-forward score (3M RPS, lower is better): baseline ${rps3(s.rps)}, no-change ${rps3(s.rpsNoChange)}, uniform ${rps3(s.rpsUniform)}.` : '',
        extra?.[1] ?? '',
        'A baseline is built from frequencies observed in the past, not a call on future direction.',
      ]
  const cards: EvidenceCard[] = [
    { title: ko(lang) ? `${t.name} · 통계적 기준선 (3M)` : `${t.name} · statistical baseline (3M)`, detail: freq, source: `${t.source} · ${t.period}`, url: '' },
  ]
  if (s) {
    cards.push({
      title: ko(lang) ? '과거 워크포워드 채점 (3M, 낮을수록 좋음)' : 'Past walk-forward score (3M, lower is better)',
      detail: ko(lang) ? `기준선 RPS ${rps3(s.rps)} · 무변화 기준 ${rps3(s.rpsNoChange)} · 무작위 기준 ${rps3(s.rpsUniform)}` : `baseline RPS ${rps3(s.rps)} · no-change ${rps3(s.rpsNoChange)} · uniform ${rps3(s.rpsUniform)}`,
      source: `${s.from} ~ ${s.to} · n=${s.n}`,
      url: '',
    })
  }
  return { text: lines.filter(Boolean).join('\n\n'), cards, asOf: more.targets.asOf }
}

/**
 * 기준 국가의 중앙은행을 묻는 질문. 통계적 기준선은 미국 연방기금금리에만 있다.
 * 기준 국가가 미국이거나 질문이 연준을 직접 가리킬 때만 그 기준선으로 답하고, 그 밖에는 기준선이 없다고 답한다.
 */
function refAnswer(question: string, ds: Dataset, lang: Lang, real: LiveReal, more: RealMore): RealLocalAnswer | null {
  const code = ds.reference.code
  if (code === 'US' || hasAny(norm(question), FED_WORDS)) return baselineAnswer(more, 'FED', lang, null)
  const L = ds.labels
  const who = `${L.refKo} ${L.refCbShort}`
  const pr = real.world?.countries.find((c) => c.code === code)?.policyRate ?? null
  const asOf = real.world?.asOf ?? more.targets?.asOf ?? more.scenarios?.asOf ?? ''
  const lines = ko(lang)
    ? [
        `${who}의 금리를 예측하는 모형이나 통계적 기준선은 없습니다. 통계적 기준선은 미국 연방기금금리·원/달러 환율·국고채 3년·코스피에만 있습니다.`,
        pr ? `실제 정책금리: ${pr.value.toFixed(2)}${pr.unit || '%'} (${pr.period} 기준, ${pr.source})` : '',
        "각국의 실제 정책금리와 물가·성장 지표는 '전세계 전망·리포트' 탭의 발표값에서 볼 수 있습니다.",
      ]
    : [
        `There is no forecast model or statistical baseline for ${who}. Baselines exist only for the US federal funds rate, USD/KRW, the 3-year Korean government bond yield and KOSPI.`,
        pr ? `Actual policy rate: ${pr.value.toFixed(2)}${pr.unit || '%'} (as of ${pr.period}, ${pr.source})` : '',
        'Actual policy rates, inflation and growth for each country are on the Global outlook tab.',
      ]
  const cards: EvidenceCard[] = pr
    ? [{ title: ko(lang) ? `${who} · 실제 정책금리 (전망 아님)` : `${who} · actual policy rate (not a forecast)`, detail: `${pr.value.toFixed(2)}${pr.unit || '%'}`, source: `${pr.source} · ${pr.period}`, url: '' }]
    : []
  return { text: lines.filter(Boolean).join('\n\n'), cards, asOf }
}

function loanAnswer(question: string, ds: Dataset, lang: Lang, real: LiveReal, more: RealMore): RealLocalAnswer | null {
  const sc = more.scenarios
  if (!sc) return null
  const rate = realLoanRate(real, more.transmission)
  // 계산은 기존 답변기를 그대로 쓰고, 금리 경로와 금리 시작값만 실제 값으로 바꿔 넘긴다.
  // 시나리오 이름도 서버 정의의 이름으로 맞춘다(본문·근거 카드·시나리오 탭이 같은 이름을 쓰게)
  const shown = (id: string, fallback: string) => {
    const r = sc.scenarios.find((x) => x.id === id)
    return r ? (ko(lang) ? r.ko : r.name) : fallback
  }
  const scenarios = withRealPaths(ds.scenarios, sc).map((s) => ({ ...s, ko: shown(s.id, s.ko) }))
  const loan = rate ? { ...ds.loan, variableRatePct: rate.value, fixedRatePct: rate.value } : ds.loan
  const base = answerQuestion(question, { ...ds, scenarios, loan }, lang)
  const cur = sc.currentRate
  const cards: EvidenceCard[] = [
    {
      title: ko(lang) ? '금리 경로: 시나리오 정의에 따른 가정 (예측 아님)' : 'Rate paths: assumptions defined by each scenario (not forecasts)',
      detail: ko(lang) ? `현재 기준금리 ${cur.value.toFixed(2)}%에서 출발하는 경로 ${sc.scenarios.length}개` : `${sc.scenarios.length} paths starting from the current policy rate of ${cur.value.toFixed(2)}%`,
      source: `${cur.source} · ${cur.period}`,
      url: '',
    },
    {
      title: ko(lang) ? '시나리오 확률 (다음 회의 모형 확률 × (1 − 금융 불안 확률))' : 'Scenario probabilities (next-meeting model probability × (1 − financial-stress probability))',
      detail: sc.scenarios.map((s) => `${shown(s.id, s.ko)} ${scenarios.find((x) => x.id === s.id)?.prob ?? '–'}%`).join(' · '),
      source: scenarioProbText(sc.crisisRule, ko(lang)),
      url: '',
    },
  ]
  if (rate) {
    cards.push({
      title: ko(lang) ? `대출 금리 시작값: ${rate.name}` : `Starting loan rate: ${rate.name}`,
      detail: ko(lang) ? `${rate.value.toFixed(2)}% (고정·변동을 나눈 통계가 없어 두 금리 모두 이 값)` : `${rate.value.toFixed(2)}% (no separate fixed/variable statistic; used for both)`,
      source: `${rate.source} · ${rate.period}`,
      url: '',
    })
  }
  const method = ko(lang)
    ? '기대값과 "변동금리가 유리한 시나리오 확률"은 다음 회의 확률로 만든 시나리오 확률을 12개월 가정 경로에 곱한 단순 계산입니다. 12개월 금리 전망이 아닙니다.'
    : 'The expected value and the "probability variable rate is cheaper" weight the 12-month assumed paths by scenario probabilities built from next-meeting probabilities. They are not a 12-month rate forecast.'
  // 대출 금리 통계가 없으면 금리도 입력 예시값이다. 실제 통계로 계산했다고 적지 않는다
  const tail = rate
    ? ko(lang)
      ? '대출 잔액과 기간은 입력 예시값이고, 금리는 실제 통계와 정의된 가정 경로로 계산했습니다.'
      : 'Loan balance and term are sample inputs; rates use the published statistic and the defined assumption paths.'
    : ko(lang)
      ? '대출 잔액·기간과 대출 금리는 입력 예시값이고(대출 금리 통계를 받지 못했습니다), 금리 경로만 정의된 가정 경로를 썼습니다.'
      : 'Loan balance, term and loan rates are sample inputs (no lending rate statistic was received); only the rate paths use the defined assumption paths.'
  return { text: `${base.text}\n\n${method}\n\n${tail}`, cards, asOf: sc.asOf }
}

function stressAnswer(real: LiveReal, lang: Lang): RealLocalAnswer | null {
  const st = real.stress
  if (!st) return null
  const cards: EvidenceCard[] = []
  const lines: string[] = []
  const block = (titleKo: string, titleEn: string, rows: StressItem[]) => {
    if (rows.length === 0) return
    const score = stressIndex(rows)
    const level = levelLabel(stressLevel(score), lang)
    const worst = [...rows].sort((a, b) => adverseZ(b) - adverseZ(a)).slice(0, 2)
    // 지표마다 기준 시점과 출처 기관을 함께 적는다
    const detail = worst.map((r) => `${r.label} ${r.value}${r.unit} (${[r.period, r.source].filter(Boolean).join(' · ')}, ${r.z > 0 ? '+' : ''}${r.z}σ)`).join(' · ')
    const sources = [...new Set(rows.map((r) => r.source).filter(Boolean))].join(', ')
    lines.push(ko(lang) ? `· ${titleKo} 스트레스 점수 ${score}/100 (${level})` : `· ${titleEn} stress score ${score}/100 (${level})`)
    cards.push({
      title: ko(lang) ? `${titleKo} 스트레스 ${score}/100 · ${level}` : `${titleEn} stress ${score}/100 · ${level}`,
      detail,
      source: ko(lang) ? `지표 ${rows.length}개의 표준점수로 계산${sources ? ` · 출처 ${sources}` : ''} · 기준일 ${st.asOf}` : `computed from z-scores of ${rows.length} indicators${sources ? ` · sources: ${sources}` : ''} · as of ${st.asOf}`,
      url: '',
    })
  }
  block('국내 경기', 'Domestic', st.domestic)
  block('대외 여건', 'External', st.global)
  if (cards.length === 0) return null
  const text = ko(lang)
    ? [
        '실제 지표로 계산한 경기 스트레스 점수입니다(0~100, 높을수록 나쁜 방향으로 벗어남).',
        lines.join('\n'),
        '계산식: 지표마다 나쁜 방향으로 벗어난 표준점수(0~2σ, 좋은 방향은 0)에 가중치를 곱해 더하고, 가중치 합과 2σ로 나눠 100을 곱합니다.',
        "뉴스 논조와 지표를 견준 판정은 실데이터가 없어 싣지 않습니다. 지표별 값과 모형의 진단은 '정책 진단' 탭에서 볼 수 있습니다.",
      ].join('\n\n')
    : [
        'Stress scores computed from actual indicators (0–100; higher means further in the adverse direction).',
        lines.join('\n'),
        'Formula: each indicator’s z-score in the adverse direction (0 to 2σ; favourable moves count as 0) is weighted and summed, divided by the weight total and by 2σ, then multiplied by 100.',
        'No verdict comparing news tone with indicators is given, because there is no live data for it. See the policy tab for each indicator and the model diagnosis.',
      ].join('\n\n')
  return { text, cards, asOf: st.asOf }
}

const DIR_TEXT: Record<'HAWKISH' | 'DOVISH' | 'NEUTRAL' | 'ABSTAIN', [string, string]> = {
  HAWKISH: ['긴축 쪽 판단', 'Hawkish'],
  DOVISH: ['완화 쪽 판단', 'Dovish'],
  NEUTRAL: ['중립 판단', 'Neutral'],
  ABSTAIN: ['판단 보류', 'Abstained'],
}

/**
 * 한국은행 기준금리: 모형이 직접 낸 다음 회의 확률로 답한다.
 * 에이전트는 실제 판단 방향으로 묶고, 각 에이전트의 지표만 그 에이전트 옆에 적는다(방향과 지표를 손으로 짝짓지 않는다).
 */
function rateAnswer(ds: Dataset, lang: Lang, more: RealMore, live: LivePayload | null): RealLocalAnswer | null {
  if (!live) return null
  const k = ko(lang)
  const next = live.target.horizons['1M']
  const m3 = live.target.horizons['3M']
  const probs = (p: OutcomePct) => (k ? `동결 ${p.hold}% · 인상 ${p.up}% · 인하 ${p.down}%` : `hold ${p.hold}% · hike ${p.up}% · cut ${p.down}%`)
  const bok = more.targets?.targets.find((t) => t.id === 'BOK') ?? null
  const cur = more.scenarios?.currentRate ?? null
  const rateNow = bok ? { text: bok.current, period: bok.period, source: bok.source } : cur ? { text: `${cur.value.toFixed(2)}%`, period: cur.period, source: cur.source } : null
  const asOf = live.asOf.vintage
  const meeting = live.meetingDate ? (k ? `다음 회의(${live.meetingDate})` : `the next meeting (${live.meetingDate})`) : k ? '다음 회의(일정 미공개)' : 'the next meeting (date not announced)'
  const model = live.modelVersion ? (k ? `, 모형 ${live.modelVersion}` : `, model ${live.modelVersion}`) : ''

  const nameOf = (a: LiveAgent) => ds.agents.find((x) => x.id === a.id)?.name ?? a.id
  const reading = (a: LiveAgent) =>
    a.indicators.slice(0, 2).map((i) => {
      const ref = [i.asOf, i.source].filter(Boolean).join(' · ')
      return `${i.name} ${i.value}${ref ? ` (${ref})` : ''}`
    }).join(', ')
  const groups = (['HAWKISH', 'DOVISH', 'NEUTRAL', 'ABSTAIN'] as const)
    .map((d) => ({ d, agents: live.agents.filter((a) => (d === 'ABSTAIN' ? a.abstain : !a.abstain && a.direction === d)) }))
    .filter((g) => g.agents.length > 0)
  const groupLines = groups.map(({ d, agents }) => {
    const items = agents.map((a) => {
      const r = d === 'ABSTAIN' ? '' : reading(a)
      return r ? `${nameOf(a)}: ${r}` : nameOf(a)
    })
    return `· ${DIR_TEXT[d][k ? 0 : 1]} (${agents.length}): ${items.join(' / ')}`
  })
  const quality = Math.round(live.target.confidence * 100)

  const lines = k
    ? [
        rateNow ? `한국은행 기준금리: 현재 ${rateNow.text} (${rateNow.period} 기준, ${rateNow.source})` : '',
        `${meeting} 결정에 대한 모형 확률: ${probs(next)} (데이터 기준일 ${asOf}${model}).`,
        `3개월 뒤 확률(${probs(m3)})은 모형이 직접 예측한 값이 아니라, 다음 회의 확률이 회의마다 같은 값으로 독립 반복된다고 가정해 만든 누적값입니다.`,
        ['에이전트 판단(실제 방향별. 괄호 안은 그 에이전트의 지표, 기준 시점, 출처)', ...groupLines].join('\n'),
        `신호 품질 ${quality}%: 판단을 낸(보류하지 않은) 에이전트의 가중치 비중이며 예측이 맞을 확률이 아닙니다. 모형의 과거 성적은 '신뢰도 검증' 탭에 있습니다.`,
      ]
    : [
        rateNow ? `Bank of Korea base rate: currently ${rateNow.text} (as of ${rateNow.period}, ${rateNow.source})` : '',
        `Model probabilities for ${meeting}: ${probs(next)} (data as of ${asOf}${model}).`,
        `The 3-month figures (${probs(m3)}) are not a direct model forecast: they are cumulative values that assume the next-meeting probabilities repeat independently at every meeting.`,
        ['Agent assessments (grouped by their actual direction; each agent’s own indicators, reference date and source in brackets)', ...groupLines].join('\n'),
        `Signal quality ${quality}%: the share of agent weight that produced a signal (did not abstain). It is not the chance the forecast is right. Past model performance is on the Track record tab.`,
      ]
  const cards: EvidenceCard[] = [
    {
      title: k ? '한국은행 기준금리 · 다음 회의 모형 확률' : 'Bank of Korea rate · next-meeting model probabilities',
      detail: probs(next),
      source: k ? `순서형 로짓 모형${live.modelVersion ? ` ${live.modelVersion}` : ''} · 데이터 기준일 ${asOf}` : `ordinal logit model${live.modelVersion ? ` ${live.modelVersion}` : ''} · data as of ${asOf}`,
      url: '',
    },
  ]
  if (rateNow) {
    cards.push({ title: k ? '현재 기준금리' : 'Current base rate', detail: rateNow.text, source: `${rateNow.source} · ${rateNow.period}`, url: '' })
  }
  for (const { d, agents } of groups) {
    if (d === 'ABSTAIN') continue
    cards.push({
      title: `${DIR_TEXT[d][k ? 0 : 1]}: ${agents.map(nameOf).join(k ? '·' : ', ')}`,
      detail: agents.map(reading).filter(Boolean).join(' · '),
      source: k ? `에이전트 입력 지표 · 데이터 기준일 ${asOf}` : `agent input indicators · data as of ${asOf}`,
      url: '',
    })
  }
  return { text: lines.filter(Boolean).join('\n\n'), cards, asOf }
}

/** 어느 주제에도 걸리지 않은 질문: 이 화면이 실제로 답할 수 있는 주제를 적는다(받은 블록만) */
function guideAnswer(lang: Lang, real: LiveReal, more: RealMore, live: LivePayload | null): RealLocalAnswer {
  const k = ko(lang)
  const names = (more.targets?.targets ?? []).filter((t) => t.id !== 'BOK' && t.horizons['3M'] !== null).map((t) => t.name)
  const topics: string[] = []
  if (live) topics.push(k ? '한국은행 기준금리(전망 모형의 다음 회의 확률)' : 'the Bank of Korea base rate (forecast model, next-meeting probabilities)')
  if (names.length > 0) topics.push(k ? `${names.join('·')}(통계적 기준선)` : `${names.join(', ')} (statistical baselines)`)
  if (more.scenarios) topics.push(k ? '변동·고정 대출 이자 비교(가정 경로로 하는 단순 계산)' : 'variable vs. fixed loan interest (simple calculation on assumed paths)')
  if (real.stress) topics.push(k ? '경기 스트레스 지표(실제 지표의 표준점수)' : 'economic stress indicators (z-scores of actual data)')
  const asOf = live?.asOf.vintage ?? more.targets?.asOf ?? more.scenarios?.asOf ?? real.stress?.asOf ?? ''
  const text = k
    ? `이 질문은 답할 수 있는 주제가 아닙니다. 이 화면은 실제 수집 데이터와 모형 결과로 다음 주제에 답합니다: ${topics.join(', ')}. 전망 모형이 있는 대상은 한국은행 기준금리뿐이고, 그 밖의 대상은 통계적 기준선이라고 밝히고 답합니다. 특정 종목이나 상품의 매수·매도 판단은 제공하지 않습니다.`
    : `This question is outside the topics this screen can answer. Using collected data and model output, it answers: ${topics.join('; ')}. Only the Bank of Korea base rate has a forecast model; other targets are answered with a statistical baseline, stated as such. No buy or sell recommendations are given.`
  return { text, cards: [], asOf }
}

/**
 * 화면 내 답변을 실데이터로 대신할 수 있으면 그 답을, 아니면 null(기존 답변 사용).
 * live 는 한국은행 기준금리 답변에 쓴다(모형의 다음 회의 확률, 에이전트의 실제 판단 방향, 데이터 기준일).
 */
export function realLocalAnswer(question: string, ds: Dataset, lang: Lang, real: LiveReal | null, more: RealMore, live: LivePayload | null = null): RealLocalAnswer | null {
  if (!real) return null
  const topic = localTopic(question, ds, lang)
  // 투자 권유 거절 문구에는 수치가 없다. 기존 답변을 그대로 쓴다
  if (topic === 'invest') return null
  if (topic === 'ref') return refAnswer(question, ds, lang, real, more)
  if (topic === 'fx') {
    return baselineAnswer(more, 'USDKRW', lang, [
      "유가와 환율 사이의 영향을 추정한 모형은 없습니다. 실제 유가·환율 시세는 '자산시장 영향' 탭에서 볼 수 있습니다.",
      'There is no model of how oil prices feed into the exchange rate. Actual oil and FX prices are on the Markets tab.',
    ])
  }
  if (topic === 'loan') return loanAnswer(question, ds, lang, real, more)
  if (topic === 'news') return stressAnswer(real, lang)
  // 코스피·국고채는 예시 답변기에 주제가 없어 금리(rate)나 미분류로 떨어진다. 기준선이 있으면 그것으로 답한다
  const q = norm(question)
  const extra = hasAny(q, KOSPI_WORDS) ? baselineAnswer(more, 'KOSPI', lang, null) : hasAny(q, KTB_WORDS) ? baselineAnswer(more, 'KTB3Y', lang, null) : null
  if (extra) return extra
  if (topic === 'rate') return rateAnswer(ds, lang, more, live)
  return guideAnswer(lang, real, more, live)
}

/**
 * 한국·실데이터에서 화면 내 답변이 모두 실데이터에 근거하는지(질의응답 탭의 출처 표시에 쓴다).
 * 금리(rate) 답변은 실데이터 묶음과 함께 온 모형 결과로 답하고(real 이 있으면 live 도 있다), 투자 권유 거절과 안내 문구에는 수치가 없다.
 * 대출 비교는 대출 금리 통계까지 있어야 금리가 예시값이 아니다(대출 잔액·기간은 답변에 입력 예시값이라고 적힌다).
 */
export function localAnswersAreReal(real: LiveReal | null, more: RealMore): boolean {
  const has = (id: BaselineId) => more.targets?.targets.some((t) => t.id === id && t.horizons['3M'] !== null) ?? false
  return (
    real !== null && has('FED') && has('USDKRW') && more.scenarios !== null && realLoanRate(real, more.transmission) !== null &&
    real.stress !== null && real.stress.domestic.length + real.stress.global.length > 0
  )
}
