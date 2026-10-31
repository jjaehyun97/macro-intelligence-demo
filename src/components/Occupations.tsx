import { useState } from 'react'
import { expectedImpact, impactLabel, type ImpactLabel } from '../lib/policy'
import type { ScenarioId } from '../data/mock'
import type { Occupation } from '../data/policy'
import { useData } from './Settings'
import { SectionTitle, Segmented } from './ui'

type View = 'expected' | ScenarioId

const LABEL_TEXT: Record<ImpactLabel, string> = { favorable: '유리', neutral: '중립', unfavorable: '불리' }
const LABEL_CLASS: Record<ImpactLabel, string> = { favorable: 'ok', neutral: 'plain', unfavorable: 'warning' }

function futureScore(o: Occupation, view: View, scenarioProbs: Record<ScenarioId, number>): number {
  return view === 'expected' ? expectedImpact(o.scenarios, scenarioProbs) : o.scenarios[view]
}

function formatScore(score: number): string {
  return `${score > 0 ? '+' : ''}${score.toFixed(1)}`
}

function ImpactBadge({ score }: { score: number }) {
  const label = impactLabel(score)
  return <span className={`badge ${LABEL_CLASS[label]}`}>{`${LABEL_TEXT[label]} ${formatScore(score)}`}</span>
}

/** −2 ~ +2 점수를 가운데 0 기준 막대로 그린다. */
function ScoreBar({ score }: { score: number }) {
  const half = Math.min(1, Math.abs(score) / 2) * 50
  const style = score >= 0 ? { left: '50%', width: `${half}%` } : { left: `${50 - half}%`, width: `${half}%` }
  return (
    <span className="score-bar" aria-hidden="true">
      <span className={score >= 0 ? 'pos' : 'neg'} style={style} />
    </span>
  )
}

export function Occupations() {
  const [view, setView] = useState<View>('expected')
  const { getTarget, scenarios, occupations, isBase, labels } = useData()
  const scenarioProbs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const bok = getTarget('BOK')
  const viewOptions = [
    { value: 'expected' as View, label: '확률 가중 기대' },
    ...scenarios.map((s) => ({ value: s.id as View, label: `${s.ko} ${s.prob}%` })),
  ]
  const selected = view === 'expected' ? null : scenarios.find((s) => s.id === view)
  const rows = occupations
    .map((o) => ({ o, future: futureScore(o, view, scenarioProbs) }))
    .sort((a, b) => b.future - a.future)
  const winners = rows.filter((r) => impactLabel(r.future) === 'favorable')
  const losers = rows.filter((r) => impactLabel(r.future) === 'unfavorable')

  return (
    <>
      <SectionTitle
        title="직업군별 금리 영향"
        desc={`현재 ${isBase ? '기준금리' : `${labels.countryKo} ${labels.rateName}`} ${bok.current}에서 유리·불리한 직업군과, 앞으로 12개월 금리 경로에 따라 달라지는 영향, 직업군별 대응 방법입니다.${isBase ? '' : ' 현재 점수는 실질금리(정책금리 − 물가) 수준으로 조정한 예시이며, 문장은 한국 원문 템플릿입니다.'}`}
      />

      <div className="card">
        <div className="card-head">
          <h3>미래 금리 경로 선택</h3>
          <Segmented label="시나리오 선택" value={view} onChange={setView} options={viewOptions} />
        </div>
        <p className="small muted">
          {selected
            ? `${selected.ko}: ${selected.summary} (12개월 후 ${selected.ratePath[12].toFixed(2)}%)`
            : `4개 시나리오 점수를 각 시나리오 확률(동결 ${scenarioProbs.BASE}% · 인상 ${scenarioProbs.HAWKISH}% · 인하 ${scenarioProbs.DOVISH}% · 위기 ${scenarioProbs.CRISIS}%)로 가중 평균했습니다.`}
        </p>
        <div className="grid grid-2 section-gap">
          <div>
            <p className="small muted">유리해지는 직업군</p>
            <div className="row" style={{ marginTop: 6 }}>
              {winners.length ? winners.map((r) => <span key={r.o.id} className="badge ok">{r.o.name}</span>) : <span className="faint small">없음</span>}
            </div>
          </div>
          <div>
            <p className="small muted">불리해지는 직업군</p>
            <div className="row" style={{ marginTop: 6 }}>
              {losers.length ? losers.map((r) => <span key={r.o.id} className="badge warning">{r.o.name}</span>) : <span className="faint small">없음</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="card table-wrap section-gap">
        <table>
          <thead>
            <tr>
              <th>직업군</th>
              <th>현재 ({bok.current})</th>
              <th>12개월 후</th>
              <th>변화</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ o, future }) => {
              const diff = future - o.now
              return (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td>
                    <div className="row">
                      <ScoreBar score={o.now} />
                      <ImpactBadge score={o.now} />
                    </div>
                  </td>
                  <td>
                    <div className="row">
                      <ScoreBar score={future} />
                      <ImpactBadge score={future} />
                    </div>
                  </td>
                  <td className={diff > 0.05 ? 'move-up-good' : diff < -0.05 ? 'move-down-bad' : 'muted'}>
                    {diff > 0.05 ? `▲ 개선 ${formatScore(diff)}` : diff < -0.05 ? `▼ 악화 ${formatScore(diff)}` : '− 비슷'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="note">점수는 −2(매우 불리) ~ +2(매우 유리)입니다. ±0.75 이상이면 유리·불리로 표시합니다.</p>
      </div>

      <SectionTitle title="직업군별 대응 방법" desc="선택한 금리 경로 기준으로 유리한 순서입니다." />
      <div className="grid grid-2">
        {rows.map(({ o, future }) => (
          <div key={o.id} className="card">
            <div className="card-head">
              <div>
                <h3>{o.name}</h3>
                <p className="tiny faint">{o.examples}</p>
              </div>
              <div className="row">
                <span className="tiny muted">현재</span>
                <ImpactBadge score={o.now} />
                <span className="tiny muted">→ 12개월</span>
                <ImpactBadge score={future} />
              </div>
            </div>
            <p className="small">
              <strong>지금: </strong>
              {o.whyNow}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>앞으로: </strong>
              {o.whyFuture}
            </p>
            <ul className="evidence">
              {o.advice.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <p className="note">{`확인할 지표: ${o.watch}`}</p>
          </div>
        ))}
      </div>
      <p className="note">
        직업군 단위의 일반적인 경향이며 개인 상황(대출 규모, 고정·변동 금리, 소속 회사)에 따라 다릅니다. 특정 금융상품 가입이나 매매 권유가 아닙니다.
      </p>
    </>
  )
}
