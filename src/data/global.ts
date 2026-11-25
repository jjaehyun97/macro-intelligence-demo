/**
 * 전세계 전망 리포트(예시). 모든 진단 국가의 데이터셋(dataset.ts)을 같은 글로벌 기준으로 만들어 합친다.
 * 문장은 아래 계산 결과로만 조립하므로 화면 수치와 문장 수치가 어긋나지 않는다.
 */
import { countryStress } from '../lib/country'
import { expectedValue } from '../lib/finance'
import { policyBias, stanceIndex, stanceLabel, type Bias } from '../lib/global'
import { stressLevel, type StressLevel } from '../lib/policy'
import { countries, type CountryCode } from './countries'
import { getPack } from './countryPacks'
import { buildDataset } from './dataset'
import { levelLabel, pick, stanceLabelText, type Lang } from './i18n'
import { trText } from './localize'
import { agents, type OutcomePct } from './mock'

/** 세계 GDP 대비 비중(%, 대략적인 예시 값). 리포트 가중치로만 쓴다. */
export const GDP_SHARE: Record<CountryCode, number> = { US: 26.3, CN: 16.9, EU: 14.8, JP: 3.8, KR: 1.6, BR: 2.0, TR: 1.2, ID: 1.3, VN: 0.4 }

export const BIAS_TEXT: Record<Bias, string> = { tightening: '긴축 쪽', neutral: '중립', easing: '완화 쪽' }

export interface CountryRow {
  code: CountryCode
  flag: string
  ko: string
  rateTitle: string
  current: string
  probs: OutcomePct
  bias: Bias
  stress: number
  level: StressLevel
  regime: string
  topRisk: string
  weight: number
}

export interface GlobalReport {
  reference: CountryCode
  rows: CountryRow[]
  coverage: number
  globalStress: number
  globalLevel: StressLevel
  stance: number
  stanceText: string
  counts: Record<Bias, number>
  summary: string[]
  risks: string[]
}

const cache = new Map<string, GlobalReport>()

export function buildGlobalReport(reference: CountryCode, lang: Lang = 'ko'): GlobalReport {
  const key = `${reference}-${lang}`
  const hit = cache.get(key)
  if (hit) return hit

  const rows: CountryRow[] = countries.map((c) => {
    const ds = buildDataset(c.code, reference, lang)
    const t = ds.getTarget('BOK')
    const probs = t.horizons['3M']
    const s = countryStress(c.z)
    return {
      code: c.code,
      flag: c.flag,
      ko: ds.labels.countryKo,
      rateTitle: t.name,
      current: t.current,
      probs,
      bias: policyBias(probs),
      stress: s.score,
      level: s.level,
      regime: ds.diagnosis.regime,
      topRisk: ds.policyTriggers[0]?.condition ?? '',
      weight: GDP_SHARE[c.code],
    }
  })

  const coverage = Math.round(rows.reduce((a, r) => a + r.weight, 0))
  const globalStress = Math.round(expectedValue(rows.map((r) => ({ weight: r.weight, value: r.stress }))))
  const globalLevel = stressLevel(globalStress)
  const stance = stanceIndex(rows)
  const counts: Record<Bias, number> = { tightening: 0, neutral: 0, easing: 0 }
  for (const r of rows) counts[r.bias] += 1
  const sep = pick(lang, { ko: '·', en: ', ', ja: '・', zh: '、', tr: ', ', id: ', ', vi: ', ' })
  const noneWord = pick(lang, { ko: '없음', en: 'none', ja: 'なし', zh: '无', tr: 'yok', id: 'tidak ada', vi: 'không có' })
  const names = (b: Bias) => rows.filter((r) => r.bias === b).map((r) => r.ko).join(sep) || noneWord
  const sorted = [...rows].sort((a, b) => b.stress - a.stress)
  const top = sorted[0]
  const low = sorted[sorted.length - 1]
  const wti = agents.flatMap((a) => a.indicators).find((i) => i.name === 'WTI 유가')
  const wtiChange = wti ? trText(wti.change, lang) : ''
  const refName = trText(getPack(reference).ko, lang)
  const lvlText = levelLabel(globalLevel, lang)
  const stText = lang === 'ko' ? stanceLabel(stance) : stanceLabelText(stance, lang)
  const stSigned = `${stance > 0 ? '+' : ''}${stance.toFixed(2)}`

  const summary = pick(lang, {
    ko: [
      `주요 ${rows.length}개 경제권(세계 GDP의 약 ${coverage}%)의 GDP 가중 경기 스트레스는 ${globalStress}점(${lvlText})입니다.`,
      `향후 3개월 정책금리 기조는 완화 쪽 ${counts.easing}곳(${names('easing')}), 긴축 쪽 ${counts.tightening}곳(${names('tightening')}), 중립 ${counts.neutral}곳(${names('neutral')})입니다.`,
      `GDP 가중 정책 기조 지수는 ${stSigned}로 "${stText}"입니다. 비중이 큰 ${refName}의 기조가 전세계 금리와 달러 방향을 좌우합니다.`,
      `경기 스트레스가 가장 높은 곳은 ${top.ko}(${top.stress}점, ${top.regime}), 가장 낮은 곳은 ${low.ko}(${low.stress}점, ${low.regime})입니다.`,
      `공통 위험은 유가${wti ? `(WTI ${wti.value}, ${wtiChange})` : ''}와 글로벌 기준 ${refName}의 통화정책 경로입니다.`,
    ],
    en: [
      `Across the ${rows.length} major economies (~${coverage}% of world GDP), the GDP-weighted economic stress score stands at ${globalStress} (${lvlText}).`,
      `Over the next 3 months, policy rate stances break down into ${counts.easing} easing (${names('easing')}), ${counts.tightening} tightening (${names('tightening')}), and ${counts.neutral} neutral (${names('neutral')}).`,
      `The GDP-weighted policy stance index is ${stSigned} ("${stText}"). Given its weight, ${refName}'s stance anchors global yields and currency direction.`,
      `Economic stress is highest in ${top.ko} (${top.stress}, ${top.regime}) and lowest in ${low.ko} (${low.stress}, ${low.regime}).`,
      `Shared global risks center on crude oil${wti ? ` (WTI ${wti.value}, ${wtiChange})` : ''} and the monetary policy path of benchmark economy ${refName}.`,
    ],
    ja: [
      `主要${rows.length}経済圏（世界GDPの約${coverage}%）のGDP加重景気ストレスは${globalStress}点（${lvlText}）です。`,
      `今後3か月の政策金利スタンスは緩和寄り${counts.easing}か国・地域（${names('easing')}）、引締め寄り${counts.tightening}か国・地域（${names('tightening')}）、中立${counts.neutral}か国・地域（${names('neutral')}）です。`,
      `GDP加重政策スタンス指数は${stSigned}で「${stText}」です。比重の大きい${refName}のスタンスが世界の金利とドルの方向を左右します。`,
      `景気ストレスが最も高いのは${top.ko}（${top.stress}点、${top.regime}）、最も低いのは${low.ko}（${low.stress}点、${low.regime}）です。`,
      `共通リスクは原油価格${wti ? `（WTI ${wti.value}、${wtiChange}）` : ''}とグローバル基準${refName}の金融政策パスです。`,
    ],
    zh: [
      `主要${rows.length}个经济体（占全球GDP约${coverage}%）的GDP加权经济压力评分为${globalStress}分（${lvlText}）。`,
      `未来3个月政策利率取向中，偏宽松${counts.easing}个（${names('easing')}）、偏紧缩${counts.tightening}个（${names('tightening')}）、中性${counts.neutral}个（${names('neutral')}）。`,
      `GDP加权政策取向指数为${stSigned}，属于“${stText}”。权重较大的${refName}货币政策取向主导着全球利率与汇率走势。`,
      `经济压力最高的是${top.ko}（${top.stress}分，${top.regime}），最低的是${low.ko}（${low.stress}分，${low.regime}）。`,
      `共同风险来自油价${wti ? `（WTI ${wti.value}，${wtiChange}）` : ''}以及全球基准${refName}的货币政策路径。`,
    ],
    tr: [
      `Başlıca ${rows.length} ekonominin (dünya GSYH’sinin yaklaşık %${coverage}’i) GSYH ağırlıklı ekonomik stres puanı ${globalStress} (${lvlText}) düzeyindedir.`,
      `Önümüzdeki 3 ayda politika faizi duruşu: ${counts.easing} gevşeme (${names('easing')}), ${counts.tightening} sıkılaşma (${names('tightening')}) ve ${counts.neutral} nötr (${names('neutral')}).`,
      `GSYH ağırlıklı politika duruş endeksi ${stSigned} ile "${stText}" seviyesindedir. Ağırlığı yüksek olan ${refName} duruşu küresel faiz ve kur yönünü belirler.`,
      `Ekonomik stresin en yüksek olduğu ekonomi ${top.ko} (${top.stress} puan, ${top.regime}), en düşük olduğu ekonomi ${low.ko} (${low.stress} puan, ${low.regime}).`,
      `Ortak riskler petrol fiyatları${wti ? ` (WTI ${wti.value}, ${wtiChange})` : ''} ve küresel referans ${refName} para politikası patikasıdır.`,
    ],
    id: [
      `Skor tekanan ekonomi tertimbang PDB dari ${rows.length} perekonomian utama (sekitar ${coverage}% PDB dunia) adalah ${globalStress} poin (${lvlText}).`,
      `Arah suku bunga kebijakan dalam 3 bulan ke depan: ${counts.easing} condong melonggar (${names('easing')}), ${counts.tightening} condong mengetat (${names('tightening')}), dan ${counts.neutral} netral (${names('neutral')}).`,
      `Indeks arah kebijakan tertimbang PDB sebesar ${stSigned}, yaitu "${stText}". Arah kebijakan ${refName} yang berbobot besar menentukan arah suku bunga global dan dolar.`,
      `Tekanan ekonomi tertinggi ada di ${top.ko} (${top.stress} poin, ${top.regime}) dan terendah di ${low.ko} (${low.stress} poin, ${low.regime}).`,
      `Risiko bersama adalah harga minyak${wti ? ` (WTI ${wti.value}, ${wtiChange})` : ''} dan jalur kebijakan moneter ${refName} sebagai acuan global.`,
    ],
    vi: [
      `Điểm căng thẳng kinh tế bình quân theo trọng số GDP của ${rows.length} nền kinh tế lớn (khoảng ${coverage}% GDP thế giới) là ${globalStress} điểm (${lvlText}).`,
      `Định hướng lãi suất chính sách trong 3 tháng tới: ${counts.easing} nền kinh tế nghiêng về nới lỏng (${names('easing')}), ${counts.tightening} nghiêng về thắt chặt (${names('tightening')}) và ${counts.neutral} trung lập (${names('neutral')}).`,
      `Chỉ số định hướng chính sách theo trọng số GDP là ${stSigned}, tương ứng "${stText}". Định hướng của ${refName}, nền kinh tế có tỷ trọng lớn, chi phối hướng đi của lãi suất toàn cầu và đồng đô la.`,
      `Căng thẳng kinh tế cao nhất ở ${top.ko} (${top.stress} điểm, ${top.regime}) và thấp nhất ở ${low.ko} (${low.stress} điểm, ${low.regime}).`,
      `Rủi ro chung là giá dầu${wti ? ` (WTI ${wti.value}, ${wtiChange})` : ''} và lộ trình chính sách tiền tệ của ${refName}, nền kinh tế tham chiếu toàn cầu.`,
    ],
  })
  const risks = rows.filter((r) => r.topRisk).map((r) => `${r.ko}: ${r.topRisk}`)

  const report: GlobalReport = { reference, rows, coverage, globalStress, globalLevel, stance, stanceText: stText, counts, summary, risks }
  cache.set(key, report)
  return report
}
