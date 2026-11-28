import { useMemo } from 'react'
import { biasLabel, pick } from '../data/i18n'
import { AS_OF, type ScenarioId } from '../data/mock'
import { buildGlobalReport } from '../data/global'
import type { Bias } from '../lib/global'
import { weightedMidpoint } from '../lib/markets'
import { expectedImpact, impactLabel } from '../lib/policy'
import { useData, useSettings } from './Settings'
import { RealGlobal, useReal } from './RealTabs'
import { LevelBadge, SectionTitle } from './ui'

const BIAS_CLASS: Record<Bias, string> = { easing: 'dovish', neutral: 'neutral', tightening: 'hawkish' }
const signed = (v: number, unit = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}${unit}`

/** 선택한 진단 국가의 상세 요약. 모든 탭의 핵심을 한 페이지로 모은다. */
function CountryDetail() {
  const { lang } = useSettings()
  const ds = useData()
  const { labels, scenarios, diagnosis, causes, prescriptions, marketAssets, occupations, behaviorPatterns } = ds
  const t = ds.getTarget('BOK')
  const ref = ds.getTarget('FED')
  const fx = ds.getTarget('USDKRW')
  const p = t.horizons['3M']
  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const occ = occupations.map((o) => ({ name: o.name, label: impactLabel(expectedImpact(o.scenarios, probs)) }))
  const winners = occ.filter((o) => o.label === 'favorable').map((o) => o.name)
  const losers = occ.filter((o) => o.label === 'unfavorable').map((o) => o.name)
  const warnings = behaviorPatterns.filter((b) => b.level === 'warning').map((b) => b.title)

  const ui = pick(lang, {
    ko: {
      title: `${labels.countryKo} 상세 진단`,
      rate3m: `3M 인상 ${p.up}% · 동결 ${p.hold}% · 인하 ${p.down}%`,
      refLabel: `글로벌 기준 · ${ref.name}`,
      ref3m: `3M 인상 ${ref.horizons['3M'].up}% · 인하 ${ref.horizons['3M'].down}%`,
      regime: `현재 국면: ${diagnosis.regime}. `,
      scenarios: '시나리오: ',
      causes: '핵심 원인',
      presc: '우선 해법',
      kpi: '확인 지표',
      markets: '자산시장 (3개월, 확률 가중)',
      occHouse: '직업군·가계',
      fav: '유리한 직업군: ',
      unfav: '불리한 직업군: ',
      warn: '경계할 가계 행동: ',
      none: '없음',
    },
    en: {
      title: `${labels.countryKo} Detailed Diagnosis`,
      rate3m: `3M Hike ${p.up}% · Hold ${p.hold}% · Cut ${p.down}%`,
      refLabel: `Global Benchmark · ${ref.name}`,
      ref3m: `3M Hike ${ref.horizons['3M'].up}% · Cut ${ref.horizons['3M'].down}%`,
      regime: `Current Regime: ${diagnosis.regime}. `,
      scenarios: 'Scenarios: ',
      causes: 'Core Drivers',
      presc: 'Priority Prescriptions',
      kpi: 'KPI',
      markets: 'Asset Markets (3M, Prob-Weighted)',
      occHouse: 'Occupations & Households',
      fav: 'Favorable occupations: ',
      unfav: 'Unfavorable occupations: ',
      warn: 'Household behaviors to watch: ',
      none: 'None',
    },
    ja: {
      title: `${labels.countryKo} 詳細診断`,
      rate3m: `3M 利上げ ${p.up}% · 据置 ${p.hold}% · 利下げ ${p.down}%`,
      refLabel: `グローバル基準 · ${ref.name}`,
      ref3m: `3M 利上げ ${ref.horizons['3M'].up}% · 利下げ ${ref.horizons['3M'].down}%`,
      regime: `現在の局面: ${diagnosis.regime}。`,
      scenarios: 'シナリオ: ',
      causes: '主な要因',
      presc: '優先処方箋',
      kpi: '確認指標',
      markets: '資産市場 (3か月、確率加重)',
      occHouse: '職業・家計',
      fav: '有利な職業群: ',
      unfav: '不利な職業群: ',
      warn: '警戒すべき家計行動: ',
      none: 'なし',
    },
    zh: {
      title: `${labels.countryKo} 详细诊断`,
      rate3m: `3M 加息 ${p.up}% · 维持 ${p.hold}% · 降息 ${p.down}%`,
      refLabel: `全球基准 · ${ref.name}`,
      ref3m: `3M 加息 ${ref.horizons['3M'].up}% · 降息 ${ref.horizons['3M'].down}%`,
      regime: `当前阶段: ${diagnosis.regime}。`,
      scenarios: '情景: ',
      causes: '核心原因',
      presc: '优先对策',
      kpi: '核查指标',
      markets: '资产市场 (3个月，概率加权)',
      occHouse: '职业与家庭',
      fav: '有利职业群: ',
      unfav: '不利职业群: ',
      warn: '需警惕的家庭行为: ',
      none: '无',
    },
    tr: {
      title: `${labels.countryKo} Detaylı Teşhis`,
      rate3m: `3A Artış ${p.up}% · Sabit ${p.hold}% · İndirim ${p.down}%`,
      refLabel: `Küresel Referans · ${ref.name}`,
      ref3m: `3A Artış ${ref.horizons['3M'].up}% · İndirim ${ref.horizons['3M'].down}%`,
      regime: `Mevcut Rejim: ${diagnosis.regime}. `,
      scenarios: 'Senaryolar: ',
      causes: 'Temel Nedenler',
      presc: 'Öncelikli Çözümler',
      kpi: 'Hedef Gösterge',
      markets: 'Varlık Piyasaları (3A, Olasılık Ağırlıklı)',
      occHouse: 'Meslekler ve Hanehalkı',
      fav: 'Avantajlı meslekler: ',
      unfav: 'Dezavantajlı meslekler: ',
      warn: 'Dikkat edilmesi gereken hane davranışları: ',
      none: 'Yok',
    },
    id: {
      title: `Diagnosis Rinci ${labels.countryKo}`,
      rate3m: `3M Naik ${p.up}% · Tahan ${p.hold}% · Turun ${p.down}%`,
      refLabel: `Acuan Global · ${ref.name}`,
      ref3m: `3M Naik ${ref.horizons['3M'].up}% · Turun ${ref.horizons['3M'].down}%`,
      regime: `Fase saat ini: ${diagnosis.regime}. `,
      scenarios: 'Skenario: ',
      causes: 'Penyebab Utama',
      presc: 'Solusi Prioritas',
      kpi: 'Indikator Pemantauan',
      markets: 'Pasar Aset (3 bulan, tertimbang probabilitas)',
      occHouse: 'Kelompok Pekerjaan & Rumah Tangga',
      fav: 'Kelompok pekerjaan yang diuntungkan: ',
      unfav: 'Kelompok pekerjaan yang dirugikan: ',
      warn: 'Perilaku rumah tangga yang perlu diwaspadai: ',
      none: 'Tidak ada',
    },
    vi: {
      title: `Chẩn đoán chi tiết ${labels.countryKo}`,
      rate3m: `3M Tăng ${p.up}% · Giữ nguyên ${p.hold}% · Giảm ${p.down}%`,
      refLabel: `Tham chiếu toàn cầu · ${ref.name}`,
      ref3m: `3M Tăng ${ref.horizons['3M'].up}% · Giảm ${ref.horizons['3M'].down}%`,
      regime: `Giai đoạn hiện tại: ${diagnosis.regime}. `,
      scenarios: 'Kịch bản: ',
      causes: 'Nguyên nhân chính',
      presc: 'Giải pháp ưu tiên',
      kpi: 'Chỉ số theo dõi',
      markets: 'Thị trường tài sản (3 tháng, theo trọng số xác suất)',
      occHouse: 'Nhóm nghề & hộ gia đình',
      fav: 'Nhóm nghề hưởng lợi: ',
      unfav: 'Nhóm nghề bất lợi: ',
      warn: 'Hành vi hộ gia đình cần cảnh giác: ',
      none: 'Không có',
    },
  })

  return (
    <section className="report-section">
      <h3 className="report-h">{ui.title}</h3>
      <div className="grid grid-3">
        <div className="card kpi">
          <span className="label">{t.name}</span>
          <span className="value">{t.current}</span>
          <span className="tiny muted">{ui.rate3m}</span>
        </div>
        <div className="card kpi">
          <span className="label">{ui.refLabel}</span>
          <span className="value">{ref.current}</span>
          <span className="tiny muted">{ui.ref3m}</span>
        </div>
        <div className="card kpi">
          <span className="label">{fx.name}</span>
          <span className="value">{fx.current}</span>
          <span className="tiny muted">{`3M ${fx.shortLabels.up} ${fx.horizons['3M'].up}% · ${fx.shortLabels.down} ${fx.horizons['3M'].down}%`}</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <p className="small">
          <strong>{ui.regime}</strong>
          {diagnosis.headline}
        </p>
        <p className="small" style={{ marginTop: 8 }}>
          <strong>{ui.scenarios}</strong>
          {scenarios.map((s) => `${s.ko} ${s.prob}%`).join(' · ')}
        </p>
      </div>

      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <div className="card">
          <h3>{ui.causes}</h3>
          <ul className="evidence">
            {causes.slice(0, 4).map((c) => (
              <li key={c.title}>{`[${c.scope}] ${c.title}`}</li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h3>{ui.presc}</h3>
          <ol className="evidence">
            {prescriptions.slice(0, 3).map((x) => (
              <li key={x.priority}>{`${x.action} (${ui.kpi}: ${x.kpi})`}</li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>{ui.markets}</h3>
          <table>
            <tbody>
              {marketAssets.map((a) => {
                const v = weightedMidpoint(a.scenarios, probs)
                return (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td className={`num ${v > 0 ? 'move-up-good' : v < 0 ? 'move-down-bad' : ''}`}>{signed(v)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>{ui.occHouse}</h3>
          <p className="small">
            <strong>{ui.fav}</strong>
            {winners.join(', ') || ui.none}
          </p>
          <p className="small" style={{ marginTop: 6 }}>
            <strong>{ui.unfav}</strong>
            {losers.join(', ') || ui.none}
          </p>
          <p className="small" style={{ marginTop: 6 }}>
            <strong>{ui.warn}</strong>
            {warnings.join(', ') || ui.none}
          </p>
        </div>
      </div>
    </section>
  )
}

/** 실데이터(발표 통계)가 있으면 그것만, 없으면 예시 리포트를 보여 준다 */
export function Global() {
  return useReal()?.world ? <RealGlobal /> : <GlobalSample />
}

function GlobalSample() {
  const { reference, lang, t } = useSettings()
  const ds = useData()
  const report = useMemo(() => buildGlobalReport(reference, lang), [reference, lang])
  const refName = ds.labels.refKo

  const ui = pick(lang, {
    ko: {
      title: '전세계 전망·리포트',
      desc: '7개 경제권 데이터셋을 같은 글로벌 기준으로 합쳐 세계 경제 상황을 요약하고, PDF로 저장할 수 있게 만든 리포트입니다.',
      repTitle: '전세계 경제 전망 리포트',
      meta: `기준 ${AS_OF.generatedAt} · 데이터 vintage ${AS_OF.vintage} · ${AS_OF.runId} · 글로벌 기준 ${refName}`,
      mockBadge: '예시(Mock) 데이터 · 실제 전망이나 투자 권유가 아닙니다',
      sec1: '1. 한눈에 보기',
      gdpStress: 'GDP 가중 경기 스트레스',
      stanceIdx: '정책 기조 지수 (−1 긴축 ~ +1 완화)',
      countsLabel: '완화 · 중립 · 긴축',
      countsSub: '3개월 정책금리 기조 국가 수',
      covLabel: '포함 범위',
      covVal: `${report.rows.length}개국`,
      covSub: `세계 GDP의 약 ${report.coverage}%`,
      sec2: '2. 국가별 전망 (향후 3개월)',
      thCountry: '국가',
      thRate: '정책금리',
      thUp: '인상',
      thHold: '동결',
      thDown: '인하',
      thBias: '기조',
      thStress: '경기 스트레스',
      thRegime: '국면',
      biasNote: '기조: 인하 확률 − 인상 확률이 +10%p 이상이면 완화 쪽, −10%p 이하면 긴축 쪽입니다. 가중치는 세계 GDP 비중(대략적인 예시 값)입니다.',
      sec3: '3. 국가별로 지켜볼 조건',
      foot: '이 리포트는 예시(Mock) 데이터로 만든 데모이며 실제 경제 전망이나 투자 권유가 아닙니다. 투자 판단과 그 책임은 이용자에게 있습니다. 가상 연설·정책 평가는 AI가 쓴 예시이며 실제 기관의 입장이 아닙니다.',
    },
    en: {
      title: 'Global Outlook & Report',
      desc: 'Synthesizes all 7 economies against a common global benchmark into an executive summary that can be saved as an A4 PDF.',
      repTitle: 'Global Economic Outlook Report',
      meta: `As of ${AS_OF.generatedAt} · Data vintage ${AS_OF.vintage} · ${AS_OF.runId} · Global benchmark: ${refName}`,
      mockBadge: 'Sample (Mock) Data · Not an actual economic forecast or investment advice',
      sec1: '1. Executive Summary',
      gdpStress: 'GDP-Weighted Economic Stress',
      stanceIdx: 'Policy Stance Index (−1 Tightening to +1 Easing)',
      countsLabel: 'Easing · Neutral · Tightening',
      countsSub: 'Economies by 3M policy rate bias',
      covLabel: 'Coverage',
      covVal: `${report.rows.length} economies`,
      covSub: `~${report.coverage}% of world GDP`,
      sec2: '2. Country-by-Country Outlook (Next 3 Months)',
      thCountry: 'Economy',
      thRate: 'Policy Rate',
      thUp: 'Hike',
      thHold: 'Hold',
      thDown: 'Cut',
      thBias: 'Bias',
      thStress: 'Economic Stress',
      thRegime: 'Regime',
      biasNote: 'Bias rule: Easing if Cut − Hike ≥ +10%p; Tightening if ≤ −10%p. Weights reflect approximate share of world GDP.',
      sec3: '3. Key Conditions to Watch by Economy',
      foot: 'This report is a demo generated from sample (mock) data and does not constitute an actual economic forecast or investment advice. Simulated speeches and policy evaluations are AI-generated examples and do not represent official central bank positions.',
    },
    ja: {
      title: '世界経済見通し・レポート',
      desc: '7つの経済圏データセットを同一のグローバル基準で統合して世界経済を要約し、PDFとして保存できるレポートです。',
      repTitle: '世界経済見通しレポート',
      meta: `基準 ${AS_OF.generatedAt} · データ vintage ${AS_OF.vintage} · ${AS_OF.runId} · グローバル基準 ${refName}`,
      mockBadge: 'サンプル(Mock)データ · 実際の見通しや投資勧誘ではありません',
      sec1: '1. 全体サマリー',
      gdpStress: 'GDP加重景気ストレス',
      stanceIdx: '政策スタンス指数 (−1 引締め ~ +1 緩和)',
      countsLabel: '緩和 · 中立 · 引締め',
      countsSub: '3か月政策金利スタンス別の国・地域数',
      covLabel: '対象範囲',
      covVal: `${report.rows.length}か国・地域`,
      covSub: `世界GDPの約${report.coverage}%`,
      sec2: '2. 国・地域別の見通し (今後3か月)',
      thCountry: '国・地域',
      thRate: '政策金利',
      thUp: '利上げ',
      thHold: '据置',
      thDown: '利下げ',
      thBias: 'スタンス',
      thStress: '景気ストレス',
      thRegime: '局面',
      biasNote: 'スタンス: 利下げ確率 − 利上げ確率が+10%p以上なら緩和寄り、−10%p以下なら引締め寄りです。重みは世界GDP比率(概算例)です。',
      sec3: '3. 国・地域別の注視条件',
      foot: '本レポートはサンプル(Mock)データで作成したデモであり、実際の経済見通しや投資勧誘ではありません。仮想演説・政策評価はAIが作成した例であり、実際の機関の公式見解ではありません。',
    },
    zh: {
      title: '全球展望与报告',
      desc: '将7个经济体的数据集按同一全球基准汇总，概述世界经济形势，并可保存为PDF报告。',
      repTitle: '全球经济展望报告',
      meta: `基准 ${AS_OF.generatedAt} · 数据版本 ${AS_OF.vintage} · ${AS_OF.runId} · 全球基准 ${refName}`,
      mockBadge: '示例(Mock)数据 · 并非真实预测或投资建议',
      sec1: '1. 核心概览',
      gdpStress: 'GDP加权经济压力',
      stanceIdx: '政策取向指数 (−1 紧缩 ~ +1 宽松)',
      countsLabel: '宽松 · 中性 · 紧缩',
      countsSub: '未来3个月政策利率取向经济体数量',
      covLabel: '覆盖范围',
      covVal: `${report.rows.length}个经济体`,
      covSub: `约占全球GDP的 ${report.coverage}%`,
      sec2: '2. 各经济体展望 (未来3个月)',
      thCountry: '经济体',
      thRate: '政策利率',
      thUp: '加息',
      thHold: '维持',
      thDown: '降息',
      thBias: '取向',
      thStress: '经济压力',
      thRegime: '阶段',
      biasNote: '取向规则：降息概率 − 加息概率 ≥ +10%p 为偏宽松，≤ −10%p 为偏紧缩。权重为全球GDP占比（近似示例值）。',
      sec3: '3. 各经济体重点观察条件',
      foot: '本报告为基于示例(Mock)数据制作的演示，不构成真实经济预测或投资建议。模拟演讲与政策评估均为AI生成的示例，不代表相关机构的真实立场。',
    },
    tr: {
      title: 'Küresel Görünüm ve Rapor',
      desc: '7 büyük ekonominin veri setlerini ortak bir küresel referansla birleştirerek dünya ekonomisini özetleyen ve PDF olarak kaydedilebilen rapor.',
      repTitle: 'Küresel Ekonomik Görünüm Raporu',
      meta: `Tarih ${AS_OF.generatedAt} · Veri vintage ${AS_OF.vintage} · ${AS_OF.runId} · Küresel referans: ${refName}`,
      mockBadge: 'Örnek (Mock) Veri · Gerçek tahmin veya yatırım tavsiyesi değildir',
      sec1: '1. Genel Bakış',
      gdpStress: 'GSYİH Ağırlıklı Ekonomik Stres',
      stanceIdx: 'Politika Duruş Endeksi (−1 Sıkılaşma ~ +1 Gevşeme)',
      countsLabel: 'Gevşeme · Nötr · Sıkılaşma',
      countsSub: '3 aylık politika faizi eğilimine göre ülke sayısı',
      covLabel: 'Kapsam',
      covVal: `${report.rows.length} ekonomi`,
      covSub: `Dünya GSYİH'sinin ~%${report.coverage}'i`,
      sec2: '2. Ülkelere Göre Görünüm (Gelecek 3 Ay)',
      thCountry: 'Ülke',
      thRate: 'Politika Faizi',
      thUp: 'Artış',
      thHold: 'Sabit',
      thDown: 'İndirim',
      thBias: 'Eğilim',
      thStress: 'Ekonomik Stres',
      thRegime: 'Rejim',
      biasNote: 'Eğilim: İndirim olasılığı − Artış olasılığı ≥ +10%p ise gevşeme, ≤ −10%p ise sıkılaşma eğilimi. Ağırlıklar yaklaşık dünya GSYİH paylarıdır.',
      sec3: '3. Ülkelere Göre İzlenecek Koşullar',
      foot: 'Bu rapor örnek (mock) verilerle oluşturulmuş bir demodur; gerçek ekonomik tahmin veya yatırım tavsiyesi değildir. Kurgusal konuşmalar ve politika değerlendirmeleri yapay zekâ tarafından üretilmiş örneklerdir.',
    },
    id: {
      title: 'Prospek & Laporan Global',
      desc: 'Laporan yang menggabungkan dataset 7 perekonomian dengan satu acuan global yang sama untuk merangkum ekonomi dunia, dan dapat disimpan sebagai PDF.',
      repTitle: 'Laporan Prospek Ekonomi Global',
      meta: `Per ${AS_OF.generatedAt} · Vintage data ${AS_OF.vintage} · ${AS_OF.runId} · Acuan global: ${refName}`,
      mockBadge: 'Data contoh (Mock) · Bukan prakiraan ekonomi riil atau ajakan berinvestasi',
      sec1: '1. Ringkasan',
      gdpStress: 'Tekanan Ekonomi Tertimbang PDB',
      stanceIdx: 'Indeks Sikap Kebijakan (−1 pengetatan ~ +1 pelonggaran)',
      countsLabel: 'Pelonggaran · Netral · Pengetatan',
      countsSub: 'Jumlah negara menurut kecenderungan suku bunga kebijakan 3 bulan',
      covLabel: 'Cakupan',
      covVal: `${report.rows.length} perekonomian`,
      covSub: `~${report.coverage}% PDB dunia`,
      sec2: '2. Prospek per Negara (3 bulan ke depan)',
      thCountry: 'Negara',
      thRate: 'Suku Bunga Kebijakan',
      thUp: 'Naik',
      thHold: 'Tahan',
      thDown: 'Turun',
      thBias: 'Kecenderungan',
      thStress: 'Tekanan Ekonomi',
      thRegime: 'Fase',
      biasNote: 'Aturan kecenderungan: probabilitas turun − probabilitas naik ≥ +10%p berarti condong longgar, ≤ −10%p berarti condong ketat. Bobot adalah pangsa PDB dunia (nilai contoh perkiraan).',
      sec3: '3. Kondisi yang Perlu Dipantau per Negara',
      foot: 'Laporan ini adalah demo yang dibuat dari data contoh (Mock) dan bukan merupakan prakiraan ekonomi riil maupun ajakan berinvestasi. Pidato simulasi dan penilaian kebijakan adalah contoh buatan AI dan tidak mewakili posisi resmi lembaga terkait.',
    },
    vi: {
      title: 'Triển vọng & báo cáo toàn cầu',
      desc: 'Báo cáo tổng hợp bộ dữ liệu của 7 nền kinh tế theo cùng một chuẩn tham chiếu toàn cầu để tóm lược kinh tế thế giới, có thể lưu thành PDF.',
      repTitle: 'Báo cáo triển vọng kinh tế toàn cầu',
      meta: `Tính đến ${AS_OF.generatedAt} · Vintage dữ liệu ${AS_OF.vintage} · ${AS_OF.runId} · Tham chiếu toàn cầu: ${refName}`,
      mockBadge: 'Dữ liệu ví dụ (Mock) · Không phải dự báo kinh tế thực tế hay khuyến nghị đầu tư',
      sec1: '1. Tổng quan',
      gdpStress: 'Căng thẳng kinh tế theo trọng số GDP',
      stanceIdx: 'Chỉ số lập trường chính sách (−1 thắt chặt ~ +1 nới lỏng)',
      countsLabel: 'Nới lỏng · Trung lập · Thắt chặt',
      countsSub: 'Số quốc gia theo thiên hướng lãi suất điều hành 3 tháng',
      covLabel: 'Phạm vi',
      covVal: `${report.rows.length} nền kinh tế`,
      covSub: `~${report.coverage}% GDP thế giới`,
      sec2: '2. Triển vọng theo quốc gia (3 tháng tới)',
      thCountry: 'Quốc gia',
      thRate: 'Lãi suất điều hành',
      thUp: 'Tăng',
      thHold: 'Giữ nguyên',
      thDown: 'Giảm',
      thBias: 'Thiên hướng',
      thStress: 'Căng thẳng kinh tế',
      thRegime: 'Giai đoạn',
      biasNote: 'Quy tắc thiên hướng: xác suất giảm − xác suất tăng ≥ +10%p là thiên về nới lỏng, ≤ −10%p là thiên về thắt chặt. Trọng số là tỷ trọng GDP thế giới (giá trị ví dụ gần đúng).',
      sec3: '3. Điều kiện cần theo dõi theo từng quốc gia',
      foot: 'Báo cáo này là bản demo dựng từ dữ liệu ví dụ (Mock), không phải dự báo kinh tế thực tế hay khuyến nghị đầu tư. Bài phát biểu mô phỏng và đánh giá chính sách là ví dụ do AI tạo ra, không đại diện cho quan điểm chính thức của các cơ quan liên quan.',
    },
  })

  return (
    <>
      <SectionTitle
        title={ui.title}
        desc={ui.desc}
        right={
          <button type="button" className="btn primary no-print" onClick={() => window.print()}>
            {`⤓ ${t('rep.print')}`}
          </button>
        }
      />
      <p className="note no-print" style={{ marginTop: -10 }}>
        {t('rep.printHint')}
      </p>

      <article className="report">
        <header className="report-head">
          <h2>{ui.repTitle}</h2>
          <p className="small muted">{ui.meta}</p>
          <p className="tiny">
            <span className="badge watch">{ui.mockBadge}</span>
          </p>
        </header>

        <section className="report-section">
          <h3 className="report-h">{ui.sec1}</h3>
          <div className="grid grid-4">
            <div className="card kpi">
              <span className="label">{ui.gdpStress}</span>
              <span className="value">{report.globalStress}</span>
              <LevelBadge level={report.globalLevel} />
            </div>
            <div className="card kpi">
              <span className="label">{ui.stanceIdx}</span>
              <span className="value">{`${report.stance > 0 ? '+' : ''}${report.stance.toFixed(2)}`}</span>
              <span className="tiny muted">{report.stanceText}</span>
            </div>
            <div className="card kpi">
              <span className="label">{ui.countsLabel}</span>
              <span className="value">{`${report.counts.easing} · ${report.counts.neutral} · ${report.counts.tightening}`}</span>
              <span className="tiny muted">{ui.countsSub}</span>
            </div>
            <div className="card kpi">
              <span className="label">{ui.covLabel}</span>
              <span className="value">{ui.covVal}</span>
              <span className="tiny muted">{ui.covSub}</span>
            </div>
          </div>
          <div className="card" style={{ marginTop: 12 }}>
            {report.summary.map((s) => (
              <p key={s} className="small" style={{ marginTop: 6 }}>
                {s}
              </p>
            ))}
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h">{ui.sec2}</h3>
          <div className="card table-wrap">
            <table className="wrap-cells">
              <thead>
                <tr>
                  <th>{ui.thCountry}</th>
                  <th>{ui.thRate}</th>
                  <th className="num">{ui.thUp}</th>
                  <th className="num">{ui.thHold}</th>
                  <th className="num">{ui.thDown}</th>
                  <th>{ui.thBias}</th>
                  <th>{ui.thStress}</th>
                  <th>{ui.thRegime}</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.code}>
                    <td>{`${r.flag} ${r.ko}`}</td>
                    <td>
                      <span className="small">{r.rateTitle}</span>
                      <br />
                      <strong className="num">{r.current}</strong>
                    </td>
                    <td className="num">{`${r.probs.up}%`}</td>
                    <td className="num">{`${r.probs.hold}%`}</td>
                    <td className="num">{`${r.probs.down}%`}</td>
                    <td>
                      <span className={`badge ${BIAS_CLASS[r.bias]}`}>{biasLabel(r.bias, lang)}</span>
                    </td>
                    <td>
                      <span className="num">{r.stress}</span> <LevelBadge level={r.level} />
                    </td>
                    <td className="small">{r.regime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">{ui.biasNote}</p>
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h">{ui.sec3}</h3>
          <div className="card">
            <ul className="evidence">
              {report.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </section>

        <CountryDetail />

        <footer className="report-foot tiny muted">{ui.foot}</footer>
      </article>
    </>
  )
}
