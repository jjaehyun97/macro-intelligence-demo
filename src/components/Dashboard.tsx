import { HORIZONS, type Horizon, type TargetId } from '../data/mock'
import { formatPct, formatPp } from '../lib/format'
import { dominantKey, HorizonColumns, OutcomeLegend, ProbabilityGauge } from './charts'
import { useData } from './Settings'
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
  const { agents, alerts, briefing, getTarget, scenarios, targets, labels, isBase } = useData()
  const domName = isBase ? '한국은행' : labels.cb
  const target = getTarget(targetId)
  const probs = target.horizons[horizon]

  return (
    <>
      <SectionTitle title="예측 대상" desc="대상을 고르면 게이지와 기간별 확률이 바뀝니다." />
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
              <h3>{target.name} 조기경보 게이지</h3>
              <p className="small muted">향후 {horizon} 결과 확률</p>
            </div>
            <Segmented label="예측 기간" options={HORIZON_OPTIONS} value={horizon} onChange={onHorizonChange} />
          </div>
          <ProbabilityGauge probs={probs} labels={target.shortLabels} />
          <OutcomeLegend probs={probs} labels={target.labels} />
          <hr className="divider" />
          <div className="grid grid-3">
            <div className="kpi">
              <span className="label">신뢰도</span>
              <span className="value">{formatPct(target.confidence)}</span>
            </div>
            <div className="kpi">
              <span className="label">{target.weeklyChange.label} (1주)</span>
              <span className="value">{formatPp(target.weeklyChange.deltaPp, 0)}</span>
            </div>
            <div className="kpi">
              <span className="label">경보 단계</span>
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
              <h3>기간별 확률 (1M~12M)</h3>
              <p className="small muted">위 {target.shortLabels.up} · 가운데 {target.shortLabels.hold} · 아래 {target.shortLabels.down}</p>
            </div>
          </div>
          <HorizonColumns horizons={target.horizons} active={horizon} />
          <OutcomeLegend labels={target.labels} />
          <p className="note">판정 기준: {target.outcomeRule}</p>
        </div>
      </div>

      <SectionTitle
        title="6대 축 판단"
        desc={`${domName} ${isBase ? '기준금리' : labels.rateName} 기준입니다. 카드를 누르면 근거 탐색으로 이동합니다.`}
      />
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
              강도 {a.strength.toFixed(2)} · 신뢰도 {a.confidence.toFixed(2)}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>조기경보 카드</h3>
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
              <h3>오늘의 매크로 브리핑</h3>
              <span className="badge brand">Report Generator</span>
            </div>
            <div className="stack-col small">
              {briefing.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <span className="tiny muted">리스크 요인</span>
              {briefing.risks.map((r) => (
                <span key={r} className="badge watch">
                  {r}
                </span>
              ))}
            </div>
          </div>

          <button type="button" className="card clickable" onClick={() => onNavigate('scenarios')}>
            <span className="row between" style={{ marginBottom: 10 }}>
              <strong>{`시나리오 확률 (${domName} 3M)`}</strong>
              <span className="tiny muted">자세히 보기 →</span>
            </span>
            <span className="stack-col">
              {scenarios.map((s) => (
                <span key={s.id} className="hbar">
                  <span>
                    {s.name} <span className="muted small">· {s.ko}</span>
                  </span>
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
