/**
 * 데모용 예시(Mock) 데이터.
 *
 * 모든 수치는 화면 시안을 위한 가상의 값이며 실제 전망이 아니다.
 * 여기 정의한 타입은 이후 실제 API 응답 계약(design.md의 REST API 초안)으로 이어 쓴다.
 * 확률은 모두 % 단위이며 합이 100이어야 한다(mock.test.ts에서 검증).
 */
import type { Direction } from '../lib/finance'

export type TargetId = 'BOK' | 'FED' | 'USDKRW'
export type Horizon = '1M' | '3M' | '6M' | '12M'
export type ScenarioId = 'BASE' | 'HAWKISH' | 'DOVISH' | 'CRISIS'
export type Trend = 'ACCELERATING' | 'STABLE' | 'DECELERATING'
export type SignalLevel = 'stable' | 'watch' | 'warning'
export type AlertLevel = 'warning' | 'watch' | 'info'
export type Move = 'up' | 'down' | 'flat'
export type AgentId = 'inflation' | 'growth' | 'labor' | 'financial' | 'global' | 'centralbank'

export const HORIZONS: Horizon[] = ['1M', '3M', '6M', '12M']

/** 결과 범주별 확률(%) */
export interface OutcomePct {
  up: number
  hold: number
  down: number
}

export interface OutcomeLabels {
  up: string
  hold: string
  down: string
}

export const AS_OF = {
  generatedAt: '2026-11-25 06:00 KST',
  vintage: '2026-11-24',
  runId: 'run_20261125_0600',
}

export interface ForecastTarget {
  id: TargetId
  name: string
  current: string
  currentNote: string
  labels: OutcomeLabels
  shortLabels: OutcomeLabels
  horizons: Record<Horizon, OutcomePct>
  confidence: number
  weeklyChange: { label: string; deltaPp: number }
  signal: SignalLevel
  headline: string
  outcomeRule: string
  /** 실데이터일 때만: 기간별 확률을 어떻게 만들었는지(1M 만 모형 예측, 그 밖은 가정 누적값) */
  horizonMethod?: string
}

export const targets: ForecastTarget[] = [
  {
    id: 'BOK',
    name: '한국은행 기준금리',
    current: '3.00%',
    currentNote: '현재 기준금리',
    labels: { up: '인상', hold: '동결', down: '인하' },
    shortLabels: { up: '인상', hold: '동결', down: '인하' },
    horizons: {
      '1M': { up: 5, hold: 85, down: 10 },
      '3M': { up: 10, hold: 55, down: 35 },
      '6M': { up: 13, hold: 45, down: 42 },
      '12M': { up: 16, hold: 38, down: 46 },
    },
    confidence: 0.72,
    weeklyChange: { label: '인상 확률', deltaPp: 3 },
    signal: 'watch',
    headline: '물가 둔화와 내수 부진은 인하 쪽, 원화 약세·가계대출 증가는 인상 쪽으로 작용합니다. 두 힘이 맞서 동결 가능성이 가장 높습니다.',
    outcomeRule: '예측 기간 말 기준금리와 현재 기준금리의 차이로 인상·동결·인하를 판정합니다.',
  },
  {
    id: 'FED',
    name: '미국 연방기금금리',
    current: '4.00~4.25%',
    currentNote: '목표 범위',
    labels: { up: '인상', hold: '동결', down: '인하' },
    shortLabels: { up: '인상', hold: '동결', down: '인하' },
    horizons: {
      '1M': { up: 30, hold: 65, down: 5 },
      '3M': { up: 42, hold: 50, down: 8 },
      '6M': { up: 38, hold: 46, down: 16 },
      '12M': { up: 30, hold: 42, down: 28 },
    },
    confidence: 0.66,
    weeklyChange: { label: '인상 확률', deltaPp: 6 },
    signal: 'warning',
    headline: '물가 재가속과 견조한 고용으로 추가 인상 경계가 이어지고 있습니다.',
    outcomeRule: '예측 기간 말 목표 범위 상단과 현재 상단의 차이로 판정합니다.',
  },
  {
    id: 'USDKRW',
    name: '원/달러 환율',
    current: '1,412.5원',
    currentNote: '전일 종가',
    labels: { up: '상승(원화 약세)', hold: '보합', down: '하락(원화 강세)' },
    shortLabels: { up: '상승', hold: '보합', down: '하락' },
    horizons: {
      '1M': { up: 38, hold: 44, down: 18 },
      '3M': { up: 42, hold: 36, down: 22 },
      '6M': { up: 40, hold: 32, down: 28 },
      '12M': { up: 35, hold: 30, down: 35 },
    },
    confidence: 0.58,
    weeklyChange: { label: '상승 확률', deltaPp: 4 },
    signal: 'watch',
    headline: '달러 강세와 유가 상승이 원화 약세 압력입니다. 수출 호조는 환율 상단을 누르는 요인입니다.',
    outcomeRule: '기간 말 변화율이 +1.5% 초과면 상승, −1.5% 미만이면 하락, 그 사이는 보합입니다.',
  },
]

export function getTarget(id: TargetId): ForecastTarget {
  const target = targets.find((t) => t.id === id)
  if (!target) throw new Error(`unknown target: ${id}`)
  return target
}

export interface IndicatorReading {
  name: string
  value: string
  change: string
  surprise?: string
  zscore?: number
  series: number[]
  /** 실데이터일 때 이 값의 기준 시점(예: 2026-10, 2026-11-24) */
  asOf?: string
  /** 실데이터일 때 이 값의 출처 기관 이름(서버가 줄 때만) */
  source?: string
}

export interface AgentCard {
  id: AgentId
  name: string
  role: string
  direction: Direction
  strength: number
  confidence: number
  trend: Trend
  weight: number
  summary: string
  indicators: IndicatorReading[]
  /** 실데이터일 때만: 판단 출처와 근거 수치 */
  live?: AgentProvenance
}

export interface AgentProvenance {
  /** llm = LLM 판단, rules = 규칙 기반 신호 */
  source: 'llm' | 'rules'
  abstain: boolean
  keyDrivers: { label: string; value: number; unit: string }[]
  warnings: string[]
}

/** 한국은행 기준금리 대상 6개 에이전트 판단(예시). weight 합은 1. */
export const agents: AgentCard[] = [
  {
    id: 'inflation',
    name: '물가',
    role: 'Inflation Analyst',
    direction: 'DOVISH',
    strength: 0.55,
    confidence: 0.8,
    trend: 'DECELERATING',
    weight: 0.25,
    summary: '소비자물가 상승률이 3개월 연속 둔화했고 예상치를 0.2%p 밑돌았습니다. 다만 유가 반등으로 수입물가가 올라 추가 둔화 폭은 제한적입니다.',
    indicators: [
      { name: '소비자물가(CPI) YoY', value: '2.1%', change: '전월 2.3%', surprise: '−0.2%p', zscore: -0.8, series: [2.9, 2.8, 2.8, 2.7, 2.6, 2.6, 2.5, 2.5, 2.4, 2.3, 2.3, 2.1] },
      { name: '근원물가 YoY', value: '1.9%', change: '전월 2.0%', zscore: -0.5, series: [2.4, 2.4, 2.3, 2.3, 2.2, 2.2, 2.1, 2.1, 2.0, 2.0, 2.0, 1.9] },
      { name: '수입물가 MoM', value: '+1.2%', change: '전월 +0.4%', zscore: 1.4, series: [-0.3, 0.1, -0.5, 0.2, 0.0, 0.3, -0.2, 0.1, 0.4, 0.2, 0.4, 1.2] },
      { name: '기대인플레이션', value: '2.6%', change: '전월 2.6%', zscore: 0.1, series: [2.8, 2.8, 2.7, 2.7, 2.7, 2.6, 2.6, 2.6, 2.6, 2.5, 2.6, 2.6] },
    ],
  },
  {
    id: 'growth',
    name: '성장',
    role: 'Growth Analyst',
    direction: 'DOVISH',
    strength: 0.25,
    confidence: 0.7,
    trend: 'DECELERATING',
    weight: 0.15,
    summary: '반도체 중심 수출은 견조하지만 소매판매와 설비투자가 두 달째 줄어 내수가 약합니다. 성장 모멘텀은 완만한 둔화로 판단합니다.',
    indicators: [
      { name: '수출 YoY', value: '+4.8%', change: '전월 +6.1%', surprise: '+0.9%p', zscore: 0.6, series: [1.2, 2.5, 3.1, 4.0, 5.2, 6.3, 5.8, 6.6, 7.1, 6.4, 6.1, 4.8] },
      { name: '소매판매 MoM', value: '−0.6%', change: '전월 −0.2%', surprise: '−0.4%p', zscore: -1.1, series: [0.4, 0.2, 0.5, -0.1, 0.3, 0.1, 0.0, -0.3, 0.2, -0.1, -0.2, -0.6] },
      { name: '산업생산 MoM', value: '−0.3%', change: '전월 +0.8%', zscore: -0.4, series: [0.6, -0.2, 0.9, 0.3, -0.4, 0.7, 0.2, 0.5, -0.1, 0.4, 0.8, -0.3] },
      { name: 'GDP 성장률 QoQ (속보)', value: '+0.5%', change: '전분기 +0.6%', surprise: '+0.1%p', series: [0.3, 0.1, 0.5, 0.6, 0.4, 0.6, 0.5] },
    ],
  },
  {
    id: 'labor',
    name: '고용',
    role: 'Labor Analyst',
    direction: 'DOVISH',
    strength: 0.3,
    confidence: 0.65,
    trend: 'STABLE',
    weight: 0.15,
    summary: '취업자 증가 폭이 예상보다 작았고 실업률이 소폭 올랐습니다. 고용률은 높은 수준이라 급격한 악화 신호로 보지는 않습니다.',
    indicators: [
      { name: '취업자 증감 YoY', value: '+12만 명', change: '전월 +18만 명', surprise: '−3만 명', zscore: -0.7, series: [26, 24, 22, 25, 21, 19, 20, 18, 17, 19, 18, 12] },
      { name: '실업률', value: '2.9%', change: '전월 2.8%', zscore: 0.3, series: [2.7, 2.7, 2.8, 2.7, 2.8, 2.8, 2.7, 2.8, 2.8, 2.8, 2.8, 2.9] },
      { name: '고용률 (15~64세)', value: '69.8%', change: '전년 동월 +0.2%p', zscore: 0.4, series: [69.4, 69.5, 69.5, 69.6, 69.6, 69.7, 69.7, 69.8, 69.7, 69.8, 69.8, 69.8] },
    ],
  },
  {
    id: 'financial',
    name: '금융환경',
    role: 'Financial Conditions Analyst',
    direction: 'HAWKISH',
    strength: 0.6,
    confidence: 0.75,
    trend: 'ACCELERATING',
    weight: 0.2,
    summary: '원화 약세, 가계대출 증가, 서울 주택가격 상승이 겹쳐 금융안정 측면의 긴축 압력이 커졌습니다. 국고채 금리는 인하 기대를 일부 되돌렸습니다.',
    indicators: [
      { name: '원/달러 환율', value: '1,412.5원', change: '1개월 +2.1%', zscore: 1.6, series: [1355, 1362, 1370, 1368, 1375, 1381, 1379, 1386, 1390, 1384, 1398, 1412] },
      { name: '은행 가계대출 증감', value: '+5.2조 원', change: '전월 +3.9조 원', zscore: 1.3, series: [2.1, 2.8, 3.4, 2.6, 3.0, 3.8, 4.4, 3.6, 3.9, 4.1, 3.9, 5.2] },
      { name: '서울 아파트 매매가격 (주간)', value: '+0.32%', change: '4주 연속 상승폭 확대', zscore: 1.8, series: [0.05, 0.08, 0.06, 0.1, 0.12, 0.15, 0.14, 0.18, 0.21, 0.24, 0.28, 0.32] },
      { name: '국고채 3년', value: '2.95%', change: '1개월 +0.12%p', zscore: 0.9, series: [2.7, 2.72, 2.75, 2.78, 2.8, 2.79, 2.83, 2.86, 2.84, 2.88, 2.9, 2.95] },
    ],
  },
  {
    id: 'global',
    name: '대외·지정학',
    role: 'Global & Geopolitical Analyst',
    direction: 'HAWKISH',
    strength: 0.5,
    confidence: 0.7,
    trend: 'ACCELERATING',
    weight: 0.1,
    summary: '중동 리스크로 유가가 한 달 새 9% 올랐고 미국 물가 재가속으로 달러가 강세입니다. 수입물가와 환율 경로로 국내 인하 여력을 줄이는 요인입니다.',
    indicators: [
      { name: 'WTI 유가', value: '$86.4', change: '1개월 +9.0%', zscore: 1.5, series: [72, 71, 74, 73, 75, 76, 74, 77, 78, 79, 80, 86] },
      { name: '미국 CPI YoY', value: '3.4%', change: '전월 3.2%', surprise: '+0.1%p', zscore: 1.2, series: [2.6, 2.7, 2.7, 2.8, 2.9, 2.9, 3.0, 3.0, 3.1, 3.1, 3.2, 3.4] },
      { name: '달러인덱스 (DXY)', value: '106.2', change: '1개월 +1.8%', zscore: 1.1, series: [101.2, 101.8, 102.5, 102.1, 103.0, 103.6, 103.2, 104.1, 104.6, 104.0, 104.3, 106.2] },
    ],
  },
  {
    id: 'centralbank',
    name: '중앙은행',
    role: 'Central Bank Analyst',
    direction: 'NEUTRAL',
    strength: 0.35,
    confidence: 0.72,
    trend: 'STABLE',
    weight: 0.15,
    summary: '최근 통화정책방향 의결문은 "물가 둔화 확인"과 "금융안정 유의"를 함께 언급한 중립 톤입니다. 매파 문구 비중은 직전 회의보다 조금 늘었습니다.',
    indicators: [
      { name: '의결문 매파 점수 (0~1)', value: '0.58', change: '직전 회의 0.52', zscore: 0.6, series: [0.71, 0.68, 0.66, 0.62, 0.6, 0.55, 0.53, 0.52, 0.58] },
      { name: '"금융안정" 언급 횟수', value: '7회', change: '직전 회의 4회', zscore: 1.2, series: [3, 4, 3, 5, 4, 4, 5, 4, 7] },
      { name: 'Fed 점도표 연말 중간값', value: '4.375%', change: '직전 4.125%', zscore: 1.0, series: [3.625, 3.875, 3.875, 4.125, 4.125, 4.375] },
    ],
  },
]

export type Verdict = 'CONSISTENT' | 'PARTIAL' | 'CONFLICT'

export interface CrossCheck {
  id: string
  narrative: string
  articles: number
  verdict: Verdict
  evidence: string[]
  weightBefore: number
  weightAfter: number
  event: { name: string; channels: string[]; implication: Direction; duration: string; confidence: number }
}

export const crossChecks: CrossCheck[] = [
  {
    id: 'recession-fear',
    narrative: '"경기침체 공포 확산"',
    articles: 214,
    verdict: 'CONFLICT',
    evidence: ['수출 YoY +4.8% (견조)', 'GDP 속보 QoQ +0.5% (예상 상회)', '취업자 +12만 명 (둔화했지만 증가 유지)'],
    weightBefore: 0.7,
    weightAfter: 0.35,
    event: { name: '경기침체 우려', channels: ['성장', '고용'], implication: 'DOVISH', duration: '단기', confidence: 0.42 },
  },
  {
    id: 'oil-shock',
    narrative: '"중동 분쟁 확대로 유가 급등"',
    articles: 156,
    verdict: 'CONSISTENT',
    evidence: ['WTI 1개월 +9.0%', '수입물가 MoM +1.2%', '기대인플레이션 2.6% 유지'],
    weightBefore: 0.8,
    weightAfter: 0.85,
    event: { name: '중동 분쟁 확대', channels: ['물가', '공급망'], implication: 'HAWKISH', duration: '단기~중기', confidence: 0.81 },
  },
  {
    id: 'housing',
    narrative: '"서울 집값 다시 들썩"',
    articles: 98,
    verdict: 'CONSISTENT',
    evidence: ['서울 아파트 주간 +0.32% (4주 연속 확대)', '은행 가계대출 +5.2조 원'],
    weightBefore: 0.6,
    weightAfter: 0.7,
    event: { name: '수도권 주택가격 재상승', channels: ['금융안정'], implication: 'HAWKISH', duration: '중기', confidence: 0.74 },
  },
  {
    id: 'job-shock',
    narrative: '"고용 쇼크"',
    articles: 61,
    verdict: 'PARTIAL',
    evidence: ['취업자 증가 폭 예상 하회 (−3만 명)', '실업률 2.9% (+0.1%p, 소폭)', '고용률 69.8% (높은 수준 유지)'],
    weightBefore: 0.65,
    weightAfter: 0.45,
    event: { name: '고용 둔화', channels: ['고용'], implication: 'DOVISH', duration: '단기', confidence: 0.55 },
  },
]

export interface Scenario {
  id: ScenarioId
  name: string
  ko: string
  prob: number
  color: string
  summary: string
  triggers: string[]
  /** 한국은행 기준금리 대표 경로. index 0 = 현재, 12 = 12개월 후 */
  ratePath: number[]
}

/** 한국은행 기준금리 3M 기준 시나리오(예시). prob 합은 100. */
export const scenarios: Scenario[] = [
  {
    id: 'BASE',
    name: 'Base',
    ko: '동결 장기화',
    prob: 55,
    color: 'var(--base)',
    summary: '물가는 완만히 둔화하지만 환율·가계부채 부담으로 12개월간 3.00%를 유지합니다.',
    triggers: ['CPI 2% 안팎 안착', '원/달러 1,400원대 안정', '가계대출 증가세 둔화'],
    ratePath: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  },
  {
    id: 'HAWKISH',
    name: 'Hawkish',
    ko: '추가 인상',
    prob: 10,
    color: 'var(--hawk)',
    summary: '유가 충격과 원화 약세가 물가를 다시 밀어 올려 3개월 안에 0.25%p 인상합니다.',
    triggers: ['WTI $90 이상 지속', '원/달러 1,450원 돌파', '서울 주택가격 상승폭 확대'],
    ratePath: [3, 3, 3, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25, 3.25],
  },
  {
    id: 'DOVISH',
    name: 'Dovish',
    ko: '완화 전환',
    prob: 27,
    color: 'var(--dove)',
    summary: '내수 부진과 고용 둔화가 뚜렷해져 3개월 안에 첫 인하, 이후 한 차례 더 인하합니다.',
    triggers: ['소매판매 3개월 연속 감소', '취업자 증가 폭 10만 명 이하', 'CPI 1%대 진입'],
    ratePath: [3, 3, 3, 2.75, 2.75, 2.75, 2.75, 2.75, 2.5, 2.5, 2.5, 2.5, 2.5],
  },
  {
    id: 'CRISIS',
    name: 'Crisis',
    ko: '위기 대응',
    prob: 8,
    color: 'var(--crisis)',
    summary: '대외 금융불안이 번지면 긴급 인하와 유동성 공급으로 대응합니다.',
    triggers: ['VIX 35 이상', '신용스프레드 급등', '외국인 자금 대규모 유출'],
    ratePath: [3, 3, 2.5, 2.5, 2.5, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25, 2.25],
  },
]

export interface AssetImpact {
  asset: string
  note: string
  impacts: Record<ScenarioId, Move>
}

export const assetImpacts: AssetImpact[] = [
  { asset: '원/달러 환율', note: '▲ = 원화 약세', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'up' } },
  { asset: '국고채 10년 금리', note: '', impacts: { BASE: 'flat', HAWKISH: 'up', DOVISH: 'down', CRISIS: 'down' } },
  { asset: '변동금리 대출 이자', note: '', impacts: { BASE: 'flat', HAWKISH: 'up', DOVISH: 'down', CRISIS: 'down' } },
  { asset: '예금 이자', note: '', impacts: { BASE: 'flat', HAWKISH: 'up', DOVISH: 'down', CRISIS: 'down' } },
  { asset: '국내 주식 (KOSPI)', note: '', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { asset: '금 가격', note: '', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'up' } },
  { asset: '서울 주택가격', note: '', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
]

export interface ChainStep {
  label: string
  detail: string
  move: Move
}

export interface TransmissionChain {
  title: string
  direction: Direction
  steps: ChainStep[]
  effect: string
}

export const transmissionChains: TransmissionChain[] = [
  {
    title: '유가 → 국내 물가',
    direction: 'HAWKISH',
    steps: [
      { label: '국제유가', detail: '+9.0%', move: 'up' },
      { label: '수입물가', detail: '+1.2%', move: 'up' },
      { label: '물가 둔화 속도', detail: '느려짐', move: 'down' },
      { label: 'BOK 인하 여력', detail: '축소', move: 'down' },
    ],
    effect: '물가 둔화 속도를 늦춰 인하 시점을 뒤로 미는 경로입니다.',
  },
  {
    title: '미국 물가 → 환율',
    direction: 'HAWKISH',
    steps: [
      { label: '미국 CPI', detail: '3.4%', move: 'up' },
      { label: 'Fed 인상 기대', detail: '42%', move: 'up' },
      { label: '미 국채 2년', detail: '상승', move: 'up' },
      { label: '달러인덱스', detail: '+1.8%', move: 'up' },
      { label: '원/달러', detail: '1,412.5원', move: 'up' },
    ],
    effect: '원화 약세가 수입물가를 올리고 자본 유출 우려를 키우는 경로입니다.',
  },
  {
    title: '내수 둔화 → 완화',
    direction: 'DOVISH',
    steps: [
      { label: '소매판매', detail: '−0.6%', move: 'down' },
      { label: '취업자 증가 폭', detail: '+12만 명', move: 'down' },
      { label: '성장 기대', detail: '약화', move: 'down' },
      { label: 'BOK 인하 압력', detail: '확대', move: 'up' },
    ],
    effect: 'Dovish 시나리오의 핵심 경로입니다.',
  },
]

export interface AlertCard {
  level: AlertLevel
  target: TargetId
  title: string
  detail: string
  delta: string
}

export const alerts: AlertCard[] = [
  {
    level: 'warning',
    target: 'FED',
    title: '미국 추가 인상 경계',
    detail: '물가 재가속(CPI 3.4%)과 견조한 고용으로 3개월 내 인상 확률 42%.',
    delta: '인상 확률 +6%p (1주 전 대비)',
  },
  {
    level: 'watch',
    target: 'BOK',
    title: '국내 금융안정 경계',
    detail: '원/달러 1개월 +2.1%, 은행 가계대출 +5.2조 원, 서울 아파트 4주 연속 상승폭 확대.',
    delta: '인상 확률 +3%p (1주 전 대비)',
  },
  {
    level: 'watch',
    target: 'USDKRW',
    title: '유가 충격 전파',
    detail: 'WTI 1개월 +9.0% → 수입물가 +1.2% → 원화 약세 압력.',
    delta: '상승 확률 +4%p (1주 전 대비)',
  },
  {
    level: 'info',
    target: 'BOK',
    title: '뉴스 과열 감지',
    detail: "'경기침체' 관련 기사 214건(7일)이 수출·GDP·고용 지표와 맞지 않아 뉴스 가중치를 0.70 → 0.35로 낮췄습니다.",
    delta: '교차검증 CONFLICT',
  },
]

export const briefing = {
  paragraphs: [
    '한국은행 기준금리는 향후 3개월 동결 가능성(55%)이 가장 높습니다. 물가 둔화와 내수 부진이 인하 쪽으로, 원화 약세·가계대출·주택가격이 인상 쪽으로 작용해 서로 상쇄되고 있습니다.',
    '미국은 물가 재가속으로 추가 인상 확률이 1주 새 6%p 올랐습니다. 달러 강세가 이어지면 원/달러 상승 압력이 커져 국내 인하 시점이 늦어질 수 있습니다.',
    "'경기침체' 관련 기사가 급증했지만 실제 지표와 맞지 않아 뉴스 가중치를 절반으로 낮췄습니다.",
  ],
  risks: ['유가 $90 돌파', '원/달러 1,450원 돌파', '미국 고용 급랭', '수도권 주택가격 급등'],
}

export interface ModelScore {
  name: string
  brier: number
  rps?: number
  bss?: number
  accuracy: number
  kind: 'ours' | 'baseline' | 'goal'
}

export interface HistoryRecord {
  label: string
  probs: OutcomePct
  actual: keyof OutcomePct
}

export const backtest = {
  period: '2021-11 ~ 2026-10',
  evaluations: 40,
  rps: 0.08,
  bss: 0.15,
  ece: 0.032,
  models: [
    { name: '매크로 인텔리전스 (6 에이전트 + 확률 보정)', brier: 0.17, rps: 0.08, bss: 0.15, accuracy: 0.68, kind: 'ours' },
    { name: '시장 내재 기대 (국고채·선물)', brier: 0.15, rps: 0.09, bss: 0.00, accuracy: 0.71, kind: 'baseline' },
    { name: '계량 모델 (테일러 준칙)', brier: 0.19, rps: 0.11, bss: -0.12, accuracy: 0.64, kind: 'baseline' },
    { name: '범용 LLM 단독 질의', brier: 0.21, rps: 0.14, bss: -0.24, accuracy: 0.62, kind: 'baseline' },
    { name: '앙상블 (목표)', brier: 0.13, rps: 0.06, bss: 0.25, accuracy: 0.74, kind: 'goal' },
  ] satisfies ModelScore[],
  calibration: [
    { bin: 0.1, observed: 0.12, count: 34 },
    { bin: 0.3, observed: 0.27, count: 22 },
    { bin: 0.5, observed: 0.46, count: 18 },
    { bin: 0.7, observed: 0.74, count: 15 },
    { bin: 0.9, observed: 0.86, count: 11 },
  ],
  history: [
    { label: '샘플 회차 ①', probs: { up: 12, hold: 70, down: 18 }, actual: 'hold' },
    { label: '샘플 회차 ②', probs: { up: 25, hold: 62, down: 13 }, actual: 'hold' },
    { label: '샘플 회차 ③', probs: { up: 41, hold: 48, down: 11 }, actual: 'up' },
    { label: '샘플 회차 ④', probs: { up: 22, hold: 66, down: 12 }, actual: 'hold' },
  ] satisfies HistoryRecord[],
}

export type EngineName = 'Data' | 'News' | 'Market'
export type SourceStatus = 'ok' | 'delayed' | 'planned'

export interface PipelineSource {
  engine: EngineName
  name: string
  items: string
  schedule: string
  status: SourceStatus
  lastRun: string
}

export const pipelineSources: PipelineSource[] = [
  { engine: 'Data', name: '한국은행 ECOS', items: '기준금리·물가·국고채·환율·가계신용', schedule: '매일 05:00', status: 'ok', lastRun: '05:02' },
  { engine: 'Data', name: '통계청 KOSIS', items: '고용·산업생산·소매판매', schedule: '매일 05:00', status: 'ok', lastRun: '05:04' },
  { engine: 'Data', name: 'FRED / ALFRED', items: '미국 CPI·PCE·고용·국채 (vintage 포함)', schedule: '매일 05:10', status: 'ok', lastRun: '05:13' },
  { engine: 'Data', name: 'BLS · BEA', items: '발표일 기준 원천 확인', schedule: '발표일 05:10', status: 'ok', lastRun: '05:15' },
  { engine: 'Data', name: '국토부 · 금융위', items: '주택가격·가계부채', schedule: '주 1회', status: 'delayed', lastRun: '원천 갱신 대기' },
  { engine: 'Data', name: 'ECB · Eurostat · IMF · OECD', items: '유럽·글로벌 거시지표', schedule: '월 1회', status: 'planned', lastRun: '-' },
  { engine: 'News', name: '중앙은행 의결문·의사록', items: 'BOK 통화정책방향, FOMC 성명·의사록', schedule: '발표 시', status: 'ok', lastRun: '10-31 21:10' },
  { engine: 'News', name: '허용 뉴스 소스', items: '이용조건 확인된 경제 뉴스 (중복 제거·이벤트 추출)', schedule: '매시간', status: 'ok', lastRun: '05:30' },
  { engine: 'Market', name: '시장 가격', items: '국고채·미 국채·환율·DXY·VIX·원자재', schedule: '매일 06:00', status: 'ok', lastRun: '05:58' },
  { engine: 'Market', name: '시장 내재 금리 기대', items: '단기금리 스프레드, 선물 기반 지표', schedule: '매일 06:00', status: 'planned', lastRun: '이용조건 확인 중' },
]

export const roadmap = [
  { phase: 1, name: 'M1: Data Foundation & Vintage', desc: '금통위 스냅샷 단위 vintage 수집 및 append-only 저장 검증 (W1~W2)', scope: 'MVP' },
  { phase: 2, name: 'M2: 6 Analyst Agents & Logistic Engine', desc: '6대 에이전트 피처 추출 + Python 정규화 로지스틱 확률 산출 (W3~W4)', scope: 'MVP' },
  { phase: 3, name: 'M3: Snapshot Backtest & 4-Tier Metrics', desc: '40회 스냅샷 백테스트, RPS 주지표 및 BSS > 0 상대 우위 검증 (W5)', scope: 'MVP' },
  { phase: 4, name: 'M4: Reactive Web MVP & Compliance', desc: '반응형 웹 대시보드 + 대출 계산기 + 4대 면책 고지 체계화 (W6)', scope: 'MVP' },
  { phase: 5, name: 'M5: Live Track Record & Recalibration', desc: '오늘부터 실제 예측 동결 기록(Live) 및 소규모 CBT 검증 (W7~W8)', scope: 'MVP' },
  { phase: 6, name: 'Post-MVP: Enterprise & Multi-Platform', desc: 'Electron 데스크톱 패키징, B2B REST API 상품화, 전세계 확장', scope: 'Post-MVP' },
] as const
