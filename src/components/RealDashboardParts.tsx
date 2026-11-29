/**
 * 대시보드의 실데이터 부분: 통계적 기준선 대상(미국 금리·환율·국고채·코스피)과 자기개선 현황.
 *
 * 전망 모형이 있는 대상은 한국은행 기준금리뿐이다. 그 밖의 대상은 과거 경험 빈도로 만든 기준선이고, 화면에 기준선이라고 적는다.
 * 기준선에는 신뢰도 숫자를 만들지 않는다. 대신 과거 워크포워드 채점(RPS)과 무변화·무작위 기준 대비 판정을 그대로 보여 준다.
 * 기준선이 무변화 기준보다 못한 기간도 숨기지 않는다.
 */
import { useMemo } from 'react'
import type { Lang } from '../data/i18n'
import { HORIZONS, type ForecastTarget, type Horizon, type OutcomePct } from '../data/mock'
import {
  moreOf, type BaselineId, type BaselineScore, type BaselineTarget, type LearnAction, type LearnModel, type ModelStatus, type RealLearning, type RealMore, type RealTargets,
} from '../lib/liveTargets'
import { dominantKey, OUTCOME_COLORS, OutcomeLegend, ProbabilityGauge, Sparkline } from './charts'
import { two } from './LiveBrief'
import { fmt, fmtValue, signed, useReal } from './RealTabs'
import { useSettings } from './Settings'
import { LevelBadge, Segmented } from './ui'

/** 한국을 보고 있고 실데이터가 있을 때 real 의 새 블록(기준선·전파 경로·가정 경로·학습 현황). 없으면 전부 null */
export function useRealMore(): RealMore {
  const real = useReal()
  return useMemo(() => moreOf(real), [real])
}

const HORIZON_OPTIONS = HORIZONS.map((h) => ({ value: h, label: h }))
const rps3 = (v: number | null): string => (v === null ? '–' : v.toFixed(3))
/** 건수. 받지 못한 값(null)은 0 이 아니라 '–' 로 적는다 */
export const cnt = (v: number | null): string => (v === null ? '–' : fmt(v, 0))
/** 모형의 기간별 확률 설명(영어 화면용. 한국어는 서버 문장을 쓴다) */
const HORIZON_METHOD_EN = 'Only 1M is the model’s forecast for the next meeting. 3M, 6M and 12M are cumulative values that assume the same probabilities repeat independently at every meeting.'

// ── 예측 대상 카드 ─────────────────────────────────────────────────────────
export function RealTargetGrid({ model, modelRef, baselines, selected, onSelect }: {
  /** 전망 모형이 있는 대상(한국은행 기준금리) */
  model: ForecastTarget
  /** 현재 기준금리 값의 기준 시점과 출처(기준선 묶음의 한국은행 항목). 없으면 적지 않는다 */
  modelRef?: { period: string; source: string } | null
  /** 모형이 없는 기준선 대상 */
  baselines: BaselineTarget[]
  selected: BaselineId
  onSelect: (id: BaselineId) => void
}) {
  const { lang } = useSettings()
  // 모형이 직접 예측하는 것은 다음 회의(1M)다. 3M 이상은 가정 누적값이라 카드의 대표 숫자로 쓰지 않는다
  const mp = model.horizons['1M']
  const mTop = dominantKey(mp)
  return (
    <div className="grid grid-3" data-testid="real-targets">
      <button type="button" className="target-card clickable" aria-pressed={selected === 'BOK'} onClick={() => onSelect('BOK')} data-testid="model-card">
        <span className="row between">
          <span className="small muted">{model.name}</span>
          <span className="row">
            <span className="badge brand">{two(lang, '전망 모형', 'Forecast model')}</span>
            <LevelBadge level={model.signal} />
          </span>
        </span>
        <span className="big num">{model.current}</span>
        <span className="small muted">{`${model.currentNote} · ${two(lang, '다음 회의 모형 확률', 'next-meeting model probability')} ${model.shortLabels[mTop]} ${mp[mTop]}%`}</span>
        {modelRef && (
          <span className="small muted" data-testid="model-card-ref">
            {two(lang, `현재 금리: ${modelRef.period} 기준 · ${modelRef.source}`, `Current rate as of ${modelRef.period} · ${modelRef.source}`)}
          </span>
        )}
      </button>
      {baselines.map((t) => {
        const p = t.horizons['3M']
        const top = p ? dominantKey(p) : null
        return (
          <button key={t.id} type="button" className="target-card clickable" aria-pressed={t.id === selected} onClick={() => onSelect(t.id)} data-testid="baseline-card">
            <span className="row between">
              <span className="small muted">{t.name}</span>
              <span className="row">
                <span className="badge plain">{two(lang, '기준선', 'Baseline')}</span>
                <LevelBadge level={t.signal} />
              </span>
            </span>
            <span className="big num">{t.current}</span>
            <span className="small muted">{t.currentNote || t.period} · {t.source}</span>
            <span className="small muted">
              {p && top
                ? two(lang, `3M 과거 빈도: ${t.shortLabels[top]} ${p[top]}%`, `3M past frequency: ${t.shortLabels[top]} ${p[top]}%`)
                : two(lang, '3M: 값을 받지 못함', '3M: no value received')}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── 기준선 대상 상세 ───────────────────────────────────────────────────────
function BaselineColumns({ horizons, active }: { horizons: Record<Horizon, OutcomePct | null>; active: Horizon }) {
  return (
    <div className="hcols">
      {HORIZONS.map((h) => {
        const p = horizons[h]
        return (
          <div key={h} className={`hcol${h === active ? ' active' : ''}`}>
            <div className="hcol-bar">
              {p && (['up', 'hold', 'down'] as const).map((k) => (
                <span key={k} style={{ height: `${p[k]}%`, background: OUTCOME_COLORS[k] }}>{p[k] >= 9 ? `${p[k]}%` : ''}</span>
              ))}
            </div>
            <span className="small">{p ? h : `${h} –`}</span>
          </div>
        )
      })}
    </div>
  )
}

/** 고른 기간의 과거 구간이 어떤 표본인지 */
export function detailText(t: BaselineTarget, h: Horizon, lang: Lang): string | null {
  const d = t.detail[h]
  if (!d) return null
  if (d.kind === 'policy') {
    const same = d.nState === null ? '–' : fmt(d.nState, 0)
    const pct = (v: number) => `${fmt(v, 1)}%`
    const L = t.shortLabels
    // 확률은 이 비율을 전체 빈도 쪽으로 당긴 값이다. 실제로 센 비율을 따로 적어 둘을 섞지 않는다
    const share = d.share
      ? two(
          lang,
          ` 그 구간에서 실제로 센 비율은 ${L.up} ${pct(d.share.up)} · ${L.hold} ${pct(d.share.hold)} · ${L.down} ${pct(d.share.down)}이고, 위 확률은 이 비율을 전체 빈도 쪽으로 보정한 값입니다.`,
          ` Shares actually counted there: ${L.up} ${pct(d.share.up)} · ${L.hold} ${pct(d.share.hold)} · ${L.down} ${pct(d.share.down)}. The probabilities above shrink these toward the overall frequency.`,
        )
      : ''
    const events = d.changes !== null && d.turns !== null
      ? two(
          lang,
          ` 표본에 든 금리 변경은 ${fmt(d.changes, 0)}회, 방향 전환은 ${fmt(d.turns, 0)}회입니다. 구간은 서로 겹치므로 독립 사례는 구간 수가 아니라 이 횟수에 가깝습니다.`,
          ` The sample holds ${fmt(d.changes, 0)} rate changes and ${fmt(d.turns, 0)} reversals. Windows overlap, so the number of independent cases is closer to these counts than to the window count.`,
        )
      : ''
    return two(
      lang,
      `과거 ${d.days}일 구간 ${fmt(d.n, 0)}개 가운데 지금과 같은 상태(${d.state})였던 구간은 ${same}개입니다.${share}${events}`,
      `${same} of ${fmt(d.n, 0)} past ${d.days}-day windows were in the same state as now.${share}${events}`,
    )
  }
  const u = d.changeUnit
  const indep = d.nIndependent === null ? '' : two(lang, `(겹치지 않게 세면 약 ${fmt(d.nIndependent, 0)}개)`, ` (about ${fmt(d.nIndependent, 0)} non-overlapping)`)
  const level = d.levelP10 !== null && d.levelP90 !== null
    ? two(lang, ` 지금 값에 적용하면 ${fmtValue(d.levelP10, t.unit, lang)}~${fmtValue(d.levelP90, t.unit, lang)}입니다.`, ` Applied to the current value: ${fmtValue(d.levelP10, t.unit, lang)} to ${fmtValue(d.levelP90, t.unit, lang)}.`)
    : ''
  return two(
    lang,
    `과거 ${d.days}일 구간 ${fmt(d.n, 0)}개${indep}의 실제 변화는 하위 10% ${signed(d.p10, u)}, 중앙값 ${signed(d.median, u)}, 상위 10% ${signed(d.p90, u)}였습니다.${level} 과거 분포이며 예측 범위가 아닙니다.`,
    `Actual changes over ${fmt(d.n, 0)} past ${d.days}-day windows${indep}: 10th percentile ${signed(d.p10, u)}, median ${signed(d.median, u)}, 90th percentile ${signed(d.p90, u)}.${level} A past distribution, not a forecast range.`,
  )
}

function Beats({ beats, ko, en }: { beats: boolean; ko: string; en: string }) {
  const { lang } = useSettings()
  return (
    <span className={`badge ${beats ? 'ok' : 'warning'}`}>
      {two(lang, `${ko}보다 ${beats ? '나음' : '못함'}`, `${beats ? 'Better than' : 'Worse than'} ${en}`)}
    </span>
  )
}

function ScoreTable({ target, active }: { target: BaselineTarget; active: Horizon }) {
  const { lang } = useSettings()
  const rows = HORIZONS.map((h) => [h, target.score[h]] as const).filter((r): r is readonly [Horizon, BaselineScore] => r[1] !== null)
  if (rows.length === 0) {
    return <p className="note" data-testid="baseline-score-missing">{two(lang, '과거 채점 결과가 아직 없습니다.', 'No past scoring results yet.')}</p>
  }
  return (
    <div className="table-wrap">
      <table data-testid="baseline-score">
        <thead>
          <tr>
            <th>{two(lang, '기간', 'Horizon')}</th>
            <th>{two(lang, '채점 구간', 'Scored period')}</th>
            <th className="num">{two(lang, '채점 수(독립 표본)', 'Scored (independent)')}</th>
            <th className="num">{two(lang, '기준선 RPS', 'Baseline RPS')}</th>
            <th className="num">{two(lang, '무변화 기준', 'No-change')}</th>
            <th className="num">{two(lang, '무작위 기준', 'Uniform')}</th>
            <th>{two(lang, '판정', 'Verdict')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([h, s]) => (
            <tr key={h} className={h === active ? 'highlight' : undefined}>
              <td><strong>{h}</strong></td>
              <td className="num">{s.from} ~ {s.to}</td>
              <td className="num">{fmt(s.n, 0)}{s.nIndependent === null ? '' : ` (${fmt(s.nIndependent, 0)})`}</td>
              <td className="num"><strong>{rps3(s.rps)}</strong></td>
              <td className="num">{rps3(s.rpsNoChange)}</td>
              <td className="num">{rps3(s.rpsUniform)}</td>
              <td>
                <span className="row">
                  <Beats beats={s.beatsNoChange} ko="무변화" en="no-change" />
                  <Beats beats={s.beatsUniform} ko="무작위" en="uniform" />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function BaselinePanel({ target: t, meta, horizon, onHorizonChange }: {
  target: BaselineTarget
  meta: RealTargets
  horizon: Horizon
  onHorizonChange: (h: Horizon) => void
}) {
  const { lang } = useSettings()
  const p = t.horizons[horizon]
  const s = t.score[horizon]
  const wc = t.weeklyChange
  const detail = detailText(t, horizon, lang)
  /** 한 줄 요약이 어느 기간의 값인지. 고른 기간과 다를 수 있어 앞에 적는다 */
  const summaryOf = t.headlineHorizon ?? wc?.horizon ?? null
  const after = t.selection?.scoreAfter[horizon] ?? null
  return (
    <div data-testid="baseline-panel" style={{ minWidth: 0 }}>
      <div className="grid grid-wide">
        <div className="card">
          <div className="card-head">
            <div>
              <h3>{t.name} · {two(lang, '통계적 기준선', 'Statistical baseline')}</h3>
              <p className="small muted">
                {t.kind === 'policy'
                  ? two(lang, `과거 같은 길이(${horizon}) 구간의 빈도로 만든 기준선 확률입니다(같은 상태였던 구간의 비율을 전체 빈도 쪽으로 보정). 전망 모형이 아닙니다.`, `Baseline probabilities built from frequencies over past windows of the same length (${horizon}), with same-state shares shrunk toward the overall frequency. Not a forecast model.`)
                  : two(lang, `과거 같은 길이(${horizon}) 구간에서 실제로 나타난 비율입니다. 전망 모형이 아닙니다.`, `Shares actually observed over past windows of the same length (${horizon}). Not a forecast model.`)}
              </p>
            </div>
            <Segmented label={two(lang, '기간', 'Horizon')} options={HORIZON_OPTIONS} value={horizon} onChange={onHorizonChange} />
          </div>
          {p ? (
            <>
              <ProbabilityGauge probs={p} labels={t.shortLabels} />
              <OutcomeLegend probs={p} labels={t.labels} />
            </>
          ) : (
            <p className="note" data-testid="baseline-no-horizon">{two(lang, '이 기간의 값을 받지 못했습니다(과거 표본이 부족하면 서버가 계산하지 않습니다).', 'No value was received for this horizon (the server does not compute it when past samples are too few).')}</p>
          )}
          <hr className="divider" />
          <div className="grid grid-3">
            <div className="kpi">
              <span className="label">{two(lang, `과거 채점 RPS (${horizon})`, `Past score, RPS (${horizon})`)}</span>
              <span className="value">{rps3(s?.rps ?? null)}</span>
              <span className="tiny muted num">
                {s ? two(lang, `무변화 ${rps3(s.rpsNoChange)} · 무작위 ${rps3(s.rpsUniform)} (낮을수록 좋음)`, `no-change ${rps3(s.rpsNoChange)} · uniform ${rps3(s.rpsUniform)} (lower is better)`) : ''}
              </span>
            </div>
            <div className="kpi">
              <span className="label">{wc ? two(lang, `${wc.label} 1주 변화${wc.horizon ? ` (${wc.horizon})` : ''}`, `${wc.label}: 1-week change${wc.horizon ? ` (${wc.horizon})` : ''}`) : two(lang, '1주 변화', '1-week change')}</span>
              <span className="value">{wc && wc.deltaPp !== null ? signed(wc.deltaPp, '%p', 1) : '–'}</span>
            </div>
            <div className="kpi">
              <span className="label">{two(lang, '변동 신호', 'Volatility signal')}</span>
              <span className="value"><LevelBadge level={t.signal} /></span>
              <span className="tiny muted">{t.signalRule}</span>
            </div>
          </div>
          <p className="small" style={{ marginTop: 12 }}>
            <span className="badge plain">{two(lang, '기준선', 'Baseline')}</span>{' '}
            {two(lang, '신뢰도 수치는 없습니다. 아래 과거 채점 결과로 얼마나 믿을지 판단하세요.', 'No confidence figure. Judge reliability by the past scoring results below.')}
          </p>
          <p className="small muted" style={{ marginTop: 8 }} data-testid="baseline-headline">
            {summaryOf && <strong>{two(lang, `${summaryOf} 요약: `, `${summaryOf} summary: `)}</strong>}
            {t.headline}
          </p>
          {detail && <p className="tiny muted" style={{ marginTop: 6 }} data-testid="baseline-detail">{detail}</p>}
          <p className="tiny muted num" style={{ marginTop: 6 }}>{two(lang, '현재 값', 'Current')} {t.current} · {t.period} · {t.source}</p>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h3>{two(lang, '기간별 과거 빈도 (1M~12M)', 'Past frequency by horizon (1M–12M)')}</h3>
              <p className="small muted">{two(lang, `위 ${t.shortLabels.up} · 가운데 ${t.shortLabels.hold} · 아래 ${t.shortLabels.down}`, `Top: ${t.shortLabels.up} · Middle: ${t.shortLabels.hold} · Bottom: ${t.shortLabels.down}`)}</p>
            </div>
          </div>
          <BaselineColumns horizons={t.horizons} active={horizon} />
          <OutcomeLegend labels={t.labels} />
          <p className="note">{two(lang, '판정 기준:', 'Outcome rule:')} {t.outcomeRule}</p>
        </div>
      </div>

      <div className="card section-gap">
        <div className="card-head">
          <div>
            <h3>{two(lang, '과거 채점: 이 기준선이 얼마나 맞았나', 'Past scoring: how well this baseline did')}</h3>
            <p className="small muted" data-testid="baseline-verdict">{t.verdict}</p>
          </div>
          <span className="chip">{two(lang, `기준 ${meta.asOf}`, `As of ${meta.asOf}`)}</span>
        </div>
        <ScoreTable target={t} active={horizon} />
        {t.selection && (
          <p className="note" data-testid="baseline-selection">
            {two(
              lang,
              `이 설정은 ${t.selection.selectedOn}에 자기개선 루프가 전체 이력 점수로 고른 것입니다. 위 표의 점수에는 그 선택이 들어가 있어 순수한 표본 외 점수가 아닙니다.`,
              `This configuration was selected on ${t.selection.selectedOn} by its score over the full history, so the scores above are not purely out-of-sample.`,
            )}{' '}
            {after
              ? two(
                  lang,
                  `선택일 뒤 시점만의 RPS(${horizon}): ${rps3(after.rps)} (무변화 ${rps3(after.rpsNoChange)} · 무작위 ${rps3(after.rpsUniform)}, ${after.from} ~ ${after.to}, ${fmt(after.n, 0)}개 시점)`,
                  `RPS over forecasts made after the selection (${horizon}): ${rps3(after.rps)} (no-change ${rps3(after.rpsNoChange)} · uniform ${rps3(after.rpsUniform)}, ${after.from} to ${after.to}, n=${fmt(after.n, 0)})`,
                )
              : two(lang, `선택일 뒤에 낸 ${horizon} 예측은 아직 결과가 확정되지 않아 표본 외 점수가 없습니다.`, `No out-of-sample score yet: ${horizon} forecasts made after the selection have no final outcome.`)}
          </p>
        )}
        <p className="note">{meta.scoreMethod} {meta.method}</p>
        {meta.caveats.length > 0 && (
          <ul className="small muted">
            {meta.caveats.map((c) => <li key={c}>{c}</li>)}
          </ul>
        )}
        {lang !== 'ko' && <p className="note">Server-written sentences are provided in Korean only.</p>}
      </div>
    </div>
  )
}

/** 한국은행 기준금리: 전망 모형의 확률을 같은 기간의 기준선과 나란히 놓는다 */
export function BaselineCompare({ baseline, model, horizon }: { baseline: BaselineTarget; model: ForecastTarget; horizon: Horizon }) {
  const { lang } = useSettings()
  const b = baseline.horizons[horizon]
  const m = model.horizons[horizon]
  const cell = (v: number | undefined) => (v === undefined ? '–' : `${v}%`)
  const summaryOf = baseline.headlineHorizon ?? baseline.weeklyChange?.horizon ?? null
  return (
    <div className="card section-gap" data-testid="baseline-compare">
      <div className="card-head">
        <div>
          <h3>{two(lang, `전망 모형과 기준선 견주기 (${horizon})`, `Model vs. baseline (${horizon})`)}</h3>
          <p className="small muted">
            {two(lang, '기준선은 과거에 실제로 나타난 비율입니다. 모형이 이보다 나은 정보를 주는지 보는 잣대이며 전망이 아닙니다.', 'The baseline is the share actually observed in the past: a yardstick for the model, not a forecast.')}
          </p>
        </div>
        <span className="badge plain">{two(lang, '기준선 · 전망 모형 아님', 'Baseline · not a forecast model')}</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th className="num">{baseline.shortLabels.down}</th>
              <th className="num">{baseline.shortLabels.hold}</th>
              <th className="num">{baseline.shortLabels.up}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>{two(lang, '전망 모형', 'Forecast model')}</strong>{' '}
                <span className="tiny muted">{horizon === '1M' ? two(lang, '(다음 회의 예측)', '(next-meeting forecast)') : two(lang, '(가정 누적값)', '(assumed cumulative value)')}</span>
              </td>
              <td className="num">{cell(m.down)}</td>
              <td className="num">{cell(m.hold)}</td>
              <td className="num">{cell(m.up)}</td>
            </tr>
            <tr>
              <td>{two(lang, '통계적 기준선', 'Statistical baseline')}</td>
              <td className="num">{cell(b?.down)}</td>
              <td className="num">{cell(b?.hold)}</td>
              <td className="num">{cell(b?.up)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {model.horizonMethod && <p className="note" data-testid="compare-horizon-method">{two(lang, model.horizonMethod, HORIZON_METHOD_EN)}</p>}
      <p className="note">
        {summaryOf && <strong>{two(lang, `기준선 ${summaryOf} 요약: `, `Baseline ${summaryOf} summary: `)}</strong>}
        {baseline.headline} {baseline.verdict}
      </p>
    </div>
  )
}

// ── 자기개선 현황 ──────────────────────────────────────────────────────────
const STATUS_TEXT: Record<ModelStatus, [string, string]> = { seed: ['초기 버전', 'Initial version'], promoted: ['승격된 버전', 'Promoted'], rollback: ['되돌린 버전', 'Rolled back'] }
const STATUS_CLS: Record<ModelStatus, string> = { seed: 'plain', promoted: 'ok', rollback: 'warning' }
const ACTION_TEXT: Record<LearnAction, [string, string]> = { promote: ['승격', 'Promoted'], hold: ['유지', 'Kept'], rollback: ['되돌림', 'Rolled back'] }
const ACTION_CLS: Record<LearnAction, string> = { promote: 'ok', hold: 'plain', rollback: 'warning' }

/** 최근 판단에 쓴 수치: 현 버전과 후보의 표본 외 RPS, 개선 폭 */
export function metricsText(m: LearnModel, lang: Lang): string {
  const x = m.lastDecision?.metrics
  if (!x) return ''
  const parts: string[] = []
  if (x.championRps !== undefined) parts.push(two(lang, `현 버전 RPS ${rps3(x.championRps)}`, `current RPS ${rps3(x.championRps)}`))
  if (x.challengerRps !== undefined) parts.push(two(lang, `후보 RPS ${rps3(x.challengerRps)}`, `candidate RPS ${rps3(x.challengerRps)}`))
  if (x.improvement !== undefined) parts.push(two(lang, `개선 폭 ${signed(x.improvement * 100, '%', 1)}`, `improvement ${signed(x.improvement * 100, '%', 1)}`))
  if (x.nOos !== undefined) parts.push(two(lang, `새 회의 ${fmt(x.nOos, 0)}회`, `${fmt(x.nOos, 0)} new meetings`))
  return parts.join(' · ')
}

/** 승격 기준(서버 설정). 받은 값만 적는다 */
export function ruleText(rule: Record<string, number>, lang: Lang): string {
  const pct = (v: number) => `${fmt(v * 100, 1)}%`
  const parts: string[] = []
  if (rule.bokMinOos !== undefined && rule.bokMargin !== undefined) {
    parts.push(two(lang, `한국은행 모형: 현 버전이 보지 못한 회의 ${fmt(rule.bokMinOos, 0)}회 이상에서 개선 폭 ${pct(rule.bokMargin)} 이상`, `BOK model: improvement of ${pct(rule.bokMargin)} or more over at least ${fmt(rule.bokMinOos, 0)} unseen meetings`))
  }
  if (rule.baselineMargin !== undefined) {
    const blocks = rule.baselineMinBlocks !== undefined && rule.minT !== undefined ? two(lang, `, 연도 블록 ${fmt(rule.baselineMinBlocks, 0)}개 이상에서 나음, t ${fmt(rule.minT, 1)} 이상`, `, better in ${fmt(rule.baselineMinBlocks, 0)}+ yearly blocks, t ≥ ${fmt(rule.minT, 1)}`) : ''
    parts.push(two(lang, `기준선: 표본 외 개선 폭 ${pct(rule.baselineMargin)} 이상${blocks}`, `Baselines: out-of-sample improvement of ${pct(rule.baselineMargin)} or more${blocks}`))
  }
  if (rule.maxProbShift !== undefined) {
    parts.push(two(lang, `지금 확률이 ${fmt(rule.maxProbShift * 100, 0)}%p 이상 바뀌면 자동 승격하지 않음`, `no automatic promotion if current probabilities would shift by ${fmt(rule.maxProbShift * 100, 0)}pp or more`))
  }
  if (rule.rollbackHoldDays !== undefined) {
    const bok = rule.bokMinOos !== undefined ? two(lang, `(한국은행 모형은 되돌린 뒤 새 회의 ${fmt(rule.bokMinOos, 0)}회)`, ` (BOK model: ${fmt(rule.bokMinOos, 0)} new meetings after the rollback)`) : ''
    parts.push(two(lang, `되돌린 모형은 ${fmt(rule.rollbackHoldDays, 0)}일 동안${bok} 다시 승격하지 않음`, `a rolled-back model is not promoted again for ${fmt(rule.rollbackHoldDays, 0)} days${bok}`))
  }
  return parts.join(' · ')
}

export function LearningCard({ learning: l }: { learning: RealLearning }) {
  const { lang } = useSettings()
  const last = l.lastCycle
  const { bok, baseline } = l.scored
  const recent = l.trend.slice(-5)
  const wf = l.trend.map((t) => t.bokWalkForwardRps).filter((v): v is number => v !== null)
  const rule = ruleText(l.rule, lang)
  return (
    <div className="card section-gap" data-testid="learning-card">
      <div className="card-head">
        <div>
          <h3>{two(lang, '자기개선 현황', 'Self-improvement status')}</h3>
          <p className="small muted">
            {two(
              lang,
              '예측을 날마다 기록해 두고 결과가 확정되면 채점합니다. 표본 외 점수가 기준만큼 나아진 후보만 승격하고, 그렇지 않으면 현 버전을 유지합니다.',
              'Forecasts are recorded daily and scored once outcomes are final. A candidate is promoted only if its out-of-sample score improves by the required margin; otherwise the current version is kept.',
            )}
          </p>
        </div>
        <span className="chip">{two(lang, `기준 ${l.asOf}`, `As of ${l.asOf}`)}</span>
      </div>

      <div className="grid grid-4">
        <div className="kpi">
          <span className="label">{two(lang, '학습 주기', 'Learning cycles')}</span>
          <span className="value">{two(lang, `${fmt(l.cycles, 0)}회`, fmt(l.cycles, 0))}</span>
          <span className="tiny muted num">{[l.firstCycle && two(lang, `첫 주기 ${l.firstCycle}`, `first ${l.firstCycle}`), last && two(lang, `최근 ${last.date}`, `latest ${last.date}`)].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="kpi">
          <span className="label">{two(lang, '최근 주기', 'Latest cycle')}</span>
          <span className="value">{last ? two(lang, `기록 ${cnt(last.recorded)} · 채점 ${cnt(last.scored)}`, `${cnt(last.recorded)} recorded · ${cnt(last.scored)} scored`) : '–'}</span>
          <span className="tiny muted num">
            {last ? two(lang, `승격 ${last.promoted.length} · 되돌림 ${last.rolledBack.length} · 오류 ${last.errors.length}`, `${last.promoted.length} promoted · ${last.rolledBack.length} rolled back · ${last.errors.length} errors`) : ''}
          </span>
        </div>
        <div className="kpi">
          <span className="label">{two(lang, '누적 채점 수', 'Scored so far')}</span>
          <span className="value" data-testid="learning-scored">{l.scored.n === null ? '–' : two(lang, `${cnt(l.scored.n)}건`, cnt(l.scored.n))}</span>
          <span className="tiny muted num">{two(lang, `한국은행 모형 ${cnt(bok.n)}${bok.n === null ? '' : '건'} · 기준선 ${cnt(baseline.n)}${baseline.n === null ? '' : '건'}`, `BOK model ${cnt(bok.n)} · baselines ${cnt(baseline.n)}`)}</span>
        </div>
        <div className="kpi">
          <span className="label">{two(lang, '실시간 채점 RPS (한국은행 모형)', 'Live RPS (BOK model)')}</span>
          <span className="value">{rps3(bok.rps)}</span>
          <span className="tiny muted num">
            {bok.n === null
              ? two(lang, '채점 수를 받지 못했습니다', 'Scored count not received')
              : bok.n > 0
                ? two(lang, `무변화 ${rps3(bok.rpsNoChange)} · 무작위 ${rps3(bok.rpsUniform)} · ${cnt(bok.n)}건`, `no-change ${rps3(bok.rpsNoChange)} · uniform ${rps3(bok.rpsUniform)} · n=${cnt(bok.n)}`)
                : two(lang, '아직 채점된 예측이 없습니다', 'Nothing scored yet')}
          </span>
        </div>
      </div>
      {last && last.errors.length > 0 && (
        <p className="note" data-testid="learning-errors">{two(lang, '최근 주기 오류: ', 'Errors in the latest cycle: ')}{last.errors.join(' / ')}</p>
      )}

      <hr className="divider" />
      <div className="row between">
        <strong className="small">{two(lang, '점수 추이 (최근 주기)', 'Score trend (recent cycles)')}</strong>
        {wf.length >= 2 && <Sparkline values={wf} />}
      </div>
      <div className="table-wrap">
        <table data-testid="learning-trend">
          <thead>
            <tr>
              <th>{two(lang, '주기', 'Cycle')}</th>
              <th className="num">{two(lang, '누적 채점', 'Scored (total)')}</th>
              <th className="num">{two(lang, '실시간 RPS · 한국은행', 'Live RPS · BOK')}</th>
              <th className="num">{two(lang, '실시간 RPS · 기준선', 'Live RPS · baselines')}</th>
              <th className="num">{two(lang, '워크포워드 RPS · 한국은행', 'Walk-forward RPS · BOK')}</th>
              <th className="num">{two(lang, '워크포워드 RPS · 기준선', 'Walk-forward RPS · baselines')}</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((t) => (
              <tr key={t.date}>
                <td className="num">{t.date}</td>
                <td className="num">{cnt(t.totalScored)}</td>
                <td className="num">{rps3(t.bokLiveRps)}</td>
                <td className="num">{rps3(t.liveRps)}</td>
                <td className="num">{rps3(t.bokWalkForwardRps)}</td>
                <td className="num">{rps3(t.baselineWalkForwardRps)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        {l.note}{' '}
        {baseline.n === 0 && two(lang, `기준선의 실시간 채점은 아직 0건입니다${l.nextScoring?.baselineDue ? `(첫 기한 ${l.nextScoring.baselineDue})` : ''}.`, `No live scores for the baselines yet${l.nextScoring?.baselineDue ? ` (first due ${l.nextScoring.baselineDue})` : ''}.`)}
      </p>

      <hr className="divider" />
      <strong className="small">{two(lang, '모형 버전과 최근 판단', 'Model versions and latest decisions')}</strong>
      <div className="table-wrap">
        <table className="wrap-cells" data-testid="learning-models">
          <thead>
            <tr>
              <th>{two(lang, '모형', 'Model')}</th>
              <th>{two(lang, '쓰고 있는 버전', 'Version in use')}</th>
              <th>{two(lang, '최근 판단', 'Latest decision')}</th>
              <th>{two(lang, '사유', 'Reason')}</th>
            </tr>
          </thead>
          <tbody>
            {l.models.map((m) => {
              const d = m.lastDecision
              const metrics = metricsText(m, lang)
              return (
                <tr key={m.key} data-testid="learning-model">
                  <td><strong>{m.name}</strong></td>
                  <td>
                    <span className="num">{m.version}</span>{' '}
                    <span className={`badge ${STATUS_CLS[m.status]}`}>{two(lang, ...STATUS_TEXT[m.status])}</span>
                    <span className="tiny muted num"> {two(lang, `승격 ${cnt(m.promotions)}${m.promotions === null ? '' : '회'} · 되돌림 ${cnt(m.rollbacks)}${m.rollbacks === null ? '' : '회'}`, `${cnt(m.promotions)} promotions · ${cnt(m.rollbacks)} rollbacks`)}</span>
                  </td>
                  <td>
                    {d ? (
                      <>
                        <span className={`badge ${ACTION_CLS[d.action]}`}>{two(lang, ...ACTION_TEXT[d.action])}</span>
                        <span className="tiny muted num"> {d.date}</span>
                      </>
                    ) : (
                      <span className="muted">–</span>
                    )}
                  </td>
                  <td>
                    {d ? (
                      <>
                        <span className="small">{d.reason}</span>
                        {metrics && <span className="tiny muted num"> {metrics}</span>}
                      </>
                    ) : (
                      <span className="muted">–</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="small" style={{ marginTop: 10 }} data-testid="learning-promotion">
        <strong>{two(lang, '마지막 승격: ', 'Last promotion: ')}</strong>
        {l.lastPromotion
          ? `${l.lastPromotion.name} · ${l.lastPromotion.date} · ${l.lastPromotion.version}${l.lastPromotion.reason ? ` · ${l.lastPromotion.reason}` : ''}`
          : two(lang, '아직 승격된 적이 없습니다. 위 표의 사유대로 모든 모형이 현 버전을 유지하고 있습니다.', 'None yet. Every model keeps its current version for the reasons in the table above.')}
      </p>
      {l.nextScoring && (
        <p className="small muted" data-testid="learning-next">
          <strong>{two(lang, '다음 채점: ', 'Next scoring: ')}</strong>
          {[
            l.nextScoring.baselineDue && two(lang, `기준선 첫 기한 ${l.nextScoring.baselineDue}`, `baselines first due ${l.nextScoring.baselineDue}`),
            l.nextScoring.open !== null && two(lang, `결과를 기다리는 예측 ${fmt(l.nextScoring.open, 0)}건`, `${fmt(l.nextScoring.open, 0)} forecasts awaiting outcomes`),
            two(lang, `다음 금통위 ${l.nextScoring.bokMeeting ?? '일정 미공개'}`, `next BOK meeting ${l.nextScoring.bokMeeting ?? 'not announced'}`),
          ].filter(Boolean).join(' · ')}
        </p>
      )}
      {rule && <p className="note">{two(lang, '승격 기준: ', 'Promotion rule: ')}{rule}</p>}
      {l.limits.length > 0 && (
        <>
          <strong className="small">{two(lang, '한계', 'Limits')}</strong>
          <ul className="small muted" data-testid="learning-limits">
            {l.limits.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </>
      )}
    </div>
  )
}
