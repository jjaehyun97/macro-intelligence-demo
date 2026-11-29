/**
 * 시나리오 탭의 실데이터 화면: 가정 금리 경로, 기준금리 변경 뒤의 실제 변화(전파 경로), 과거 같은 결정 뒤 자산의 실제 움직임.
 *
 * 시나리오 확률은 모형의 다음 회의 확률에 (1 − 금융 불안 확률)을 곱한 값이고, 금융 불안 확률은 규칙값이다. 화면에 식을 적는다.
 * 금리 경로는 시나리오 정의에 따른 가정이고 예측이 아니다. 화면에 그렇게 적는다.
 * 전파 경로와 자산 움직임은 발표값·시세를 전후로 견준 사실이며, 다른 요인을 구분하지 않으므로 인과라고 단정하지 않는다.
 */
import { Fragment, useState } from 'react'
import type { Lang } from '../data/i18n'
import { scenarioProbText, type ChainIndicator, type ChainValue, type ChainWindow, type DecisionLabel, type ImpactStat, type RealScenarios as RealScenariosData, type RealTransmission } from '../lib/liveTargets'
import { RatePathChart } from './charts'
import { two } from './LiveBrief'
import { fmt, signed } from './RealTabs'
import { useData, useSettings } from './Settings'
import { MoveMark, SectionTitle, Segmented } from './ui'

const DECISION_TEXT: Record<DecisionLabel, [string, string]> = { hike: ['인상', 'hike'], hold: ['동결', 'hold'], cut: ['인하', 'cut'] }
const decisionText = (lang: Lang, d: DecisionLabel) => two(lang, ...DECISION_TEXT[d])
const rate = (v: number) => `${v.toFixed(2)}%`

// ── 전파 경로 ──────────────────────────────────────────────────────────────
export type ChainView = 'last' | 'cycle'

/** 처음 보여 줄 구간: 변경 전후 값이 더 많이 모인 쪽(마지막 변경 직후에는 월·분기 통계가 아직 없다) */
export function defaultChainView(t: RealTransmission): ChainView {
  return t.sinceCycleStart && t.sinceCycleStart.ok > t.sinceLastChange.ok ? 'cycle' : 'last'
}

function changeSuffix(i: ChainIndicator, lang: Lang): string {
  return i.unit === 'p' ? two(lang, '포인트', ' pts') : i.unit
}

/**
 * 견준 두 시점. 금리(bp 로 견주는 지표)는 값이 %라 함께 적는다.
 * 그 밖의 지표는 원단위를 받지 않아 기준 시점만 적는다.
 */
export function spanText(i: ChainIndicator, lang: Lang): string {
  const at = (v: ChainValue) => (i.mode === 'bp' ? `${fmt(v.value, 3)}% · ${v.period}` : v.period)
  const before = i.before ? `${two(lang, '변경 전', 'before')} ${at(i.before)}` : two(lang, '변경 전 값 없음', 'no value before')
  const after = i.latest ? `${two(lang, '변경 뒤', 'after')} ${at(i.latest)}` : two(lang, '변경 뒤 발표값 없음', 'not published yet')
  return `${before} → ${after}`
}

function ChainTable({ w }: { w: ChainWindow }) {
  const { lang } = useSettings()
  return (
    <div className="table-wrap">
      <table data-testid="chain-table">
        <thead>
          <tr>
            <th>{two(lang, '단계', 'Stage')}</th>
            <th>{two(lang, '지표 · 견준 시점', 'Indicator · periods compared')}</th>
            <th className="num">{two(lang, '변화', 'Change')}</th>
          </tr>
        </thead>
        <tbody>
          {w.stages.flatMap((s) => s.indicators.map((i, idx) => (
            <tr key={`${s.key}-${i.id}`} data-testid="chain-row">
              {idx === 0 && <td rowSpan={s.indicators.length}><strong>{s.label}</strong></td>}
              <td style={{ whiteSpace: 'normal' }}>
                {i.name} <span className="tiny muted">{i.source}</span>
                <span className="tiny muted num" style={{ display: 'block' }}>{spanText(i, lang)}</span>
              </td>
              <td className="num">
                {i.status === 'ok' && i.change !== null ? (
                  <>
                    {i.move && <MoveMark move={i.move} />} {signed(i.change, changeSuffix(i, lang), i.mode === 'bp' ? 1 : 2)}
                  </>
                ) : (
                  <span className="muted">–</span>
                )}
              </td>
            </tr>
          )))}
        </tbody>
      </table>
    </div>
  )
}

export function TransmissionCard({ transmission: t, initialView }: { transmission: RealTransmission; initialView?: ChainView }) {
  const { lang } = useSettings()
  const [view, setView] = useState<ChainView>(initialView ?? defaultChainView(t))
  const w = view === 'cycle' && t.sinceCycleStart ? t.sinceCycleStart : t.sinceLastChange
  const lc = t.lastChange
  return (
    <div className="card" data-testid="real-transmission">
      <div className="card-head">
        <div>
          <h3>{two(lang, '전파 경로: 기준금리 변경 뒤 실제 변화', 'Transmission: actual changes after the rate move')}</h3>
          <p className="small muted">
            {two(lang, `${w.since} 이전 값과 그 뒤 값을 견줬습니다. 예측이 아니라 발표된 값의 차이입니다.`, `Compares values before ${w.since} with values after it. Differences in published figures, not a forecast.`)}
          </p>
        </div>
        {t.sinceCycleStart && (
          <Segmented
            label={two(lang, '견주는 구간', 'Window')}
            value={view}
            onChange={setView}
            options={[
              { value: 'last' as const, label: two(lang, '마지막 변경 뒤', 'Since last change') },
              { value: 'cycle' as const, label: two(lang, '사이클 시작 뒤', 'Since cycle start') },
            ]}
          />
        )}
      </div>
      <p className="small num" data-testid="chain-last-change">
        {`${two(lang, '마지막 변경', 'Last change')}: ${lc.date} ${decisionText(lang, lc.label)} ${signed(lc.bp, 'bp', 0)} (${rate(lc.from)} → ${rate(lc.to)})`}
        {t.cycle && two(
          lang,
          ` · 이번 ${decisionText(lang, t.cycle.label)} 사이클: ${t.cycle.start}부터 ${t.cycle.changes}회, 누적 ${signed(t.cycle.totalBp, 'bp', 0)} (${rate(t.cycle.from)} → ${rate(t.cycle.to)})`,
          ` · Current ${decisionText(lang, t.cycle.label)} cycle: ${t.cycle.changes} moves since ${t.cycle.start}, ${signed(t.cycle.totalBp, 'bp', 0)} in total (${rate(t.cycle.from)} → ${rate(t.cycle.to)})`,
        )}
      </p>
      <div className="chain" style={{ margin: '10px 0' }}>
        {w.stages.map((s, idx) => {
          const ok = s.indicators.filter((i) => i.status === 'ok').length
          return (
            <Fragment key={s.key}>
              {idx > 0 && <span className="chain-arrow">→</span>}
              <span className="chain-step">
                {s.label}
                <small className="num">{two(lang, `${ok}/${s.indicators.length} 확인`, `${ok}/${s.indicators.length} available`)}</small>
              </span>
            </Fragment>
          )
        })}
      </div>
      <ChainTable w={w} />
      {t.decisions.length > 0 && (
        <p className="tiny muted num" style={{ marginTop: 8 }}>
          {two(lang, '사이클 안의 결정', 'Decisions in this cycle')}: {t.decisions.map((d) => `${d.date} ${decisionText(lang, d.label)}`).join(' · ')}
        </p>
      )}
      <p className="note">
        {two(lang, `지표 ${w.total}개 가운데 ${w.ok}개에 변경 뒤 값이 있습니다.`, `${w.ok} of ${w.total} indicators have a value after the change.`)}{' '}
        {two(lang, `${t.rule} ${t.note}`, 'Before: the last period ending before the change. After: the latest daily value, or the latest monthly/quarterly period starting after the change. Other factors in the same period are not separated, so this is not the effect of the rate move alone.')}
      </p>
    </div>
  )
}

// ── 자산 움직임 ────────────────────────────────────────────────────────────
function ImpactCell({ stat, unit, mode }: { stat: ImpactStat | null; unit: string; mode: 'pct' | 'bp' }) {
  const { lang } = useSettings()
  if (!stat) return <td className="muted">{two(lang, '견줄 과거 사례 없음', 'no comparable cases')}</td>
  return (
    <td>
      <MoveMark move={stat.move} /> <span className="num">{signed(stat.median, unit, mode === 'bp' ? 1 : 2)}</span>
      <span className="tiny muted num"> {two(lang, `${stat.n}회 중 상승 ${fmt(stat.upShare, 0)}%`, `n=${stat.n}, up ${fmt(stat.upShare, 0)}%`)}</span>
    </td>
  )
}

function AssetImpactCard({ real }: { real: RealScenariosData }) {
  const { lang } = useSettings()
  const days = real.impactDays
  const r = real.impactRule
  return (
    <div className="card" style={{ marginTop: 24 }} data-testid="real-impacts">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>
          {days === null
            ? two(lang, '과거 같은 결정 뒤 자산의 실제 움직임', 'Actual asset moves after the same past decision')
            : two(lang, `과거 같은 결정 뒤 ${days}거래일 동안 자산의 실제 움직임`, `Actual asset moves in the ${days} trading days after the same past decision`)}
        </h3>
        <span className="badge watch">{two(lang, '과거 사례 집계 · 전망 아님 · 매수/매도 권유 아님', 'Past cases · not a forecast · not buy/sell advice')}</span>
      </div>
      <div className="table-wrap">
        <table className="wrap-cells">
          <thead>
            <tr>
              <th>{two(lang, '자산', 'Asset')}</th>
              {real.scenarios.map((s) => (
                <th key={s.id}>
                  {two(lang, s.ko, s.name)}
                  <span className="tiny muted"> {s.decision ? two(lang, `(${decisionText(lang, s.decision)} 뒤)`, `(after a ${decisionText(lang, s.decision)})`) : ''}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {real.assetImpacts.map((a) => (
              <tr key={a.id} data-testid="impact-row">
                <td>
                  <strong>{a.name}</strong>
                  <span className="tiny muted num"> {[a.source, a.from && two(lang, `${a.from}부터`, `since ${a.from}`)].filter(Boolean).join(' · ')}</span>
                </td>
                {real.scenarios.map((s) => <ImpactCell key={s.id} stat={a.impacts[s.id]} unit={a.unit} mode={a.mode} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 12 }}>
        {two(lang, '값은 결정 직전 종가 대비 변화의 중앙값입니다. ▲ 상승 · ▼ 하락 · − 큰 변화 없음', 'Values are median changes from the close before each decision. ▲ up · ▼ down · − little change')}
        {r.flatBandPct !== null && r.flatBandBp !== null && two(lang, `(중앙값이 ±${fmt(r.flatBandPct)}%, 금리는 ±${fmt(r.flatBandBp)}bp 안).`, ` (median within ±${fmt(r.flatBandPct)}%, or ±${fmt(r.flatBandBp)}bp for yields).`)}{' '}
        {r.minN !== null && two(lang, `사례가 ${r.minN}회 미만이면 비워 둡니다.`, `Left blank with fewer than ${r.minN} cases.`)}{' '}
        {two(lang, real.note, 'Rate paths are assumptions defined by each scenario, not forecasts. Asset moves are medians of actual moves after the same type of past decision; the crisis scenario has no comparable cases.')}
      </p>
    </div>
  )
}

// ── 시나리오 탭 전체 ────────────────────────────────────────────────────────
export function RealScenarios({ real, transmission }: { real: RealScenariosData; transmission: RealTransmission | null }) {
  const { lang } = useSettings()
  const { scenarios, labels } = useData()
  const cur = real.currentRate
  const rateTitle = `${labels.cb} ${labels.rateName}`
  // 확률·색·요약은 모형 결과(실데이터)에서, 이름과 경로는 서버의 시나리오 정의에서 가져온다
  const rows = real.scenarios.flatMap((r) => {
    const s = scenarios.find((x) => x.id === r.id)
    return s ? [{ r, s, name: two(lang, r.ko, r.name) }] : []
  })
  return (
    <div data-testid="real-scenarios" style={{ minWidth: 0 }}>
      <SectionTitle
        title={two(lang, '4대 시나리오', 'Four Core Scenarios')}
        desc={two(
          lang,
          `확률은 ${rateTitle} 모형의 다음 회의 확률에 (1 − 금융 불안 확률)을 곱한 값입니다(네 시나리오 합 100%, 3개월 확률 아님). 금리 경로는 시나리오 정의에 따른 가정이며, 실제 현재 금리 ${rate(cur.value)}(${cur.period} · ${cur.source})에서 출발합니다.`,
          `Probabilities are the ${rateTitle} model’s next-meeting probabilities × (1 − financial-stress probability); the four sum to 100% and are not 3-month probabilities. Rate paths are assumptions defined by each scenario, starting from the actual current rate of ${rate(cur.value)} (${cur.period} · ${cur.source}).`,
        )}
        right={<span className="chip">{two(lang, `기준 ${real.asOf}`, `As of ${real.asOf}`)}</span>}
      />

      <p className="note" data-testid="scenario-prob-method">{scenarioProbText(real.crisisRule, lang === 'ko')}</p>

      <div className="grid grid-4">
        {rows.map(({ r, s, name }) => (
          <article key={r.id} className="card scenario" style={{ borderTopColor: s.color }} data-testid="real-scenario">
            <div className="card-head">
              <div>
                <h3>{name}</h3>
                <span className="tiny muted">{two(lang, r.name, r.ko)}</span>
              </div>
              <span className="big num" style={{ color: s.color }}>{s.prob}%</span>
            </div>
            <p className="small">{s.summary}</p>
            <p className="small muted" style={{ marginTop: 8 }}>
              <span className="badge plain">{two(lang, '가정 경로', 'Assumed path')}</span> {r.assumption}
            </p>
            <p className="note">
              {two(lang, `가정 경로의 12개월 뒤 ${labels.rateName} ${rate(r.ratePath[12])}`, `${labels.rateName} at month 12 on the assumed path: ${rate(r.ratePath[12])}`)}
            </p>
          </article>
        ))}
      </div>

      {/* 전파 경로 표가 길어서, 왼쪽 카드가 그 높이만큼 늘어나 빈 칸이 생기지 않게 위쪽에 맞춘다 */}
      <div className="grid grid-wide" style={{ alignItems: 'start' }}>
        <div className="card" data-testid="real-paths">
          <h3>{two(lang, `시나리오별 ${labels.rateName} 경로 (정의된 가정)`, `${labels.rateName} path by scenario (defined assumptions)`)}</h3>
          <RatePathChart series={rows.map(({ r, s, name }) => ({ id: r.id, label: name, color: s.color, values: r.ratePath, weight: s.prob / 100 }))} />
          <div className="legend">
            {rows.map(({ r, s, name }) => (
              <span key={r.id}>
                <i style={{ background: s.color }} />
                {`${name} ${s.prob}%`}
              </span>
            ))}
          </div>
          <p className="note">
            {two(
              lang,
              '선 두께는 위 시나리오 확률에 비례합니다. 경로 자체는 시나리오마다 미리 정해 둔 가정이며 모형의 예측이 아닙니다. 모든 경로는 실제 현재 금리에서 출발합니다.',
              'Line thickness is proportional to the scenario probability above. The paths themselves are predefined assumptions, not model forecasts. Every path starts from the actual current rate.',
            )}
          </p>
        </div>

        {transmission ? (
          <TransmissionCard transmission={transmission} />
        ) : (
          <div className="card" data-testid="real-transmission-missing">
            <h3>{two(lang, '전파 경로', 'Transmission')}</h3>
            <p className="note">
              {two(lang, '전파 경로 값을 받지 못했습니다(수집한 기간에 기준금리 변경 이력이 없으면 서버가 만들지 않습니다). 예시 경로는 싣지 않습니다.', 'No transmission data was received (the server does not build it when there is no policy rate change in the collected period). No sample chain is shown.')}
            </p>
          </div>
        )}
      </div>

      {real.assetImpacts.length > 0 && <AssetImpactCard real={real} />}
    </div>
  )
}
