import { useMemo, useState } from 'react'
import { pick, pressureLabelText, trendLabel, verdictLabel } from '../data/i18n'
import type { AgentCard, AgentId } from '../data/mock'
import { policyPressureIndex, pressureToProbabilities, toPercentages, type Direction } from '../lib/finance'
import { formatSigned } from '../lib/format'
import { useLive } from '../lib/liveData'
import { PressureGauge, Sparkline, StackedBar } from './charts'
import { useData, useSettings } from './Settings'
import { DIRECTION_COLOR, DirectionBadge, directionText, Meter, SectionTitle } from './ui'

function sampleAgentJson(agents: AgentCard[], target: string): string {
  const a = agents[0]
  return JSON.stringify(
    {
      agent: a.id,
      target,
      direction: a.direction,
      strength: a.strength,
      confidence: a.confidence,
      trend: a.trend,
      key_drivers: a.indicators.slice(0, 2).map((i) => ({
        indicator: i.name,
        value: i.value,
        surprise: i.surprise ?? null,
        zscore: i.zscore ?? null,
      })),
      rationale: a.summary,
      prompt_version: 'inflation@v1',
    },
    null,
    2,
  )
}

const ROLE_KO: Record<AgentId, string> = {
  inflation: '물가 분석 에이전트',
  growth: '성장 분석 에이전트',
  labor: '고용 분석 에이전트',
  financial: '금융환경 분석 에이전트',
  global: '대외·지정학 분석 에이전트',
  centralbank: '중앙은행 분석 에이전트',
}

export function Agents() {
  const { lang } = useSettings()
  const [overrides, setOverrides] = useState<Partial<Record<AgentId, Direction>>>({})
  const { agents, crossChecks, getTarget, labels, isBase } = useData()
  const livePayload = useLive()
  // 실데이터가 이 화면의 에이전트에 실제로 적용됐을 때만 출처를 보여 준다(한국 선택 시)
  const live = livePayload !== null && agents.some((a) => a.live) ? livePayload : null
  const lv = pick(lang, {
    ko: { prov: '이 판단의 출처', meeting: '대상 회의', vintage: '데이터 기준일', generated: '생성 시각', model: '확률 모형', llm: 'LLM', index: '압력 지수', hash: '동결 해시', run: '실행 ID', llmSrc: 'LLM 판단', ruleSrc: '규칙 기반 신호', abstain: '판단 제외', drivers: '판단에 쓴 수치', score: '점수 계산', notes: '처리 기록', asOf: '기준', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `방향(${d}) × 강도 ${s} = ${sc} · 가중치 ${w} → 기여 ${c}` },
    en: { prov: 'Where this assessment comes from', meeting: 'Target meeting', vintage: 'Data as of', generated: 'Generated', model: 'Probability model', llm: 'LLM', index: 'Pressure index', hash: 'Freeze hash', run: 'Run ID', llmSrc: 'LLM assessment', ruleSrc: 'Rule-based signal', abstain: 'Excluded', drivers: 'Figures used', score: 'Score', notes: 'Processing notes', asOf: 'as of', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `direction (${d}) × strength ${s} = ${sc} · weight ${w} → contribution ${c}` },
    ja: { prov: 'この判断の出所', meeting: '対象会合', vintage: 'データ基準日', generated: '生成時刻', model: '確率モデル', llm: 'LLM', index: '圧力指数', hash: '凍結ハッシュ', run: '実行ID', llmSrc: 'LLM判断', ruleSrc: 'ルールベース信号', abstain: '判断から除外', drivers: '判断に用いた数値', score: 'スコア計算', notes: '処理記録', asOf: '基準', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `方向(${d}) × 強度 ${s} = ${sc} · ウェイト ${w} → 寄与 ${c}` },
    zh: { prov: '该判断的来源', meeting: '目标会议', vintage: '数据基准日', generated: '生成时间', model: '概率模型', llm: 'LLM', index: '压力指数', hash: '冻结哈希', run: '运行ID', llmSrc: 'LLM判断', ruleSrc: '规则信号', abstain: '未纳入判断', drivers: '判断所用数值', score: '得分计算', notes: '处理记录', asOf: '基准', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `方向(${d}) × 强度 ${s} = ${sc} · 权重 ${w} → 贡献 ${c}` },
    tr: { prov: 'Bu değerlendirmenin kaynağı', meeting: 'Hedef toplantı', vintage: 'Veri tarihi', generated: 'Oluşturulma', model: 'Olasılık modeli', llm: 'LLM', index: 'Baskı endeksi', hash: 'Dondurma özeti', run: 'Çalıştırma ID', llmSrc: 'LLM değerlendirmesi', ruleSrc: 'Kural tabanlı sinyal', abstain: 'Hariç tutuldu', drivers: 'Kullanılan rakamlar', score: 'Puan hesabı', notes: 'İşlem notları', asOf: 'tarih', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `yön (${d}) × güç ${s} = ${sc} · ağırlık ${w} → katkı ${c}` },
    id: { prov: 'Asal penilaian ini', meeting: 'Rapat sasaran', vintage: 'Data per', generated: 'Dibuat', model: 'Model probabilitas', llm: 'LLM', index: 'Indeks tekanan', hash: 'Hash pembekuan', run: 'ID eksekusi', llmSrc: 'Penilaian LLM', ruleSrc: 'Sinyal berbasis aturan', abstain: 'Tidak disertakan', drivers: 'Angka yang dipakai', score: 'Perhitungan skor', notes: 'Catatan pemrosesan', asOf: 'per', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `arah (${d}) × kekuatan ${s} = ${sc} · bobot ${w} → kontribusi ${c}` },
    vi: { prov: 'Nguồn của đánh giá này', meeting: 'Cuộc họp mục tiêu', vintage: 'Dữ liệu tính đến', generated: 'Thời điểm tạo', model: 'Mô hình xác suất', llm: 'LLM', index: 'Chỉ số áp lực', hash: 'Mã băm đóng băng', run: 'ID lần chạy', llmSrc: 'Đánh giá của LLM', ruleSrc: 'Tín hiệu theo quy tắc', abstain: 'Không tính', drivers: 'Số liệu đã dùng', score: 'Cách tính điểm', notes: 'Ghi chú xử lý', asOf: 'tính đến', scoreF: (d: string, s: string, sc: string, w: string, c: string) => `hướng (${d}) × cường độ ${s} = ${sc} · trọng số ${w} → đóng góp ${c}` },
  })
  const BASE_INDEX = useMemo(() => policyPressureIndex(agents), [agents])
  const rateTitle = `${labels.cb} ${labels.rateName}`
  const bok = getTarget('BOK')
  const anchor = bok.horizons['3M']

  const current = useMemo(
    () => policyPressureIndex(agents.map((a) => ({ ...a, direction: overrides[a.id] ?? a.direction }))),
    [overrides, agents],
  )
  const probs = pressureToProbabilities(current, { p0: BASE_INDEX, probs: anchor })
  const [up, hold, down] = toPercentages([probs.up, probs.hold, probs.down])
  const changed = Object.keys(overrides).length > 0

  const setOverride = (id: AgentId, value: string) => {
    setOverrides((prev) => {
      const next = { ...prev }
      if (value === 'HAWKISH' || value === 'NEUTRAL' || value === 'DOVISH') next[id] = value
      else delete next[id]
      return next
    })
  }

  const ui = pick(lang, {
    ko: {
      orchTitle: '오케스트레이터 종합',
      orchDesc: `6개 에이전트 판단을 가중 합산한 정책 압력 지수와 ${rateTitle} 3M 확률입니다.`,
      pressureTitle: '정책 압력 지수',
      reset: '가정 초기화',
      formulaNote: '계산식: Σ(가중치 × 신뢰도 × 강도 × 방향) ÷ Σ(가중치 × 신뢰도). 방향은 긴축 +1, 중립 0, 완화 −1입니다.',
      probTitle: `${rateTitle} 3M 확률${changed ? ' (가정 반영)' : ''}`,
      probDesc: '아래 카드에서 에이전트 판단을 바꾸면 압력 지수와 확률을 바로 다시 계산합니다. 확률은 코드(다항 로지스틱)가 계산하고, LLM은 해석과 서술만 맡습니다.',
      origProb: `원래 확률: 인하 ${anchor.down}% · 동결 ${anchor.hold}% · 인상 ${anchor.up}%`,
      sixTitle: '6대 전문 에이전트',
      sixDesc: '각 에이전트는 방향·강도·신뢰도를 정형 JSON으로 냅니다. 지표 수치는 코드가 미리 계산한 값입니다.',
      strength: '강도',
      confidence: '신뢰도',
      surprise: '서프라이즈',
      whatIf: '판단 가정 변경',
      trend: '추세',
      weight: '가중치',
      keepDefault: (d: string) => `에이전트 판단 그대로 (${d})`,
      assumeHawk: '긴축으로 가정',
      assumeNeutral: '중립으로 가정',
      assumeDove: '완화로 가정',
      ccTitle: '뉴스-지표 교차검증',
      ccDesc: '뉴스 서술을 실제 지표와 대조해 과장된 뉴스의 가중치를 낮춥니다.',
      articles: (n: number) => `관련 기사 ${n}건 (최근 7일)`,
      event: '이벤트',
      duration: '지속',
      newsWeight: '뉴스 가중치',
      jsonSummary: '정형 출력 예시 보기 (물가 에이전트 JSON)',
    },
    en: {
      orchTitle: 'Orchestrator Synthesis',
      orchDesc: `Weighted policy pressure index across all 6 specialist agents and 3M probabilities for ${rateTitle}.`,
      pressureTitle: 'Policy Pressure Index',
      reset: 'Reset Overrides',
      formulaNote: 'Formula: Σ(weight × confidence × strength × direction) ÷ Σ(weight × confidence), where Hawkish = +1, Neutral = 0, Dovish = −1.',
      probTitle: `${rateTitle} 3M Probability${changed ? ' (With Overrides)' : ''}`,
      probDesc: 'Override any agent stance below to recalculate the pressure index and probabilities in real time. Probabilities are computed deterministically (multinomial logit); the LLM only writes narrative interpretation.',
      origProb: `Baseline probability: Cut ${anchor.down}% · Hold ${anchor.hold}% · Hike ${anchor.up}%`,
      sixTitle: 'Six Specialist Analyst Agents',
      sixDesc: 'Each agent outputs direction, strength, and confidence as structured JSON. Indicator values are pre-computed by deterministic code.',
      strength: 'Strength',
      confidence: 'Confidence',
      surprise: 'Surprise',
      whatIf: 'What-if Stance Override',
      trend: 'Trend',
      weight: 'Weight',
      keepDefault: (d: string) => `Keep agent stance (${d})`,
      assumeHawk: 'Assume Hawkish',
      assumeNeutral: 'Assume Neutral',
      assumeDove: 'Assume Dovish',
      ccTitle: 'News vs. Indicator Cross-Validation',
      ccDesc: 'Cross-checks media narratives against hard macroeconomic indicators to down-weight exaggerated news.',
      articles: (n: number) => `${n} related articles (last 7 days)`,
      event: 'Event',
      duration: 'Duration',
      newsWeight: 'News weight',
      jsonSummary: 'View Structured Output Sample (Inflation Agent JSON)',
    },
    ja: {
      orchTitle: 'オーケストレーター総合',
      orchDesc: `6つのエージェント判断を加重合算した政策圧力指数と${rateTitle}の3M確率です。`,
      pressureTitle: '政策圧力指数',
      reset: '仮定をリセット',
      formulaNote: '計算式: Σ(重み × 信頼度 × 強度 × 方向) ÷ Σ(重み × 信頼度)。方向はタカ派 +1、中立 0、ハト派 −1です。',
      probTitle: `${rateTitle} 3M確率${changed ? ' (仮定反映)' : ''}`,
      probDesc: '下のカードでエージェント判断を変更すると、圧力指数と確率を即座に再計算します。確率はコード(多項ロジスティック)が計算し、LLMは解釈と叙述のみを担当します。',
      origProb: `元の確率: 利下げ ${anchor.down}% · 据置 ${anchor.hold}% · 利上げ ${anchor.up}%`,
      sixTitle: '6大専門エージェント',
      sixDesc: '各エージェントは方向・強度・信頼度を構造化JSONで出力します。指標数値はコードが事前計算した値です。',
      strength: '強度',
      confidence: '信頼度',
      surprise: 'サプライズ',
      whatIf: 'What-if 判断仮定',
      trend: 'トレンド',
      weight: '重み',
      keepDefault: (d: string) => `エージェント判断のまま (${d})`,
      assumeHawk: 'タカ派と仮定',
      assumeNeutral: '中立と仮定',
      assumeDove: 'ハト派と仮定',
      ccTitle: 'ニュース・指標の相互検証',
      ccDesc: 'ニュースの論調を実際の指標と照合し、誇張されたニュースの重みを下げます。',
      articles: (n: number) => `関連記事 ${n}件 (直近7日)`,
      event: 'イベント',
      duration: '持続',
      newsWeight: 'ニュース重み',
      jsonSummary: '構造化出力の例を見る (物価エージェントJSON)',
    },
    zh: {
      orchTitle: '编排器综合评估',
      orchDesc: `加权汇总6个专业AI代理判断得出的政策压力指数及${rateTitle} 3M概率。`,
      pressureTitle: '政策压力指数',
      reset: '重置假设',
      formulaNote: '计算公式：Σ(权重 × 可信度 × 强度 × 方向) ÷ Σ(权重 × 可信度)。方向：鹰派 +1，中性 0，鸽派 −1。',
      probTitle: `${rateTitle} 3M 概率${changed ? ' (已应用假设)' : ''}`,
      probDesc: '在下方卡片中修改代理判断即可实时重新计算压力指数与概率。概率由确定性代码（多项逻辑回归）计算，LLM仅负责解释与叙述。',
      origProb: `原始概率：降息 ${anchor.down}% · 维持 ${anchor.hold}% · 加息 ${anchor.up}%`,
      sixTitle: '六大专业分析代理',
      sixDesc: '各代理以结构化JSON输出方向、强度与可信度。指标数值均由代码预先计算。',
      strength: '强度',
      confidence: '可信度',
      surprise: '预期差',
      whatIf: 'What-if 判断假设',
      trend: '趋势',
      weight: '权重',
      keepDefault: (d: string) => `保持代理原判断 (${d})`,
      assumeHawk: '假设为鹰派',
      assumeNeutral: '假设为中性',
      assumeDove: '假设为鸽派',
      ccTitle: '新闻与指标交叉验证',
      ccDesc: '将新闻叙事与实际指标对照，降低夸大报道的权重。',
      articles: (n: number) => `相关报道 ${n}篇 (近7日)`,
      event: '事件',
      duration: '持续期',
      newsWeight: '新闻权重',
      jsonSummary: '查看结构化输出示例 (通胀代理 JSON)',
    },
    tr: {
      orchTitle: 'Orkestratör Sentezi',
      orchDesc: `6 uzman ajanın ağırlıklı politika baskı endeksi ve ${rateTitle} 3A olasılıkları.`,
      pressureTitle: 'Politika Baskı Endeksi',
      reset: 'Varsayımları Sıfırla',
      formulaNote: 'Formül: Σ(ağırlık × güven × güç × yön) ÷ Σ(ağırlık × güven). Yön: Şahin +1, Nötr 0, Güvercin −1.',
      probTitle: `${rateTitle} 3A Olasılığı${changed ? ' (Varsayım Uygulandı)' : ''}`,
      probDesc: 'Baskı endeksini ve olasılıkları anında yeniden hesaplamak için aşağıdaki kartlardan ajan görüşünü değiştirin. Olasılıklar kod (multinomial lojit) tarafından hesaplanır; LLM yalnızca yorum üretir.',
      origProb: `Başlangıç olasılığı: İndirim ${anchor.down}% · Sabit ${anchor.hold}% · Artış ${anchor.up}%`,
      sixTitle: 'Altı Uzman Analist Ajan',
      sixDesc: 'Her ajan yön, güç ve güven değerlerini yapılandırılmış JSON olarak üretir. Gösterge rakamları kod tarafından önceden hesaplanır.',
      strength: 'Güç',
      confidence: 'Güven',
      surprise: 'Sürpriz',
      whatIf: 'What-if Görüş Varsayımı',
      trend: 'Eğilim',
      weight: 'Ağırlık',
      keepDefault: (d: string) => `Ajan görüşünü koru (${d})`,
      assumeHawk: 'Şahin varsay',
      assumeNeutral: 'Nötr varsay',
      assumeDove: 'Güvercin varsay',
      ccTitle: 'Haber–Gösterge Çapraz Doğrulaması',
      ccDesc: 'Abartılı haberlerin ağırlığını düşürmek için medya anlatılarını gerçek göstergelerle karşılaştırır.',
      articles: (n: number) => `${n} ilgili haber (son 7 gün)`,
      event: 'Olay',
      duration: 'Süre',
      newsWeight: 'Haber ağırlığı',
      jsonSummary: 'Yapılandırılmış Çıktı Örneğini Gör (Enflasyon Ajanı JSON)',
    },
    id: {
      orchTitle: 'Sintesis Orchestrator',
      orchDesc: `Indeks tekanan kebijakan tertimbang dari 6 agen spesialis dan probabilitas 3M untuk ${rateTitle}.`,
      pressureTitle: 'Indeks Tekanan Kebijakan',
      reset: 'Reset Asumsi',
      formulaNote: 'Rumus: Σ(bobot × keyakinan × kekuatan × arah) ÷ Σ(bobot × keyakinan). Arah: Hawkish +1, Netral 0, Dovish −1.',
      probTitle: `Probabilitas 3M ${rateTitle}${changed ? ' (asumsi diterapkan)' : ''}`,
      probDesc: 'Ubah sikap agen pada kartu di bawah untuk menghitung ulang indeks tekanan dan probabilitas secara langsung. Probabilitas dihitung oleh kode (logit multinomial); LLM hanya menulis interpretasi.',
      origProb: `Probabilitas awal: Turun ${anchor.down}% · Tahan ${anchor.hold}% · Naik ${anchor.up}%`,
      sixTitle: 'Enam Agen Analis Spesialis',
      sixDesc: 'Setiap agen menghasilkan arah, kekuatan, dan keyakinan sebagai JSON terstruktur. Angka indikator dihitung lebih dulu oleh kode.',
      strength: 'Kekuatan',
      confidence: 'Keyakinan',
      surprise: 'Kejutan',
      whatIf: 'Asumsi Sikap What-if',
      trend: 'Tren',
      weight: 'Bobot',
      keepDefault: (d: string) => `Pertahankan sikap agen (${d})`,
      assumeHawk: 'Asumsikan hawkish',
      assumeNeutral: 'Asumsikan netral',
      assumeDove: 'Asumsikan dovish',
      ccTitle: 'Validasi Silang Berita–Indikator',
      ccDesc: 'Membandingkan narasi media dengan indikator riil untuk menurunkan bobot berita yang berlebihan.',
      articles: (n: number) => `${n} berita terkait (7 hari terakhir)`,
      event: 'Peristiwa',
      duration: 'Durasi',
      newsWeight: 'Bobot berita',
      jsonSummary: 'Lihat contoh keluaran terstruktur (JSON agen inflasi)',
    },
    vi: {
      orchTitle: 'Tổng hợp của Orchestrator',
      orchDesc: `Chỉ số áp lực chính sách có trọng số từ 6 agent chuyên trách và xác suất 3M của ${rateTitle}.`,
      pressureTitle: 'Chỉ số áp lực chính sách',
      reset: 'Đặt lại giả định',
      formulaNote: 'Công thức: Σ(trọng số × độ tin cậy × cường độ × hướng) ÷ Σ(trọng số × độ tin cậy). Hướng: Diều hâu +1, Trung lập 0, Bồ câu −1.',
      probTitle: `Xác suất 3M của ${rateTitle}${changed ? ' (đã áp dụng giả định)' : ''}`,
      probDesc: 'Thay đổi quan điểm của agent ở các thẻ bên dưới để tính lại ngay chỉ số áp lực và xác suất. Xác suất do mã (logit đa thức) tính toán; LLM chỉ viết phần diễn giải.',
      origProb: `Xác suất ban đầu: Giảm ${anchor.down}% · Giữ nguyên ${anchor.hold}% · Tăng ${anchor.up}%`,
      sixTitle: 'Sáu agent phân tích chuyên trách',
      sixDesc: 'Mỗi agent xuất hướng, cường độ và độ tin cậy dưới dạng JSON có cấu trúc. Số liệu chỉ số được mã tính trước.',
      strength: 'Cường độ',
      confidence: 'Độ tin cậy',
      surprise: 'Bất ngờ',
      whatIf: 'Giả định quan điểm What-if',
      trend: 'Xu hướng',
      weight: 'Trọng số',
      keepDefault: (d: string) => `Giữ quan điểm của agent (${d})`,
      assumeHawk: 'Giả định diều hâu',
      assumeNeutral: 'Giả định trung lập',
      assumeDove: 'Giả định bồ câu',
      ccTitle: 'Kiểm chứng chéo tin tức – chỉ số',
      ccDesc: 'Đối chiếu câu chuyện truyền thông với chỉ số thực tế để giảm trọng số của tin tức bị thổi phồng.',
      articles: (n: number) => `${n} bài liên quan (7 ngày gần đây)`,
      event: 'Sự kiện',
      duration: 'Thời gian kéo dài',
      newsWeight: 'Trọng số tin tức',
      jsonSummary: 'Xem ví dụ đầu ra có cấu trúc (JSON của agent lạm phát)',
    },
  })

  return (
    <>
      {live && (
        <div className="card prov-card" data-testid="provenance">
          <h3>{lv.prov}</h3>
          <dl className="prov">
            {(
              [
                [lv.meeting, live.meetingDate ?? '—'],
                [lv.vintage, live.asOf.vintage],
                [lv.generated, live.asOf.generatedAt],
                [lv.model, live.modelVersion],
                [lv.llm, live.llmModel || '—'],
                [lv.index, live.pressureIndex === null ? '—' : formatSigned(live.pressureIndex)],
                [lv.run, live.asOf.runId],
                [lv.hash, live.payloadHash ? `${live.payloadHash.slice(0, 19)}…` : '—'],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <SectionTitle title={ui.orchTitle} desc={ui.orchDesc} />
      <div className="grid grid-wide">
        <div className="card">
          <div className="card-head">
            <h3>{ui.pressureTitle}</h3>
            {changed && (
              <button type="button" className="btn" onClick={() => setOverrides({})}>
                {ui.reset}
              </button>
            )}
          </div>
          <PressureGauge value={current} />
          <div className="row between" style={{ marginTop: 6 }}>
            <span className="big num">{formatSigned(current)}</span>
            <span className="badge brand">{pressureLabelText(current, lang)}</span>
          </div>
          <p className="note">{ui.formulaNote}</p>
        </div>
        <div className="card">
          <h3>{ui.probTitle}</h3>
          <StackedBar probs={{ up, hold, down }} labels={bok.labels} />
          <p className="small muted" style={{ marginTop: 12 }}>
            {ui.probDesc}
          </p>
          {changed && <p className="note">{ui.origProb}</p>}
        </div>
      </div>

      <SectionTitle title={ui.sixTitle} desc={ui.sixDesc} />
      <div className="grid grid-3">
        {agents.map((a) => {
          const dir = overrides[a.id] ?? a.direction
          return (
            <article key={a.id} className="card">
              <div className="card-head">
                <div>
                  <h3>{a.name}</h3>
                  <span className="tiny faint">{lang === 'ko' ? ROLE_KO[a.id] : a.role}</span>
                </div>
                <DirectionBadge direction={dir} />
              </div>
              <div className="grid grid-2" style={{ gap: 10 }}>
                <div>
                  <span className="tiny muted">{`${ui.strength} ${a.strength.toFixed(2)}`}</span>
                  <Meter value={a.strength} color={DIRECTION_COLOR[dir]} />
                </div>
                <div>
                  <span className="tiny muted">{`${ui.confidence} ${a.confidence.toFixed(2)}`}</span>
                  <Meter value={a.confidence} color="var(--brand)" />
                </div>
              </div>
              <p className="small" style={{ margin: '12px 0' }}>
                {a.summary}
              </p>
              {a.live && (
                <div className="agent-prov" data-testid="agent-provenance">
                  <span className={`badge ${a.live.abstain ? 'plain' : a.live.source === 'llm' ? 'brand' : 'watch'}`}>
                    {a.live.abstain ? lv.abstain : a.live.source === 'llm' ? lv.llmSrc : lv.ruleSrc}
                  </span>
                  {a.live.keyDrivers.length > 0 && (
                    <div>
                      <span className="tiny muted">{lv.drivers}</span>
                      <ul className="drivers">
                        {a.live.keyDrivers.map((d) => (
                          <li key={d.label}>
                            <span>{d.label}</span>
                            <strong className="num">{`${d.value}${d.unit}`}</strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!a.live.abstain && (
                    <p className="tiny muted">
                      {lv.score}:{' '}
                      {lv.scoreF(
                        a.direction === 'HAWKISH' ? '+1' : a.direction === 'DOVISH' ? '−1' : '0',
                        a.strength.toFixed(2),
                        formatSigned((a.direction === 'HAWKISH' ? 1 : a.direction === 'DOVISH' ? -1 : 0) * a.strength),
                        a.weight.toFixed(2),
                        formatSigned((a.direction === 'HAWKISH' ? 1 : a.direction === 'DOVISH' ? -1 : 0) * a.strength * a.weight, 3),
                      )}
                    </p>
                  )}
                  {a.live.warnings.length > 0 && (
                    <p className="tiny faint">
                      {lv.notes}: {a.live.warnings.join(' · ')}
                    </p>
                  )}
                </div>
              )}
              <div>
                {a.indicators.map((i) => (
                  <div key={i.name} className="ind">
                    <span className="ind-name">{i.name}</span>
                    <span className="ind-value">{i.value}</span>
                    <span className="ind-meta">
                      {[i.asOf ? `${i.asOf} ${lv.asOf}` : '', i.change, i.surprise ? `${ui.surprise} ${i.surprise}` : '', i.zscore !== undefined ? `Z ${formatSigned(i.zscore, 1)}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <Sparkline values={i.series} color={DIRECTION_COLOR[dir]} width={84} height={24} />
                  </div>
                ))}
              </div>
              <hr className="divider" />
              <label className="field">
                <span className="field-label">
                  {ui.whatIf}
                  <span className="tiny faint">
                    {`${ui.trend} ${trendLabel(a.trend, lang)} · ${ui.weight} ${a.weight.toFixed(2)}`}
                  </span>
                </span>
                <select className="input" value={overrides[a.id] ?? ''} onChange={(e) => setOverride(a.id, e.target.value)}>
                  <option value="">{ui.keepDefault(directionText(a.direction, lang))}</option>
                  <option value="HAWKISH">{ui.assumeHawk}</option>
                  <option value="NEUTRAL">{ui.assumeNeutral}</option>
                  <option value="DOVISH">{ui.assumeDove}</option>
                </select>
              </label>
            </article>
          )
        })}
      </div>

      <SectionTitle title={ui.ccTitle} desc={ui.ccDesc} />
      <div className="grid grid-2">
        {crossChecks.map((c) => (
          <article key={c.id} className="card">
            <div className="card-head">
              <div>
                <h3>{c.narrative}</h3>
                <span className="tiny faint">{ui.articles(c.articles)}</span>
              </div>
              <span className={`badge ${c.verdict.toLowerCase()}`}>{verdictLabel(c.verdict, lang)}</span>
            </div>
            <ul>
              {c.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
            <div className="row" style={{ marginTop: 12 }}>
              <span className="tiny muted">{ui.event}</span>
              <span className="badge plain">{c.event.name}</span>
              {c.event.channels.map((ch) => (
                <span key={ch} className="badge plain">
                  {ch}
                </span>
              ))}
              <DirectionBadge direction={c.event.implication} />
              <span className="tiny muted">
                {`${ui.duration} ${c.event.duration} · ${ui.confidence} ${c.event.confidence.toFixed(2)}`}
              </span>
            </div>
            <p className="note">
              {`${ui.newsWeight} ${c.weightBefore.toFixed(2)} → `}
              <strong>{c.weightAfter.toFixed(2)}</strong>
            </p>
          </article>
        ))}
      </div>

      <details className="card">
        <summary>{ui.jsonSummary}</summary>
        <pre className="code">{sampleAgentJson(agents, isBase ? 'BOK_RATE' : `${labels.cbShort}_RATE`)}</pre>
      </details>
    </>
  )
}
