import { useMemo, useState } from 'react'
import { pick, pressureLabelText, trendLabel, verdictLabel } from '../data/i18n'
import type { AgentCard, AgentId } from '../data/mock'
import { policyPressureIndex, pressureToProbabilities, toPercentages, type Direction } from '../lib/finance'
import { formatSigned } from '../lib/format'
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
  })

  return (
    <>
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
              <div>
                {a.indicators.map((i) => (
                  <div key={i.name} className="ind">
                    <span className="ind-name">{i.name}</span>
                    <span className="ind-value">{i.value}</span>
                    <span className="ind-meta">
                      {[i.change, i.surprise ? `${ui.surprise} ${i.surprise}` : '', i.zscore !== undefined ? `Z ${formatSigned(i.zscore, 1)}` : '']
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
