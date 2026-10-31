import { useMemo } from 'react'
import { AS_OF, type ScenarioId } from '../data/mock'
import { getPack } from '../data/countryPacks'
import { BIAS_TEXT, buildGlobalReport } from '../data/global'
import type { Bias } from '../lib/global'
import { weightedMidpoint } from '../lib/markets'
import { expectedImpact, impactLabel } from '../lib/policy'
import { useData, useSettings } from './Settings'
import { LevelBadge, SectionTitle } from './ui'

const BIAS_CLASS: Record<Bias, string> = { easing: 'dovish', neutral: 'neutral', tightening: 'hawkish' }
const signed = (v: number, unit = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}${unit}`

/** 선택한 진단 국가의 상세 요약. 모든 탭의 핵심을 한 페이지로 모은다. */
function CountryDetail() {
  const ds = useData()
  const { labels, scenarios, diagnosis, causes, prescriptions, marketAssets, occupations, behaviorPatterns } = ds
  const t = ds.getTarget('BOK')
  const ref = ds.getTarget('FED')
  const fx = ds.getTarget('USDKRW')
  const p = t.horizons['3M']
  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const occ = occupations.map((o) => ({ name: o.name, label: impactLabel(expectedImpact(o.scenarios, probs)) }))
  const winners = occ.filter((o) => o.label === 'favorable').map((o) => o.name)
  const losers = occ.filter((o) => o.label === 'unfavorable').map((o) => o.name)
  const warnings = behaviorPatterns.filter((b) => b.level === 'warning').map((b) => b.title)

  return (
    <section className="report-section">
      <h3 className="report-h">{`${labels.countryKo} 상세 진단`}</h3>
      <div className="grid grid-3">
        <div className="card kpi">
          <span className="label">{t.name}</span>
          <span className="value">{t.current}</span>
          <span className="tiny muted">{`3M 인상 ${p.up}% · 동결 ${p.hold}% · 인하 ${p.down}%`}</span>
        </div>
        <div className="card kpi">
          <span className="label">{`글로벌 기준 · ${ref.name}`}</span>
          <span className="value">{ref.current}</span>
          <span className="tiny muted">{`3M 인상 ${ref.horizons['3M'].up}% · 인하 ${ref.horizons['3M'].down}%`}</span>
        </div>
        <div className="card kpi">
          <span className="label">{fx.name}</span>
          <span className="value">{fx.current}</span>
          <span className="tiny muted">{`3M ${fx.shortLabels.up} ${fx.horizons['3M'].up}% · ${fx.shortLabels.down} ${fx.horizons['3M'].down}%`}</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <p className="small">
          <strong>{`현재 국면: ${diagnosis.regime}. `}</strong>
          {diagnosis.headline}
        </p>
        <p className="small" style={{ marginTop: 8 }}>
          <strong>시나리오: </strong>
          {scenarios.map((s) => `${s.ko} ${s.prob}%`).join(' · ')}
        </p>
      </div>

      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <div className="card">
          <h3>핵심 원인</h3>
          <ul className="evidence">
            {causes.slice(0, 4).map((c) => (
              <li key={c.title}>{`[${c.scope}] ${c.title}`}</li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h3>우선 해법</h3>
          <ol className="evidence">
            {prescriptions.slice(0, 3).map((x) => (
              <li key={x.priority}>{`${x.action} (확인 지표: ${x.kpi})`}</li>
            ))}
          </ol>
        </div>
        <div className="card">
          <h3>자산시장 (3개월, 확률 가중)</h3>
          <table>
            <tbody>
              {marketAssets.map((a) => {
                const v = weightedMidpoint(a.scenarios, probs)
                return (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td className={`num ${v > 0 ? 'move-up-good' : v < 0 ? 'move-down-bad' : ''}`}>{signed(v)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>직업군·가계</h3>
          <p className="small">
            <strong>유리한 직업군: </strong>
            {winners.join(', ') || '없음'}
          </p>
          <p className="small" style={{ marginTop: 6 }}>
            <strong>불리한 직업군: </strong>
            {losers.join(', ') || '없음'}
          </p>
          <p className="small" style={{ marginTop: 6 }}>
            <strong>경계할 가계 행동: </strong>
            {warnings.join(', ') || '없음'}
          </p>
        </div>
      </div>
    </section>
  )
}

export function Global() {
  const { reference, t } = useSettings()
  const report = useMemo(() => buildGlobalReport(reference), [reference])
  const ref = getPack(reference)

  return (
    <>
      <SectionTitle
        title="전세계 전망·리포트"
        desc="7개 경제권 데이터셋을 같은 글로벌 기준으로 합쳐 세계 경제 상황을 요약하고, PDF로 저장할 수 있게 만든 리포트입니다."
        right={
          <button type="button" className="btn primary no-print" onClick={() => window.print()}>
            {`⤓ ${t('rep.print')}`}
          </button>
        }
      />
      <p className="note no-print" style={{ marginTop: -10 }}>
        {t('rep.printHint')}
      </p>

      <article className="report">
        <header className="report-head">
          <h2>전세계 경제 전망 리포트</h2>
          <p className="small muted">
            {`기준 ${AS_OF.generatedAt} · 데이터 vintage ${AS_OF.vintage} · ${AS_OF.runId} · 글로벌 기준 ${ref.ko}`}
          </p>
          <p className="tiny">
            <span className="badge watch">예시(Mock) 데이터 · 실제 전망이나 투자 권유가 아닙니다</span>
          </p>
        </header>

        <section className="report-section">
          <h3 className="report-h">1. 한눈에 보기</h3>
          <div className="grid grid-4">
            <div className="card kpi">
              <span className="label">GDP 가중 경기 스트레스</span>
              <span className="value">{report.globalStress}</span>
              <LevelBadge level={report.globalLevel} />
            </div>
            <div className="card kpi">
              <span className="label">정책 기조 지수 (−1 긴축 ~ +1 완화)</span>
              <span className="value">{`${report.stance > 0 ? '+' : ''}${report.stance.toFixed(2)}`}</span>
              <span className="tiny muted">{report.stanceText}</span>
            </div>
            <div className="card kpi">
              <span className="label">완화 · 중립 · 긴축</span>
              <span className="value">{`${report.counts.easing} · ${report.counts.neutral} · ${report.counts.tightening}`}</span>
              <span className="tiny muted">3개월 정책금리 기조 국가 수</span>
            </div>
            <div className="card kpi">
              <span className="label">포함 범위</span>
              <span className="value">{`${report.rows.length}개국`}</span>
              <span className="tiny muted">{`세계 GDP의 약 ${report.coverage}%`}</span>
            </div>
          </div>
          <div className="card" style={{ marginTop: 12 }}>
            {report.summary.map((s) => (
              <p key={s} className="small" style={{ marginTop: 6 }}>
                {s}
              </p>
            ))}
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h">2. 국가별 전망 (향후 3개월)</h3>
          <div className="card table-wrap">
            <table className="wrap-cells">
              <thead>
                <tr>
                  <th>국가</th>
                  <th>정책금리</th>
                  <th className="num">인상</th>
                  <th className="num">동결</th>
                  <th className="num">인하</th>
                  <th>기조</th>
                  <th>경기 스트레스</th>
                  <th>국면</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.code}>
                    <td>{`${r.flag} ${r.ko}`}</td>
                    <td>
                      <span className="small">{r.rateTitle}</span>
                      <br />
                      <strong className="num">{r.current}</strong>
                    </td>
                    <td className="num">{`${r.probs.up}%`}</td>
                    <td className="num">{`${r.probs.hold}%`}</td>
                    <td className="num">{`${r.probs.down}%`}</td>
                    <td>
                      <span className={`badge ${BIAS_CLASS[r.bias]}`}>{BIAS_TEXT[r.bias]}</span>
                    </td>
                    <td>
                      <span className="num">{r.stress}</span> <LevelBadge level={r.level} />
                    </td>
                    <td className="small">{r.regime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">기조: 인하 확률 − 인상 확률이 +10%p 이상이면 완화 쪽, −10%p 이하면 긴축 쪽입니다. 가중치는 세계 GDP 비중(대략적인 예시 값)입니다.</p>
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h">3. 국가별로 지켜볼 조건</h3>
          <div className="card">
            <ul className="evidence">
              {report.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </section>

        <CountryDetail />

        <footer className="report-foot tiny muted">
          이 리포트는 예시(Mock) 데이터로 만든 데모이며 실제 경제 전망이나 투자 권유가 아닙니다. 투자 판단과 그 책임은 이용자에게 있습니다. 가상 연설·정책 평가는 AI가 쓴 예시이며 실제 기관의 입장이 아닙니다.
        </footer>
      </article>
    </>
  )
}
