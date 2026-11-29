import { useState } from 'react'
import { pick } from '../data/i18n'
import { HORIZONS, type Horizon, type TargetId } from '../data/mock'
import { scenarioProbText, type BaselineId } from '../lib/liveTargets'
import { formatPct, formatPp } from '../lib/format'
import { dominantKey, HorizonColumns, OutcomeLegend, ProbabilityGauge } from './charts'
import { useData, useSettings } from './Settings'
import { LiveBrief, two } from './LiveBrief'
import { BaselineCompare, BaselinePanel, LearningCard, RealTargetGrid, useRealMore } from './RealDashboardParts'
import { useReal } from './RealTabs'
import { DIRECTION_COLOR, DirectionBadge, LevelBadge, Meter, SectionTitle, Segmented, type TabId } from './ui'

interface Props {
  targetId: TargetId
  horizon: Horizon
  onTargetChange: (id: TargetId) => void
  onHorizonChange: (h: Horizon) => void
  onNavigate: (tab: TabId) => void
}

const HORIZON_OPTIONS = HORIZONS.map((h) => ({ value: h, label: h }))

export function Dashboard({ targetId, horizon, onTargetChange, onHorizonChange, onNavigate }: Props) {
  const { lang } = useSettings()
  const { agents, alerts, briefing, getTarget, scenarios, targets, labels } = useData()
  const domName = labels.cb
  const rateTitle = `${labels.cb} ${labels.rateName}`
  // 실데이터의 기준선(real.targets)이 오면 한국은행 외 대상은 예시 대신 그 기준선으로 그린다
  const more = useRealMore()
  const real = more.targets
  /** 한국·실데이터인가. 이때 한국은행 대상과 시나리오 확률은 예시가 아니라 모형 결과다(기준선 묶음이 없는 날에도) */
  const liveKr = useReal() !== null
  /** App 의 targetId 에 없는 기준선 대상(국고채 3년, 코스피)을 골랐을 때 */
  const [extra, setExtra] = useState<BaselineId | null>(null)
  const selectedId: BaselineId = real ? extra ?? targetId : targetId
  const baseline = real && selectedId !== 'BOK' ? real.targets.find((b) => b.id === selectedId) ?? null : null
  const bokBaseline = real?.targets.find((b) => b.id === 'BOK') ?? null
  const selectTarget = (id: BaselineId) => {
    if (id === 'BOK' || id === 'FED' || id === 'USDKRW') {
      setExtra(null)
      onTargetChange(id)
    } else {
      setExtra(id)
    }
  }
  /** 시나리오 이름은 서버의 시나리오 정의가 오면 그 이름을 쓴다(시나리오 탭과 같은 이름) */
  const scnKo = (id: string, fallback: string) => more.scenarios?.scenarios.find((x) => x.id === id)?.ko ?? fallback
  // 실데이터에서 전망 모형이 있는 대상은 한국은행 기준금리뿐이다(예시 대상의 수치를 섞지 않는다)
  const target = getTarget(real ? 'BOK' : targetId)
  const probs = target.horizons[horizon]

  const ui = pick(lang, {
    ko: {
      targetTitle: '예측 대상',
      targetDesc: '대상을 고르면 게이지와 기간별 확률이 바뀝니다.',
      gaugeSuffix: '조기경보 게이지',
      horizonProb: `향후 ${horizon} 결과 확률`,
      horizonLabel: '예측 기간',
      confidence: '신뢰도',
      w1: '1주',
      alertStage: '경보 단계',
      byHorizonTitle: '기간별 확률 (1M~12M)',
      barGuide: `위 ${target.shortLabels.up} · 가운데 ${target.shortLabels.hold} · 아래 ${target.shortLabels.down}`,
      rulePrefix: '판정 기준:',
      axesTitle: '6대 축 판단',
      axesDesc: `${rateTitle} 기준입니다. 카드를 누르면 근거 탐색으로 이동합니다.`,
      strength: '강도',
      alertsTitle: '조기경보 카드',
      briefingTitle: '오늘의 매크로 브리핑',
      reportGen: '리포트 생성기',
      riskFactors: '리스크 요인',
      scnProbTitle: `시나리오 확률 (${domName} 3M)`,
      more: '자세히 보기 →',
    },
    en: {
      targetTitle: 'Forecast Targets',
      targetDesc: 'Select a target to update the gauge and multi-horizon probabilities.',
      gaugeSuffix: 'Early Warning Gauge',
      horizonProb: `Outcome probabilities over next ${horizon}`,
      horizonLabel: 'Forecast horizon',
      confidence: 'Confidence',
      w1: '1W',
      alertStage: 'Alert Level',
      byHorizonTitle: 'Probabilities by Horizon (1M–12M)',
      barGuide: `Top: ${target.shortLabels.up} · Middle: ${target.shortLabels.hold} · Bottom: ${target.shortLabels.down}`,
      rulePrefix: 'Decision rule:',
      axesTitle: 'Six Specialist Agent Signals',
      axesDesc: `Based on ${rateTitle}. Click any card to inspect the underlying evidence.`,
      strength: 'Strength',
      alertsTitle: 'Early Warning Alerts',
      briefingTitle: "Today's Macro Briefing",
      reportGen: 'Report Generator',
      riskFactors: 'Key Risks',
      scnProbTitle: `Scenario Probabilities (${domName} 3M)`,
      more: 'View details →',
    },
    ja: {
      targetTitle: '予測対象',
      targetDesc: '対象を選ぶとゲージと期間別確率が切り替わります。',
      gaugeSuffix: '早期警戒ゲージ',
      horizonProb: `今後${horizon}の結果確率`,
      horizonLabel: '予測期間',
      confidence: '信頼度',
      w1: '1週',
      alertStage: '警戒段階',
      byHorizonTitle: '期間別確率 (1M~12M)',
      barGuide: `上: ${target.shortLabels.up} · 中: ${target.shortLabels.hold} · 下: ${target.shortLabels.down}`,
      rulePrefix: '判定基準:',
      axesTitle: '6大軸の判断',
      axesDesc: `${rateTitle}基準です。カードを押すと根拠タブへ移動します。`,
      strength: '強度',
      alertsTitle: '早期警戒カード',
      briefingTitle: '本日のマクロ・ブリーフィング',
      reportGen: 'レポート生成器',
      riskFactors: 'リスク要因',
      scnProbTitle: `シナリオ確率 (${domName} 3M)`,
      more: '詳細を見る →',
    },
    zh: {
      targetTitle: '预测对象',
      targetDesc: '选择预测对象即可切换仪表盘与各期限概率。',
      gaugeSuffix: '早期预警仪表盘',
      horizonProb: `未来 ${horizon} 结果概率`,
      horizonLabel: '预测期限',
      confidence: '可信度',
      w1: '1周',
      alertStage: '预警等级',
      byHorizonTitle: '各期限概率 (1M~12M)',
      barGuide: `上: ${target.shortLabels.up} · 中: ${target.shortLabels.hold} · 下: ${target.shortLabels.down}`,
      rulePrefix: '判定标准:',
      axesTitle: '六大维度判断',
      axesDesc: `基于${rateTitle}。点击卡片可跳转至依据详情。`,
      strength: '强度',
      alertsTitle: '早期预警卡片',
      briefingTitle: '今日宏观简报',
      reportGen: '报告生成器',
      riskFactors: '风险因素',
      scnProbTitle: `情景概率 (${domName} 3M)`,
      more: '查看详情 →',
    },
    tr: {
      targetTitle: 'Tahmin Hedefleri',
      targetDesc: 'Göstergeyi ve vadeye göre olasılıkları güncellemek için bir hedef seçin.',
      gaugeSuffix: 'Erken Uyarı Göstergesi',
      horizonProb: `Gelecek ${horizon} sonuç olasılıkları`,
      horizonLabel: 'Tahmin vadesi',
      confidence: 'Güven',
      w1: '1H',
      alertStage: 'Uyarı Seviyesi',
      byHorizonTitle: 'Vadeye Göre Olasılıklar (1M–12M)',
      barGuide: `Üst: ${target.shortLabels.up} · Orta: ${target.shortLabels.hold} · Alt: ${target.shortLabels.down}`,
      rulePrefix: 'Karar kuralı:',
      axesTitle: 'Altı Uzman Ajan Sinyali',
      axesDesc: `${rateTitle} bazlıdır. Kanıtları incelemek için herhangi bir karta tıklayın.`,
      strength: 'Güç',
      alertsTitle: 'Erken Uyarı Kartları',
      briefingTitle: 'Günün Makro Brifingi',
      reportGen: 'Rapor Üretici',
      riskFactors: 'Temel Riskler',
      scnProbTitle: `Senaryo Olasılıkları (${domName} 3M)`,
      more: 'Detayları gör →',
    },
    id: {
      targetTitle: 'Target Prakiraan',
      targetDesc: 'Pilih target untuk memperbarui gauge dan probabilitas per horizon.',
      gaugeSuffix: 'Gauge Peringatan Dini',
      horizonProb: `Probabilitas hasil dalam ${horizon} ke depan`,
      horizonLabel: 'Horizon prakiraan',
      confidence: 'Keyakinan',
      w1: '1 mgg',
      alertStage: 'Tingkat Peringatan',
      byHorizonTitle: 'Probabilitas per Horizon (1M–12M)',
      barGuide: `Atas: ${target.shortLabels.up} · Tengah: ${target.shortLabels.hold} · Bawah: ${target.shortLabels.down}`,
      rulePrefix: 'Aturan keputusan:',
      axesTitle: 'Sinyal Enam Agen Spesialis',
      axesDesc: `Berdasarkan ${rateTitle}. Klik kartu mana pun untuk melihat dasar analisisnya.`,
      strength: 'Kekuatan',
      alertsTitle: 'Kartu Peringatan Dini',
      briefingTitle: 'Briefing Makro Hari Ini',
      reportGen: 'Generator Laporan',
      riskFactors: 'Faktor Risiko',
      scnProbTitle: `Probabilitas Skenario (${domName} 3M)`,
      more: 'Lihat detail →',
    },
    vi: {
      targetTitle: 'Mục tiêu dự báo',
      targetDesc: 'Chọn một mục tiêu để cập nhật đồng hồ đo và xác suất theo kỳ hạn.',
      gaugeSuffix: 'Đồng hồ cảnh báo sớm',
      horizonProb: `Xác suất kết quả trong ${horizon} tới`,
      horizonLabel: 'Kỳ hạn dự báo',
      confidence: 'Độ tin cậy',
      w1: '1 tuần',
      alertStage: 'Mức cảnh báo',
      byHorizonTitle: 'Xác suất theo kỳ hạn (1M–12M)',
      barGuide: `Trên: ${target.shortLabels.up} · Giữa: ${target.shortLabels.hold} · Dưới: ${target.shortLabels.down}`,
      rulePrefix: 'Quy tắc quyết định:',
      axesTitle: 'Tín hiệu từ sáu agent chuyên trách',
      axesDesc: `Dựa trên ${rateTitle}. Bấm vào thẻ bất kỳ để xem căn cứ.`,
      strength: 'Cường độ',
      alertsTitle: 'Thẻ cảnh báo sớm',
      briefingTitle: 'Bản tin vĩ mô hôm nay',
      reportGen: 'Trình tạo báo cáo',
      riskFactors: 'Yếu tố rủi ro',
      scnProbTitle: `Xác suất kịch bản (${domName} 3M)`,
      more: 'Xem chi tiết →',
    },
  })

  return (
    <>
      <LiveBrief onNavigate={onNavigate} />
      <SectionTitle
        title={ui.targetTitle}
        desc={real
          ? two(lang, '한국은행 기준금리는 전망 모형의 확률이고, 그 밖의 대상은 통계적 기준선(과거에 실제로 나타난 비율)입니다. 대상을 고르면 아래가 바뀝니다.', 'The Bank of Korea rate shows forecast-model probabilities; the other targets show statistical baselines (shares actually observed in the past). Select a target to update the panels below.')
          : ui.targetDesc}
      />
      {real ? (
        <RealTargetGrid
          model={target}
          modelRef={bokBaseline ? { period: bokBaseline.period, source: bokBaseline.source } : null}
          baselines={real.targets.filter((b) => b.id !== 'BOK')}
          selected={baseline ? baseline.id : 'BOK'}
          onSelect={selectTarget}
        />
      ) : (
      <div className="grid grid-3">
        {targets.map((t) => {
          const p = t.horizons['3M']
          const topKey = dominantKey(p)
          return (
            <button
              key={t.id}
              type="button"
              className="target-card clickable"
              aria-pressed={t.id === targetId}
              onClick={() => onTargetChange(t.id)}
            >
              <span className="row between">
                <span className="small muted">{t.name}</span>
                <LevelBadge level={t.signal} />
              </span>
              <span className="big num">{t.current}</span>
              <span className="small muted">
                {t.currentNote} · 3M {t.shortLabels[topKey]} {p[topKey]}%
              </span>
            </button>
          )
        })}
      </div>
      )}

      {real && baseline ? (
        <BaselinePanel target={baseline} meta={real} horizon={horizon} onHorizonChange={onHorizonChange} />
      ) : (
      <div className="grid grid-wide">
        <div className="card">
          <div className="card-head">
            <div>
              <h3>{`${target.name} ${ui.gaugeSuffix}`}</h3>
              <p className="small muted">{ui.horizonProb}</p>
            </div>
            <Segmented label={ui.horizonLabel} options={HORIZON_OPTIONS} value={horizon} onChange={onHorizonChange} />
          </div>
          <ProbabilityGauge probs={probs} labels={target.shortLabels} />
          <OutcomeLegend probs={probs} labels={target.labels} />
          {liveKr && target.horizonMethod && (
            <p className="note" data-testid="horizon-method">
              {two(lang, target.horizonMethod, 'Only 1M is the model’s forecast for the next meeting. 3M, 6M and 12M are cumulative values that assume the same probabilities repeat independently at every meeting.')}
            </p>
          )}
          <hr className="divider" />
          <div className="grid grid-3">
            <div className="kpi">
              {/* 실데이터의 이 값은 예측이 맞을 확률이 아니라 신호 품질(signal_quality)이다. 이름과 뜻을 그대로 적는다 */}
              <span className="label">{liveKr ? two(lang, '신호 품질', 'Signal quality') : ui.confidence}</span>
              <span className="value">{formatPct(target.confidence)}</span>
              {liveKr && (
                <span className="tiny muted" data-testid="signal-quality-note">
                  {two(lang, '판단을 낸(보류하지 않은) 에이전트의 가중치 비중입니다. 예측이 맞을 확률이 아닙니다.', 'Share of agent weight that produced a signal (did not abstain). Not the chance the forecast is right.')}
                </span>
              )}
            </div>
            <div className="kpi">
              <span className="label">{`${target.weeklyChange.label} (${ui.w1})`}</span>
              <span className="value">{formatPp(target.weeklyChange.deltaPp, 0)}</span>
            </div>
            <div className="kpi">
              <span className="label">{ui.alertStage}</span>
              <span className="value">
                <LevelBadge level={target.signal} />
              </span>
            </div>
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>
            {target.headline}
          </p>
          {liveKr && bokBaseline && (
            <p className="tiny muted num" style={{ marginTop: 6 }} data-testid="model-current-ref">
              {two(lang, '현재 값', 'Current')} {bokBaseline.current} · {bokBaseline.period} · {bokBaseline.source}
            </p>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h3>{ui.byHorizonTitle}</h3>
              <p className="small muted">{ui.barGuide}</p>
            </div>
          </div>
          <HorizonColumns horizons={target.horizons} active={horizon} />
          <OutcomeLegend labels={target.labels} />
          {target.outcomeRule && <p className="note" data-testid="outcome-rule">{`${ui.rulePrefix} ${target.outcomeRule}`}</p>}
          {liveKr && target.horizonMethod && lang === 'ko' && <p className="note">{target.horizonMethod}</p>}
        </div>
      </div>
      )}
      {real && !baseline && bokBaseline && <BaselineCompare baseline={bokBaseline} model={target} horizon={horizon} />}

      <SectionTitle title={ui.axesTitle} desc={ui.axesDesc} />
      <div className="grid grid-6">
        {agents.map((a) => (
          <button key={a.id} type="button" className="card clickable" onClick={() => onNavigate('agents')}>
            <span className="row between">
              <strong>{a.name}</strong>
              <DirectionBadge direction={a.direction} />
            </span>
            <span style={{ display: 'block', margin: '10px 0 6px' }}>
              <Meter value={a.strength} color={DIRECTION_COLOR[a.direction]} />
            </span>
            <span className="tiny muted">
              {`${ui.strength} ${a.strength.toFixed(2)} · ${ui.confidence} ${a.confidence.toFixed(2)}`}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>
            {ui.alertsTitle}{' '}
            <span className="tiny muted" style={{ fontWeight: 'normal', fontSize: '0.8rem', marginLeft: 6 }}>
              ({pick(lang, { ko: '통화정책 3구간 직교 분리', en: 'Orthogonal Risk Separation', ja: '政策3区分直交分離', zh: '货币政策三区间正交分离', tr: 'Ortogonal Risk Ayrımı', id: 'Pemisahan ortogonal 3 zona kebijakan moneter', vi: 'Tách trực giao 3 vùng chính sách tiền tệ' })})
            </span>
          </h3>
          <div className="stack-col">
            {/* 실데이터에서는 조건에 걸린 경보가 없는 날이 있다. 빈 카드로 두지 않고 없다고 적는다 */}
            {alerts.length === 0 && (
              <p className="small muted" data-testid="alerts-empty">
                {two(lang, '지금 조건에 걸린 조기경보가 없습니다.', 'No early-warning alert is triggered right now.')}
              </p>
            )}
            {alerts.map((al) => (
              <div key={al.title} className={`alert ${al.level}`}>
                <span className="row between">
                  <strong>{al.title}</strong>
                  <span className="row">
                    <span className="badge plain">{getTarget(al.target).name}</span>
                    <LevelBadge level={al.level} />
                  </span>
                </span>
                <span className="small muted">{al.detail}</span>
                <span className="tiny faint">{al.delta}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="stack-col">
          <div className="card">
            <div className="card-head">
              <h3>{ui.briefingTitle}</h3>
              <span className="badge brand">{ui.reportGen}</span>
            </div>
            <div className="stack-col small">
              {briefing.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            {briefing.risks.length > 0 && (
              <div className="row" style={{ marginTop: 12 }}>
                <span className="tiny muted">{ui.riskFactors}</span>
                {briefing.risks.map((r) => (
                  <span key={r} className="badge watch">
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button type="button" className="card clickable" onClick={() => onNavigate('scenarios')}>
            <span className="row between" style={{ marginBottom: 10 }}>
              {/* 실데이터의 시나리오 확률은 3개월 확률이 아니다(다음 회의 확률 × (1 − 금융 불안 확률)). '3M' 표기를 쓰지 않는다 */}
              <strong>{liveKr ? two(lang, '시나리오 확률', 'Scenario probabilities') : ui.scnProbTitle}</strong>
              <span className="tiny muted">{ui.more}</span>
            </span>
            <span className="stack-col">
              {scenarios.map((s) => (
                <span key={s.id} className="hbar">
                  <span>{lang === 'ko' ? scnKo(s.id, s.ko) : `${s.name} · ${scnKo(s.id, s.ko)}`}</span>
                  <span className="num" style={{ textAlign: 'right' }}>
                    {s.prob}%
                  </span>
                  <span className="hbar-track">
                    <span style={{ width: `${s.prob}%`, background: s.color }} />
                  </span>
                </span>
              ))}
            </span>
            {liveKr && (
              <span className="tiny muted" style={{ display: 'block', marginTop: 10, textAlign: 'left' }} data-testid="dash-scenario-method">
                {scenarioProbText(more.scenarios?.crisisRule ?? null, lang === 'ko')}
              </span>
            )}
          </button>
        </div>
      </div>
      {more.learning && <LearningCard learning={more.learning} />}
    </>
  )
}
