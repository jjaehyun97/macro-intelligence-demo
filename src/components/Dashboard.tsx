import { pick } from '../data/i18n'
import { HORIZONS, type Horizon, type TargetId } from '../data/mock'
import { formatPct, formatPp } from '../lib/format'
import { dominantKey, HorizonColumns, OutcomeLegend, ProbabilityGauge } from './charts'
import { useData, useSettings } from './Settings'
import { LiveBrief } from './LiveBrief'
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
  const target = getTarget(targetId)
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
      <SectionTitle title={ui.targetTitle} desc={ui.targetDesc} />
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
          <hr className="divider" />
          <div className="grid grid-3">
            <div className="kpi">
              <span className="label">{ui.confidence}</span>
              <span className="value">{formatPct(target.confidence)}</span>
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
          <p className="note">{`${ui.rulePrefix} ${target.outcomeRule}`}</p>
        </div>
      </div>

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
            <div className="row" style={{ marginTop: 12 }}>
              <span className="tiny muted">{ui.riskFactors}</span>
              {briefing.risks.map((r) => (
                <span key={r} className="badge watch">
                  {r}
                </span>
              ))}
            </div>
          </div>

          <button type="button" className="card clickable" onClick={() => onNavigate('scenarios')}>
            <span className="row between" style={{ marginBottom: 10 }}>
              <strong>{ui.scnProbTitle}</strong>
              <span className="tiny muted">{ui.more}</span>
            </span>
            <span className="stack-col">
              {scenarios.map((s) => (
                <span key={s.id} className="hbar">
                  <span>{lang === 'ko' ? s.ko : `${s.name} · ${s.ko}`}</span>
                  <span className="num" style={{ textAlign: 'right' }}>
                    {s.prob}%
                  </span>
                  <span className="hbar-track">
                    <span style={{ width: `${s.prob}%`, background: s.color }} />
                  </span>
                </span>
              ))}
            </span>
          </button>
        </div>
      </div>
    </>
  )
}
