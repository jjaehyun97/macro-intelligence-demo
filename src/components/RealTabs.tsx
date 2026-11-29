/**
 * 실데이터 화면: 전세계 현황, 자산시장, 가계, 정책 진단.
 *
 * 서버가 수집 지표로 계산해 준 `real` 묶음(lib/liveReal.ts)만 그린다. 예시 데이터는 섞지 않는다.
 * 값마다 기준 시점을 함께 적고, 판정 기준과 한계를 화면에 그대로 밝힌다.
 */
import { useState } from 'react'
import { useLive } from '../lib/liveData'
import type {
  AssetCls, DecisionKey, DecisionStat, Fact, HouseholdIndicator, Level, LiveReal, Point, RealAsset, RealDiagnosis, RealStress, Span, Stance, StressItem,
} from '../lib/liveReal'
import { DECISIONS, SPANS } from '../lib/liveReal'
import { adverseZ, stressIndex, stressLevel } from '../lib/policy'
import { Sparkline } from './charts'
import { two } from './LiveBrief'
import { useSettings } from './Settings'
import { LevelBadge, Meter, SectionTitle, Segmented } from './ui'
import type { Lang } from '../data/i18n'

const LEVEL_COLOR: Record<Level, string> = { stable: 'var(--down)', watch: 'var(--hold)', warning: 'var(--up)' }

/** 한국을 보고 있고 실데이터 묶음이 있을 때만 real 블록을 준다 */
export function useReal(): LiveReal | null {
  const live = useLive()
  const { country } = useSettings()
  return live && country === 'KR' ? live.extras.real : null
}

export function fmt(value: number, digits = 2): string {
  const abs = Math.abs(value)
  const d = abs >= 1000 ? Math.min(digits, 1) : digits
  return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d })
}

/** 큰 원화·달러 금액은 조·억 단위로 줄인다 */
export function fmtValue(value: number, unit: string, lang: Lang): string {
  if (unit === '원' && Math.abs(value) >= 1e12) return two(lang, `${fmt(value / 1e12, 1)}조 원`, `KRW ${fmt(value / 1e12, 1)}tn`)
  if (unit === '원' && Math.abs(value) >= 1e8) return two(lang, `${fmt(value / 1e8, 0)}억 원`, `KRW ${fmt(value / 1e8, 0)}×100m`)
  if (unit === '%' || unit === '%p') return `${fmt(value)}${unit}`
  return unit && unit !== '지수' ? `${fmt(value)} ${unit}` : fmt(value)
}

export function signed(value: number, suffix: string, digits = 2): string {
  return `${value > 0 ? '+' : ''}${fmt(value, digits)}${suffix}`
}

function moveCls(v: number | null): string {
  return v === null || v === 0 ? 'muted' : v > 0 ? 'move-up' : 'move-down'
}

function Cell({ p }: { p: Point | null }) {
  if (!p) return <td className="muted">–</td>
  return (
    <td>
      <span className="num">{fmt(p.value)}{p.unit === '%' ? '%' : ''}</span>
      <span className="tiny muted num"> {p.period}</span>
    </td>
  )
}

// ── 전세계 현황 ────────────────────────────────────────────────────────────
const STANCE_TEXT: Record<Stance, [string, string]> = { tightening: ['긴축', 'Tightening'], neutral: ['유지', 'Unchanged'], easing: ['완화', 'Easing'] }
const STANCE_CLS: Record<Stance, string> = { tightening: 'warning', neutral: 'neutral', easing: 'dovish' }

export function RealGlobal() {
  const { lang } = useSettings()
  const w = useReal()?.world
  if (!w) return null
  const sources = [...new Set(w.countries.flatMap((c) => [c.policyRate, c.inflation, c.growth, c.unemployment, c.leadingIndex]).map((p) => p?.source).filter(Boolean))]
  return (
    <div data-testid="real-global" style={{ minWidth: 0 }}>
      <SectionTitle
        title={two(lang, '전세계 현황 (발표 통계)', 'World snapshot (published statistics)')}
        desc={two(
          lang,
          '각국 중앙은행과 통계 기관이 발표한 값입니다. 다른 나라의 금리 전망은 모형이 없어 싣지 않고, 실제 금리 변화만 보여 줍니다.',
          'Values published by central banks and statistical agencies. No rate forecasts are shown for other countries, only actual changes.',
        )}
        right={<span className="chip">{two(lang, `기준 ${w.asOf}`, `As of ${w.asOf}`)}</span>}
      />
      <div className="grid grid-4">
        {(['tightening', 'neutral', 'easing'] as const).map((s) => (
          <div key={s} className="card kpi">
            <span className="label">{two(lang, `최근 12개월 ${STANCE_TEXT[s][0]}`, `${STANCE_TEXT[s][1]} over 12 months`)}</span>
            <span className="value num">{two(lang, `${w.stanceCount[s]}개국`, `${w.stanceCount[s]}`)}</span>
            <span className="tiny muted">
              {s === 'neutral'
                ? two(lang, `정책금리 변화 ${w.stanceRuleBp}bp 미만`, `Policy rate change under ${w.stanceRuleBp}bp`)
                : two(lang, `정책금리 ${w.stanceRuleBp}bp 이상 ${s === 'tightening' ? '인상' : '인하'}`, `Policy rate ${s === 'tightening' ? 'up' : 'down'} ${w.stanceRuleBp}bp or more`)}
            </span>
          </div>
        ))}
        <div className="card kpi">
          <span className="label">{two(lang, '세계 성장률', 'World GDP growth')}</span>
          <span className="value num">{w.worldGrowth ? `${fmt(w.worldGrowth.value)}%` : '–'}</span>
          <span className="tiny muted">{w.worldGrowth ? `${w.worldGrowth.period} · ${w.worldGrowth.source}` : ''}</span>
        </div>
      </div>
      <div className="card section-gap" style={{ minWidth: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{two(lang, '국가', 'Country')}</th>
                <th>{two(lang, '정책금리', 'Policy rate')}</th>
                <th>{two(lang, '12개월 변화', '12-month change')}</th>
                <th>{two(lang, '마지막 변경', 'Last change')}</th>
                <th>{two(lang, '물가 상승률', 'Inflation')}</th>
                <th>{two(lang, '성장률', 'GDP growth')}</th>
                <th>{two(lang, '실업률', 'Unemployment')}</th>
                <th>{two(lang, '경기선행지수', 'Leading index')}</th>
              </tr>
            </thead>
            <tbody>
              {w.countries.map((c) => (
                <tr key={c.code} data-testid="world-row">
                  <td><strong>{c.name}</strong></td>
                  <Cell p={c.policyRate} />
                  <td>
                    {c.policyRate?.change12mBp !== null && c.policyRate?.change12mBp !== undefined ? (
                      <>
                        <span className={`num ${moveCls(c.policyRate.change12mBp)}`}>{signed(c.policyRate.change12mBp, 'bp', 0)}</span>{' '}
                        {c.policyRate.stance && <span className={`badge ${STANCE_CLS[c.policyRate.stance]}`}>{two(lang, ...STANCE_TEXT[c.policyRate.stance])}</span>}
                      </>
                    ) : (
                      <span className="muted">–</span>
                    )}
                  </td>
                  <td>
                    {c.policyRate?.lastChange ? (
                      <span className="num">{signed(c.policyRate.lastChange.bp, 'bp', 0)} <span className="tiny muted">{c.policyRate.lastChange.period}</span></span>
                    ) : (
                      <span className="muted">–</span>
                    )}
                  </td>
                  <Cell p={c.inflation} />
                  <Cell p={c.growth} />
                  <Cell p={c.unemployment} />
                  <Cell p={c.leadingIndex} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          {two(lang, w.note, 'Published values. The stance label only reflects the sign of the 12-month policy rate change; it is not a forecast. Annual figures (World Bank) may refer to a different year.')}{' '}
          {two(lang, '출처', 'Sources')}: {sources.join(', ')}. {two(lang, '값 옆의 날짜는 그 값의 기준 시점입니다. 빈칸은 수집하지 않은 항목입니다.', 'The date next to each value is its reference period. Blank cells are not collected.')}
        </p>
      </div>
    </div>
  )
}

// ── 자산시장 ──────────────────────────────────────────────────────────────
const CLS_TEXT: Record<AssetCls, [string, string]> = {
  equity: ['주식', 'Equities'], crypto: ['가상자산', 'Crypto'], commodity: ['원자재', 'Commodities'], fx: ['환율', 'FX'], rate: ['금리', 'Rates'], vol: ['변동성', 'Volatility'],
}
const SPAN_TEXT: Record<Span, [string, string]> = { w1: ['1주', '1W'], m1: ['1개월', '1M'], m3: ['3개월', '3M'], y1: ['1년', '1Y'] }
const DECISION_TEXT: Record<DecisionKey, [string, string]> = { hike: ['인상', 'Hike'], hold: ['동결', 'Hold'], cut: ['인하', 'Cut'] }

function AssetCard({ a }: { a: RealAsset }) {
  const { lang } = useSettings()
  const suffix = a.mode === 'bp' ? 'bp' : '%'
  return (
    <div className="card" data-testid="real-asset">
      <div className="card-head">
        <h3>{a.name}</h3>
        <span className="chip">{two(lang, ...CLS_TEXT[a.cls])}</span>
      </div>
      <div className="row between">
        <span className="big num">{fmtValue(a.value, a.unit, lang)}</span>
        <Sparkline values={a.series} />
      </div>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        {SPANS.map((s) => (
          <span key={s} className="small">
            <span className="muted">{two(lang, ...SPAN_TEXT[s])} </span>
            <span className={`num ${moveCls(a.change[s])}`}>{a.change[s] === null ? '–' : signed(a.change[s] as number, suffix, a.mode === 'bp' ? 1 : 2)}</span>
          </span>
        ))}
      </div>
      <p className="tiny muted num" style={{ marginTop: 6 }}>{a.period} · {a.source}</p>
    </div>
  )
}

/** 다음 회의 확률로 가중한 과거 중앙값. 세 결정의 통계가 모두 있을 때만 계산한다 */
export function weightedMedian(by: Record<DecisionKey, DecisionStat | null>, probs: { up: number; hold: number; down: number }): number | null {
  if (!by.hike || !by.hold || !by.cut) return null
  const total = probs.up + probs.hold + probs.down
  if (total <= 0) return null
  return (probs.up * by.hike.median + probs.hold * by.hold.median + probs.down * by.cut.median) / total
}

export function RealMarkets() {
  const { lang } = useSettings()
  const live = useLive()
  const m = useReal()?.markets
  const [cls, setCls] = useState<AssetCls | 'all'>('all')
  if (!m || !live) return null
  const classes = [...new Set(m.assets.map((a) => a.cls))]
  const probs = live.target.horizons['1M']
  const after = m.afterDecision
  return (
    <div data-testid="real-markets">
      <SectionTitle
        title={two(lang, '자산시장 현황 (실제 시세)', 'Asset markets (actual prices)')}
        desc={two(
          lang,
          '실제 가격·금리와 기간별 변화입니다. 기대수익률 같은 전망은 싣지 않고, 과거 금통위 결정 뒤에 실제로 어떻게 움직였는지를 집계해 보여 줍니다.',
          'Actual prices, yields and their changes. No expected returns are shown; instead we tabulate how assets actually moved after past Bank of Korea decisions.',
        )}
        right={<span className="chip">{two(lang, `기준 ${m.asOf}`, `As of ${m.asOf}`)}</span>}
      />
      <div className="card section-gap">
        <Segmented
          label={two(lang, '자산군', 'Asset class')}
          value={cls}
          onChange={setCls}
          options={[{ value: 'all' as const, label: two(lang, '전체', 'All') }, ...classes.map((c) => ({ value: c, label: two(lang, ...CLS_TEXT[c]) }))]}
        />
      </div>
      <div className="grid grid-3 section-gap">
        {m.assets.filter((a) => cls === 'all' || a.cls === cls).map((a) => <AssetCard key={a.id} a={a} />)}
      </div>
      <p className="note">{two(lang, m.note, 'Prices and yields are as published by each source; changes are computed from them. No expected returns or forecasts.')} {two(lang, '금리는 변화를 bp(0.01%p)로 적었습니다.', 'Yield changes are in basis points.')}</p>

      {after && (
        <>
          <SectionTitle
            title={two(lang, `과거 금통위 결정 뒤 ${after.days}거래일의 움직임`, `Moves in the ${after.days} trading days after past BOK decisions`)}
            desc={two(
              lang,
              `다음 회의 모형 확률은 인상 ${probs.up}% · 동결 ${probs.hold}% · 인하 ${probs.down}%입니다. 아래는 결정 종류별로 과거에 실제로 나타난 변화의 중앙값입니다.`,
              `Model probabilities for the next meeting: hike ${probs.up}% · hold ${probs.hold}% · cut ${probs.down}%. Below are median actual moves after each type of past decision.`,
            )}
          />
          <div className="card">
            <div className="table-wrap">
              <table className="wrap-cells" data-testid="after-decision">
                <thead>
                  <tr>
                    <th>{two(lang, '자산', 'Asset')}</th>
                    {DECISIONS.map((d) => <th key={d}>{two(lang, `${DECISION_TEXT[d][0]} 뒤`, `After ${DECISION_TEXT[d][1].toLowerCase()}`)}</th>)}
                    <th>{two(lang, '확률 가중 중앙값', 'Probability-weighted median')}</th>
                  </tr>
                </thead>
                <tbody>
                  {after.assets.map((a) => {
                    const suffix = a.mode === 'bp' ? 'bp' : '%'
                    const wm = weightedMedian(a.byDecision, probs)
                    return (
                      <tr key={a.id}>
                        <td><strong>{a.name}</strong> <span className="tiny muted num">{two(lang, `${a.from}부터`, `since ${a.from}`)}</span></td>
                        {DECISIONS.map((d) => {
                          const s = a.byDecision[d]
                          return s ? (
                            <td key={d}>
                              <span className={`num ${moveCls(s.median)}`}>{signed(s.median, suffix)}</span>
                              <span className="tiny muted num"> {two(lang, `${s.n}회 중 상승 ${s.upShare}% · 범위 ${signed(s.min, '')}~${signed(s.max, '')}`, `n=${s.n}, up ${s.upShare}% · range ${signed(s.min, '')} to ${signed(s.max, '')}`)}</span>
                            </td>
                          ) : (
                            <td key={d} className="muted">{two(lang, `사례 ${after.minN}회 미만`, `fewer than ${after.minN} cases`)}</td>
                          )
                        })}
                        <td>{wm === null ? <span className="muted">–</span> : <span className={`num ${moveCls(wm)}`}>{signed(wm, suffix)}</span>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="note">
              {two(lang, after.note, `Changes from the close before each past decision to ${after.days} trading days later, grouped by decision type. Few cases; other factors in the same period are not separated. Not a forecast.`)}{' '}
              {two(lang, '확률 가중 중앙값은 세 중앙값을 다음 회의 모형 확률로 가중 평균한 참고값입니다.', 'The weighted median averages the three medians by the model probabilities for the next meeting; for reference only.')}
            </p>
          </div>
        </>
      )}
    </div>
  )
}

// ── 가계 ──────────────────────────────────────────────────────────────────
function IndicatorCard({ i }: { i: HouseholdIndicator }) {
  const { lang } = useSettings()
  return (
    <div className="card" data-testid="real-hh-indicator">
      <div className="card-head">
        <h3>{i.name}</h3>
        <LevelBadge level={i.level} />
      </div>
      <div className="row between">
        <span className="big num">{fmtValue(i.value, i.unit, lang)}</span>
        <Sparkline values={i.series} color={LEVEL_COLOR[i.level]} />
      </div>
      <p className="small muted" style={{ marginTop: 6 }}>
        {i.change12m !== null && <>{two(lang, '1년 전보다 ', 'vs. a year ago ')}<span className={`num ${moveCls(i.change12m)}`}>{signed(i.change12m, i.unit === '%' ? '%p' : '')}</span> · </>}
        {i.z !== null && <>{two(lang, '표준점수 ', 'z-score ')}<span className="num">{signed(i.z, 'σ')}</span></>}
      </p>
      <p className="tiny muted num">{i.period} · {i.source}</p>
    </div>
  )
}

export function RealHousehold() {
  const { lang } = useSettings()
  const h = useReal()?.household
  if (!h) return null
  return (
    <div data-testid="real-household">
      <SectionTitle
        title={two(lang, '가계 지표 (한국은행 통계)', 'Household indicators (Bank of Korea statistics)')}
        desc={two(
          lang,
          '가계 대출·금리·연체·심리 지표의 실제 발표값입니다. 단계는 과거 대비 표준점수로 정한 규칙 판정입니다.',
          'Published figures on household credit, lending rates, delinquency and sentiment. Levels follow a rule based on z-scores against history.',
        )}
        right={<span className="chip">{two(lang, `기준 ${h.asOf}`, `As of ${h.asOf}`)}</span>}
      />
      <div className="grid grid-3">
        {h.indicators.map((i) => <IndicatorCard key={i.key} i={i} />)}
      </div>
      <p className="note">
        {two(lang, h.note, 'Indicators are Bank of Korea ECOS releases. Levels are rule-based (z-scores and the thresholds shown), not a diagnosis of any individual household.')}{' '}
        {two(lang, `표준점수가 나쁜 방향으로 ${h.watchZ}σ 이상이면 주의, ${h.warningZ}σ 이상이면 경고입니다.`, `Watch at ${h.watchZ}σ or more in the adverse direction, warning at ${h.warningZ}σ or more.`)}
      </p>

      {h.patterns.length > 0 && (
        <>
          <SectionTitle
            title={two(lang, '지표로 본 행동 패턴', 'Behaviour patterns seen in the data')}
            desc={two(lang, '아래 기준을 지금 지표가 채웠는지 그대로 보여 줍니다. 기준은 이 서비스가 정한 것입니다.', 'Shows whether current indicators meet the thresholds below. The thresholds are set by this service.')}
          />
          <div className="grid grid-3">
            {h.patterns.map((p) => (
              <div key={p.id} className="card" data-testid="real-pattern">
                <div className="card-head">
                  <h3>{p.title}</h3>
                  <LevelBadge level={p.level} />
                </div>
                <p className="small muted">{p.who} · {two(lang, `기준 ${p.total}개 중 ${p.met}개 충족`, `${p.met} of ${p.total} thresholds met`)}</p>
                <ul className="checklist" style={{ listStyle: 'none', paddingLeft: 0 }}>
                  {p.checks.map((c) => (
                    <li key={c.text}>
                      <span className="small">{c.met ? '● ' : '○ '}{c.text}</span>
                      <span className="tiny muted num">{two(lang, '현재 ', 'now ')}{c.unit === '%p' ? signed(c.value, '%p') : fmtValue(c.value, c.unit, lang)} · {c.period}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="note">{two(lang, '기준을 2개 이상(전체에서 1개 이하만 빼고) 채우면 경고, 1개 이상이면 주의로 표시합니다. 가계 전반의 통계이며 개인에 대한 진단이나 금융상품 권유가 아닙니다.', 'Warning when two or more thresholds (all but one at most) are met, watch when at least one is met. Aggregate statistics, not personal advice.')}</p>
        </>
      )}
    </div>
  )
}

// ── 정책 진단 ──────────────────────────────────────────────────────────────
function StressCardReal({ title, rows }: { title: string; rows: StressItem[] }) {
  const { lang } = useSettings()
  if (rows.length === 0) return null
  const score = stressIndex(rows)
  const level = stressLevel(score)
  return (
    <div className="card" data-testid="real-stress">
      <div className="card-head">
        <h3>{title}</h3>
        <LevelBadge level={level} />
      </div>
      <div className="row">
        <span className="big num">{score}</span>
        <span className="muted small">{two(lang, '/ 100 · 경기 스트레스 점수', '/ 100 · stress score')}</span>
      </div>
      <Meter value={score / 100} color={LEVEL_COLOR[level]} />
      <hr className="divider" />
      <div className="stack-col">
        {rows.map((r) => {
          const adverse = adverseZ(r)
          return (
            <div key={r.id} className="stress-row">
              <span className="small">{r.label} <span className="tiny muted num">{[r.period, r.source].filter(Boolean).join(' · ')}</span></span>
              <span className="small num muted">{fmtValue(r.value, r.unit, lang)} · {signed(r.z, 'σ')}</span>
              <Meter value={adverse / 2} color={adverse > 0 ? LEVEL_COLOR.warning : 'var(--line)'} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Evidence({ ids, facts }: { ids: string[]; facts: Record<string, Fact> }) {
  const { lang } = useSettings()
  const rows = ids.map((id) => facts[id]).filter(Boolean)
  if (rows.length === 0) return null
  return (
    <p className="tiny muted" data-testid="diag-evidence">
      {two(lang, '근거: ', 'Evidence: ')}
      {rows.map((f, i) => (
        <span key={f.id}>
          {i > 0 && ' · '}
          {f.label} <span className="num">{fmt(f.value)}{f.unit}</span>{f.period ? <span className="num"> ({f.period})</span> : null}
        </span>
      ))}
    </p>
  )
}

function DiagnosisBlock({ d }: { d: RealDiagnosis }) {
  const { lang } = useSettings()
  return (
    <div data-testid="real-diagnosis">
      <div className="card callout section-gap">
        <div className="row">
          <span className="badge brand">{two(lang, '현재 국면 (모형 의견)', 'Current regime (model opinion)')}</span>
          <strong>{d.regime}</strong>
        </div>
        <p style={{ marginTop: 8 }}>{d.headline}</p>
        <Evidence ids={d.headlineEvidence} facts={d.facts} />
      </div>

      <SectionTitle title={two(lang, '원인 분석', 'Root causes')} desc={two(lang, '실제 지표를 근거로 모형이 쓴 해석입니다.', 'Interpretation written by the model from actual indicators.')} />
      <div className="grid grid-2">
        {d.causes.map((c) => (
          <div key={c.title} className="card" data-testid="diag-cause">
            <h3>{c.title}</h3>
            <p className="small">{c.body}</p>
            <Evidence ids={c.evidence} facts={d.facts} />
          </div>
        ))}
      </div>

      {d.assessments.length > 0 && (
        <>
          <SectionTitle title={two(lang, '정책과 지표의 맞물림', 'How policy lines up with the data')} desc={two(lang, '최근 통화정책 결정과 정부 발표를 지표와 견준 모형의 의견입니다. 사실이 아니라 해석입니다.', 'The model’s view of recent monetary decisions and government announcements against the data. An interpretation, not a fact.')} />
          <div className="grid grid-2">
            {d.assessments.map((a) => (
              <div key={a.title} className="card" data-testid="diag-assessment">
                <h3>{a.title}</h3>
                <p className="small">{a.body}</p>
                <Evidence ids={a.evidence} facts={d.facts} />
                {a.policies.length > 0 && (
                  <p className="tiny muted">
                    {two(lang, '참고한 발표: ', 'Announcements referenced: ')}
                    {a.policies.map((p, i) => (
                      <span key={p.url}>
                        {i > 0 && ' · '}
                        <a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a> <span className="num">({p.date}, {p.source})</span>
                      </span>
                    ))}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {d.prescriptions.length > 0 && (
        <>
          <SectionTitle title={two(lang, '대응 방향', 'What to do')} desc={two(lang, '주체별로 점검할 방향입니다. 특정 금융상품의 매수·매도 권유가 아닙니다.', 'Directions to review by actor. Not a recommendation to buy or sell any product.')} />
          <div className="grid grid-2">
            {d.prescriptions.map((p) => (
              <div key={`${p.who}-${p.action}`} className="card" data-testid="diag-prescription">
                <div className="card-head">
                  <h3>{p.who}</h3>
                </div>
                <p className="small"><strong>{p.action}</strong></p>
                <p className="small muted">{p.why}</p>
                <Evidence ids={p.evidence} facts={d.facts} />
              </div>
            ))}
          </div>
        </>
      )}
      <p className="note">
        {two(lang, d.note, 'An opinion written by a language model from actual indicators and announcements. Only figures that matched the source data are shown. Policy assessments are interpretations, not facts, and not investment advice.')}{' '}
        {two(lang, `작성 기준일 ${d.asOf}`, `Written as of ${d.asOf}`)}{d.model ? ` · ${d.model}` : ''}
        {d.dropped > 0 ? two(lang, ` · 수치 검증에서 탈락해 싣지 않은 항목 ${d.dropped}개`, ` · ${d.dropped} item(s) dropped by the numeric check`) : ''}
      </p>
    </div>
  )
}

export function RealAdvisory({ stress, diagnosis }: { stress: RealStress | null; diagnosis: RealDiagnosis | null }) {
  const { lang } = useSettings()
  return (
    <>
      <SectionTitle
        title={two(lang, '정책 진단·제언', 'Policy diagnosis')}
        desc={two(lang, '실제 지표로 계산한 경기 스트레스와, 그 지표·의결문·정부 발표를 근거로 모형이 쓴 진단입니다.', 'Stress scores computed from actual indicators, and a diagnosis the model wrote from those indicators, the BOK statement and government announcements.')}
      />
      {stress && (
        <>
          <div className="grid grid-2">
            <StressCardReal title={two(lang, '국내 경기', 'Domestic economy')} rows={stress.domestic} />
            <StressCardReal title={two(lang, '대외 여건', 'External conditions')} rows={stress.global} />
          </div>
          <p className="note">{two(lang, `${stress.note} 막대는 경기에 나쁜 방향으로 벗어난 정도(최대 2σ)입니다.`, 'z-scores show how far each indicator sits from its historical mean. Bars show deviation in the adverse direction (capped at 2σ).')}</p>
        </>
      )}
      {diagnosis ? (
        <DiagnosisBlock d={diagnosis} />
      ) : (
        <p className="note" data-testid="diagnosis-pending">
          {two(lang, '모형 진단은 아직 만들어지지 않았습니다. 다음 일일 실행 때 수치 검증을 통과하면 표시됩니다.', 'The model diagnosis is not available yet. It appears after the next daily run if it passes the numeric check.')}
        </p>
      )}
    </>
  )
}
