/**
 * 국가별 예시(Mock) 서술 팩. dataset.ts가 국가 프로필(countries.ts)의 수치와 이 팩의 서술을 합쳐
 * 모든 탭의 데이터를 만든다. 수치는 예시이며 실제 전망이 아니다.
 *
 * - 진단 국가로 쓰일 때: 목표 금리, 시나리오, 원인·비판·연설·해법·정책 점검, 가계 지표, 대표 지수, 대출 기본값
 * - 글로벌 기준으로 쓰일 때(asReference): 대외 원인, 전파 경로, 연설 요지, 정책 점검
 * 한국(KR)은 mock.ts·policy.ts·household.ts의 원본 데이터를 그대로 쓰므로 여기서는 기준 국가용 정보만 둔다.
 */
import type { ChainStep, ScenarioId } from './mock'
import type { CountryCode } from './countries'
import type { Cause, Critique, GovPolicy, PolicyTrigger, Prescription } from './policy'

export interface ScenarioText {
  ko: string
  summary: string
  triggers: string[]
}

export interface DomesticPack {
  probs: Record<ScenarioId, number>
  /** 1회 금리 변경 폭(%p) */
  step: number
  /** 위기 시나리오에서 금리를 올리는 국가(통화 위기형) */
  crisisUp?: boolean
  confidence: number
  headline: string
  scenarioText: Record<ScenarioId, ScenarioText>
  index: { name: string; current: string; beta: number } | null
  household: { name: string; value: string; note: string; level: 'stable' | 'watch' | 'warning' }[]
  loan: { principal: number; income: number; variableRate: number; fixedRate: number; deposit: number; years: number }
  diagnosis: { regime: string; headline: string }
  causes: Cause[]
  critiques: Critique[]
  speech: { title: string; paragraphs: string[] }
  prescriptions: Prescription[]
  triggers: PolicyTrigger[]
  govPolicies: Omit<GovPolicy, 'country'>[]
  credit: { name: string; value: string }
}

export interface ReferencePack {
  cause: Cause
  chain: { title: string; steps: ChainStep[]; effect: string }
  implication: string
  speechTitle: string
  speechParagraphs: string[]
  govPolicies: Omit<GovPolicy, 'country'>[]
}

export interface CountryPack {
  code: CountryCode
  ko: string
  cb: string
  cbShort: string
  governor: string
  rateName: string
  /** 미국 달러 1단위당 이 통화 단위 수(예시). 미국은 1 */
  usdLevel: number
  domestic: DomesticPack | null
  reference: ReferencePack | null
}

const S = (ko: string, summary: string, triggers: string[]): ScenarioText => ({ ko, summary, triggers })

export const packs: Record<CountryCode, CountryPack> = {
  KR: {
    code: 'KR', ko: '한국', cb: '한국은행', cbShort: 'BOK', governor: '한국은행 총재', rateName: '기준금리', usdLevel: 1412.5,
    domestic: null,
    reference: null,
  },
  US: {
    code: 'US', ko: '미국', cb: '연준', cbShort: 'Fed', governor: '연준 의장', rateName: '연방기금금리', usdLevel: 1,
    domestic: {
      probs: { BASE: 50, HAWKISH: 42, DOVISH: 6, CRISIS: 2 }, step: 0.25, confidence: 0.66,
      headline: '물가 재가속과 견조한 고용으로 추가 인상 경계가 이어지고 있습니다.',
      scenarioText: {
        BASE: S('동결 장기화', '물가가 3%대에서 더디게 내려와 12개월간 목표 범위를 유지합니다.', ['근원 PCE 3% 안팎', '실업률 4%대 초반', '장기금리 4%대 안정']),
        HAWKISH: S('추가 인상', '에너지발 물가가 근원물가로 번져 3개월 안에 0.25%p 올립니다.', ['CPI 3.5% 이상 2개월', '임금 상승률 4% 이상', '기대인플레이션 상승']),
        DOVISH: S('완화 전환', '고용이 급히 식으면서 인하로 돌아섭니다.', ['비농업고용 10만 명 이하', '실업률 4.5% 이상', '소비 둔화']),
        CRISIS: S('위기 대응', '금융 불안이 커지면 긴급 인하와 유동성 공급으로 대응합니다.', ['VIX 35 이상', '하이일드 스프레드 급등', '지역은행 불안']),
      },
      index: null,
      household: [
        { name: '가계부채 증가율 YoY', value: '+3.1%', note: '소득 증가율과 비슷', level: 'stable' },
        { name: '주택가격 YoY (Case-Shiller)', value: '+4.2%', note: '높은 금리에도 공급 부족으로 상승', level: 'watch' },
        { name: '신규 주담대 변동금리 비중', value: '9%', note: '30년 고정 중심', level: 'stable' },
        { name: '신용카드 연체율', value: '3.4%', note: '2012년 이후 최고 수준', level: 'warning' },
      ],
      loan: { principal: 400_000, income: 110_000, variableRate: 6.6, fixedRate: 6.4, deposit: 30_000, years: 30 },
      diagnosis: { regime: '물가 재가속 속 견조한 성장', headline: '고용과 소비는 버티지만 물가가 다시 오르고, 재정적자와 관세가 물가 압력을 더합니다.' },
      causes: [
        { title: '재정적자로 수요가 계속 뜨거움', scope: '국내', level: 'warning', mechanism: '대규모 재정 지출이 수요를 받쳐 물가 둔화를 늦추고 있습니다.', evidence: ['CPI 3.4% (전월 3.2%)', '재정적자 GDP 대비 6%대(예시)'] },
        { title: '관세 인상으로 수입물가 상승', scope: '국내', level: 'watch', mechanism: '관세가 소비재 가격으로 옮겨 붙으며 물가 기대를 끌어올립니다.', evidence: ['수입물가 상승(예시)', '기대인플레이션 상승'] },
        { title: '저소득층 신용 부실 확대', scope: '국내', level: 'watch', mechanism: '고금리가 길어지며 카드·자동차 대출 연체가 늘고 있습니다.', evidence: ['신용카드 연체율 3.4%', '자동차 대출 연체 증가(예시)'] },
      ],
      critiques: [
        { title: '통화와 재정이 반대로 움직인다', body: '연준은 긴축을 유지하지만 재정은 확장적이라 물가 안정까지 시간이 더 걸립니다.' },
        { title: '관세의 물가 영향을 과소평가', body: '관세는 일회성 가격 상승으로 보기 쉽지만 기대인플레이션을 자극하면 오래 갑니다.' },
      ],
      speech: { title: '"물가가 다시 오르는 동안에는 인하를 서두르지 않겠습니다"', paragraphs: ['미국 경제는 고용이 견조하지만 소비자물가가 3.4%로 다시 올라가고 있습니다. 에너지 가격 상승이 근원물가로 번지는지 확인할 때까지 정책금리를 내릴 이유가 없습니다.', '물가를 2%로 되돌리는 것이 고용을 장기적으로 지키는 길입니다. 필요하다면 추가 긴축도 배제하지 않겠습니다.'] },
      prescriptions: [
        { priority: 1, area: '통화', owner: '연준 FOMC', action: '목표 범위를 유지하고 근원 PCE가 2개월 연속 둔화할 때까지 인하 신호를 내지 않는다.', effect: '기대인플레이션을 묶어 둔다.', tradeoff: '고용 둔화가 늦게 반영될 수 있다.', kpi: '근원 PCE 2.8% 이하', horizon: '3개월' },
        { priority: 2, area: '재정·고용', owner: '재무부 · 의회', action: '재정적자 감축 경로를 제시해 장기금리의 위험 프리미엄을 낮춘다.', effect: '10년물 금리가 안정되고 연준의 부담이 준다.', tradeoff: '단기 성장률이 낮아질 수 있다.', kpi: '10년물 4.2% 이하', horizon: '6~12개월' },
        { priority: 3, area: '구조개혁', owner: '행정부', action: '관세 범위를 핵심 품목으로 좁히고 일정을 예고한다.', effect: '수입물가 충격을 줄인다.', tradeoff: '산업 보호 효과가 줄어든다.', kpi: '수입물가 MoM 0.3% 이하', horizon: '6~12개월' },
      ],
      triggers: [
        { condition: '근원 PCE 2.8% 이하 + 실업률 4.3% 이상', response: '25bp 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: 'CPI 3.5% 이상 2개월 + 임금 4% 이상', response: '추가 인상을 열어 둡니다.', scenario: 'HAWKISH' },
        { condition: 'VIX 35 이상 + 하이일드 스프레드 급등', response: '유동성 공급과 긴급 인하로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '재정', current: '대규모 재정적자 지속, 국채 발행 확대', verdict: 'backfire', assessment: '수요를 받쳐 물가를 끌어올리고 장기금리와 달러 강세를 키웁니다.', improvement: '지출 증가 속도를 낮추고 중기 재정 건전화 경로를 제시합니다.', targetIndicator: 'CPI 3% 이하 · 10년물 안정', pathway: '장기금리가 내려가면 주택·기업 투자가 살아납니다.' },
        { area: '통상', current: '수입품 관세 인상과 공급망 재편 압박', verdict: 'needs-fix', assessment: '제조업 투자를 늘리지만 수입물가를 올려 물가 둔화를 늦춥니다.', improvement: '핵심 품목 위주로 범위를 좁히고 예외 기준을 합의합니다.', targetIndicator: '수입물가 · 실질소득', pathway: '물가 부담이 줄면 실질소득과 소비가 안정됩니다.' },
      ],
      credit: { name: '소비자신용 증가율 YoY', value: '+3.1%' },
    },
    reference: {
      cause: { title: '미국 긴축 장기화와 달러 강세', scope: '대외', level: 'warning', mechanism: '미국 물가가 다시 오르며 연준이 인하를 미루고 있습니다. 미국과의 금리차가 이어지면 자본 유출과 환율 부담으로 독자적인 인하가 어렵습니다.', evidence: ['미국 CPI 3.4%', 'Fed 점도표 연말 4.375%', 'DXY 106.2'] },
      chain: { title: '미국 물가 → 환율', steps: [{ label: '미국 CPI', detail: '3.4%', move: 'up' }, { label: 'Fed 인상 기대', detail: '42%', move: 'up' }, { label: '달러인덱스', detail: '+1.8%', move: 'up' }], effect: '자국 통화 약세가 수입물가를 올리고 자본 유출 우려를 키우는 경로입니다.' },
      implication: '높은 달러 금리와 강달러가 생각보다 오래 간다',
      speechTitle: '"물가가 다시 오르는 동안에는 인하를 서두르지 않겠습니다"',
      speechParagraphs: ['미국 경제는 고용이 여전히 견조하지만 소비자물가가 3.4%로 다시 올라가고 있습니다. 에너지 가격 상승이 일시적인지, 근원물가로 번지는지 확인할 때까지 정책금리를 내릴 이유가 없습니다.', '물가를 2%로 되돌리는 것이 고용을 장기적으로 지키는 길입니다. 필요하다면 추가 긴축도 배제하지 않겠습니다.'],
      govPolicies: [],
    },
  },
  JP: {
    code: 'JP', ko: '일본', cb: '일본은행', cbShort: 'BOJ', governor: '일본은행 총재', rateName: '정책금리', usdLevel: 152.3,
    domestic: {
      probs: { BASE: 55, HAWKISH: 35, DOVISH: 7, CRISIS: 3 }, step: 0.25, confidence: 0.61,
      headline: '임금 상승과 엔화 약세로 물가가 목표를 웃돌아 점진적 인상 기대가 이어집니다.',
      scenarioText: {
        BASE: S('동결 후 관망', '춘투 임금 결과를 확인할 때까지 0.75%를 유지합니다.', ['근원 CPI 2%대 중반', '엔/달러 150엔 안팎', '임금 상승률 3% 안팎']),
        HAWKISH: S('추가 인상', '엔화 약세가 수입물가를 다시 밀어 올려 3개월 안에 0.25%p 올립니다.', ['엔/달러 160엔 돌파', '서비스 물가 3% 이상', '춘투 5% 이상']),
        DOVISH: S('인상 중단·완화', '세계 경기 둔화로 수출이 꺾이면 인상을 멈추고 완화로 돌아섭니다.', ['수출 3개월 연속 감소', '근원 CPI 2% 하회', '주가 급락']),
        CRISIS: S('위기 대응', '엔캐리 청산 등 금융 불안 시 국채 매입을 늘리고 금리를 되돌립니다.', ['엔화 급등', '닛케이 10% 이상 급락', '국채 금리 급변']),
      },
      index: { name: '닛케이 225', current: '39,800 (예시)', beta: 1.1 },
      household: [
        { name: '가계부채 증가율 YoY', value: '+2.4%', note: '주택담보대출 중심', level: 'stable' },
        { name: '주택가격 YoY (도쿄 신축 맨션)', value: '+7.8%', note: '도쿄권 급등', level: 'watch' },
        { name: '신규 주담대 변동금리 비중', value: '76%', note: '저금리 장기화로 변동 쏠림', level: 'warning' },
        { name: '실질임금 YoY', value: '−0.6%', note: '물가가 임금보다 빠름', level: 'watch' },
      ],
      loan: { principal: 40_000_000, income: 6_500_000, variableRate: 0.9, fixedRate: 1.9, deposit: 3_000_000, years: 35 },
      diagnosis: { regime: '디플레이션 탈출 후 정상화', headline: '임금과 물가가 함께 오르는 구간에 들어섰지만, 실질임금이 마이너스라 소비 회복이 더딥니다.' },
      causes: [
        { title: '엔화 약세로 수입물가 상승', scope: '국내', level: 'warning', mechanism: '미일 금리차로 엔화가 약해져 에너지·식료품 가격이 올랐습니다.', evidence: ['엔/달러 152엔(예시)', 'CPI 2.6%'] },
        { title: '실질임금 감소로 소비 정체', scope: '국내', level: 'watch', mechanism: '명목임금은 오르지만 물가가 더 빨라 가계 구매력이 줄었습니다.', evidence: ['실질임금 −0.6%', '성장률 0.8%'] },
        { title: '변동금리 주담대 쏠림', scope: '국내', level: 'watch', mechanism: '대출의 70% 이상이 변동금리라 인상이 이어지면 가계 부담이 빠르게 커집니다.', evidence: ['변동금리 비중 76%'] },
      ],
      critiques: [
        { title: '정상화 속도가 지나치게 느리다', body: '물가가 목표를 3년 넘게 웃돌았는데 실질금리는 여전히 마이너스입니다. 엔화 약세를 스스로 키우고 있습니다.' },
        { title: '재정이 금리 상승에 취약하다', body: '국가부채가 GDP의 250% 수준이라 금리가 오를수록 이자 부담이 커져 통화정책의 손발을 묶습니다.' },
      ],
      speech: { title: '"임금과 물가의 선순환을 확인하며 금리를 단계적으로 정상화하겠습니다"', paragraphs: ['일본 경제는 임금과 물가가 함께 오르는 새로운 단계에 들어섰습니다. 다만 실질임금이 아직 마이너스라 소비가 충분히 강하지 않습니다.', '엔화 약세가 물가를 과도하게 밀어 올리지 않도록 유의하면서, 임금 상승이 확인되는 대로 금리를 조금씩 올리겠습니다. 정부는 가계의 변동금리 대출 부담에 대비한 지원책을 함께 준비해 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '통화', owner: '일본은행 정책위원회', action: '분기마다 임금·서비스 물가를 확인해 0.25%p씩 정상화하는 경로를 미리 알린다.', effect: '엔화 약세 기대를 꺾고 수입물가를 안정시킨다.', tradeoff: '변동금리 차주의 이자 부담이 늘어난다.', kpi: '실질금리 −1% 이상으로 회복', horizon: '6~12개월' },
        { priority: 2, area: '재정·고용', owner: '정부', action: '중소기업 임금 인상 세제 지원을 늘려 실질임금을 플러스로 돌린다.', effect: '소비가 살아나 성장률이 내수에서 오른다.', tradeoff: '세수가 준다.', kpi: '실질임금 YoY 플러스', horizon: '6~12개월' },
        { priority: 3, area: '거시건전성', owner: '금융청', action: '신규 주담대의 금리 상승 스트레스 심사를 도입한다.', effect: '변동금리 쏠림 위험을 줄인다.', tradeoff: '대출 한도가 줄어든다.', kpi: '변동금리 비중 70% 이하', horizon: '3개월' },
      ],
      triggers: [
        { condition: '춘투 5% 이상 + 엔/달러 155엔 이상', response: '추가 인상을 권고합니다.', scenario: 'HAWKISH' },
        { condition: '수출 3개월 감소 + 근원 CPI 2% 하회', response: '인상을 멈추고 관망합니다.', scenario: 'DOVISH' },
        { condition: '닛케이 10% 급락 + 엔화 급등', response: '국채 매입 확대로 시장을 안정시킵니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '고용', current: '최저임금 대폭 인상과 임금 인상 세제 혜택', verdict: 'effective', assessment: '임금 상승 흐름을 만들었지만 중소기업 확산은 더딥니다.', improvement: '중소기업 대상 혜택을 늘리고 가격 전가를 돕습니다.', targetIndicator: '실질임금 YoY', pathway: '실질임금이 오르면 소비가 살아나 성장이 내수로 옮겨 갑니다.' },
        { area: '재정·경기 대응', current: '에너지 보조금과 정액 감세', verdict: 'needs-fix', assessment: '단기 부담은 줄였지만 물가 신호를 왜곡하고 재정을 악화시킵니다.', improvement: '보조금을 저소득층 지원으로 좁힙니다.', targetIndicator: '재정수지 · 근원 CPI', pathway: '재정이 안정되면 금리 정상화 여력이 커집니다.' },
      ],
      credit: { name: '가계대출 증가율 YoY', value: '+2.4%' },
    },
    reference: {
      cause: { title: '일본 금리 정상화와 엔캐리 청산 위험', scope: '대외', level: 'watch', mechanism: '일본이 금리를 올리면 저금리 엔화를 빌려 투자한 자금이 되돌아가며 다른 나라 자산시장이 흔들릴 수 있습니다.', evidence: ['일본 정책금리 0.75%', '엔/달러 152엔(예시)'] },
      chain: { title: '일본 금리 → 엔캐리 청산', steps: [{ label: '일본은행 인상', detail: '+0.25%p', move: 'up' }, { label: '엔화', detail: '강세', move: 'up' }, { label: '엔캐리 자금', detail: '회수', move: 'down' }], effect: '위험자산에서 자금이 빠지고 변동성이 커지는 경로입니다.' },
      implication: '엔화 강세 전환과 엔캐리 자금 회수가 갑자기 올 수 있다',
      speechTitle: '"임금과 물가의 선순환을 확인하며 금리를 단계적으로 정상화하겠습니다"',
      speechParagraphs: ['일본 경제는 임금과 물가가 함께 오르는 단계에 들어섰습니다. 실질금리가 여전히 마이너스이므로 완화의 정도를 줄여 나가겠습니다.', '정상화는 시장과 충분히 소통하며 천천히 진행하겠습니다. 다만 엔화가 과도하게 약해지면 속도를 높일 수 있습니다.'],
      govPolicies: [
        { area: '통화·외환', current: '엔화 급변 시 외환 개입', verdict: 'needs-fix', assessment: '단기 변동은 줄였지만 금리차가 그대로라 효과가 짧았습니다.', improvement: '금리 정상화와 병행해 개입 의존도를 낮춥니다.', targetIndicator: '엔/달러 변동성', pathway: '엔화가 안정되면 주변국 통화 변동성도 줄어듭니다.' },
      ],
    },
  },
  CN: {
    code: 'CN', ko: '중국', cb: '인민은행', cbShort: 'PBoC', governor: '인민은행 총재', rateName: '7일 역레포 금리', usdLevel: 7.28,
    domestic: {
      probs: { BASE: 45, HAWKISH: 3, DOVISH: 46, CRISIS: 6 }, step: 0.1, confidence: 0.57,
      headline: '부동산 침체와 저물가로 디플레이션 압력이 이어져 추가 인하 가능성이 큽니다.',
      scenarioText: {
        BASE: S('동결·선별 지원', '금리는 유지하고 지급준비율·정책대출로 선별 지원합니다.', ['CPI 0%대 유지', '위안화 7.3 안팎', '부동산 판매 하락 둔화']),
        HAWKISH: S('긴축 전환', '위안화가 급락하면 방어를 위해 시장금리를 끌어올립니다.', ['위안/달러 7.5 돌파', '자본 유출 확대']),
        DOVISH: S('추가 완화', '디플레이션이 굳어지면 3개월 안에 0.1%p 내리고 한 차례 더 내립니다.', ['CPI 마이너스 전환', 'PPI 하락 지속', '부동산 판매 감소 확대']),
        CRISIS: S('위기 대응', '대형 부동산 개발사 부도가 번지면 대규모 유동성을 공급합니다.', ['개발사 디폴트 확산', '지방정부 채무 불안', '은행 간 금리 급등']),
      },
      index: { name: 'CSI 300', current: '3,920 (예시)', beta: 0.9 },
      household: [
        { name: '가계부채 증가율 YoY', value: '+3.6%', note: '역대 최저 수준으로 둔화', level: 'watch' },
        { name: '신규주택가격 YoY (70대 도시)', value: '−5.1%', note: '하락 지속', level: 'warning' },
        { name: '주담대 조기상환 증가', value: '확대', note: '가계가 빚을 갚고 소비를 줄임', level: 'watch' },
        { name: '청년 실업률 (16~24세)', value: '16.9%', note: '고용 불안이 소비를 누름', level: 'warning' },
      ],
      loan: { principal: 1_500_000, income: 220_000, variableRate: 3.1, fixedRate: 3.3, deposit: 200_000, years: 30 },
      diagnosis: { regime: '디플레이션 압력 속 부채 축소', headline: '수출은 버티지만 부동산과 소비가 동시에 약하고, 가계·기업이 빚을 줄이며 돈을 쓰지 않는 구간입니다.' },
      causes: [
        { title: '부동산 침체 장기화', scope: '국내', level: 'warning', mechanism: '가계 자산의 대부분인 주택 가격이 내려 소비 심리가 크게 위축됐습니다.', evidence: ['신규주택가격 −5.1%', '부동산 투자 감소(예시)'] },
        { title: '저물가 고착 우려', scope: '국내', level: 'warning', mechanism: '수요 부족과 공급 과잉이 겹쳐 물가가 0%대에 머뭅니다. 실질금리가 높아져 부채 부담이 커집니다.', evidence: ['CPI 0.2%', 'PPI 마이너스(예시)'] },
        { title: '청년 고용 불안', scope: '국내', level: 'watch', mechanism: '청년 실업률이 높아 소비와 결혼·주택 수요가 함께 줄고 있습니다.', evidence: ['청년 실업률 16.9%'] },
      ],
      critiques: [
        { title: '공급 지원에 치우친 부양책', body: '인프라·제조 투자 위주의 부양은 공급 과잉을 키워 물가를 더 누릅니다. 가계 소득 지원이 부족합니다.' },
        { title: '금리 인하 폭이 너무 작다', body: '0.1%p씩의 인하는 실질금리 하락 효과가 작아 신용 수요를 되살리지 못합니다.' },
      ],
      speech: { title: '"내수를 살리기 위해 완화적 기조를 이어 가겠습니다"', paragraphs: ['중국 경제는 수출이 버티고 있지만 부동산과 소비가 약해 물가가 매우 낮습니다. 실질금리가 높아지지 않도록 완화적 기조를 유지하겠습니다.', '금리와 지급준비율을 적절히 낮추고, 부동산 시장 안정을 위한 정책 금융을 늘리겠습니다. 재정은 가계 소득과 소비를 직접 지원하는 데 더 힘을 써 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '재정·고용', owner: '국무원 · 재정부', action: '가계 소비 쿠폰·사회보장 확대 등 소득 지원으로 부양의 중심을 옮긴다.', effect: '수요가 살아나 물가가 플러스로 돌아선다.', tradeoff: '재정적자가 늘어난다.', kpi: 'CPI 1% 이상', horizon: '6~12개월' },
        { priority: 2, area: '통화', owner: '인민은행', action: '정책금리를 한 번에 0.2%p 이상 내리고 지급준비율도 낮춘다.', effect: '실질금리를 낮춰 신용 수요를 되살린다.', tradeoff: '위안화 약세 압력이 커진다.', kpi: '사회융자총량 증가율 반등', horizon: '3개월' },
        { priority: 3, area: '거시건전성', owner: '주택건설부 · 금융당국', action: '미분양 주택을 정부가 매입해 임대주택으로 전환한다.', effect: '주택 재고를 줄여 가격 하락을 멈춘다.', tradeoff: '지방정부 부채가 늘 수 있다.', kpi: '신규주택가격 하락폭 축소', horizon: '6~12개월' },
      ],
      triggers: [
        { condition: 'CPI 마이너스 2개월 + PPI 하락 지속', response: '0.2%p 이상 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: '위안/달러 7.5 돌파 + 자본 유출 확대', response: '인하를 멈추고 통화 방어를 우선합니다.', scenario: 'HAWKISH' },
        { condition: '대형 개발사 디폴트 확산', response: '대규모 유동성 공급과 정책 금융으로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '부동산·가계부채', current: '주택 구매 제한 완화와 계약금 비율 인하', verdict: 'needs-fix', assessment: '거래 감소는 다소 멈췄지만 가격 하락 기대를 바꾸지 못했습니다.', improvement: '미분양 매입·임대 전환으로 재고를 직접 줄입니다.', targetIndicator: '신규주택가격 YoY', pathway: '집값이 안정되면 가계 자산이 회복되고 소비가 살아납니다.' },
        { area: '산업·수출', current: '첨단 제조업 투자 확대', verdict: 'backfire', assessment: '공급 과잉과 수출 가격 하락으로 무역 마찰과 디플레이션을 키웁니다.', improvement: '투자 지원 일부를 가계 소득·서비스업 지원으로 옮깁니다.', targetIndicator: 'PPI · 서비스업 생산', pathway: '공급 과잉이 줄면 기업 이익과 임금이 회복됩니다.' },
      ],
      credit: { name: '사회융자총량 증가율 YoY', value: '+8.1%' },
    },
    reference: {
      cause: { title: '중국 경기 둔화와 위안화 약세', scope: '대외', level: 'watch', mechanism: '중국 수요가 약해지면 대중 수출과 원자재 가격이 함께 내려가고, 위안화 약세가 주변국 통화를 끌어내립니다.', evidence: ['중국 CPI 0.2%', '중국 성장률 4.6%', '위안/달러 7.28(예시)'] },
      chain: { title: '중국 경기 → 수출·통화', steps: [{ label: '중국 소비·부동산', detail: '부진', move: 'down' }, { label: '대중 수출', detail: '감소', move: 'down' }, { label: '위안화', detail: '약세', move: 'down' }], effect: '대중 수출 감소와 주변국 통화 동반 약세로 성장률을 낮추는 경로입니다.' },
      implication: '중국 수요 회복이 늦어지고 위안화 약세가 이어진다',
      speechTitle: '"내수를 살리기 위해 완화적 기조를 이어 가겠습니다"',
      speechParagraphs: ['중국은 물가가 매우 낮아 실질금리가 높아지지 않도록 완화적 기조를 유지하겠습니다.', '위안화는 합리적 균형 수준에서 안정적으로 관리하겠습니다. 다만 수요 부진이 길어지면 추가 완화 여지가 있습니다.'],
      govPolicies: [
        { area: '산업·수출', current: '첨단 제조업 투자 확대와 수출 드라이브', verdict: 'backfire', assessment: '세계 시장에 저가 공급을 늘려 다른 나라 제조업과 물가에 영향을 줍니다.', improvement: '내수 중심 부양으로 전환합니다.', targetIndicator: '중국 PPI · 수출 단가', pathway: '중국 수요가 살아나면 주변국 수출이 회복됩니다.' },
      ],
    },
  },
  EU: {
    code: 'EU', ko: '유로존', cb: 'ECB', cbShort: 'ECB', governor: 'ECB 총재', rateName: '예금금리', usdLevel: 0.93,
    domestic: {
      probs: { BASE: 60, HAWKISH: 5, DOVISH: 30, CRISIS: 5 }, step: 0.25, confidence: 0.64,
      headline: '물가는 목표 2%에 도달했지만 제조업 부진으로 성장이 약해 추가 인하 여지가 남아 있습니다.',
      scenarioText: {
        BASE: S('동결 유지', '물가가 2% 근처에서 안정돼 12개월간 2.00%를 유지합니다.', ['HICP 2% 안팎', '임금 상승률 둔화', 'PMI 50 근처']),
        HAWKISH: S('인상 재개', '에너지 가격이 다시 급등하면 물가 방어를 위해 올립니다.', ['가스 가격 급등', '근원 HICP 2.8% 이상']),
        DOVISH: S('추가 인하', '독일 제조업 침체가 깊어지면 3개월 안에 0.25%p 내립니다.', ['독일 PMI 45 이하', '실업률 상승', 'HICP 1.5% 하회']),
        CRISIS: S('위기 대응', '남유럽 국채 금리가 급등하면 긴급 매입과 인하로 대응합니다.', ['이탈리아-독일 스프레드 급등', '은행 주가 급락']),
      },
      index: { name: 'Euro Stoxx 50', current: '5,280 (예시)', beta: 0.9 },
      household: [
        { name: '가계대출 증가율 YoY', value: '+0.9%', note: '고금리로 대출 수요 위축', level: 'stable' },
        { name: '주택가격 YoY', value: '+2.1%', note: '하락 후 반등', level: 'stable' },
        { name: '신규 주담대 변동금리 비중', value: '18%', note: '스페인·이탈리아는 높음', level: 'watch' },
        { name: '가계 저축률', value: '15.4%', note: '불확실성으로 소비 대신 저축', level: 'watch' },
      ],
      loan: { principal: 300_000, income: 60_000, variableRate: 3.4, fixedRate: 3.3, deposit: 20_000, years: 25 },
      diagnosis: { regime: '물가 안정 속 성장 정체', headline: '물가는 잡았지만 제조업과 투자가 약하고, 가계가 저축을 늘리며 소비를 미루고 있습니다.' },
      causes: [
        { title: '독일 제조업 경쟁력 약화', scope: '국내', level: 'warning', mechanism: '에너지 비용 상승과 중국 경쟁으로 자동차·화학 산업이 위축됐습니다.', evidence: ['성장률 0.9%', '독일 PMI 40대(예시)'] },
        { title: '높은 저축률로 소비 부진', scope: '국내', level: 'watch', mechanism: '불확실성이 커 가계가 소득을 쓰지 않고 저축합니다.', evidence: ['가계 저축률 15.4%'] },
        { title: '회원국 재정 여력 차이', scope: '국내', level: 'watch', mechanism: '부채가 많은 나라는 경기 대응 재정을 쓰기 어려워 회복 속도가 갈립니다.', evidence: ['국가별 재정적자 차이(예시)'] },
      ],
      critiques: [
        { title: '재정 공조가 부족하다', body: '통화정책은 한 곳에서 정하지만 재정은 회원국마다 달라 경기 대응이 느리고 불균형합니다.' },
        { title: '투자 부족을 방치했다', body: '에너지 전환·디지털 투자가 미국·중국보다 늦어 잠재성장률이 낮아지고 있습니다.' },
      ],
      speech: { title: '"물가 목표는 달성했고, 이제 성장을 지키는 데 유의하겠습니다"', paragraphs: ['유로존 물가는 목표 수준인 2%에 도달했습니다. 하지만 제조업과 투자가 약해 성장 위험이 커졌습니다.', '데이터에 따라 회의마다 판단하겠으며, 성장이 더 약해지면 추가 인하를 주저하지 않겠습니다. 회원국 정부는 생산성을 높이는 공동 투자에 힘을 모아 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '재정·고용', owner: 'EU 집행위 · 회원국', action: '에너지 전환·방위·디지털 공동 투자 기금을 확대한다.', effect: '수요와 잠재성장률을 함께 높인다.', tradeoff: '공동 부채 논쟁이 커진다.', kpi: '설비투자 증가율 플러스', horizon: '1년 이상' },
        { priority: 2, area: '통화', owner: 'ECB 정책위원회', action: '성장 지표가 더 약해지면 0.25%p 추가 인하로 대응한다.', effect: '대출 수요와 투자를 받친다.', tradeoff: '유로화 약세로 수입물가가 오를 수 있다.', kpi: 'PMI 50 이상 회복', horizon: '3개월' },
        { priority: 3, area: '구조개혁', owner: '회원국', action: '에너지 가격 안정을 위한 공동 구매와 전력망 통합을 서두른다.', effect: '제조업 비용 부담을 낮춘다.', tradeoff: '초기 투자 비용이 크다.', kpi: '산업용 전력 가격', horizon: '1년 이상' },
      ],
      triggers: [
        { condition: '독일 PMI 45 이하 + HICP 1.8% 하회', response: '25bp 추가 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: '가스 가격 급등 + 근원 HICP 2.8% 이상', response: '인상 재개를 열어 둡니다.', scenario: 'HAWKISH' },
        { condition: '남유럽 국채 스프레드 급등', response: '국채 매입 프로그램으로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '재정·경기 대응', current: '재정준칙 복원과 적자 감축', verdict: 'needs-fix', assessment: '재정 건전성은 높이지만 성장이 약한 시기에 긴축이 겹칩니다.', improvement: '투자 지출은 준칙에서 예외로 둡니다.', targetIndicator: '설비투자 · 성장률', pathway: '투자가 늘면 생산성과 고용이 함께 오릅니다.' },
        { area: '산업·수출', current: '전기차 보조금과 중국산 관세', verdict: 'needs-fix', assessment: '역내 산업을 보호하지만 가격을 올리고 보복 위험이 있습니다.', improvement: '보조금을 배터리 공급망 투자에 집중합니다.', targetIndicator: '제조업 PMI', pathway: '제조업이 살아나면 독일 경기가 회복됩니다.' },
      ],
      credit: { name: '가계대출 증가율 YoY', value: '+0.9%' },
    },
    reference: {
      cause: { title: '유로존 성장 정체로 수출 수요 감소', scope: '대외', level: 'watch', mechanism: '유로존 제조업이 약해지면 유럽향 수출과 관련 산업이 둔화합니다. ECB 인하는 유로화 약세로 이어질 수 있습니다.', evidence: ['유로존 성장률 0.9%', 'ECB 예금금리 2.00%'] },
      chain: { title: '유로존 경기 → 수출', steps: [{ label: '독일 제조업', detail: '부진', move: 'down' }, { label: 'ECB 인하 기대', detail: '30%', move: 'up' }, { label: '유로화', detail: '약세', move: 'down' }], effect: '유럽향 수출이 줄고 통화 변화로 가격 경쟁력이 바뀌는 경로입니다.' },
      implication: '유럽 수요가 약하고 ECB가 추가로 완화할 수 있다',
      speechTitle: '"물가 목표는 달성했고, 이제 성장을 지키는 데 유의하겠습니다"',
      speechParagraphs: ['유로존 물가는 2% 목표에 도달했고, 이제 성장 하방 위험에 더 유의하겠습니다.', '회의마다 데이터를 보고 판단하겠습니다. 성장이 더 약해지면 추가 인하를 주저하지 않겠습니다.'],
      govPolicies: [
        { area: '통상', current: '탄소국경조정제도(CBAM) 시행', verdict: 'needs-fix', assessment: '탄소 감축 목표에는 맞지만 수출 기업의 비용과 행정 부담을 키웁니다.', improvement: '역외 기업의 측정·보고 절차를 단순화합니다.', targetIndicator: '역외 수출 비용', pathway: '부담이 줄면 유럽향 수출이 안정됩니다.' },
      ],
    },
  },
  TR: {
    code: 'TR', ko: '튀르키예', cb: '튀르키예 중앙은행', cbShort: 'CBRT', governor: '튀르키예 중앙은행 총재', rateName: '1주 레포 금리', usdLevel: 41.2,
    domestic: {
      probs: { BASE: 40, HAWKISH: 15, DOVISH: 38, CRISIS: 7 }, step: 2.5, crisisUp: true, confidence: 0.52,
      headline: '물가가 30%대로 내려오며 인하가 시작됐지만, 리라 약세가 다시 커지면 긴축으로 돌아설 수 있습니다.',
      scenarioText: {
        BASE: S('동결·관망', '물가 둔화 속도를 확인하며 39.5%를 유지합니다.', ['월간 CPI 2%대', '리라/달러 완만한 약세', '외환보유액 증가']),
        HAWKISH: S('재긴축', '리라가 급락하면 3개월 안에 2.5%p 올려 방어합니다.', ['리라 1개월 −5% 이상', '월간 CPI 3% 이상']),
        DOVISH: S('완화 지속', '물가가 예상보다 빠르게 내려와 2.5%p씩 두 차례 내립니다.', ['연간 CPI 30% 하회', '외환보유액 증가', '경상수지 개선']),
        CRISIS: S('통화 위기 대응', '정치·대외 충격으로 리라가 폭락하면 긴급 인상과 외환 개입에 나섭니다.', ['리라 1주 −10%', 'CDS 급등', '외국인 채권 자금 이탈']),
      },
      index: { name: 'BIST 100', current: '10,450 (예시)', beta: 1.4 },
      household: [
        { name: '소비자대출 증가율 YoY', value: '+38%', note: '물가보다 약간 빠름', level: 'watch' },
        { name: '주택가격 YoY (명목)', value: '+31%', note: '실질로는 하락', level: 'watch' },
        { name: '신용카드 할부 잔액 YoY', value: '+55%', note: '고물가 속 카드 의존 확대', level: 'warning' },
        { name: '외화예금 비중', value: '38%', note: '리라 불신으로 달러 선호', level: 'warning' },
      ],
      loan: { principal: 3_000_000, income: 900_000, variableRate: 42, fixedRate: 40, deposit: 300_000, years: 10 },
      diagnosis: { regime: '고물가 속 디스인플레이션 초기', headline: '고금리로 물가가 30%대까지 내려왔지만, 리라 신뢰가 약하고 가계는 카드 할부와 외화예금으로 버티고 있습니다.' },
      causes: [
        { title: '과거 저금리 정책이 남긴 고물가', scope: '국내', level: 'warning', mechanism: '물가가 높은데도 금리를 낮췄던 시기의 기대인플레이션이 아직 높게 남아 있습니다.', evidence: ['CPI 33.3%', '기대인플레이션 20%대(예시)'] },
        { title: '리라 신뢰 부족', scope: '국내', level: 'warning', mechanism: '가계와 기업이 리라 대신 달러·금을 보유해 통화정책 효과가 약해집니다.', evidence: ['외화예금 비중 38%', '리라/달러 1개월 −2.8%'] },
        { title: '카드 할부 의존 소비', scope: '국내', level: 'watch', mechanism: '물가가 오르기 전에 사려는 소비가 카드 할부로 몰려 가계 부채 위험이 커졌습니다.', evidence: ['카드 할부 잔액 +55%'] },
      ],
      critiques: [
        { title: '인하가 너무 이르다', body: '물가가 30%를 넘는 상황에서의 인하는 실질금리 여유를 빠르게 줄여 리라 약세를 부를 수 있습니다.' },
        { title: '재정과 임금 정책이 엇박자다', body: '최저임금 대폭 인상과 재정 지출이 물가 둔화를 늦추고 있습니다.' },
      ],
      speech: { title: '"물가가 확실히 내려올 때까지 긴축 기조를 흔들지 않겠습니다"', paragraphs: ['튀르키예의 물가는 고점에서 크게 내려왔지만 여전히 30%를 넘습니다. 지금 가장 중요한 것은 리라에 대한 신뢰를 되찾는 것입니다.', '실질금리를 플러스로 유지하면서 아주 신중하게만 인하하겠습니다. 리라가 급격히 약해지면 주저 없이 다시 긴축하겠습니다. 정부는 임금과 재정 지출을 물가 목표에 맞춰 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '통화', owner: '튀르키예 중앙은행', action: '실질금리를 5%p 이상 플러스로 유지하는 범위에서만 인하한다.', effect: '리라 신뢰를 지켜 기대인플레이션을 낮춘다.', tradeoff: '성장이 둔화하고 기업 금융 비용이 높다.', kpi: '연간 CPI 25% 이하', horizon: '6~12개월' },
        { priority: 2, area: '재정·고용', owner: '재무부', action: '최저임금 인상률을 물가 목표에 맞추고 재정 지출 증가를 억제한다.', effect: '임금-물가 악순환을 끊는다.', tradeoff: '실질소득 회복이 늦어진다.', kpi: '재정적자 GDP 대비 3% 이하', horizon: '6~12개월' },
        { priority: 3, area: '거시건전성', owner: '은행규제감독청', action: '카드 할부 한도와 소비자대출 증가율 상한을 둔다.', effect: '가계 부채 위험을 억제한다.', tradeoff: '소비가 단기적으로 줄어든다.', kpi: '카드 할부 잔액 증가율 물가 이하', horizon: '3개월' },
      ],
      triggers: [
        { condition: '연간 CPI 30% 하회 + 외환보유액 증가', response: '2.5%p 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: '리라 1개월 −5% 이상 + 월간 CPI 3% 이상', response: '인하를 멈추고 재긴축을 권고합니다.', scenario: 'HAWKISH' },
        { condition: '리라 1주 −10% + CDS 급등', response: '긴급 인상과 외환 개입으로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '고용', current: '최저임금 연 2회 대폭 인상', verdict: 'backfire', assessment: '실질소득을 지키려는 의도지만 물가 기대를 키워 디스인플레이션을 늦춥니다.', improvement: '인상률을 물가 목표와 생산성에 연동합니다.', targetIndicator: '서비스 물가 · 기대인플레이션', pathway: '물가가 빨리 내려오면 금리 인하 여지가 커지고 투자가 회복됩니다.' },
        { area: '부동산·가계부채', current: '리라 예금 보호 제도(KKM) 축소', verdict: 'effective', assessment: '재정 부담을 줄이고 리라 예금을 정상화하고 있습니다.', improvement: '축소 속도를 유지하면서 리라 예금 금리를 경쟁력 있게 둡니다.', targetIndicator: '외화예금 비중', pathway: '리라 신뢰가 회복되면 통화정책 효과가 커집니다.' },
      ],
      credit: { name: '소비자대출 증가율 YoY', value: '+38%' },
    },
    reference: null,
  },
  BR: {
    code: 'BR', ko: '브라질', cb: '브라질 중앙은행', cbShort: 'BCB', governor: '브라질 중앙은행 총재', rateName: 'Selic 금리', usdLevel: 5.42,
    domestic: {
      probs: { BASE: 50, HAWKISH: 10, DOVISH: 37, CRISIS: 3 }, step: 0.5, confidence: 0.58,
      headline: '높은 실질금리로 물가는 둔화 중이지만, 재정 우려로 인하 시점이 늦어지고 있습니다.',
      scenarioText: {
        BASE: S('동결 장기화', '물가 기대가 목표로 수렴할 때까지 15%를 유지합니다.', ['IPCA 5% 안팎', '재정 목표 준수', '헤알화 안정']),
        HAWKISH: S('추가 인상', '재정 신뢰가 흔들려 헤알화가 급락하면 0.5%p 올립니다.', ['헤알/달러 6 돌파', '기대인플레이션 상승']),
        DOVISH: S('인하 시작', '물가 기대가 내려오면 3개월 안에 0.5%p씩 인하를 시작합니다.', ['IPCA 4.5% 하회', '재정 목표 신뢰 회복']),
        CRISIS: S('위기 대응', '대외 충격 시 외환 스와프와 유동성 공급으로 대응합니다.', ['신흥국 자금 대규모 유출', '원자재 가격 급락']),
      },
      index: { name: 'Ibovespa', current: '128,500 (예시)', beta: 1.2 },
      household: [
        { name: '가계대출 증가율 YoY', value: '+10.2%', note: '고금리에도 신용 수요 지속', level: 'watch' },
        { name: '가계 부채상환비율 (소득 대비)', value: '27%', note: '고금리로 이자 부담 큼', level: 'warning' },
        { name: '신용카드 리볼빙 금리', value: '연 400%대', note: '세계 최고 수준', level: 'warning' },
        { name: '주택가격 YoY', value: '+6.0%', note: '물가와 비슷', level: 'stable' },
      ],
      loan: { principal: 500_000, income: 150_000, variableRate: 12.5, fixedRate: 12.0, deposit: 50_000, years: 30 },
      diagnosis: { regime: '고금리 속 재정 불신', headline: '고용은 좋지만 물가 기대가 목표보다 높고, 재정 신뢰 부족이 금리를 높게 묶어 두고 있습니다.' },
      causes: [
        { title: '재정 목표에 대한 시장 불신', scope: '국내', level: 'warning', mechanism: '정부 지출 확대로 재정 목표 달성이 의심받으며 장기금리와 물가 기대가 높게 유지됩니다.', evidence: ['기대인플레이션 목표 상회(예시)', '장기국채 금리 13%대(예시)'] },
        { title: '가계 이자 부담 과중', scope: '국내', level: 'warning', mechanism: '소득의 4분의 1 이상이 빚 상환에 쓰여 소비 여력이 줄었습니다.', evidence: ['부채상환비율 27%'] },
        { title: '원자재 가격 의존 성장', scope: '국내', level: 'watch', mechanism: '농산물·철광석 수출이 성장을 받쳐, 원자재 가격 하락에 취약합니다.', evidence: ['성장률 2.2%'] },
      ],
      critiques: [
        { title: '재정이 통화정책을 방해한다', body: '지출 확대가 이어지는 한 중앙은행은 물가 기대를 잡기 위해 금리를 높게 둘 수밖에 없습니다.' },
        { title: '신용 시장 구조가 비효율적이다', body: '은행 집중도가 높아 기준금리보다 훨씬 높은 대출 금리가 가계를 압박합니다.' },
      ],
      speech: { title: '"재정과 통화가 함께 가야 금리를 내릴 수 있습니다"', paragraphs: ['브라질의 물가는 둔화하고 있지만 기대인플레이션이 아직 목표보다 높습니다. 그 핵심 원인은 재정에 대한 신뢰 부족입니다.', '물가 기대가 목표로 돌아오는 것을 확인할 때까지 금리를 유지하겠습니다. 정부가 재정 목표를 지키면 인하는 더 빨리, 더 크게 할 수 있습니다.'] },
      prescriptions: [
        { priority: 1, area: '재정·고용', owner: '재무부 · 의회', action: '지출 상한 규칙을 지키고 의무 지출 증가를 억제한다.', effect: '물가 기대와 장기금리를 낮춘다.', tradeoff: '사회 지출 확대가 어렵다.', kpi: '기초재정수지 0% 이상', horizon: '6~12개월' },
        { priority: 2, area: '통화', owner: '브라질 중앙은행', action: '기대인플레이션이 목표에 가까워지면 0.5%p씩 단계적으로 인하한다.', effect: '가계 이자 부담을 낮춘다.', tradeoff: '너무 빠르면 헤알화가 약해진다.', kpi: '기대인플레이션 3.5% 이하', horizon: '3개월' },
        { priority: 3, area: '구조개혁', owner: '금융당국', action: '즉시결제(PIX) 기반 신용 경쟁을 넓혀 대출 금리를 낮춘다.', effect: '기준금리와 대출 금리의 격차를 줄인다.', tradeoff: '은행 수익성이 낮아진다.', kpi: '카드 리볼빙 금리 하락', horizon: '1년 이상' },
      ],
      triggers: [
        { condition: 'IPCA 4.5% 하회 + 재정 목표 신뢰 회복', response: '0.5%p 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: '헤알/달러 6 돌파 + 기대인플레이션 상승', response: '추가 인상을 권고합니다.', scenario: 'HAWKISH' },
        { condition: '신흥국 자금 대규모 유출', response: '외환 스와프와 유동성 공급으로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '재정·경기 대응', current: '사회보장 지출 확대(보우사 파밀리아 등)', verdict: 'needs-fix', assessment: '빈곤 완화에는 효과적이지만 재원 대책이 부족해 재정 불신을 키웠습니다.', improvement: '지원 대상을 정밀화하고 다른 지출을 줄여 재원을 맞춥니다.', targetIndicator: '기초재정수지 · 기대인플레이션', pathway: '재정 신뢰가 회복되면 금리를 내릴 수 있어 투자가 늘어납니다.' },
        { area: '구조개혁', current: '소비세 통합 세제 개혁', verdict: 'effective', assessment: '복잡한 세제를 단순화해 장기적으로 생산성을 높일 개혁입니다.', improvement: '시행 일정을 지키고 지방 간 이해를 조정합니다.', targetIndicator: '설비투자 · 생산성', pathway: '세제가 단순해지면 기업 투자가 늘고 잠재성장률이 오릅니다.' },
      ],
      credit: { name: '가계대출 증가율 YoY', value: '+10.2%' },
    },
    reference: null,
  },
  ID: {
    code: 'ID', ko: '인도네시아', cb: '인도네시아 중앙은행', cbShort: 'BI', governor: '인도네시아 중앙은행 총재', rateName: 'BI 기준금리', usdLevel: 16400,
    domestic: {
      probs: { BASE: 48, HAWKISH: 12, DOVISH: 33, CRISIS: 7 }, step: 0.25, crisisUp: true, confidence: 0.6,
      headline: '물가는 목표 범위 안에서 안정적이지만, 루피아 약세와 재정 우려가 추가 인하 속도를 늦추고 있습니다.',
      scenarioText: {
        BASE: S('동결·관망', '루피아 안정을 확인하며 4.75%를 유지합니다.', ['CPI 2%대 유지', '루피아/달러 16,000대 안정', '외국인 국채 자금 순유입']),
        HAWKISH: S('방어적 인상', '루피아가 급락하면 3개월 안에 0.25%p 올려 자본 유출을 막습니다.', ['루피아 1개월 −4% 이상', '미 국채 금리 급등', '외국인 국채 자금 순유출']),
        DOVISH: S('완화 지속', '루피아가 안정되면 성장 지원을 위해 0.25%p씩 두 차례 내립니다.', ['미 연준 인하', '루피아 강세 전환', '소비 둔화 지속']),
        CRISIS: S('통화 방어 대응', '재정 신뢰가 흔들려 루피아가 폭락하면 긴급 인상과 외환 개입에 나섭니다.', ['루피아 1주 −7%', '국채 10년 금리 급등', '국가 신용등급 전망 하향']),
      },
      index: { name: 'IDX 종합지수(IHSG)', current: '7,650 (예시)', beta: 1.2 },
      household: [
        { name: '가계대출 증가율 YoY', value: '+9.5%', note: '소득 증가율을 웃돔', level: 'watch' },
        { name: '온라인 소액대출(핀테크) 잔액 YoY', value: '+29%', note: '청년층 연체 증가', level: 'warning' },
        { name: '소비자신뢰지수', value: '117', note: '중산층 구매력 약화로 하락', level: 'watch' },
        { name: '주택담보대출(KPR) 증가율 YoY', value: '+8.1%', note: '보조금 주택 중심', level: 'stable' },
      ],
      loan: { principal: 800_000_000, income: 240_000_000, variableRate: 10.5, fixedRate: 9.5, deposit: 100_000_000, years: 15 },
      diagnosis: { regime: '저물가 속 통화 방어형 완화', headline: '물가는 낮지만 중산층 소비가 약해지고 있고, 루피아와 재정에 대한 신뢰가 금리 인하의 한계를 정하고 있습니다.' },
      causes: [
        { title: '루피아 약세와 자본 유출 위험', scope: '국내', level: 'warning', mechanism: '국채의 외국인 보유 비중이 높아, 대외 금리가 오르거나 재정 우려가 커지면 자금이 빠르게 빠져나갑니다.', evidence: ['루피아/달러 1개월 −1.2%', '외국인 국채 보유 비중 14%(예시)'] },
        { title: '중산층 구매력 약화', scope: '국내', level: 'watch', mechanism: '제조업 일자리가 줄고 비공식 고용이 늘어 중산층 소비 여력이 줄었습니다.', evidence: ['소비자신뢰지수 117', '비공식 고용 비중 59%(예시)'] },
        { title: '재정 지출 확대 우려', scope: '국내', level: 'watch', mechanism: '대규모 복지·급식 사업으로 재정적자가 법정 한도에 가까워져 국채 금리에 부담을 줍니다.', evidence: ['재정적자 GDP 대비 2.8%(예시)', '국채 10년 금리 6.6%(예시)'] },
      ],
      critiques: [
        { title: '성장 지원과 통화 안정이 충돌한다', body: '금리를 내리면 루피아가 약해지고, 지키려면 성장이 둔화합니다. 중앙은행이 두 목표 사이에서 신호를 흐리고 있습니다.' },
        { title: '중앙은행의 국채 매입이 독립성 우려를 키운다', body: '정부 사업 재원을 돕는 국채 매입이 이어지면 물가 안정 의지에 대한 신뢰가 약해질 수 있습니다.' },
      ],
      speech: { title: '"루피아 안정을 지키는 범위 안에서 성장을 돕겠습니다"', paragraphs: ['인도네시아의 물가는 목표 범위 안에 있습니다. 그러나 루피아의 안정 없이는 물가 안정도, 성장도 지킬 수 없습니다.', '환율이 안정적인 동안에는 신중하게 금리를 내려 성장을 돕겠습니다. 자본 유출 압력이 커지면 외환 개입과 금리로 단호하게 대응하겠습니다.', '정부는 재정적자 한도를 지켜 시장의 신뢰를 유지해 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '통화', owner: '인도네시아 중앙은행', action: '루피아 변동성이 낮은 구간에서만 0.25%p씩 인하한다.', effect: '자본 유출 없이 대출 금리를 낮춘다.', tradeoff: '인하 속도가 느려 경기 회복이 더디다.', kpi: '루피아/달러 1개월 변동 ±2% 이내', horizon: '3개월' },
        { priority: 2, area: '재정·고용', owner: '재무부', action: '재정적자를 GDP 대비 3% 이내로 유지하고 지출 우선순위를 조정한다.', effect: '국채 금리와 루피아 신뢰를 지킨다.', tradeoff: '복지 사업 확대 속도가 늦어진다.', kpi: '재정적자 GDP 대비 3% 이하', horizon: '6~12개월' },
        { priority: 3, area: '거시건전성', owner: '금융감독청(OJK)', action: '온라인 소액대출의 금리 상한과 대출 한도를 강화한다.', effect: '청년층 연체와 가계 부채 위험을 줄인다.', tradeoff: '저신용층의 자금 접근이 줄어든다.', kpi: '핀테크 대출 연체율 2.5% 이하', horizon: '3개월' },
      ],
      triggers: [
        { condition: '미 연준 인하 + 루피아 강세 전환', response: '0.25%p 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: '루피아 1개월 −4% 이상 + 외국인 국채 자금 순유출', response: '인하를 멈추고 방어적 인상을 권고합니다.', scenario: 'HAWKISH' },
        { condition: '루피아 1주 −7% + 국채 10년 금리 급등', response: '긴급 인상과 외환 개입으로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '재정·경기 대응', current: '무상 급식 프로그램(MBG) 전국 확대', verdict: 'needs-fix', assessment: '영양 개선 효과는 있지만 재원 규모가 커 재정적자 한도를 압박합니다.', improvement: '지원 대상을 단계적으로 넓히고 지방 조달 효율을 높입니다.', targetIndicator: '재정적자 · 국채 10년 금리', pathway: '재정 신뢰가 유지되면 루피아가 안정돼 금리 인하 여지가 생깁니다.' },
        { area: '구조개혁', current: '니켈 등 광물 원광 수출 금지와 국내 가공 의무화', verdict: 'effective', assessment: '제련·배터리 투자가 늘어 수출 부가가치가 커졌습니다.', improvement: '특정 광물 의존을 줄이고 제조업 일자리로 이어지게 합니다.', targetIndicator: '제조업 수출 · 경상수지', pathway: '경상수지가 개선되면 루피아 변동성이 줄어듭니다.' },
      ],
      credit: { name: '가계대출 증가율 YoY', value: '+9.5%' },
    },
    reference: null,
  },
  VN: {
    code: 'VN', ko: '베트남', cb: '베트남 국가은행', cbShort: 'SBV', governor: '베트남 국가은행 총재', rateName: '재할인(리파이낸싱) 금리', usdLevel: 26300,
    domestic: {
      probs: { BASE: 55, HAWKISH: 20, DOVISH: 18, CRISIS: 7 }, step: 0.5, crisisUp: true, confidence: 0.58,
      headline: '수출과 투자로 7%대 고성장이 이어지지만, 빠른 신용 팽창과 동화 약세가 물가와 금융안정 부담을 키우고 있습니다.',
      scenarioText: {
        BASE: S('동결·관망', '성장을 뒷받침하며 4.5%를 유지합니다.', ['CPI 3%대 유지', '동/달러 완만한 약세', '신용 증가율 목표 범위']),
        HAWKISH: S('긴축 전환', '동화 약세와 물가가 함께 커지면 3개월 안에 0.5%p 올립니다.', ['CPI 4.5% 상회', '동/달러 1개월 −3% 이상', '신용 증가율 20% 상회']),
        DOVISH: S('추가 완화', '대미 수출이 급감하면 성장 방어를 위해 0.5%p 내립니다.', ['대미 수출 급감', '제조업 PMI 50 하회', '미 연준 인하']),
        CRISIS: S('금융 불안 대응', '부동산·회사채 부실이 은행으로 번지면 유동성 공급과 환율 방어에 나섭니다.', ['부동산 개발사 회사채 연쇄 부도', '은행 예금 인출', '동/달러 1주 −5%']),
      },
      index: { name: 'VN지수', current: '1,480 (예시)', beta: 1.3 },
      household: [
        { name: '신용(대출) 증가율 YoY', value: '+18.5%', note: '명목 성장률을 크게 웃돔', level: 'warning' },
        { name: '주택가격 YoY (하노이·호찌민 아파트)', value: '+22%', note: '소득 대비 부담 급증', level: 'warning' },
        { name: '소비자금융 연체율', value: '4.1%', note: '저소득층 중심 상승', level: 'watch' },
        { name: '금 보유 선호(국내외 금값 차이)', value: '+9%', note: '동화 불신으로 금 수요 확대', level: 'watch' },
      ],
      loan: { principal: 2_000_000_000, income: 480_000_000, variableRate: 9.0, fixedRate: 8.0, deposit: 300_000_000, years: 20 },
      diagnosis: { regime: '고성장 속 신용 과열', headline: '성장은 강하지만 대출과 집값이 너무 빠르게 늘고 있고, 수출이 미국 관세에 크게 좌우되는 구조입니다.' },
      causes: [
        { title: '빠른 신용 팽창', scope: '국내', level: 'warning', mechanism: '성장 목표를 맞추려 신용 증가율 목표를 높게 잡아, 자금이 부동산과 주식으로 흘러들고 있습니다.', evidence: ['신용 증가율 +18.5%', '아파트 가격 +22%'] },
        { title: '동화 약세 압력', scope: '국내', level: 'watch', mechanism: '저금리와 달러 수요로 동화가 약해져 수입 물가가 오르고 외환보유액이 줄어듭니다.', evidence: ['동/달러 1개월 −0.8%', '외환보유액 수입 2.4개월분(예시)'] },
        { title: '대미 수출 의존', scope: '국내', level: 'watch', mechanism: '수출의 약 30%가 미국으로 가기 때문에 관세와 미국 소비에 성장이 크게 흔들립니다.', evidence: ['대미 수출 비중 30%(예시)', '수출 증가율 +14%(예시)'] },
      ],
      critiques: [
        { title: '성장 목표가 금융안정을 밀어내고 있다', body: '8% 성장 목표에 맞춰 신용을 늘리면 부동산·회사채 부실이 다시 쌓일 수 있습니다.' },
        { title: '금리와 환율 관리가 불투명하다', body: '행정 지도로 대출 금리와 환율을 조정해, 시장이 정책 방향을 예측하기 어렵습니다.' },
      ],
      speech: { title: '"성장을 뒷받침하되, 물가와 환율 안정을 놓치지 않겠습니다"', paragraphs: ['베트남 경제는 수출과 투자에 힘입어 높은 성장을 이어 가고 있습니다. 그러나 신용이 너무 빠르게 늘면 그 대가를 나중에 치르게 됩니다.', '금리를 낮게 유지해 기업을 돕되, 신용이 생산과 수출로 가도록 관리하겠습니다. 동화 가치가 흔들리면 외환보유액과 금리로 대응하겠습니다.', '은행은 부동산 투기성 대출을 줄이고, 정부는 공공투자 집행 속도를 높여 주시기 바랍니다.'] },
      prescriptions: [
        { priority: 1, area: '거시건전성', owner: '베트남 국가은행', action: '부동산·증권 관련 대출의 위험 가중치를 높이고 신용 증가율 목표를 16% 이하로 낮춘다.', effect: '자산 가격 과열과 부실 누적을 막는다.', tradeoff: '단기 성장률이 목표에 못 미칠 수 있다.', kpi: '신용 증가율 16% 이하', horizon: '6~12개월' },
        { priority: 2, area: '통화', owner: '베트남 국가은행', action: '환율 변동 폭을 넓히고 외환보유액을 수입 3개월분 이상으로 다시 쌓는다.', effect: '대외 충격을 흡수할 여력을 키운다.', tradeoff: '단기적으로 수입 물가가 오른다.', kpi: '외환보유액 수입 3개월분 이상', horizon: '6~12개월' },
        { priority: 3, area: '구조개혁', owner: '재무부', action: '회사채 시장 공시와 신용평가를 의무화하고 수출 시장을 다변화한다.', effect: '부실 전염과 대미 의존을 줄인다.', tradeoff: '기업의 자금 조달 비용이 오른다.', kpi: '대미 수출 비중 25% 이하', horizon: '1년 이상' },
      ],
      triggers: [
        { condition: '대미 수출 급감 + 제조업 PMI 50 하회', response: '0.5%p 인하를 권고합니다.', scenario: 'DOVISH' },
        { condition: 'CPI 4.5% 상회 + 동/달러 1개월 −3% 이상', response: '0.5%p 인상을 권고합니다.', scenario: 'HAWKISH' },
        { condition: '부동산 개발사 회사채 연쇄 부도 + 은행 예금 인출', response: '유동성 공급과 환율 방어로 대응합니다.', scenario: 'CRISIS' },
      ],
      govPolicies: [
        { area: '재정·경기 대응', current: '공공투자 확대(남북 고속철도·전력망)', verdict: 'effective', assessment: '물류와 전력 병목을 풀어 제조업 투자를 뒷받침합니다.', improvement: '집행률을 높이고 사업 선정의 투명성을 강화합니다.', targetIndicator: '공공투자 집행률 · 외국인 직접투자', pathway: '투자가 늘면 신용 팽창에 기대지 않고도 성장을 유지할 수 있습니다.' },
        { area: '부동산·가계부채', current: '신용 증가율 목표 상향과 대출 금리 인하 지도', verdict: 'backfire', assessment: '성장에는 도움이 되지만 자금이 부동산으로 몰려 집값과 부실 위험을 키웁니다.', improvement: '신용 목표를 낮추고 생산·수출 부문에 우선 배분합니다.', targetIndicator: '신용 증가율 · 아파트 가격', pathway: '자산 과열이 진정되면 금융 불안 없이 저금리를 유지할 수 있습니다.' },
      ],
      credit: { name: '신용(대출) 증가율 YoY', value: '+18.5%' },
    },
    reference: null,
  },
}

export function getPack(code: CountryCode): CountryPack {
  return packs[code]
}
