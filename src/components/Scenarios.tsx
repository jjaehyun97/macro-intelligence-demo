import { Fragment } from 'react'
import { RatePathChart } from './charts'
import { useData } from './Settings'
import { DirectionBadge, MoveMark, SectionTitle } from './ui'

export function Scenarios() {
  const { scenarios, assetImpacts, transmissionChains, labels, isBase } = useData()
  const series = scenarios.map((s) => ({ id: s.id, label: s.name, color: s.color, values: s.ratePath, weight: s.prob / 100 }))
  const rateTitle = isBase ? '한국은행 기준금리' : `${labels.cb} ${labels.rateName}`

  return (
    <>
      <SectionTitle title="4대 시나리오" desc={`${rateTitle} 3M 기준 확률입니다. 네 시나리오의 합은 100%입니다.`} />
      <div className="grid grid-4">
        {scenarios.map((s) => (
          <article key={s.id} className="card scenario" style={{ borderTopColor: s.color }}>
            <div className="card-head">
              <div>
                <h3>{s.name}</h3>
                <span className="tiny muted">{s.ko}</span>
              </div>
              <span className="big num" style={{ color: s.color }}>
                {s.prob}%
              </span>
            </div>
            <p className="small">{s.summary}</p>
            <ul>
              {s.triggers.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="note">{`12개월 후 ${isBase ? '기준금리' : labels.rateName} ${s.ratePath[s.ratePath.length - 1].toFixed(2)}%`}</p>
          </article>
        ))}
      </div>

      <div className="grid grid-wide">
        <div className="card">
          <h3>{`시나리오별 ${isBase ? '기준금리' : labels.rateName} 경로`}</h3>
          <RatePathChart series={series} />
          <div className="legend">
            {scenarios.map((s) => (
              <span key={s.id}>
                <i style={{ background: s.color }} />
                {`${s.name} ${s.prob}%`}
              </span>
            ))}
          </div>
          <p className="note">선 두께는 시나리오 확률에 비례합니다. 경로는 대표 경로이고, 기간별 확률은 Forecast Engine이 따로 계산합니다.</p>
        </div>

        <div className="card">
          <h3>전파 경로 (Transmission Channel)</h3>
          <div className="stack-col" style={{ gap: 16 }}>
            {transmissionChains.map((c) => (
              <div key={c.title}>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <strong className="small">{c.title}</strong>
                  <DirectionBadge direction={c.direction} />
                </div>
                <div className="chain">
                  {c.steps.map((st, i) => (
                    <Fragment key={st.label}>
                      {i > 0 && <span className="chain-arrow">→</span>}
                      <span className="chain-step">
                        <MoveMark move={st.move} /> {st.label}
                        <small>{st.detail}</small>
                      </span>
                    </Fragment>
                  ))}
                </div>
                <p className="tiny muted" style={{ marginTop: 6 }}>
                  {c.effect}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>시나리오별 자산 영향 방향</h3>
          <span className="badge watch">정보 제공용 · 매수/매도 권유 아님</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>자산</th>
                {scenarios.map((s) => (
                  <th key={s.id} className="center">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assetImpacts.map((a) => (
                <tr key={a.asset}>
                  <td>
                    {a.asset}
                    {a.note && <span className="tiny faint"> ({a.note})</span>}
                  </td>
                  {scenarios.map((s) => (
                    <td key={s.id} className="center">
                      <MoveMark move={a.impacts[s.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          ▲ 상승 · ▼ 하락 · − 큰 변화 없음. 주식·코인·원자재의 범위·전파 경로·업종별 영향은 "자산시장 영향" 탭에서 자세히 봅니다. 정식 서비스에서는 경제 전망과 투자 판단을 분리해서 보여주고, 규제 검토를 거쳐 범위를 정합니다.
        </p>
      </div>
    </>
  )
}
