/**
 * 실데이터 화면: 직업군·산업별 금리 노출.
 *
 * 서버가 발표 통계로 만든 `real.sectors`(lib/liveSectors.ts)만 그린다. 예시 화면의 손으로 쓴 점수(−2~+2)와
 * 조언 문구는 쓰지 않는다. 값마다 기준 시점과 출처를, 계산마다 공식과 입력을 함께 적는다.
 * 가정별 확률은 한국은행 기준금리 모형의 다음 회의 확률(실시간)을 prop 으로 받아 쓴다.
 */
import { useState, type CSSProperties } from 'react'
import type { Lang } from '../data/i18n'
import {
  baselineCalc, calcValue, defaultView, headlineCalc, impliedRate, scenarioProb,
  type DecisionProbs, type RealSectors, type SectorCalc, type SectorFact, type SectorGroup, type SectorScenario, type SectorView,
} from '../lib/liveSectors'
import { two } from './LiveBrief'
import { fmt } from './RealTabs'
import { useSettings } from './Settings'
import { SectionTitle, Segmented } from './ui'

/** 한눈에 보기의 한 줄. 넓으면 세 칸으로 나란히, 좁으면 세로로 쌓인다 */
const OVERVIEW_ROW: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
  gap: '6px 16px',
  margin: 0,
  padding: '10px 0',
  borderBottom: '1px solid var(--line)',
}

/** 묶음마다 먼저 보여 줄 개수. 나머지는 접어 둔다 */
const CALCS_SHOWN = 3
const FACTS_SHOWN = 4

interface Scaled {
  n: number
  digits: number
  prefix: string
  suffix: string
}

/** 통계 단위를 읽기 쉬운 단위로 바꾼다. 값은 바꾸지 않고 자릿수만 옮긴다 */
function scale(value: number, unit: string, lang: Lang): Scaled {
  const ko = lang === 'ko'
  const abs = Math.abs(value)
  const as = (n: number, digits: number, prefix: string, suffix: string): Scaled => ({ n, digits, prefix, suffix })
  switch (unit) {
    case '조원':
      return ko ? as(value, 1, '', '조원') : as(value, 1, 'KRW ', 'tn')
    case '억원':
      return ko ? as(value, 0, '', '억원') : as(value / 10, 1, 'KRW ', 'bn')
    case '만원':
      return ko ? as(value, 1, '', '만원') : as(value / 100, 3, 'KRW ', 'm')
    case '천명':
      return ko ? as(value / 10, 1, '', '만 명') : as(value, 0, '', 'k people')
    case '호':
      return ko ? as(value, 0, '', '호') : as(value, 0, '', ' units')
    case '천달러':
      if (abs >= 1e5) return ko ? as(value / 1e5, 1, '', '억 달러') : as(value / 1e6, 1, 'USD ', 'bn')
      return ko ? as(value, 0, '', '천 달러') : as(value, 0, 'USD ', 'k')
    case '달러/배럴':
      return ko ? as(value, 2, '', '달러/배럴') : as(value, 2, 'USD ', '/bbl')
    case '원':
      if (abs >= 1e12) return ko ? as(value / 1e12, 1, '', '조원') : as(value / 1e12, 1, 'KRW ', 'tn')
      if (abs >= 1e8) return ko ? as(value / 1e8, 0, '', '억원') : as(value / 1e9, 1, 'KRW ', 'bn')
      return ko ? as(value, 2, '', '원') : as(value, 2, 'KRW ', '')
    case '%':
      return as(value, 2, '', '%')
    case '%p':
      return as(value, 3, '', ko ? '%p' : 'pp')
    case '지수':
    case '':
      return as(value, 2, '', '')
    default:
      return as(value, 2, '', ` ${unit}`)
  }
}

/** 값과 단위를 한 문자열로. sign 이면 양수에 + 를 붙인다(반올림해 0이면 부호 없이 0) */
export function unitText(value: number, unit: string, lang: Lang, sign = false): string {
  const s = scale(value, unit, lang)
  const body = fmt(s.n, s.digits)
  const zero = Number(body.replace(/,/g, '')) === 0
  return `${s.prefix}${zero ? '0' : `${sign && s.n > 0 ? '+' : ''}${body}`}${s.suffix}`
}

function moveCls(v: number): string {
  return v === 0 ? 'muted' : v > 0 ? 'move-up' : 'move-down'
}

export function scenarioName(s: SectorScenario, lang: Lang): string {
  if (s.id === 'hold') return two(lang, '동결', 'Hold')
  const step = fmt(Math.abs(s.deltaPp))
  return s.id === 'cut25' ? two(lang, `인하 ${step}%p`, `Cut ${step}pp`) : two(lang, `인상 ${step}%p`, `Hike ${step}pp`)
}

function shortName(s: SectorScenario, lang: Lang): string {
  return s.id === 'hold' ? two(lang, '동결', 'Hold') : s.id === 'cut25' ? two(lang, '인하', 'Cut') : two(lang, '인상', 'Hike')
}

function viewName(view: SectorView, scenarios: SectorScenario[], lang: Lang): string {
  const s = scenarios.find((x) => x.id === view)
  return s ? scenarioName(s, lang) : two(lang, '확률 가중', 'Probability-weighted')
}

function CalcValue({ value, calc, strong }: { value: number | null; calc: Pick<SectorCalc, 'unit' | 'mode'>; strong?: boolean }) {
  const { lang } = useSettings()
  if (value === null) return <span className="muted">–</span>
  const delta = calc.mode === 'delta'
  return <span className={`num ${delta ? moveCls(value) : ''}`} style={strong ? { fontWeight: 700 } : undefined}>{unitText(value, calc.unit, lang, delta)}</span>
}

function FactRow({ f }: { f: SectorFact }) {
  const { lang } = useSettings()
  return (
    <li data-testid="sector-fact" data-fact={f.id}>
      <span className="row between">
        <span className="small">{f.label}</span>
        <strong className="num">{unitText(f.value, f.unit, lang)}</strong>
      </span>
      <span className="row between">
        <span className="tiny muted num">{[f.period, f.source, f.stat].filter(Boolean).join(' · ')}</span>
        {f.change && (
          <span className="tiny num">
            {two(lang, `${f.change.from} 대비 `, `vs ${f.change.from} `)}
            <span className={moveCls(f.change.value)}>{unitText(f.change.value, f.change.kind === 'pct' ? '%' : '%p', lang, true)}</span>
          </span>
        )}
      </span>
      {f.formula && <span className="tiny muted">{two(lang, '계산식: ', 'Formula: ')}{f.formula}</span>}
    </li>
  )
}

function FactList({ facts }: { facts: SectorFact[] }) {
  return (
    <ul className="checklist" style={{ listStyle: 'none', paddingLeft: 0 }}>
      {facts.map((f) => <FactRow key={f.id} f={f} />)}
    </ul>
  )
}

interface CalcContext {
  scenarios: SectorScenario[]
  baseline: SectorGroup | null
  probs: DecisionProbs | null
  view: SectorView
}

function CalcBlock({ calc, headline, ctx }: { calc: SectorCalc; headline: boolean; ctx: CalcContext }) {
  const { lang } = useSettings()
  const base = baselineCalc(calc, ctx.baseline)
  const views: SectorView[] = [...ctx.scenarios.map((s) => s.id), ...(ctx.probs ? (['expected'] as const) : [])]
  return (
    <div data-testid="sector-calc" data-calc={calc.id} style={{ padding: '10px 12px', background: 'var(--panel)', borderRadius: 8 }}>
      <div className="row between">
        <strong className="small">{calc.label}</strong>
        <span className="row">
          {headline && <span className="badge brand">{two(lang, '대표 계산', 'Headline')}</span>}
          <span className="badge plain">{calc.mode === 'delta' ? two(lang, '지금 대비 변화', 'Change from now') : two(lang, '가정별 값', 'Value by assumption')}</span>
        </span>
      </div>
      <p className="tiny muted">{two(lang, '공식: ', 'Formula: ')}{calc.formula}</p>
      <p className="tiny muted num">
        {two(lang, '입력: ', 'Inputs: ')}
        {calc.inputs.map((i) => `${i.label} ${unitText(i.value, i.unit, lang)} (${[i.period, i.source].filter(Boolean).join(' · ')})`).join(' / ')}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: '4px 10px', marginTop: 8 }}>
        {views.map((v) => (
          <div key={v}>
            <span className="tiny muted">{viewName(v, ctx.scenarios, lang)}</span>
            <br />
            <CalcValue value={calcValue(calc, v, ctx.probs)} calc={calc} strong={v === ctx.view} />
          </div>
        ))}
      </div>
      {base && (
        <p className="tiny muted num" style={{ marginTop: 6 }} data-testid="sector-calc-baseline">
          {two(lang, '비교 기준', 'Benchmark')} · {base.label}:{' '}
          {ctx.scenarios.map((s) => `${scenarioName(s, lang)} ${base.byScenario[s.id] === null ? '–' : unitText(base.byScenario[s.id] as number, base.unit, lang, base.mode === 'delta')}`).join(' · ')}
        </p>
      )}
    </div>
  )
}

export function GroupCard({ group, ctx }: { group: SectorGroup; ctx: CalcContext }) {
  const { lang } = useSettings()
  const head = headlineCalc(group)
  const calcs = head ? [head, ...group.calcs.filter((c) => c !== head)] : group.calcs
  const block = (c: SectorCalc) => <CalcBlock key={c.id} calc={c} headline={c === head} ctx={ctx} />
  return (
    <div className="card" data-testid="sector-group" data-group={group.id}>
      <div className="card-head">
        <h3>{group.name}</h3>
        <div className="row">
          {group.classes.map((c) => <span key={c} className="badge plain" style={{ whiteSpace: 'normal' }}>{c}</span>)}
        </div>
      </div>
      {group.basis && <p className="tiny muted">{two(lang, '통계 분류와의 대응: ', 'Mapping to statistics: ')}{group.basis}</p>}

      <p className="small" style={{ marginTop: 12 }}>
        <strong>{two(lang, `금리 가정별 계산 ${group.calcs.length}개`, `Calculations by rate assumption (${group.calcs.length})`)}</strong>
      </p>
      {calcs.length === 0 ? (
        <p className="small muted" data-testid="sector-no-calc">
          {two(lang, '이 묶음에는 금리 가정별 계산을 싣지 않았습니다. 까닭은 위의 대응 설명에 있습니다.', 'No calculations by rate assumption are shown for this group; see the mapping note above.')}
        </p>
      ) : (
        <div className="stack-col" style={{ marginTop: 6 }}>{calcs.slice(0, CALCS_SHOWN).map(block)}</div>
      )}
      {calcs.length > CALCS_SHOWN && (
        <details className="asset-detail">
          <summary className="small">{two(lang, `나머지 계산 ${calcs.length - CALCS_SHOWN}개 보기`, `Show ${calcs.length - CALCS_SHOWN} more calculations`)}</summary>
          <div className="stack-col" style={{ marginTop: 8 }}>{calcs.slice(CALCS_SHOWN).map(block)}</div>
        </details>
      )}
      {group.skippedCalcs.length > 0 && (
        <p className="tiny muted" data-testid="sector-skipped">
          {two(lang, '입력 통계가 없거나 형식이 맞지 않아 싣지 않은 계산: ', 'Calculations left out (missing inputs or malformed): ')}{group.skippedCalcs.join(', ')}
        </p>
      )}

      <p className="small" style={{ marginTop: 12 }}>
        <strong>{two(lang, `발표 통계 ${group.facts.length}개`, `Published statistics (${group.facts.length})`)}</strong>
      </p>
      <FactList facts={group.facts.slice(0, FACTS_SHOWN)} />
      {group.facts.length > FACTS_SHOWN && (
        <details className="asset-detail">
          <summary className="small">{two(lang, `나머지 통계 ${group.facts.length - FACTS_SHOWN}개 보기`, `Show ${group.facts.length - FACTS_SHOWN} more statistics`)}</summary>
          <FactList facts={group.facts.slice(FACTS_SHOWN)} />
        </details>
      )}
      {group.missingFacts.length > 0 && (
        <p className="tiny muted" data-testid="sector-missing">
          {two(lang, '값·기준 시점·출처 가운데 빠진 것이 있어 싣지 않은 통계: ', 'Statistics left out (no value, period or source): ')}{group.missingFacts.join(', ')}
        </p>
      )}
    </div>
  )
}

export interface RealOccupationsProps {
  sectors: RealSectors
  /** 한국은행 기준금리 모형의 다음 회의 확률(%). 없으면 확률과 확률 가중을 표시하지 않는다 */
  probs: DecisionProbs | null
  /** 다음 금통위 날짜. 일정이 공개되지 않았으면 null */
  meetingDate?: string | null
  /** 처음 보여 줄 기준. 없으면 인상·인하 가운데 확률이 높은 쪽 */
  initialView?: SectorView
}

export function RealOccupations({ sectors, probs, meetingDate = null, initialView }: RealOccupationsProps) {
  const { lang } = useSettings()
  const [picked, setView] = useState<SectorView>(initialView ?? defaultView(probs))
  const view: SectorView = picked === 'expected' && !probs ? defaultView(probs) : picked
  const { scenarios, baseRate, baseline } = sectors
  const ctx: CalcContext = { scenarios, baseline, probs, view }
  const step = fmt(scenarios[2].deltaPp)
  const all = baseline ? [...sectors.groups, baseline] : sectors.groups
  const factCount = all.reduce((a, g) => a + g.facts.length, 0)
  const calcCount = all.reduce((a, g) => a + g.calcs.length, 0)
  const sources = [...new Set(all.flatMap((g) => g.facts.map((f) => f.source)).filter(Boolean))]
  const meeting = meetingDate ? two(lang, `다음 금통위(${meetingDate})`, `the next BOK meeting (${meetingDate})`) : two(lang, '다음 금통위(일정 미정)', 'the next BOK meeting (date not announced)')
  const picked3 = scenarios.find((s) => s.id === view)
  const rate = (v: number) => `${v.toFixed(2)}%`
  const options = [
    ...scenarios.map((s) => ({ value: s.id as SectorView, label: probs ? `${shortName(s, lang)} ${scenarioProb(s.id, probs)}%` : scenarioName(s, lang) })),
    ...(probs ? [{ value: 'expected' as SectorView, label: two(lang, '확률 가중', 'Probability-weighted') }] : []),
  ]

  let viewText: string
  if (!picked3) {
    viewText = probs
      ? two(
          lang,
          `세 가정의 계산값을 ${meeting}의 모형 확률(인하 ${probs.down}% · 동결 ${probs.hold}% · 인상 ${probs.up}%)로 가중 평균했습니다. 식: (인하 확률 × 인하 때의 값 + 동결 확률 × 동결 때의 값 + 인상 확률 × 인상 때의 값) ÷ 100.`,
          `The three calculated values averaged by the model probabilities for ${meeting} (cut ${probs.down}% · hold ${probs.hold}% · hike ${probs.up}%). Formula: (P(cut) × value if cut + P(hold) × value if hold + P(hike) × value if hike) ÷ 100.`,
        )
      : ''
  } else {
    const to = impliedRate(sectors, picked3.id)
    const path = baseRate && to !== null ? (picked3.id === 'hold' ? two(lang, `기준금리 ${rate(baseRate.value)} 유지`, `policy rate stays at ${rate(baseRate.value)}`) : two(lang, `기준금리 ${rate(baseRate.value)} → ${rate(to)}`, `policy rate ${rate(baseRate.value)} → ${rate(to)}`)) : two(lang, `기준금리 변화 ${unitText(picked3.deltaPp, '%p', lang, true)}`, `policy rate change ${unitText(picked3.deltaPp, '%p', lang, true)}`)
    const p = probs ? two(lang, ` ${meeting}에서 이 방향으로 결정될 모형 확률은 ${scenarioProb(picked3.id, probs)}%입니다.`, ` The model probability of this direction at ${meeting} is ${scenarioProb(picked3.id, probs)}%.`) : ''
    viewText = `${two(lang, picked3.label || scenarioName(picked3, lang), scenarioName(picked3, lang))}: ${path}.${p}`
  }

  return (
    <div data-testid="real-occupations" style={{ minWidth: 0 }}>
      <SectionTitle
        title={two(lang, '직업군·산업별 금리 노출 (발표 통계)', 'Rate exposure by occupation and industry (published statistics)')}
        desc={two(
          lang,
          `직업군에 대응하는 산업·가구 분류의 발표 통계와, 기준금리가 ${step}%p 바뀔 때의 이자 변화를 공식 그대로 계산한 값입니다. 유리·불리 점수나 대응 조언은 싣지 않습니다.`,
          `Published statistics for the industry and household classes that correspond to each occupation group, and interest changes for a ${step}pp policy rate move computed from stated formulas. No favourable/unfavourable scores or advice.`,
        )}
        right={<span className="chip">{two(lang, `기준 ${sectors.asOf}`, `As of ${sectors.asOf}`)}</span>}
      />

      <div className="card section-gap" data-testid="sector-scenarios">
        <div className="card-head">
          <h3>{two(lang, '기준금리 변화 가정', 'Policy rate assumptions')}</h3>
          <Segmented label={two(lang, '볼 가정 선택', 'Select assumption')} value={view} onChange={setView} options={options} />
        </div>
        <div className="grid grid-4">
          <div className="kpi">
            <span className="label">{two(lang, '현재 기준금리', 'Current policy rate')}</span>
            <span className="value num">{baseRate ? rate(baseRate.value) : '–'}</span>
            <span className="tiny muted num">{baseRate ? [baseRate.period, baseRate.source].filter(Boolean).join(' · ') : two(lang, '값을 받지 못했습니다', 'Not available')}</span>
          </div>
          {scenarios.map((s) => {
            const to = impliedRate(sectors, s.id)
            return (
              <div key={s.id} className="kpi" data-testid="sector-scenario" data-scenario={s.id}>
                <span className="label">{scenarioName(s, lang)}</span>
                <span className="value num">{to !== null ? rate(to) : unitText(s.deltaPp, '%p', lang, true)}</span>
                <span className="tiny muted num">
                  {probs ? two(lang, `다음 회의 모형 확률 ${scenarioProb(s.id, probs)}%`, `Model probability at next meeting ${scenarioProb(s.id, probs)}%`) : two(lang, '가정', 'Assumption')}
                </span>
              </div>
            )
          })}
        </div>
        {viewText && <p className="small muted" style={{ marginTop: 10 }} data-testid="sector-view-text">{viewText}</p>}
        <p className="note">
          {two(
            lang,
            sectors.assumption || '기준금리 변화폭만큼 대출·예금 금리가 바뀌고 잔액 전체에 바로 적용된다고 가정한 단순 계산입니다. 전망이 아닙니다.',
            'Simple calculations that assume lending and deposit rates move one-for-one with the policy rate and apply to the whole outstanding balance at once. Fixed-rate loans, unmatured deposits and spread changes are ignored, so actual changes will differ. Not a forecast.',
          )}
          {probs &&
            ` ${two(
              lang,
              `확률은 한국은행 기준금리 모형이 낸 다음 회의의 결정 방향(인하·동결·인상) 확률이며 예측이 새로 돌 때마다 바뀝니다. 변경 폭이 ${step}%p라는 것은 이 계산의 가정이지 모형의 예측이 아닙니다.`,
              `Probabilities are the Bank of Korea rate model's probabilities for the direction of the next decision and change with every forecast run. The ${step}pp step is an assumption of this calculation, not a model prediction.`,
            )}`}
        </p>
      </div>

      <div className="card section-gap" data-testid="sector-overview">
        <div className="card-head">
          <h3>{two(lang, '직업군별 대표 계산', 'Headline calculation by group')}</h3>
          <span className="chip">{viewName(view, scenarios, lang)}</span>
        </div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, color: 'var(--text)', fontSize: 13.5 }}>
          {sectors.groups.map((g) => {
            const head = headlineCalc(g)
            const base = head ? baselineCalc(head, baseline) : null
            return (
              <li key={g.id} data-testid="sector-row" data-group={g.id} style={OVERVIEW_ROW}>
                <div>
                  <strong>{g.name}</strong>
                  <br />
                  <span className="tiny muted">{g.classes.join(' · ')}</span>
                </div>
                {head ? (
                  <>
                    <div>
                      {head.label}
                      <br />
                      <span className="tiny muted">{two(lang, '공식: ', 'Formula: ')}{head.formula}</span>
                    </div>
                    <div>
                      <span className="tiny muted">{viewName(view, scenarios, lang)} </span>
                      <CalcValue value={calcValue(head, view, probs)} calc={head} strong />
                      {base && (
                        <>
                          <br />
                          <span className="tiny muted">{two(lang, '비교 기준', 'Benchmark')} · {base.label} </span>
                          <CalcValue value={calcValue(base, view, probs)} calc={base} />
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="small muted">
                    {two(lang, '대표 계산 없음. 아래 묶음의 대응 설명과 발표 통계를 보세요.', 'No headline calculation. See the mapping note and statistics in the group below.')}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <p className="note">
          {two(
            lang,
            '대표 계산은 직업군마다 종류가 다릅니다(매출액 대비 이자비용, 소득 대비 이자 부담, 예금 이자 금액). 종류가 다른 값끼리는 크기를 견줄 수 없으므로 같은 공식으로 계산한 비교 기준 값과 견주어 보세요. 유리·불리 판정이 아니며 순서에 의미가 없습니다.',
            'Headline calculations differ in kind across groups (interest cost to sales, interest burden to income, deposit interest amount). Values of different kinds are not comparable; compare each with the benchmark computed by the same formula. Not a ranking or a verdict.',
          )}
        </p>
      </div>

      <SectionTitle
        title={two(lang, '직업군별 발표 통계와 계산', 'Statistics and calculations by group')}
        desc={two(
          lang,
          '통계 분류와의 대응 근거, 가정별 계산(공식·입력), 발표 통계(기준 시점·출처)를 직업군마다 모았습니다. 굵은 값이 위에서 고른 가정입니다.',
          'For each group: how it maps to statistical classes, calculations by assumption (formula and inputs) and published statistics (period and source). The bold value is the assumption selected above.',
        )}
      />
      <div className="grid grid-2">
        {sectors.groups.map((g) => <GroupCard key={g.id} group={g} ctx={ctx} />)}
      </div>

      {baseline && (
        <>
          <SectionTitle
            title={two(lang, '비교 기준', 'Benchmark')}
            desc={two(lang, '직업군별 값을 견줄 전산업·전체 가구의 통계와 같은 공식의 계산입니다.', 'Statistics for all industries and all households, with the same formulas, to compare the groups against.')}
          />
          <GroupCard group={baseline} ctx={{ ...ctx, baseline: null }} />
        </>
      )}

      <p className="note" data-testid="sector-note">
        {two(
          lang,
          sectors.note || '사실 카드는 각 기관이 발표한 통계이고 변화율은 그 값으로 계산했습니다. 직업군과 통계 분류의 대응은 근사입니다.',
          'Statistics are as published by each agency; changes are computed from them. The mapping between occupation groups and statistical classes is approximate, and the reason is stated in each group.',
        )}{' '}
        {two(
          lang,
          `직업군 ${sectors.groups.length}개${baseline ? '와 비교 기준' : ''}의 발표 통계 ${factCount}개, 계산 ${calcCount}개를 실었습니다.`,
          `${sectors.groups.length} groups${baseline ? ' and the benchmark' : ''}: ${factCount} published statistics and ${calcCount} calculations.`,
        )}
        {sources.length > 0 && ` ${two(lang, '수집처', 'Collected from')}: ${sources.join(', ')}.`}{' '}
        {two(
          lang,
          '값 아래의 날짜는 그 값의 기준 시점입니다. 산업·가구 단위의 평균이며 개인이나 개별 기업의 상황과 다릅니다. 특정 금융상품 가입이나 매매 권유가 아닙니다.',
          'The date under each value is its reference period. These are industry and household averages and differ from any individual or firm. Not a recommendation to buy or sell any product.',
        )}
      </p>
    </div>
  )
}
