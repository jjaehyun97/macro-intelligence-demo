/**
 * 자산시장 영향 탭(주식·코인·원자재)의 예시(Mock) 데이터.
 *
 * 시나리오별 범위는 "그 시나리오가 실현될 때 3개월 동안의 대략적인 변동 폭"이며 목표 가격이 아니다.
 * 시나리오 확률은 mock.ts의 BOK 3M 시나리오를 그대로 쓴다. WTI는 에이전트 지표를 참조한다.
 */
import { deriveRanges, type Range } from '../lib/markets'
import { pick, type Lang } from './i18n'
import { localizeMarketAsset, trText } from './localize'
import { agents, type Move, type ScenarioId } from './mock'

export type AssetClass = 'equity' | 'crypto' | 'commodity'

export interface MarketAsset {
  id: string
  cls: AssetClass
  name: string
  current: string
  /** 금리·달러·위험선호에 대한 민감도 설명 (짧게) */
  sensitivity: { rate: Move; usd: Move; risk: Move }
  scenarios: Record<ScenarioId, Range>
  channel: string
  drivers: string[]
  history: string
  watch: string[]
  risk: string
}

function agentValue(name: string): string {
  const indicator = agents.flatMap((a) => a.indicators).find((i) => i.name === name)
  if (!indicator) throw new Error(`indicator not found: ${name}`)
  return indicator.value
}

export const CLASS_TEXT: Record<AssetClass, string> = { equity: '주식', crypto: '코인', commodity: '원자재' }

export const marketAssets: MarketAsset[] = [
  {
    id: 'kospi',
    cls: 'equity',
    name: '코스피 (KOSPI)',
    current: '2,742 (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-3, 4], HAWKISH: [-10, -3], DOVISH: [3, 10], CRISIS: [-20, -10] },
    channel: '금리 인하 → 할인율 하락·외국인 자금 유입 → 지수 상승. 원화 약세가 길어지면 외국인 환차손 우려로 매도가 늘어납니다.',
    drivers: ['반도체 수출 (지수 비중 약 30%)', '외국인 순매수', '원/달러 환율', '미국 기술주 흐름'],
    history: '과거 한국은행 첫 인하 전후 3개월은 수출 경기에 따라 엇갈렸습니다. 수출이 버틸 때는 상승, 경기 둔화가 원인일 때는 하락했습니다.',
    watch: ['외국인 순매수(일간)', '반도체 수출 증가율', '원/달러 1,450원 돌파 여부'],
    risk: '반도체 한 업종 쏠림이 커서, 반도체 업황이 꺾이면 금리와 무관하게 지수가 크게 흔들립니다.',
  },
  {
    id: 'kosdaq',
    cls: 'equity',
    name: '코스닥 (KOSDAQ)',
    current: '812 (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-5, 5], HAWKISH: [-14, -5], DOVISH: [5, 15], CRISIS: [-28, -14] },
    channel: '성장주·바이오 비중이 커서 금리에 가장 민감합니다. 인하 기대만으로도 크게 오르고, 기대가 꺾이면 더 크게 빠집니다.',
    drivers: ['국고채 3년 금리', '개인 투자자 신용융자', '2차전지·바이오 업황'],
    history: '금리 방향 전환기에 코스피보다 변동 폭이 1.5배 안팎 컸습니다.',
    watch: ['국고채 3년 금리', '신용융자 잔고', '개인 순매수'],
    risk: '빚투(신용융자) 비중이 높아 하락 시 반대매매가 하락을 키웁니다.',
  },
  {
    id: 'sp500',
    cls: 'equity',
    name: 'S&P 500',
    current: '6,180 (예시)',
    sensitivity: { rate: 'down', usd: 'flat', risk: 'up' },
    scenarios: { BASE: [-2, 4], HAWKISH: [-8, -2], DOVISH: [2, 8], CRISIS: [-18, -8] },
    channel: '연준 인하 지연과 장기금리 상승이 밸류에이션(주가수익비율)을 누릅니다. 기업 이익이 견조하면 하락 폭이 제한됩니다.',
    drivers: ['미국 10년물 국채금리', '기업 이익 전망', '연준 점도표'],
    history: '물가 재가속으로 인하가 미뤄진 국면에서는 지수가 횡보하고 업종별 차별화가 컸습니다.',
    watch: ['미국 CPI·PCE', '10년물 금리 4.5% 돌파 여부', 'FOMC 성명'],
    risk: '소수 대형 기술주 비중이 커서 실적 실망이 지수 전체로 번질 수 있습니다.',
  },
  {
    id: 'nasdaq',
    cls: 'equity',
    name: '나스닥 (NASDAQ)',
    current: '20,450 (예시)',
    sensitivity: { rate: 'down', usd: 'flat', risk: 'up' },
    scenarios: { BASE: [-3, 5], HAWKISH: [-12, -3], DOVISH: [3, 11], CRISIS: [-25, -12] },
    channel: '먼 미래 이익의 비중이 큰 기술주라 금리 1%p 변화에 가치 평가가 크게 바뀝니다. AI 투자 사이클이 별도 동력입니다.',
    drivers: ['실질금리', 'AI 설비투자 전망', '대형 기술주 실적'],
    history: '긴축 장기화 국면에서 S&P 500보다 하락 폭이 컸고, 인하 기대 국면에서 먼저 반등했습니다.',
    watch: ['미국 실질금리(10년 TIPS)', '대형 기술주 실적 발표', '반도체 지수'],
    risk: '높은 밸류에이션 상태에서 금리가 다시 오르면 조정 폭이 큽니다.',
  },
  {
    id: 'btc',
    cls: 'crypto',
    name: '비트코인 (BTC)',
    current: '$94,800 (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-8, 10], HAWKISH: [-25, -8], DOVISH: [8, 30], CRISIS: [-45, -20] },
    channel: '글로벌 유동성(달러 금리·달러 가치)에 가장 민감한 위험자산입니다. 현물 ETF 자금 흐름이 단기 방향을 정합니다.',
    drivers: ['미국 실질금리·달러인덱스', '현물 ETF 순유입', '나스닥과의 동조화', '규제 뉴스'],
    history: '유동성 축소기에는 주식보다 2~3배 크게 하락했고, 완화 전환기에는 가장 먼저, 가장 크게 반등했습니다.',
    watch: ['현물 ETF 순유입(일간)', 'DXY', '김치 프리미엄 (국내 과열 신호)'],
    risk: '하루 10% 이상 움직일 수 있고, 레버리지 거래의 강제 청산이 하락을 키웁니다. 위기 시 "디지털 금"이 아니라 위험자산처럼 움직였습니다.',
  },
  {
    id: 'eth',
    cls: 'crypto',
    name: '이더리움 (ETH)',
    current: '$3,420 (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-10, 12], HAWKISH: [-30, -10], DOVISH: [10, 35], CRISIS: [-50, -25] },
    channel: '비트코인과 같은 유동성 경로에 더해, 네트워크 사용량(수수료)과 스테이킹 수익이 가치에 영향을 줍니다.',
    drivers: ['비트코인 방향', '네트워크 활동량', 'ETF·기관 자금'],
    history: '대부분의 국면에서 비트코인보다 변동 폭이 컸습니다.',
    watch: ['BTC 대비 ETH 비율', '스테이블코인 발행량'],
    risk: '비트코인보다 하락 시 낙폭이 크고, 기술·규제 이슈에 따른 개별 위험이 있습니다.',
  },
  {
    id: 'wti',
    cls: 'commodity',
    name: 'WTI 원유',
    current: agentValue('WTI 유가'),
    sensitivity: { rate: 'flat', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-6, 5], HAWKISH: [3, 12], DOVISH: [-8, 2], CRISIS: [-25, 10] },
    channel: '금리보다 공급(중동·OPEC+)과 수요(세계 경기)가 결정합니다. 인상 시나리오는 "유가 충격이 원인"인 경우라 유가 상승과 함께 나타납니다.',
    drivers: ['중동 지정학', 'OPEC+ 감산', '미국 원유 재고', '중국 수요'],
    history: '지정학 충격으로 오른 유가는 2~3개월 안에 절반가량 되돌린 경우가 많았지만, 공급 차질이 길어지면 물가를 통해 금리 인상을 불렀습니다.',
    watch: ['WTI $90 이상 지속 여부', 'OPEC+ 회의', '미국 원유 재고(주간)'],
    risk: '위기 시나리오는 "공급 충격으로 급등"과 "경기 침체로 급락" 두 방향이 모두 가능해 범위가 넓습니다.',
  },
  {
    id: 'gold',
    cls: 'commodity',
    name: '금',
    current: '$3,310/oz (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'down' },
    scenarios: { BASE: [-2, 4], HAWKISH: [-7, -1], DOVISH: [3, 9], CRISIS: [4, 15] },
    channel: '이자가 없는 자산이라 실질금리가 내리면 오르고, 위기 때 안전자산 수요로 오릅니다. 중앙은행 매입이 하단을 받칩니다.',
    drivers: ['미국 실질금리', '달러인덱스', '중앙은행 금 매입', '지정학 위험'],
    history: '금융 불안 국면 초기에는 현금 확보 매도로 잠시 빠졌다가 이후 상승한 경우가 많았습니다.',
    watch: ['10년 TIPS 금리', 'DXY', '각국 중앙은행 매입량'],
    risk: '원화로 투자하면 환율 영향을 함께 받습니다. 원화 강세 시 원화 환산 수익이 줄어듭니다.',
  },
  {
    id: 'copper',
    cls: 'commodity',
    name: '구리',
    current: '$9,650/t (예시)',
    sensitivity: { rate: 'down', usd: 'down', risk: 'up' },
    scenarios: { BASE: [-4, 4], HAWKISH: [-8, -1], DOVISH: [2, 8], CRISIS: [-20, -8] },
    channel: '제조업·건설 경기에 민감해 "닥터 코퍼"라 불립니다. 전력망·AI 데이터센터 투자가 구조적 수요입니다.',
    drivers: ['중국 경기·부동산', '글로벌 제조업 PMI', '달러', '광산 공급'],
    history: '경기 침체 우려 국면에서 주식보다 먼저 하락하는 경향이 있었습니다.',
    watch: ['중국 제조업 PMI', 'LME 재고', '글로벌 PMI'],
    risk: '중국 수요 비중이 절반 안팎이라 중국 경기에 크게 좌우됩니다.',
  },
]

export interface SectorImpact {
  /** 시장 이름(한국 기본 데이터는 '한국'·'미국', 다른 진단 국가는 그 나라 이름) */
  region: string
  sector: string
  why: string
  impacts: Record<ScenarioId, Move>
}

export const sectorImpacts: SectorImpact[] = [
  { region: '한국', sector: '반도체', why: '수출·환율 수혜, 금리보다 업황 영향이 큼', impacts: { BASE: 'up', HAWKISH: 'flat', DOVISH: 'up', CRISIS: 'down' } },
  { region: '한국', sector: '은행', why: '예대마진: 금리 높을수록 유리, 위기 시 연체 부담', impacts: { BASE: 'up', HAWKISH: 'up', DOVISH: 'down', CRISIS: 'down' } },
  { region: '한국', sector: '건설·부동산', why: 'PF 이자 부담, 인하와 대출 규제의 줄다리기', impacts: { BASE: 'down', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { region: '한국', sector: '2차전지·바이오', why: '먼 미래 이익 비중이 커 금리에 민감', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { region: '한국', sector: '자동차·조선', why: '원화 약세 수혜, 세계 수요 의존', impacts: { BASE: 'up', HAWKISH: 'flat', DOVISH: 'up', CRISIS: 'down' } },
  { region: '한국', sector: '항공·여행', why: '유가·원화 약세가 원가 부담', impacts: { BASE: 'down', HAWKISH: 'down', DOVISH: 'flat', CRISIS: 'down' } },
  { region: '한국', sector: '유통·내수 소비', why: '이자 부담 → 소비 위축, 인하 시 시차 두고 회복', impacts: { BASE: 'down', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { region: '미국', sector: '빅테크·AI', why: '실질금리와 AI 투자 사이클', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { region: '미국', sector: '지역은행', why: '상업용 부동산 대출 부실 위험', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'down' } },
  { region: '미국', sector: '에너지', why: '유가 상승 수혜', impacts: { BASE: 'flat', HAWKISH: 'up', DOVISH: 'flat', CRISIS: 'down' } },
  { region: '미국', sector: '리츠·유틸리티', why: '배당 매력이 채권금리와 경쟁', impacts: { BASE: 'flat', HAWKISH: 'down', DOVISH: 'up', CRISIS: 'flat' } },
]

export interface Linkage {
  pair: string
  relation: string
  meaning: string
}

export const linkages: Linkage[] = [
  { pair: '비트코인 ↔ 나스닥', relation: '같은 방향 (최근 90일 상관 0.6 예시)', meaning: '코인을 분산 투자로 보기 어렵습니다. 기술주와 함께 흔들립니다.' },
  { pair: '금 ↔ 미국 실질금리', relation: '반대 방향', meaning: '연준 인하 기대가 커지면 금이 먼저 반응합니다.' },
  { pair: '원/달러 ↔ 코스피', relation: '반대 방향', meaning: '원화 약세가 길어지면 외국인 매도로 코스피가 약해집니다.' },
  { pair: '유가 ↔ 한국 금리 경로', relation: '유가 상승 → 인하 지연', meaning: '유가가 $90을 넘어 머물면 인상 시나리오 확률이 올라갑니다.' },
  { pair: '구리 ↔ 경기 기대', relation: '같은 방향', meaning: '구리가 빠지면서 주식이 오르면 경기 기대와 주가가 어긋난 신호입니다.' },
]


/**
 * 관심 자산(Watchlist) 데모 카탈로그.
 * 개별 시세가 없는 데모에서는 기준 자산(base)의 시나리오 범위에 β(민감도)와 개별 변동 폭(extra)을 적용해 추정한다.
 * 실제 서비스에서는 시세 API 티커 검색 → 개별 시세로 β·변동 폭을 계산한다(tasks 8.7a).
 */
export interface WatchItem {
  id: string
  cls: AssetClass
  name: string
  ticker: string
  base: string
  beta: number
  extra: number
  note: string
}

export const watchCatalog: WatchItem[] = [
  { id: 'samsung', cls: 'equity', name: '삼성전자', ticker: '005930.KS', base: 'kospi', beta: 1.2, extra: 3, note: '메모리 반도체 업황과 외국인 수급' },
  { id: 'hynix', cls: 'equity', name: 'SK하이닉스', ticker: '000660.KS', base: 'kospi', beta: 1.6, extra: 5, note: 'HBM(AI 메모리) 수요' },
  { id: 'hyundai', cls: 'equity', name: '현대차', ticker: '005380.KS', base: 'kospi', beta: 0.9, extra: 3, note: '원화 약세 수혜, 미국 관세' },
  { id: 'naver', cls: 'equity', name: 'NAVER', ticker: '035420.KS', base: 'kospi', beta: 1.1, extra: 4, note: '광고·커머스 경기, 금리 민감 성장주' },
  { id: 'ecopro', cls: 'equity', name: '에코프로비엠', ticker: '247540.KQ', base: 'kosdaq', beta: 1.6, extra: 8, note: '2차전지 소재, 변동성 큼' },
  { id: 'aapl', cls: 'equity', name: 'Apple', ticker: 'AAPL', base: 'nasdaq', beta: 0.9, extra: 3, note: '아이폰 수요, 중국 매출' },
  { id: 'msft', cls: 'equity', name: 'Microsoft', ticker: 'MSFT', base: 'nasdaq', beta: 0.9, extra: 3, note: '클라우드·AI 매출' },
  { id: 'nvda', cls: 'equity', name: 'NVIDIA', ticker: 'NVDA', base: 'nasdaq', beta: 1.8, extra: 8, note: 'AI 데이터센터 투자 사이클' },
  { id: 'tsla', cls: 'equity', name: 'Tesla', ticker: 'TSLA', base: 'nasdaq', beta: 2.0, extra: 10, note: '전기차 수요, 금리에 민감한 할부 판매' },
  { id: 'sol', cls: 'crypto', name: '솔라나 (Solana)', ticker: 'SOL', base: 'eth', beta: 1.3, extra: 8, note: '고변동 알트코인' },
  { id: 'xrp', cls: 'crypto', name: '리플 (XRP)', ticker: 'XRP', base: 'btc', beta: 1.2, extra: 10, note: '규제 이슈 민감' },
  { id: 'doge', cls: 'crypto', name: '도지코인 (Dogecoin)', ticker: 'DOGE', base: 'btc', beta: 1.6, extra: 15, note: '투기 수요 중심, 변동성 매우 큼' },
  { id: 'silver', cls: 'commodity', name: '은 (Silver)', ticker: 'XAG', base: 'gold', beta: 1.5, extra: 3, note: '귀금속 + 산업 수요' },
  { id: 'platinum', cls: 'commodity', name: '백금 (Platinum)', ticker: 'XPT', base: 'gold', beta: 1.2, extra: 4, note: '자동차 촉매 수요' },
  { id: 'brent', cls: 'commodity', name: '브렌트유 (Brent)', ticker: 'BZ', base: 'wti', beta: 1.0, extra: 1, note: '국제 유가 기준물' },
  { id: 'natgas', cls: 'commodity', name: '천연가스 (Natural Gas)', ticker: 'NG', base: 'wti', beta: 1.4, extra: 10, note: '날씨·재고 영향이 큼' },
]

export const WATCHLIST_MAX = 6

/** 이름·티커 부분 일치 검색. 대소문자 무시, 공백 제거, 입력 길이 40자 제한. */
export function searchCatalog(query: string, lang: Lang = 'ko'): WatchItem[] {
  const q = query.trim().slice(0, 40).toLowerCase()
  if (!q) return watchCatalog
  return watchCatalog.filter(
    (w) =>
      w.name.toLowerCase().includes(q) ||
      trText(w.name, lang).toLowerCase().includes(q) ||
      w.ticker.toLowerCase().includes(q),
  )
}

export function buildWatchAsset(item: WatchItem, lang: Lang = 'ko'): MarketAsset {
  const rawBase = marketAssets.find((a) => a.id === item.base)
  if (!rawBase) throw new Error(`unknown base asset: ${item.base}`)
  const base = lang === 'ko' ? rawBase : localizeMarketAsset(rawBase, lang)
  const itemName = trText(item.name, lang)
  const itemNote = trText(item.note, lang)
  return {
    id: `watch-${item.id}`,
    cls: item.cls,
    name: `${itemName} · ${item.ticker}`,
    current: pick(lang, { ko: '(예시)', en: '(sample)', ja: '（例示）', zh: '（示例）', tr: '(örnek)', id: '(contoh)', vi: '(ví dụ)' }),
    sensitivity: base.sensitivity,
    scenarios: deriveRanges(base.scenarios, item.beta, item.extra),
    channel: pick(lang, {
      ko: `${base.name}과 같은 경로(${base.channel}) 위에 개별 요인이 더해집니다: ${itemNote}.`,
      en: `Follows the same transmission channel as ${base.name} (${base.channel}), plus asset-specific drivers: ${itemNote}.`,
      ja: `${base.name}と同じ経路（${base.channel}）の上に個別要因が加わります: ${itemNote}。`,
      zh: `在${base.name}相同传导路径（${base.channel}）之上叠加个别因素：${itemNote}。`,
      tr: `${base.name} ile aynı aktarım kanalı (${base.channel}) üzerine varlığa özgü faktörler eklenir: ${itemNote}.`,
      id: `Mengikuti jalur yang sama dengan ${base.name} (${base.channel}), ditambah faktor spesifik aset: ${itemNote}.`,
      vi: `Đi theo cùng kênh truyền dẫn với ${base.name} (${base.channel}), cộng thêm các yếu tố riêng: ${itemNote}.`,
    }),
    drivers: [
      pick(lang, {
        ko: `기준: ${base.name} (β ${item.beta})`,
        en: `Benchmark: ${base.name} (β ${item.beta})`,
        ja: `基準: ${base.name} (β ${item.beta})`,
        zh: `基准：${base.name} (β ${item.beta})`,
        tr: `Referans: ${base.name} (β ${item.beta})`,
        id: `Acuan: ${base.name} (β ${item.beta})`,
        vi: `Tham chiếu: ${base.name} (β ${item.beta})`,
      }),
      itemNote,
      ...base.drivers.slice(0, 2),
    ],
    history: base.history,
    watch: [
      ...base.watch.slice(0, 2),
      pick(lang, {
        ko: `${item.ticker} 개별 뉴스·실적`,
        en: `${item.ticker} company news & earnings`,
        ja: `${item.ticker} 個別ニュース・決算`,
        zh: `${item.ticker} 个别新闻与业绩`,
        tr: `${item.ticker} haberleri ve bilançosu`,
        id: `Berita & kinerja keuangan ${item.ticker}`,
        vi: `Tin tức và kết quả kinh doanh riêng của ${item.ticker}`,
      }),
    ],
    risk: pick(lang, {
      ko: `기준 자산 대비 변동 폭이 β ${item.beta}배이고, 개별 요인으로 ±${item.extra}%p가 더 움직일 수 있습니다. ${base.risk}`,
      en: `Moves with β ${item.beta}× sensitivity relative to the benchmark asset, plus ±${item.extra}%p of idiosyncratic volatility. ${base.risk}`,
      ja: `基準資産に対する変動幅がβ ${item.beta}倍であり、個別要因でさらに±${item.extra}%p動く可能性があります。${base.risk}`,
      zh: `相对于基准资产的波动敏感度为 β ${item.beta}倍，且受个别因素影响可能额外波动 ±${item.extra}%p。${base.risk}`,
      tr: `Referans varlığa göre oynaklık β ${item.beta} katıdır ve varlığa özgü nedenlerle ±%${item.extra}p ek hareket görülebilir. ${base.risk}`,
      id: `Besaran pergerakannya β ${item.beta} kali aset acuan, dan faktor spesifik dapat menambah pergerakan ±${item.extra}%p. ${base.risk}`,
      vi: `Biên độ biến động gấp β ${item.beta} lần tài sản tham chiếu và có thể dao động thêm ±${item.extra}%p do yếu tố riêng. ${base.risk}`,
    }),
  }
}
