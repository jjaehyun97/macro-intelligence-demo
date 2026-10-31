import { useState } from 'react'
import { monthlyPayment } from '../lib/finance'
import { formatMoney, formatSignedMoney } from '../lib/format'
import { dsrLevel, dsrPct } from '../lib/policy'
import { useData } from './Settings'
import { LevelBadge, SectionTitle } from './ui'
import { NumberField } from './Simulator'

const RATE_SHOCKS = [0, 0.5, 1, 2]
const LEVEL_TEXT = { stable: '안정', watch: '주의', warning: '위험' } as const

/** 영끌 스트레스 테스트: 금리가 오를 때 월 상환액과 DSR이 어떻게 변하는지 보여준다. 입력은 브라우저 메모리에서만 계산한다. */
function StressTest() {
  const { loan, currency, isBase, country } = useData()
  const money = (v: number) => formatMoney(v, currency)
  const krw = country.code === 'KR'
  const startPrincipal = krw ? 500_000_000 : loan.principal
  const step = Math.max(1, Math.round(startPrincipal / 50))
  const [principal, setPrincipal] = useState(startPrincipal)
  const [income, setIncome] = useState(loan.income)
  const [rate, setRate] = useState(loan.variableRatePct)
  const [years, setYears] = useState(loan.years)
  const rateMax = Math.max(10, Math.ceil(loan.variableRatePct * 1.6))

  const rows = RATE_SHOCKS.map((shock) => {
    const payment = monthlyPayment(principal, rate + shock, years * 12)
    const dsr = dsrPct(payment, income)
    return { shock, payment, dsr, level: dsrLevel(dsr) }
  })
  const base = rows[0].payment

  return (
    <div className="grid grid-wide">
      <div className="card stack-col">
        <h3>내 조건 입력</h3>
        <NumberField label="주택담보대출" value={principal} min={step} max={step * 150} step={step} display={krw ? `${principal / 100_000_000}억 원` : money(principal)} onChange={setPrincipal} />
        <NumberField label="연소득 (세전)" value={income} min={Math.round(loan.income / 10)} max={loan.income * 5} step={Math.max(1, Math.round(loan.income / 70))} display={krw ? `${(income / 10_000).toLocaleString('ko-KR')}만 원` : money(income)} onChange={setIncome} />
        <NumberField label="현재 대출 금리 (변동)" value={rate} min={0.5} max={rateMax} step={0.05} display={`${rate.toFixed(2)}%`} onChange={setRate} />
        <NumberField label="상환 기간" value={years} min={5} max={50} step={1} display={`${years}년`} onChange={setYears} />
        <p className="note">{`입력값은 서버로 보내지 않고 이 화면에서만 계산합니다. 다른 대출 원리금은 포함하지 않았습니다.${isBase ? '' : ` 금액 단위: ${currency}`}`}</p>
      </div>
      <div className="card">
        <h3>금리가 오르면</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>금리 변화</th>
                <th>월 상환액</th>
                <th>증가분</th>
                <th>DSR</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.shock}>
                  <td>{r.shock === 0 ? `현재 ${rate.toFixed(2)}%` : `+${r.shock.toFixed(1)}%p`}</td>
                  <td className="num">{money(r.payment)}</td>
                  <td className="num">{r.shock === 0 ? '-' : formatSignedMoney(r.payment - base, currency)}</td>
                  <td>
                    <span className={`badge ${r.level}`}>{`${r.dsr.toFixed(1)}% ${LEVEL_TEXT[r.level]}`}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">원리금균등상환, 기준금리 변화가 대출 금리에 1:1로 반영된다고 가정했습니다. DSR 40% 이상은 은행권 규제 기준을 넘는 수준입니다.</p>
      </div>
    </div>
  )
}

export function Household() {
  const { getTarget, behaviorPatterns, householdIndicators, selfCheck, isBase, labels } = useData()
  const cut12m = getTarget('BOK').horizons['12M'].down

  return (
    <>
      <SectionTitle
        title="가계·개인 행동 진단"
        desc="정부·중앙은행이 아닌 가계와 개인의 관점입니다. 지금 어떤 행동 패턴이 나타나고 있고, 금리 경로에 비춰 무엇을 피해야 하는지 정리했습니다."
      />

      <div className="card callout">
        <div className="row">
          <span className="badge warning">현재 경향</span>
          <strong>인하 기대를 먼저 반영한 빚 늘리기</strong>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          {cut12m < 50
            ? `"곧 금리가 내린다"는 기대와 집값 상승 불안이 겹쳐 대출이 다시 늘고 있습니다. 그러나 12개월 안에 금리가 내릴 확률은 ${cut12m}%로 절반에 못 미칩니다. 금리가 그대로이거나 오르는 경우를 기준으로 계획해야 합니다.`
            : `12개월 안에 금리가 내릴 확률은 ${cut12m}%로 높지만, 인하가 늦어지거나 멈추는 경우(${100 - cut12m}%)도 함께 대비해야 합니다. 인하 기대만으로 빚을 늘리는 것은 피해야 합니다.`}
        </p>
        {!isBase && (
          <p className="note">{`${labels.countryKo} 가계 지표는 예시입니다. 행동 패턴 문장은 한국 원문 템플릿에 ${labels.countryKo} 시나리오 확률을 넣은 것입니다.`}</p>
        )}
      </div>

      <div className="grid grid-3 section-gap">
        {householdIndicators.map((i) => (
          <div key={i.name} className="card">
            <div className="card-head">
              <span className="small muted">{i.name}</span>
              <LevelBadge level={i.level} />
            </div>
            <div className="big num">{i.value}</div>
            <p className="tiny faint">{i.note}</p>
          </div>
        ))}
      </div>

      <SectionTitle title="지금 나타나는 행동 패턴" desc="각 패턴의 원인과 금리 경로별 위험, 피해야 할 행동과 대안입니다." />
      <div className="stack-col section-gap">
        {behaviorPatterns.map((p) => (
          <div key={p.id} className="card">
            <div className="card-head">
              <div>
                <h3>{p.title}</h3>
                <p className="tiny faint">{`주로: ${p.who}`}</p>
              </div>
              <LevelBadge level={p.level} />
            </div>
            <p className="small">
              <strong>관측 신호: </strong>
              {p.signal.join(' · ')}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>왜 이렇게 행동하나: </strong>
              {p.psychology}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>경계할 점: </strong>
              {p.risk}
            </p>
            <div className="grid grid-2" style={{ marginTop: 10 }}>
              <div className="do-dont dont">
                <span className="tiny">지양할 행동</span>
                <ul>
                  {p.avoid.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="do-dont do">
                <span className="tiny">대신 이렇게</span>
                <ul>
                  {p.instead.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle title="영끌 스트레스 테스트" desc="대출을 받기 전에, 금리가 오르면 매달 얼마를 더 내야 하는지 확인해 보세요." />
      <StressTest />

      <SectionTitle title="대출 전 자가 점검" desc="하나라도 '아니오'라면 대출 규모나 시점을 다시 생각해 보세요." />
      <div className="card">
        <ol className="checklist">
          {selfCheck.map((c) => (
            <li key={c.question}>
              <strong>{c.question}</strong>
              <span className="small muted">{c.why}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="note">
        가계 전반의 일반적인 경향을 정리한 정보이며 특정 금융상품 가입이나 부동산·자산의 매수·매도 권유가 아닙니다. 실제 대출은 금융회사 상담으로 조건을 확인하세요.
      </p>
    </>
  )
}
