/**
 * 국가 선택용 예시(Mock) 국가 프로필.
 *
 * 실제 서비스에서는 국가별 지표 카탈로그(중앙은행·통계청 API, IMF/OECD/World Bank)로 같은 필드를 채운다.
 * 국가 이름은 Intl.DisplayNames로 화면 언어에 맞게 표시한다(코드 'EU'는 유로존 데이터).
 */
import type { CountryZ } from '../lib/country'
import type { Lang } from './i18n'
import { getTarget } from './mock'

export type CountryCode = 'KR' | 'US' | 'JP' | 'CN' | 'EU' | 'TR' | 'BR' | 'ID' | 'VN'

export interface CountryProfile {
  code: CountryCode
  flag: string
  currency: string
  centralBank: string
  policyRate: number
  cpiPct: number
  gdpPct: number
  unemploymentPct: number
  /** 대미 달러 1개월 통화가치 변화율(%). 양수 = 강세. 미국은 0 */
  fxVsUsd1m: number
  z: CountryZ
  headline: Record<Lang, string>
}

const krRate = Number.parseFloat(getTarget('BOK').current)
const usRate = Number.parseFloat(getTarget('FED').current.split('~')[1])

const CB_NAMES: Record<CountryCode, Record<Lang, string>> = {
  KR: {
    ko: '한국은행 (BOK)',
    en: 'Bank of Korea (BOK)',
    ja: '韓国銀行 (BOK)',
    zh: '韩国银行 (BOK)',
    tr: 'Kore Merkez Bankası (BOK)',
    id: 'Bank Sentral Korea (BOK)',
    vi: 'Ngân hàng Trung ương Hàn Quốc (BOK)',
  },
  US: {
    ko: '미 연방준비제도 (Fed)',
    en: 'Federal Reserve (Fed)',
    ja: '米連邦準備制度 (Fed)',
    zh: '美联储 (Fed)',
    tr: 'ABD Merkez Bankası (Fed)',
    id: 'Federal Reserve AS (Fed)',
    vi: 'Cục Dự trữ Liên bang Mỹ (Fed)',
  },
  JP: {
    ko: '일본은행 (BOJ)',
    en: 'Bank of Japan (BOJ)',
    ja: '日本銀行 (BOJ)',
    zh: '日本银行 (BOJ)',
    tr: 'Japonya Merkez Bankası (BOJ)',
    id: 'Bank Sentral Jepang (BOJ)',
    vi: 'Ngân hàng Trung ương Nhật Bản (BOJ)',
  },
  CN: {
    ko: '중국인민은행 (PBoC)',
    en: "People's Bank of China (PBoC)",
    ja: '中国人民銀行 (PBoC)',
    zh: '中国人民银行 (PBoC)',
    tr: 'Çin Halk Bankası (PBoC)',
    id: 'Bank Rakyat Tiongkok (PBoC)',
    vi: 'Ngân hàng Nhân dân Trung Quốc (PBoC)',
  },
  EU: {
    ko: '유럽중앙은행 (ECB)',
    en: 'European Central Bank (ECB)',
    ja: '欧州中央銀行 (ECB)',
    zh: '欧洲中央银行 (ECB)',
    tr: 'Avrupa Merkez Bankası (ECB)',
    id: 'Bank Sentral Eropa (ECB)',
    vi: 'Ngân hàng Trung ương châu Âu (ECB)',
  },
  TR: {
    ko: '튀르키예 중앙은행 (CBRT)',
    en: 'Central Bank of Türkiye (CBRT)',
    ja: 'トルコ中央銀行 (CBRT)',
    zh: '土耳其共和国中央银行 (CBRT)',
    tr: 'TCMB (CBRT)',
    id: 'Bank Sentral Turki (CBRT)',
    vi: 'Ngân hàng Trung ương Thổ Nhĩ Kỳ (CBRT)',
  },
  BR: {
    ko: '브라질 중앙은행 (BCB)',
    en: 'Central Bank of Brazil (BCB)',
    ja: 'ブラジル中央銀行 (BCB)',
    zh: '巴西中央银行 (BCB)',
    tr: 'Brezilya Merkez Bankası (BCB)',
    id: 'Bank Sentral Brasil (BCB)',
    vi: 'Ngân hàng Trung ương Brazil (BCB)',
  },
  ID: {
    ko: '인도네시아 중앙은행 (BI)',
    en: 'Bank Indonesia (BI)',
    ja: 'インドネシア中央銀行 (BI)',
    zh: '印度尼西亚银行 (BI)',
    tr: 'Endonezya Merkez Bankası (BI)',
    id: 'Bank Indonesia (BI)',
    vi: 'Ngân hàng Indonesia (BI)',
  },
  VN: {
    ko: '베트남 국가은행 (SBV)',
    en: 'State Bank of Vietnam (SBV)',
    ja: 'ベトナム国家銀行 (SBV)',
    zh: '越南国家银行 (SBV)',
    tr: 'Vietnam Devlet Bankası (SBV)',
    id: 'Bank Negara Vietnam (SBV)',
    vi: 'Ngân hàng Nhà nước Việt Nam (SBV)',
  },
}

export function centralBankLabel(code: CountryCode, lang: Lang = 'ko'): string {
  return CB_NAMES[code][lang] ?? CB_NAMES[code].en
}

export const countries: CountryProfile[] = [
  {
    code: 'KR', flag: '🇰🇷', currency: 'KRW', centralBank: '한국은행 (BOK)', policyRate: krRate,
    cpiPct: 2.1, gdpPct: 2.0, unemploymentPct: 2.9, fxVsUsd1m: -2.1,
    z: { inflation: -0.8, growth: -0.4, labor: -0.7, credit: 1.3, fx: -1.6 },
    headline: {
      ko: '수출은 견조하지만 내수·고용이 약하고 가계대출과 집값이 다시 오르는 불균형 둔화입니다.',
      en: 'Exports hold up, but weak domestic demand and jobs meet rising household debt and house prices.',
      ja: '輸出は堅調ですが、内需・雇用が弱く、家計債務と住宅価格が再上昇する不均衡な減速局面です。',
      zh: '出口保持韧性，但内需与就业疲软，同时家庭贷款与房价再次回升，呈现不均衡放缓。',
      tr: 'İhracat güçlü kalırken iç talep ve istihdam zayıf; hane borcu ve konut fiyatları ise yeniden yükseliyor.',
      id: 'Ekspor tetap solid, tetapi permintaan domestik dan ketenagakerjaan lemah sementara kredit rumah tangga dan harga rumah kembali naik, sehingga perlambatannya tidak seimbang.',
      vi: 'Xuất khẩu vẫn vững nhưng nhu cầu nội địa và việc làm yếu, trong khi nợ vay hộ gia đình và giá nhà tăng trở lại, tạo nên đà giảm tốc mất cân đối.',
    },
  },
  {
    code: 'US', flag: '🇺🇸', currency: 'USD', centralBank: 'Federal Reserve', policyRate: usRate,
    cpiPct: 3.4, gdpPct: 2.3, unemploymentPct: 4.1, fxVsUsd1m: 0,
    z: { inflation: 1.2, growth: 0.3, labor: 0.2, credit: 0.4, fx: 1.1 },
    headline: {
      ko: '고용은 견조하지만 물가가 다시 오르며 인하가 늦어지고 있습니다.',
      en: 'Jobs remain solid, but re-accelerating inflation is delaying rate cuts.',
      ja: '雇用は堅調ですが、物価の再加速により利下げが後ずれしています。',
      zh: '就业依然稳健，但通胀再次升温导致降息推迟。',
      tr: 'İstihdam güçlü kalmaya devam ediyor ancak yeniden hızlanan enflasyon faiz indirimlerini geciktiriyor.',
      id: 'Ketenagakerjaan tetap solid, tetapi inflasi yang kembali naik menunda penurunan suku bunga.',
      vi: 'Việc làm vẫn vững nhưng lạm phát tăng trở lại khiến việc cắt giảm lãi suất bị trì hoãn.',
    },
  },
  {
    code: 'JP', flag: '🇯🇵', currency: 'JPY', centralBank: 'Bank of Japan', policyRate: 0.75,
    cpiPct: 2.6, gdpPct: 0.8, unemploymentPct: 2.5, fxVsUsd1m: -1.4,
    z: { inflation: 0.9, growth: -0.3, labor: 0.4, credit: 0.1, fx: -1.0 },
    headline: {
      ko: '임금 상승과 엔화 약세로 물가가 목표를 웃돌아 점진적 인상을 이어 가고 있습니다.',
      en: 'Wage gains and a weak yen keep inflation above target, supporting gradual hikes.',
      ja: '賃上げと円安で物価が目標を上回り、段階的な利上げを継続しています。',
      zh: '工资上涨与日元走弱使通胀高于目标，支撑渐进加息。',
      tr: 'Ücret artışları ve zayıf yen enflasyonu hedefin üzerinde tutarak kademeli faiz artışlarını destekliyor.',
      id: 'Kenaikan upah dan pelemahan yen membuat inflasi melampaui target, sehingga kenaikan suku bunga bertahap terus berlanjut.',
      vi: 'Tiền lương tăng và đồng yên yếu khiến lạm phát vượt mục tiêu, nên lộ trình tăng lãi suất từng bước vẫn tiếp tục.',
    },
  },
  {
    code: 'CN', flag: '🇨🇳', currency: 'CNY', centralBank: "People's Bank of China", policyRate: 1.4,
    cpiPct: 0.2, gdpPct: 4.6, unemploymentPct: 5.2, fxVsUsd1m: -0.6,
    z: { inflation: -1.5, growth: -0.9, labor: -0.6, credit: -0.4, fx: -0.5 },
    headline: {
      ko: '부동산 침체와 저물가로 디플레이션 압력이 이어지며 추가 완화가 논의됩니다.',
      en: 'A property slump and near-zero inflation keep deflation pressure and easing talk alive.',
      ja: '不動産低迷と低物価でデフレ圧力が続き、追加緩和が議論されています。',
      zh: '房地产低迷与低通胀使通缩压力持续，进一步宽松备受关注。',
      tr: 'Emlak durgunluğu ve sıfıra yakın enflasyon, deflasyon baskısını ve gevşeme beklentilerini canlı tutuyor.',
      id: 'Kelesuan properti dan inflasi rendah mempertahankan tekanan deflasi, dan pelonggaran tambahan tengah dibahas.',
      vi: 'Bất động sản trì trệ và lạm phát thấp khiến áp lực giảm phát kéo dài, việc nới lỏng thêm đang được bàn đến.',
    },
  },
  {
    code: 'EU', flag: '🇪🇺', currency: 'EUR', centralBank: 'European Central Bank', policyRate: 2.0,
    cpiPct: 2.0, gdpPct: 0.9, unemploymentPct: 6.3, fxVsUsd1m: -0.9,
    z: { inflation: 0.0, growth: -0.6, labor: 0.3, credit: -0.2, fx: -0.6 },
    headline: {
      ko: '물가는 목표에 도달했지만 제조업 부진으로 성장이 약합니다.',
      en: 'Inflation is at target, but a manufacturing slump keeps growth weak.',
      ja: '物価は目標に達しましたが、製造業の不振で成長が弱含んでいます。',
      zh: '通胀已达目标，但制造业低迷令经济增长乏力。',
      tr: 'Enflasyon hedefe ulaştı ancak imalat sektöründeki durgunluk büyümeyi zayıf tutuyor.',
      id: 'Inflasi telah mencapai target, tetapi pertumbuhan lemah akibat lesunya manufaktur.',
      vi: 'Lạm phát đã về mục tiêu nhưng tăng trưởng còn yếu do ngành chế tạo trì trệ.',
    },
  },
  {
    code: 'TR', flag: '🇹🇷', currency: 'TRY', centralBank: 'CBRT (Türkiye Cumhuriyet Merkez Bankası)', policyRate: 39.5,
    cpiPct: 33.3, gdpPct: 3.1, unemploymentPct: 8.6, fxVsUsd1m: -2.8,
    z: { inflation: 2.6, growth: -0.4, labor: -0.5, credit: 0.8, fx: -1.9 },
    headline: {
      ko: '30%대 고물가와 리라 약세가 이어져, 고금리 유지와 신뢰 회복이 최우선 과제입니다.',
      en: 'Inflation above 30% and a weak lira make tight policy and credibility the top priorities.',
      ja: '30%台の高インフレとリラ安が続き、高金利維持と信認回復が最優先課題です。',
      zh: '30%以上的高通胀与里拉走弱持续，维持高利率与重建公信力是首要任务。',
      tr: '%30 üzerindeki enflasyon ve zayıf lira, sıkı para politikasını ve güven kazanımını en öncelikli konu haline getiriyor.',
      id: 'Inflasi tinggi di kisaran 30% dan pelemahan lira terus berlanjut, sehingga mempertahankan suku bunga tinggi dan memulihkan kepercayaan menjadi prioritas utama.',
      vi: 'Lạm phát cao ở mức hơn 30% và đồng lira yếu kéo dài, nên duy trì lãi suất cao và khôi phục niềm tin là ưu tiên hàng đầu.',
    },
  },
  {
    code: 'BR', flag: '🇧🇷', currency: 'BRL', centralBank: 'Banco Central do Brasil', policyRate: 15.0,
    cpiPct: 5.2, gdpPct: 2.2, unemploymentPct: 5.8, fxVsUsd1m: 0.7,
    z: { inflation: 1.1, growth: -0.2, labor: 0.6, credit: 0.5, fx: 0.4 },
    headline: {
      ko: '높은 실질금리로 물가는 둔화 중이지만 재정 우려가 금리 인하를 막고 있습니다.',
      en: 'High real rates are cooling inflation, but fiscal worries block rate cuts.',
      ja: '高い実質金利で物価は鈍化中ですが、財政懸念が利下げを阻んでいます。',
      zh: '高实际利率正在冷却通胀，但财政担忧阻碍了降息。',
      tr: 'Yüksek reel faizler enflasyonu soğutuyor ancak mali endişeler faiz indirimlerini engelliyor.',
      id: 'Suku bunga riil yang tinggi meredam inflasi, tetapi kekhawatiran fiskal menghambat penurunan suku bunga.',
      vi: 'Lãi suất thực cao đang hạ nhiệt lạm phát nhưng lo ngại tài khóa cản trở việc cắt giảm lãi suất.',
    },
  },
  {
    code: 'ID', flag: '🇮🇩', currency: 'IDR', centralBank: 'Bank Indonesia', policyRate: 4.75,
    cpiPct: 2.4, gdpPct: 5.0, unemploymentPct: 4.8, fxVsUsd1m: -1.2,
    z: { inflation: -0.3, growth: -0.2, labor: -0.3, credit: 0.4, fx: -1.2 },
    headline: {
      ko: '물가는 안정적이지만 루피아 약세와 재정 우려가 금리 인하 속도를 늦추고 있습니다.',
      en: 'Inflation is contained, but a weak rupiah and fiscal worries are slowing the pace of rate cuts.',
      ja: '物価は安定していますが、ルピア安と財政懸念が利下げのペースを遅らせています。',
      zh: '通胀保持稳定，但印尼盾走弱与财政担忧拖慢了降息步伐。',
      tr: 'Enflasyon kontrol altında ancak zayıf rupiah ve mali endişeler faiz indirimlerinin hızını yavaşlatıyor.',
      id: 'Inflasi stabil, tetapi pelemahan rupiah dan kekhawatiran fiskal memperlambat laju penurunan suku bunga.',
      vi: 'Lạm phát ổn định nhưng đồng rupiah yếu và lo ngại tài khóa đang làm chậm nhịp cắt giảm lãi suất.',
    },
  },
  {
    code: 'VN', flag: '🇻🇳', currency: 'VND', centralBank: 'State Bank of Vietnam', policyRate: 4.5,
    cpiPct: 3.4, gdpPct: 7.0, unemploymentPct: 2.2, fxVsUsd1m: -0.8,
    z: { inflation: 0.5, growth: 1.0, labor: 0.5, credit: 1.8, fx: -0.9 },
    headline: {
      ko: '수출과 투자로 7%대 성장이 이어지지만 빠른 신용 팽창과 동화 약세가 부담입니다.',
      en: 'Exports and investment keep growth near 7%, but rapid credit expansion and a weak dong are risks.',
      ja: '輸出と投資で7%台の成長が続いていますが、急速な信用膨張とドン安が重荷です。',
      zh: '出口与投资支撑7%左右的增长，但信贷快速扩张与越南盾走弱构成压力。',
      tr: 'İhracat ve yatırım büyümeyi %7 civarında tutuyor ancak hızlı kredi genişlemesi ve zayıf dong risk oluşturuyor.',
      id: 'Ekspor dan investasi menopang pertumbuhan di kisaran 7%, tetapi ekspansi kredit yang cepat dan pelemahan dong menjadi beban.',
      vi: 'Xuất khẩu và đầu tư duy trì tăng trưởng quanh mức 7%, nhưng tín dụng mở rộng nhanh và đồng Việt Nam yếu là gánh nặng.',
    },
  },
]

/** 글로벌 기준으로 고를 수 있는 국가 */
export const REFERENCE_CODES: CountryCode[] = ['US', 'CN', 'EU', 'JP']

export function getCountry(code: CountryCode): CountryProfile {
  const c = countries.find((x) => x.code === code)
  if (!c) throw new Error(`unknown country: ${code}`)
  return c
}

export function isCountryCode(value: unknown): value is CountryCode {
  return typeof value === 'string' && countries.some((c) => c.code === value)
}

/** 화면 언어로 국가 이름을 표시한다. Intl을 못 쓰면 코드를 그대로 쓴다. */
export function countryName(code: CountryCode, htmlLang: string): string {
  try {
    return new Intl.DisplayNames([htmlLang], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}
