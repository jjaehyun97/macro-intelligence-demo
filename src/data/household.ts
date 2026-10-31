/**
 * 가계·개인 행동 진단 탭의 예시(Mock) 데이터.
 *
 * 거시(정책 진단) 탭이 "정부·중앙은행이 무엇을 해야 하나"를 다룬다면,
 * 이 탭은 "가계와 개인이 지금 어떤 행동을 하고 있고, 무엇을 피해야 하나"를 다룬다.
 * 가계대출·서울 아파트값은 mock.ts의 에이전트 지표를 그대로 참조한다.
 */
import { agents, type SignalLevel } from './mock'

function agentValue(name: string): string {
  const indicator = agents.flatMap((a) => a.indicators).find((i) => i.name === name)
  if (!indicator) throw new Error(`indicator not found: ${name}`)
  return indicator.value
}

export interface HouseholdIndicator {
  name: string
  value: string
  note: string
  level: SignalLevel
}

export const householdIndicators: HouseholdIndicator[] = [
  { name: '은행 가계대출 증감', value: agentValue('은행 가계대출 증감'), note: '전월 +3.9조 원에서 확대', level: 'warning' },
  { name: '서울 아파트 매매가격 (주간)', value: agentValue('서울 아파트 매매가격 (주간)'), note: '4주 연속 상승폭 확대', level: 'warning' },
  { name: '주택가격전망 CSI', value: '121', note: '기준 100 초과 = 상승 예상 우세 · 3개월 +12p', level: 'warning' },
  { name: '주담대 신규 중 20~30대 비중', value: '41%', note: '1년 전 33%', level: 'watch' },
  { name: '신규 주담대 변동금리 비중', value: '58%', note: '인하 기대로 6개월 +14%p', level: 'watch' },
  { name: '카드론·리볼빙 잔액', value: '+4.1% YoY', note: '저신용·자영업 중심 증가', level: 'watch' },
]

export interface BehaviorPattern {
  id: string
  title: string
  level: SignalLevel
  who: string
  signal: string[]
  psychology: string
  risk: string
  avoid: string[]
  instead: string[]
}

export const behaviorPatterns: BehaviorPattern[] = [
  {
    id: 'yeongkkeul',
    title: '"지금 안 사면 영영 못 산다" 영끌 매수',
    level: 'warning',
    who: '무주택 20~30대, 신혼부부',
    signal: ['20~30대 주담대 비중 41% (1년 전 33%)', '주택가격전망 CSI 121', '서울 아파트 주간 +0.32%'],
    psychology: '집값이 계속 오를 것 같은 불안(FOMO)과 "곧 금리가 내린다"는 기대가 겹쳐, 소득으로 감당하기 어려운 대출을 일단 받고 보는 경향입니다.',
    risk: '시나리오의 인하 확률은 12개월 46%로, 절반이 넘는 경우 금리가 내리지 않습니다. 동결이 길어지거나 인상되면 이자 부담이 그대로이거나 더 늘고, 집값이 조정되면 대출보다 집값이 낮아질 수 있습니다.',
    avoid: ['신용대출·마이너스통장까지 끌어와 계약금·잔금 메우기', '"금리가 내리면 괜찮아진다"는 가정으로 상환 계획 세우기', 'DSR 40%를 넘기는 대출 구조'],
    instead: ['금리 +1%p에서도 DSR 40% 이하인지 아래 스트레스 테스트로 확인', '6개월 이상 생활비를 남긴 상태에서 매수 판단', '청약·정책 모기지 등 고정금리 경로를 먼저 비교'],
  },
  {
    id: 'rate-bet',
    title: '인하 기대에 베팅한 변동금리 쏠림',
    level: 'watch',
    who: '최근 주담대·전세대출 차주',
    signal: ['신규 주담대 변동금리 비중 58% (6개월 +14%p)'],
    psychology: '고정금리보다 당장 금리가 낮고 곧 더 내려갈 것이라 믿어 변동금리를 고릅니다.',
    risk: '인상 시나리오(10%)나 동결 장기화(55%)에서는 기대한 이자 감소가 오지 않고, 유가·환율 충격이 오면 시장금리가 먼저 오를 수 있습니다.',
    avoid: ['상환 여력이 빠듯한데 금리 하락 하나에 기대어 변동금리 선택', '중도상환수수료·금리 재산정 주기를 확인하지 않은 계약'],
    instead: ['대출·자산 시뮬레이션 탭에서 고정 vs 변동 12개월 이자 차이 비교', '혼합형(초기 고정) 상품과 재산정 주기 확인'],
  },
  {
    id: 'debt-invest',
    title: '빚내서 주식·코인 투자 (빚투)',
    level: 'watch',
    who: '20~40대 개인 투자자',
    signal: ['신용대출·신용융자 잔액 증가', '고변동성 자산 거래 비중 확대'],
    psychology: '주변 수익 사례와 인하 기대 랠리를 보고, 대출 이자보다 수익이 클 것이라 기대합니다.',
    risk: '위기 시나리오(8%)처럼 변동성이 커지면 반대매매로 손실이 확정되고, 원금 손실 뒤에도 대출 이자는 남습니다.',
    avoid: ['신용대출·마이너스통장으로 투자 원금 마련', '생활비·전세보증금을 투자금으로 전용'],
    instead: ['투자는 여유 자금 범위에서만', '고금리 대출 상환을 "확정 수익률"로 보고 먼저 갚기'],
  },
  {
    id: 'revolving',
    title: '카드론·리볼빙으로 생활비 돌려막기',
    level: 'warning',
    who: '저소득·자영업 가구, 프리랜서',
    signal: ['카드론·리볼빙 잔액 +4.1% YoY', '취업자 증가 둔화 (+12만 명)', '소매판매 감소'],
    psychology: '소득이 줄었지만 지출을 바로 줄이기 어려워, 최소 결제만 하고 나머지를 이월합니다.',
    risk: '연 15~19%대 금리가 붙어 원금이 빠르게 불어나고, 연체가 생기면 신용점수가 떨어져 이후 대출 금리가 더 오릅니다.',
    avoid: ['리볼빙 자동 이월 설정 방치', '카드론으로 다른 카드 대금 갚기'],
    instead: ['서민금융진흥원 등 공적 채무조정·대환 상담 먼저 확인', '고정 지출(구독·보험·통신) 정리로 월 현금흐름 확보'],
  },
  {
    id: 'gap',
    title: '전세 끼고 사는 갭투자 재등장',
    level: 'watch',
    who: '유주택 다주택 희망자',
    signal: ['서울 아파트값 상승폭 확대', '전세가율 상승 지역 중심 매수 증가'],
    psychology: '적은 자기자본으로 집값 상승 차익을 노립니다.',
    risk: '집값이나 전셋값이 내리면 보증금을 돌려주지 못하는 역전세 위험이 생기고, 그 부담이 세입자에게 넘어갈 수 있습니다.',
    avoid: ['보증금 반환 자금 계획 없이 매수', '대출 규제 강화 발표 직전 서둘러 계약'],
    instead: ['전셋값 10% 하락 시 반환 가능한지 먼저 계산', '정부 대출 규제 일정을 금리 결정만큼 주의 깊게 확인'],
  },
]

export interface CheckItem {
  question: string
  why: string
}

export const selfCheck: CheckItem[] = [
  { question: '금리가 1%p 올라도 DSR 40% 이하인가?', why: '은행권 DSR 규제 기준이자, 소득의 40% 이상을 빚 갚는 데 쓰면 생활이 흔들립니다.' },
  { question: '대출을 다 받은 뒤에도 6개월 생활비가 남는가?', why: '실직·소득 감소 시 연체를 막는 최소 완충입니다.' },
  { question: '"금리가 곧 내린다"는 가정을 빼도 계획이 성립하는가?', why: '현재 예측에서 12개월 내 인하 확률은 절반에 못 미칩니다.' },
  { question: '신용대출·카드론이 주택 자금에 섞여 있지 않은가?', why: '고금리 대출이 섞이면 금리 변화에 훨씬 민감해집니다.' },
  { question: '집값이 10% 내려도 버틸 수 있는가?', why: '대출이 집값보다 커지면 팔아도 빚이 남습니다.' },
]
