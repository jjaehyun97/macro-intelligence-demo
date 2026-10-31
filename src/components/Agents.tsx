import { useMemo, useState } from 'react'
import type { AgentCard, AgentId, Trend, Verdict } from '../data/mock'
import { policyPressureIndex, pressureLabel, pressureToProbabilities, toPercentages, type Direction } from '../lib/finance'
import { formatSigned } from '../lib/format'
import { PressureGauge, Sparkline, StackedBar } from './charts'
import { useData } from './Settings'
import { DIRECTION_COLOR, DirectionBadge, directionText, Meter, SectionTitle } from './ui'

const TREND_TEXT: Record<Trend, string> = { ACCELERATING: '가속', STABLE: '횡보', DECELERATING: '둔화' }
const VERDICT_TEXT: Record<Verdict, string> = { CONSISTENT: '일치', PARTIAL: '부분 일치', CONFLICT: '불일치' }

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

export function Agents() {
  const [overrides, setOverrides] = useState<Partial<Record<AgentId, Direction>>>({})
  const { agents, crossChecks, getTarget, labels, isBase } = useData()
  const BASE_INDEX = useMemo(() => policyPressureIndex(agents), [agents])
  const rateTitle = isBase ? '한국은행 기준금리' : `${labels.cb} ${labels.rateName}`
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

  return (
    <>
      <SectionTitle title="오케스트레이터 종합" desc={`6개 에이전트 판단을 가중 합산한 정책 압력 지수와 ${rateTitle} 3M 확률입니다.`} />
      <div className="grid grid-wide">
        <div className="card">
          <div className="card-head">
            <h3>정책 압력 지수</h3>
            {changed && (
              <button type="button" className="btn" onClick={() => setOverrides({})}>
                가정 초기화
              </button>
            )}
          </div>
          <PressureGauge value={current} />
          <div className="row between" style={{ marginTop: 6 }}>
            <span className="big num">{formatSigned(current)}</span>
            <span className="badge brand">{pressureLabel(current)}</span>
          </div>
          <p className="note">
            계산식: Σ(가중치 × 신뢰도 × 강도 × 방향) ÷ Σ(가중치 × 신뢰도). 방향은 긴축 +1, 중립 0, 완화 −1입니다.
          </p>
        </div>
        <div className="card">
          <h3>{`${rateTitle} 3M 확률${changed ? ' (가정 반영)' : ''}`}</h3>
          <StackedBar probs={{ up, hold, down }} labels={bok.labels} />
          <p className="small muted" style={{ marginTop: 12 }}>
            아래 카드에서 에이전트 판단을 바꾸면 압력 지수와 확률을 바로 다시 계산합니다. 확률은 코드(다항 로지스틱)가
            계산하고, LLM은 해석과 서술만 맡습니다.
          </p>
          {changed && (
            <p className="note">
              원래 확률: 인하 {anchor.down}% · 동결 {anchor.hold}% · 인상 {anchor.up}%
            </p>
          )}
        </div>
      </div>

      <SectionTitle
        title="6대 전문 에이전트"
        desc="각 에이전트는 방향·강도·신뢰도를 정형 JSON으로 냅니다. 지표 수치는 코드가 미리 계산한 값입니다."
      />
      <div className="grid grid-3">
        {agents.map((a) => {
          const dir = overrides[a.id] ?? a.direction
          return (
            <article key={a.id} className="card">
              <div className="card-head">
                <div>
                  <h3>{a.name}</h3>
                  <span className="tiny faint">{a.role}</span>
                </div>
                <DirectionBadge direction={dir} />
              </div>
              <div className="grid grid-2" style={{ gap: 10 }}>
                <div>
                  <span className="tiny muted">강도 {a.strength.toFixed(2)}</span>
                  <Meter value={a.strength} color={DIRECTION_COLOR[dir]} />
                </div>
                <div>
                  <span className="tiny muted">신뢰도 {a.confidence.toFixed(2)}</span>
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
                      {[i.change, i.surprise ? `서프라이즈 ${i.surprise}` : '', i.zscore !== undefined ? `Z ${formatSigned(i.zscore, 1)}` : '']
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
                  What-if 판단 가정
                  <span className="tiny faint">
                    추세 {TREND_TEXT[a.trend]} · 가중치 {a.weight.toFixed(2)}
                  </span>
                </span>
                <select className="input" value={overrides[a.id] ?? ''} onChange={(e) => setOverride(a.id, e.target.value)}>
                  <option value="">에이전트 판단 그대로 ({directionText(a.direction)})</option>
                  <option value="HAWKISH">긴축으로 가정</option>
                  <option value="NEUTRAL">중립으로 가정</option>
                  <option value="DOVISH">완화로 가정</option>
                </select>
              </label>
            </article>
          )
        })}
      </div>

      <SectionTitle title="뉴스-지표 교차검증" desc="뉴스 서술을 실제 지표와 대조해 과장된 뉴스의 가중치를 낮춥니다." />
      <div className="grid grid-2">
        {crossChecks.map((c) => (
          <article key={c.id} className="card">
            <div className="card-head">
              <div>
                <h3>{c.narrative}</h3>
                <span className="tiny faint">관련 기사 {c.articles}건 (최근 7일)</span>
              </div>
              <span className={`badge ${c.verdict.toLowerCase()}`}>{VERDICT_TEXT[c.verdict]}</span>
            </div>
            <ul>
              {c.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
            <div className="row" style={{ marginTop: 12 }}>
              <span className="tiny muted">이벤트</span>
              <span className="badge plain">{c.event.name}</span>
              {c.event.channels.map((ch) => (
                <span key={ch} className="badge plain">
                  {ch}
                </span>
              ))}
              <DirectionBadge direction={c.event.implication} />
              <span className="tiny muted">
                지속 {c.event.duration} · 신뢰도 {c.event.confidence.toFixed(2)}
              </span>
            </div>
            <p className="note">
              뉴스 가중치 {c.weightBefore.toFixed(2)} → <strong>{c.weightAfter.toFixed(2)}</strong>
            </p>
          </article>
        ))}
      </div>

      <details className="card">
        <summary>정형 출력 예시 보기 (물가 에이전트 JSON)</summary>
        <pre className="code">{sampleAgentJson(agents, isBase ? 'BOK_RATE' : `${labels.cbShort}_RATE`)}</pre>
      </details>
    </>
  )
}
