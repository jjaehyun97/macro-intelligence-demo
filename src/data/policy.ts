/**
 * 정책 진단·제언 탭과 직업군 영향 탭의 예시(Mock) 데이터.
 *
 * 수치 근거는 mock.ts의 에이전트 지표를 그대로 참조한다(값을 이 파일에 복사하지 않는다).
 * 문장은 실제 서비스에서 Policy Advisor 단계(Report Generator 확장)가 생성할 결과의 예시이며,
 * 실제 한국은행 총재나 연준 의장의 발언이 아니다.
 */
import type { BadWhen, StressInput } from '../lib/policy'
import { agents, type AgentId, type ScenarioId, type SignalLevel } from './mock'

export interface StressRow extends StressInput {
  label: string
  value: string
}

function indicatorRow(agentId: AgentId, name: string, badWhen: BadWhen, weight: number, label = name): StressRow {
  const indicator = agents.find((a) => a.id === agentId)?.indicators.find((i) => i.name === name)
  if (!indicator || indicator.zscore === undefined) throw new Error(`indicator not found: ${agentId}/${name}`)
  return { label, value: indicator.value, z: indicator.zscore, badWhen, weight }
}

/** 국내 경기 스트레스 입력. weight 합 1. */
export const domesticStress: StressRow[] = [
  indicatorRow('growth', '소매판매 MoM', 'low', 0.2, '소매판매 (내수)'),
  indicatorRow('labor', '취업자 증감 YoY', 'low', 0.2, '취업자 증감 (고용)'),
  indicatorRow('financial', '은행 가계대출 증감', 'high', 0.2, '가계대출 증가'),
  indicatorRow('financial', '서울 아파트 매매가격 (주간)', 'high', 0.15, '서울 아파트값'),
  indicatorRow('financial', '원/달러 환율', 'high', 0.15, '원/달러 환율'),
  indicatorRow('growth', '수출 YoY', 'low', 0.1, '수출 (버팀목)'),
]

/** 대외 스트레스 입력. weight 합 1. */
export const globalStress: StressRow[] = [
  indicatorRow('global', 'WTI 유가', 'high', 0.35),
  indicatorRow('global', '미국 CPI YoY', 'high', 0.35),
  indicatorRow('global', '달러인덱스 (DXY)', 'high', 0.3),
]

export const diagnosis = {
  regime: '불균형 둔화',
  headline:
    '성장은 반도체 수출 하나로 버티는 반면 내수와 고용은 식고 있고, 가계대출과 서울 집값은 다시 달아오르고 있습니다. 밖에서는 유가와 미국 물가가 함께 올라 금리를 내릴 여지를 줄이고 있습니다.',
}

export interface Cause {
  title: string
  scope: '국내' | '대외'
  level: SignalLevel
  mechanism: string
  evidence: string[]
}

export const causes: Cause[] = [
  {
    title: '높은 금리의 누적 효과로 내수가 위축',
    scope: '국내',
    level: 'warning',
    mechanism: '3.00% 금리가 길어지면서 가계의 이자 부담이 소비를 줄이고, 기업은 설비투자를 미루고 있습니다.',
    evidence: ['소매판매 −0.6% (두 달째 감소)', '산업생산 −0.3%', 'GDP 속보 +0.5% (전분기 +0.6%)'],
  },
  {
    title: '고용 증가세 둔화',
    scope: '국내',
    level: 'watch',
    mechanism: '내수 업종(도소매·음식·숙박)의 채용이 줄어 취업자 증가 폭이 좁아졌습니다. 소득 둔화가 다시 소비를 줄이는 고리가 생길 수 있습니다.',
    evidence: ['취업자 +12만 명 (전월 +18만 명, 예상 대비 −3만 명)', '실업률 2.9% (전월 2.8%)'],
  },
  {
    title: '인하 기대가 먼저 반영된 가계대출·주택시장',
    scope: '국내',
    level: 'warning',
    mechanism: '금리가 내려갈 것이라는 기대만으로 주택 매수와 대출이 늘었습니다. 지금 금리를 내리면 소비보다 집값을 먼저 자극할 위험이 큽니다.',
    evidence: ['은행 가계대출 +5.2조 원 (전월 +3.9조 원)', '서울 아파트 주간 +0.32% (4주 연속 확대)'],
  },
  {
    title: '유가 상승과 원화 약세로 수입 비용 증가',
    scope: '대외',
    level: 'watch',
    mechanism: '유가 상승과 원화 약세가 겹쳐 수입물가가 오르고 있습니다. 소비자물가 둔화가 다시 멈출 수 있는 경로입니다.',
    evidence: ['WTI $86.4 (1개월 +9.0%)', '원/달러 1,412.5원 (1개월 +2.1%)', '수입물가 +1.2% MoM'],
  },
  {
    title: '미국 긴축 장기화와 달러 강세',
    scope: '대외',
    level: 'warning',
    mechanism: '미국 물가가 다시 오르면서 연준이 인하를 미루고 있습니다. 한미 금리차(상단 기준 1.25%p)가 이어지면 한국은 자본 유출과 환율 부담 때문에 독자적으로 금리를 내리기 어렵습니다.',
    evidence: ['미국 CPI 3.4% (전월 3.2%)', 'Fed 점도표 연말 4.375% (직전 4.125%)', 'DXY 106.2'],
  },
]

export interface Critique {
  title: string
  body: string
}

export const critiques: Critique[] = [
  {
    title: '금리 하나로 두 가지 목표를 맞추려 한다',
    body: '내수 회복에는 인하가, 가계부채와 집값 안정에는 동결이 필요합니다. 통화정책만으로는 이 충돌을 풀 수 없는데, 대출 규제 같은 거시건전성 정책의 보조가 늦었습니다.',
  },
  {
    title: '수출 호조가 내수로 번지지 않는다',
    body: '반도체 중심 수출이 성장률을 받치고 있지만, 고용과 소득으로 이어지는 효과가 작습니다. 성장률 숫자에 비해 체감 경기가 나쁜 이유입니다.',
  },
  {
    title: '재정 지원이 넓고 얕다',
    body: '경기 대응 재정이 업종이나 계층을 가리지 않고 나뉘어 효과가 약합니다. 이자 부담이 큰 자영업자와 고용이 줄어드는 서비스업에 집중하는 편이 같은 예산으로 효과가 큽니다.',
  },
  {
    title: '시장이 인하를 너무 일찍 믿고 있다',
    body: '중앙은행의 "물가 둔화 확인" 메시지가 인하 신호로 읽히면서 대출이 먼저 늘었습니다. 조건을 분명히 밝히는 가이던스가 부족했습니다.',
  },
]

export interface Statement {
  /** 'BOK'·'FED'(한국 기본 데이터) 또는 국가 코드 */
  id: string
  speaker: string
  title: string
  paragraphs: string[]
}

export const statements: Statement[] = [
  {
    id: 'BOK',
    speaker: '한국은행 총재 관점 · AI가 쓴 가상 연설',
    title: '"가계부채를 먼저 잡아야 금리를 내릴 수 있고, 그래야 성장률이 올라갑니다"',
    paragraphs: [
      '우리 경제는 지금 수출이 홀로 성장을 끌고, 내수와 고용이 뒤처지는 불균형한 상황에 있습니다. 소비자물가가 2.1%로 목표 수준에 가까워진 것은 다행이지만, 유가와 환율이 다시 수입물가를 밀어 올리고 있어 안심하기 이릅니다.',
      '저는 고용 회복과 가계부채 안정이 함께 이뤄져야 성장률이 다시 올라갈 수 있다고 봅니다. 가계대출 증가세가 꺾이는 것을 확인하기 전에 금리를 서둘러 내리면 집값만 다시 자극하고, 소비와 투자를 살리는 효과는 크지 않을 것입니다.',
      '따라서 당분간은 금리를 유지하면서, 정부와 함께 대출 규제를 먼저 강화하겠습니다. 가계대출 증가 폭이 월 3조 원 아래로 내려오고 물가가 2% 안팎에서 안정되는 것이 확인되면, 그때 내수와 고용을 위해 금리 인하를 적극 검토하겠습니다. 재정은 이자 부담이 큰 자영업자와 고용이 줄어드는 서비스업에 집중해 주시기를 바랍니다.',
    ],
  },
  {
    id: 'FED',
    speaker: '미국 연준 의장 관점 · AI가 쓴 가상 연설',
    title: '"물가가 다시 오르는 동안에는 인하를 서두르지 않겠습니다"',
    paragraphs: [
      '미국 경제는 고용이 여전히 견조하지만 소비자물가가 3.4%로 다시 올라가고 있습니다. 에너지 가격 상승이 일시적인지, 근원물가로 번지는지 확인할 때까지 정책금리를 내릴 이유가 없습니다.',
      '물가를 2%로 되돌리는 것이 고용을 장기적으로 지키는 길입니다. 필요하다면 추가 긴축도 배제하지 않겠습니다.',
      '이 메시지는 한국에 "높은 달러 금리와 강달러가 생각보다 오래 간다"는 전제로 대비하라는 뜻입니다. 한미 금리차가 이어지는 동안 한국의 독자 인하 여력은 제한됩니다.',
    ],
  },
]

export interface Prescription {
  priority: number
  area: '거시건전성' | '통화' | '재정·고용' | '외환' | '구조개혁'
  owner: string
  action: string
  effect: string
  tradeoff: string
  kpi: string
  horizon: '즉시' | '3개월' | '6~12개월' | '1년 이상'
}

export const prescriptions: Prescription[] = [
  {
    priority: 1,
    area: '거시건전성',
    owner: '금융위원회 · 한국은행',
    action: 'DSR 적용 범위를 넓히고 수도권 주택담보대출 한도를 조여 가계대출 증가 폭을 먼저 낮춘다.',
    effect: '금리를 내려도 집값이 다시 뛰지 않을 여건을 만든다.',
    tradeoff: '실수요자의 대출 접근성이 떨어진다. 생애 첫 주택 등 예외 기준이 필요하다.',
    kpi: '은행 가계대출 월 증가 폭 3조 원 이하',
    horizon: '즉시',
  },
  {
    priority: 2,
    area: '통화',
    owner: '한국은행 금융통화위원회',
    action: '기준금리는 당분간 3.00%로 유지하되, 인하 조건(가계대출 둔화 + 물가 2% 안착)을 의결문에 명시한다.',
    effect: '시장의 이른 인하 기대를 낮추고, 조건이 충족되면 빠르게 인하할 수 있다.',
    tradeoff: '인하가 늦어지는 동안 내수 부진이 길어질 수 있다.',
    kpi: 'CPI 2% 안팎 2개월 연속 · 기대인플레이션 2.5% 이하',
    horizon: '3개월',
  },
  {
    priority: 3,
    area: '재정·고용',
    owner: '기획재정부 · 고용노동부',
    action: '고금리 자영업자 대출 대환·이자 지원과 서비스업 청년 고용 지원에 재정을 집중한다.',
    effect: '금리를 내리지 않고도 가장 약한 고리의 부담을 줄이고 고용 감소를 막는다.',
    tradeoff: '재정 지출이 늘어난다. 지원 대상 선별 비용이 든다.',
    kpi: '취업자 증가 폭 월 15만 명 이상 회복',
    horizon: '3개월',
  },
  {
    priority: 4,
    area: '외환',
    owner: '기획재정부 · 한국은행',
    action: '환율 급변동 시 미세조정과 외환스와프로 변동성을 줄이고, 외국인 채권 자금 유출을 점검한다.',
    effect: '수입물가 상승을 억제해 물가 둔화 흐름을 지킨다.',
    tradeoff: '외환보유액을 쓴다. 추세를 거스르는 개입은 효과가 짧다.',
    kpi: '원/달러 1개월 변동률 ±2% 이내',
    horizon: '즉시',
  },
  {
    priority: 5,
    area: '구조개혁',
    owner: '정부 · 국회',
    action: '반도체 외 수출 품목 다변화, 서비스업 규제 완화로 수출의 고용·소득 파급을 키운다.',
    effect: '수출 호조가 내수와 고용으로 이어지는 구조를 만들어 잠재성장률을 높인다.',
    tradeoff: '효과가 나타나기까지 오래 걸리고, 이해관계 조정이 필요하다.',
    kpi: '서비스업 생산 증가율 · 비반도체 수출 비중',
    horizon: '1년 이상',
  },
]

export interface PolicyTrigger {
  condition: string
  response: string
  scenario: ScenarioId
}

/** 조건부 정책 경로. 이 조건이 관측되면 제언을 어느 방향으로 바꿀지 미리 정해 둔다. */
export const policyTriggers: PolicyTrigger[] = [
  {
    condition: '가계대출 월 증가 3조 원 이하 + CPI 2% 안팎 2개월 연속',
    response: '인하 조건 충족. 25bp 인하를 권고하고, 재정 지원은 유지합니다.',
    scenario: 'DOVISH',
  },
  {
    condition: '취업자 증가 10만 명 이하 + 소매판매 3개월 연속 감소',
    response: '고용 악화가 금융안정 우려보다 큽니다. 대출 규제는 유지한 채 선제 인하를 권고합니다.',
    scenario: 'DOVISH',
  },
  {
    condition: '원/달러 1,450원 돌파 + WTI $90 이상 지속',
    response: '물가 재상승 위험이 커집니다. 동결 장기화, 필요하면 인상까지 열어 둡니다.',
    scenario: 'HAWKISH',
  },
  {
    condition: 'VIX 35 이상 + 외국인 자금 대규모 유출',
    response: '금융안정이 최우선입니다. 유동성 공급과 긴급 인하로 대응합니다.',
    scenario: 'CRISIS',
  },
]

export interface Occupation {
  id: string
  name: string
  examples: string
  /** 현재 금리(3.00%)에서의 영향 점수, −2 ~ +2 */
  now: number
  /** 12개월 후 시나리오별 영향 점수, −2 ~ +2 */
  scenarios: Record<ScenarioId, number>
  whyNow: string
  whyFuture: string
  advice: string[]
  watch: string
}

export const occupations: Occupation[] = [
  {
    id: 'bank',
    name: '은행·보험 등 금융업',
    examples: '은행원, 보험사 직원, 여신 심사역',
    now: 1.5,
    scenarios: { BASE: 1.3, HAWKISH: 1.7, DOVISH: 0.6, CRISIS: -1.0 },
    whyNow: '예대금리차와 채권 운용 수익이 높아 실적과 성과급이 좋은 구간입니다.',
    whyFuture: '인하가 시작되면 예대마진이 줄고, 연체 증가로 충당금 부담이 커질 수 있습니다.',
    advice: ['이자 이익 외에 자산관리·수수료 업무 역량을 쌓아 두기', '인하기에 늘어나는 대출 수요를 대비해 건전성·리스크 관리 직무 경험 쌓기', '성과급이 높은 지금 고정비를 늘리기보다 비상자금 확보'],
    watch: '예대금리차, 연체율',
  },
  {
    id: 'securities',
    name: '증권·자산운용',
    examples: '증권사 영업·리서치, 펀드매니저',
    now: 0.0,
    scenarios: { BASE: -0.2, HAWKISH: -0.8, DOVISH: 1.2, CRISIS: -1.5 },
    whyNow: '금리 방향이 불확실해 거래대금과 자금 유입이 정체돼 있습니다.',
    whyFuture: '인하 사이클이 오면 위험자산으로 자금이 들어와 업황이 가장 빠르게 좋아지는 직군입니다.',
    advice: ['채권·금리 상품 이해도를 높여 금리 전환기에 대비', '위기 시나리오(8%)에서는 변동성이 크므로 고정 수입 비중 점검'],
    watch: '국고채 3년 금리, 증시 거래대금',
  },
  {
    id: 'construction',
    name: '건설·부동산 개발',
    examples: '건설사 직원, 시행사, 부동산 중개사',
    now: -1.0,
    scenarios: { BASE: -1.3, HAWKISH: -1.8, DOVISH: 0.6, CRISIS: -1.8 },
    whyNow: 'PF(프로젝트 파이낸싱) 이자 부담이 크고 지방 미분양이 쌓여 있습니다. 서울 거래만 살아 있습니다.',
    whyFuture: '인하가 오면 이자 부담이 줄지만, 대출 규제가 함께 강화되면 회복 폭은 제한됩니다.',
    advice: ['소속 회사의 PF 만기 구조와 미분양 규모 확인', '동결 장기화(55%)를 기본 전제로 이직·경력 계획 세우기', '대출 규제 강화 발표를 금리 결정만큼 주의 깊게 보기'],
    watch: '가계대출 규제 발표, 미분양 주택 수',
  },
  {
    id: 'smallbiz',
    name: '내수 자영업',
    examples: '음식점, 카페, 소매점 사장님',
    now: -1.6,
    scenarios: { BASE: -1.8, HAWKISH: -2.0, DOVISH: -0.6, CRISIS: -2.0 },
    whyNow: '사업자 대출 이자와 소비 위축이 동시에 덮치는, 현재 금리에서 가장 불리한 직군입니다.',
    whyFuture: '인하가 와도 소비 회복에는 6개월 이상 시차가 있어 개선 속도가 느립니다.',
    advice: ['변동금리 대출이 크면 정책자금 대환이나 고정금리 전환 조건을 비교', '임대료·인건비 등 고정비를 줄여 동결 장기화에 버틸 기간 늘리기', '정부의 이자 지원·대환 프로그램 공고 확인'],
    watch: '소매판매, 소상공인 정책자금 공고',
  },
  {
    id: 'exporter',
    name: '수출 제조업',
    examples: '반도체·자동차·조선 기업 직원',
    now: 0.8,
    scenarios: { BASE: 0.8, HAWKISH: 0.5, DOVISH: 1.0, CRISIS: -0.8 },
    whyNow: '원화 약세로 가격 경쟁력이 좋고 반도체 수출이 견조해 고용이 안정적입니다.',
    whyFuture: '인하로 원화 약세가 이어지면 조금 더 유리합니다. 다만 세계 경기 위기에는 수요가 먼저 줄어듭니다.',
    advice: ['업황이 좋을 때 직무 전문성과 자격을 쌓아 두기', '반도체 쏠림이 크므로 소속 업종의 사이클 위치 확인'],
    watch: '수출 증가율, 원/달러 환율',
  },
  {
    id: 'importer',
    name: '수입 의존 업종',
    examples: '항공사, 여행사, 원자재 수입 유통',
    now: -1.2,
    scenarios: { BASE: -1.2, HAWKISH: -1.0, DOVISH: -1.4, CRISIS: -1.8 },
    whyNow: '원화 약세와 유가 상승으로 원가가 오르고 해외여행 수요가 줄었습니다.',
    whyFuture: '다른 직군과 달리 금리 인하가 원화 약세를 키워 오히려 더 불리해질 수 있습니다.',
    advice: ['회사의 환헤지 정책과 유류할증료 구조 확인', '금리보다 환율과 유가를 핵심 지표로 보기'],
    watch: '원/달러 환율, WTI 유가',
  },
  {
    id: 'startup',
    name: '스타트업·벤처',
    examples: '스타트업 직원, 창업자, 벤처캐피털',
    now: -1.2,
    scenarios: { BASE: -1.4, HAWKISH: -1.8, DOVISH: 0.4, CRISIS: -1.6 },
    whyNow: '고금리로 투자 유치가 어렵고 기업가치가 낮아져, 구조조정과 채용 동결이 많습니다.',
    whyFuture: '인하 사이클이 오면 투자 심리가 가장 크게 살아나는 직군입니다. 동결이 이어지면 어려움이 계속됩니다.',
    advice: ['소속 회사의 현금 소진 기간(런웨이)을 확인', '창업자는 인하를 전제로 하지 말고 18개월 이상 버틸 자금 계획 세우기', '스톡옵션보다 현금 보상 비중 점검'],
    watch: '벤처투자 금액, 기준금리 인하 시점',
  },
  {
    id: 'public',
    name: '공무원·공기업·교사',
    examples: '공무원, 공기업 직원, 교사',
    now: 0.3,
    scenarios: { BASE: 0.3, HAWKISH: 0.4, DOVISH: 0.0, CRISIS: 0.5 },
    whyNow: '고정급과 고용 안정성 덕분에 금리 변화 영향이 작습니다. 예금 금리가 높아 저축에 유리합니다.',
    whyFuture: '위기 시나리오에서는 고용 안정성이 상대적 강점이 됩니다. 인하 시 예금 이자는 줄어듭니다.',
    advice: ['예금 금리가 높은 지금 만기 구조를 길게 가져가는 방안 검토', '변동금리 주택담보대출이 있다면 시뮬레이션 탭에서 이자 변화 확인'],
    watch: '예금 금리, 주택담보대출 금리',
  },
  {
    id: 'freelancer',
    name: '프리랜서·플랫폼 노동자',
    examples: '배달·대리 기사, 디자이너, 개발 외주',
    now: -0.9,
    scenarios: { BASE: -1.0, HAWKISH: -1.3, DOVISH: -0.2, CRISIS: -1.6 },
    whyNow: '소득이 경기에 바로 연동되고, 신용대출 금리가 높아 이자 부담이 큽니다.',
    whyFuture: '인하가 와도 소득 회복이 늦어 개선 폭이 작습니다.',
    advice: ['고금리 신용대출부터 상환해 고정 지출 줄이기', '3~6개월 생활비 비상자금 확보', '소득이 경기와 덜 연동되는 거래처로 분산'],
    watch: '취업자 증감, 신용대출 금리',
  },
  {
    id: 'retiree',
    name: '은퇴·이자소득 생활자 (참고)',
    examples: '연금·예금 이자로 생활하는 은퇴자',
    now: 1.2,
    scenarios: { BASE: 1.2, HAWKISH: 1.5, DOVISH: 0.2, CRISIS: -0.3 },
    whyNow: '예금 금리가 높아 이자 소득이 많은 구간입니다.',
    whyFuture: '인하가 오면 이자 소득이 가장 먼저 줄어드는 집단입니다.',
    advice: ['인하 가능성(12개월 46%)을 고려해 예금 만기를 나눠 금리 하락 위험 분산', '이자 소득에만 의존하지 않도록 생활비 구조 점검'],
    watch: '예금 금리, 기준금리 인하 시점',
  },
]


export type PolicyVerdict = 'effective' | 'needs-fix' | 'backfire'
/** 국가 코드(countries.ts의 CountryCode와 같은 값) */
export type CountryId = 'KR' | 'US' | 'JP' | 'CN' | 'EU' | 'TR' | 'BR'

export interface GovPolicy {
  country: CountryId
  area: string
  /** 현재 진행 중인 정책(예시) */
  current: string
  verdict: PolicyVerdict
  assessment: string
  improvement: string
  /** 개선 시 좋아질 것으로 기대하는 지표와 목표 */
  targetIndicator: string
  /** 그 지표가 좋아지면 경기에 이어지는 경로 */
  pathway: string
}

/**
 * 현재 정부 정책 점검표(예시). 실제 서비스에서는 정부 보도자료·국회 예산안·Fed/재무부 발표를
 * News Engine이 수집해 "진행 중 정책" 목록을 만들고, 지표 추이로 효과를 평가한다.
 */
export const govPolicies: GovPolicy[] = [
  {
    country: 'KR',
    area: '부동산·가계부채',
    current: '스트레스 DSR 단계 적용, 수도권 주택담보대출 한도 관리',
    verdict: 'needs-fix',
    assessment: '방향은 맞지만 적용 시점이 예고돼 시행 전 "막차 대출" 수요가 몰렸습니다. 정책대출(디딤돌·보금자리 등)은 규제 밖이라 증가세가 이어졌습니다.',
    improvement: '시행 시점을 앞당기거나 예고 없이 적용하고, 정책대출도 소득·DSR 기준과 총량 관리에 포함합니다.',
    targetIndicator: '은행 가계대출 월 증가 3조 원 이하',
    pathway: '가계대출이 안정되면 한국은행이 집값 자극 걱정 없이 금리를 내릴 수 있고, 이자 부담이 줄어 소비가 회복됩니다.',
  },
  {
    country: 'KR',
    area: '재정·경기 대응',
    current: '전 국민 대상 소비 쿠폰·지역화폐 확대',
    verdict: 'needs-fix',
    assessment: '단기 소비는 늘지만 효과가 1~2개월에 그치고, 이자 부담이 큰 자영업자나 고용이 줄어드는 업종에는 지원이 얇게 퍼집니다.',
    improvement: '보편 지원을 줄이고 고금리 자영업자 대환·이자 지원, 서비스업 청년 고용 장려금처럼 취약 고리에 집중합니다.',
    targetIndicator: '소매판매 3개월 연속 증가 · 자영업자 연체율 하락',
    pathway: '자영업 폐업과 고용 감소가 멈추면 가계 소득이 안정되고, 내수가 수출에 기대지 않고도 성장률을 받칩니다.',
  },
  {
    country: 'KR',
    area: '고용',
    current: '노인 직접 일자리 중심의 고용 지원',
    verdict: 'backfire',
    assessment: '취업자 수는 늘리지만 단기·저임금 일자리 위주라 소득과 소비를 늘리는 효과가 작고, 청년·제조업 고용 둔화는 가려집니다.',
    improvement: '직접 일자리 예산 일부를 청년 직업훈련, 서비스업·중소기업 채용 장려금으로 옮기고, 고용 성과로 예산을 배분합니다.',
    targetIndicator: '취업자 증가 월 15만 명 이상 · 청년 고용률 상승',
    pathway: '질 좋은 일자리가 늘면 근로소득이 늘어 소비가 살아나고, 성장률이 내수 쪽에서 올라갑니다.',
  },
  {
    country: 'KR',
    area: '산업·수출',
    current: '반도체 세액공제·투자 보조금 확대',
    verdict: 'effective',
    assessment: '수출과 설비투자를 지탱하는 핵심 정책으로 효과가 확인됩니다. 다만 혜택이 대기업·반도체에 집중돼 고용 파급은 작습니다.',
    improvement: '공제를 유지하되 협력 중소기업 투자·고용과 연계하고, 비반도체 수출 품목(배터리·바이오·방산)으로 범위를 넓힙니다.',
    targetIndicator: '비반도체 수출 비중 · 제조업 취업자 증가',
    pathway: '수출 호조가 협력사와 고용으로 번지면 "수출은 좋은데 체감 경기는 나쁜" 괴리가 줄어듭니다.',
  },
  {
    country: 'US',
    area: '재정',
    current: '대규모 재정적자 지속, 국채 발행 확대',
    verdict: 'backfire',
    assessment: '재정 지출이 수요를 받쳐 물가를 끌어올리고, 국채 공급이 늘어 장기금리와 달러 강세를 키웁니다. 연준의 인하를 늦추는 요인입니다.',
    improvement: '지출 증가 속도를 낮추고 중기 재정 건전화 경로를 제시해 장기금리의 위험 프리미엄을 줄입니다.',
    targetIndicator: '미국 CPI 3% 이하 · 10년물 국채금리 안정',
    pathway: '미국 물가와 장기금리가 내려가면 달러 강세가 누그러지고, 한국도 환율 부담 없이 금리를 내릴 여지가 생깁니다.',
  },
  {
    country: 'US',
    area: '통상',
    current: '수입품 관세 인상과 공급망 재편 압박',
    verdict: 'needs-fix',
    assessment: '국내 제조업 투자를 늘리지만 수입물가를 올려 물가 둔화를 늦추고, 한국 등 수출국의 불확실성을 키웁니다.',
    improvement: '핵심 품목 위주로 범위를 좁히고 동맹국과 예측 가능한 일정·예외 기준을 합의합니다.',
    targetIndicator: '미국 수입물가 · 한국 대미 수출 증가율',
    pathway: '관세 불확실성이 줄면 한국 수출 기업의 투자가 늘고, 미국 물가 부담도 작아집니다.',
  },
]
