import { useMemo, useState } from 'react'
import { compareLoanScenarios } from '../lib/finance'
import { formatMoney, formatPct, formatSignedMoney } from '../lib/format'
import { useData } from './Settings'
import { SectionTitle } from './ui'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
}

/** 슬라이더와 숫자 입력을 함께 쓰는 필드. 범위를 벗어나거나 숫자가 아닌 값은 받지 않는다. */
export function NumberField({ label, value, min, max, step, display, onChange }: NumberFieldProps) {
  const handle = (raw: string) => {
    const n = Number(raw)
    if (raw.trim() !== '' && Number.isFinite(n)) onChange(clamp(n, min, max))
  }
  return (
    <label className="field">
      <span className="field-label">
        {label}
        <strong>{display}</strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => handle(e.target.value)} />
      <input
        className="input num"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => handle(e.target.value)}
        aria-label={`${label} 직접 입력`}
      />
    </label>
  )
}

export function Simulator() {
  const ds = useData()
  const { scenarios, loan, currency, labels, isBase } = ds
  const money = (v: number) => formatMoney(v, currency)
  const signedMoney = (v: number) => formatSignedMoney(v, currency)
  const amountStep = Math.max(1, Math.round(loan.principal / 60))
  const [principal, setPrincipal] = useState(loan.principal)
  const [years, setYears] = useState(loan.years)
  const [variableRate, setVariableRate] = useState(loan.variableRatePct)
  const [fixedRate, setFixedRate] = useState(loan.fixedRatePct)
  const [deposit, setDeposit] = useState(loan.deposit)
  const rateMax = Math.max(15, Math.ceil(Math.max(loan.variableRatePct, loan.fixedRatePct) * 1.5))

  const result = useMemo(
    () =>
      compareLoanScenarios(
        {
          principal,
          totalMonths: years * 12,
          variableRatePct: variableRate,
          fixedRatePct: fixedRate,
          deposit,
        },
        scenarios,
      ),
    [principal, years, variableRate, fixedRate, deposit, scenarios],
  )

  const nameOf = (id: string) => scenarios.find((s) => s.id === id)?.name ?? id
  const diff = result.expectedVariableInterest - result.fixed.totalInterest
  const worst = result.rows.reduce((a, r) => (r.variable.totalInterest > a.variable.totalInterest ? r : a))

  return (
    <>
      <SectionTitle
        title="대출·자산 시뮬레이션"
        desc={`${isBase ? '한국은행 기준금리' : `${labels.cb} ${labels.rateName}`} 시나리오별로 12개월 이자와 예금 이자 변화를 계산합니다.${isBase ? '' : ` 금액 단위: ${currency}`}`}
        right={<span className="badge ok">입력값은 브라우저 안에서만 계산하고 저장하지 않습니다</span>}
      />
      <div className="grid grid-wide">
        <div className="card">
          <h3>내 조건</h3>
          <div className="stack-col" style={{ gap: 16 }}>
            <NumberField
              label={`대출 잔액 (${currency})`}
              value={principal}
              min={amountStep}
              max={amountStep * 400}
              step={amountStep}
              display={money(principal)}
              onChange={setPrincipal}
            />
            <NumberField label="잔여 기간 (년)" value={years} min={1} max={40} step={1} display={`${years}년`} onChange={setYears} />
            <NumberField
              label="현재 변동금리 (연 %)"
              value={variableRate}
              min={0}
              max={rateMax}
              step={0.05}
              display={`${variableRate.toFixed(2)}%`}
              onChange={setVariableRate}
            />
            <NumberField
              label="고정금리로 바꿀 때 금리 (연 %)"
              value={fixedRate}
              min={0}
              max={rateMax}
              step={0.05}
              display={`${fixedRate.toFixed(2)}%`}
              onChange={setFixedRate}
            />
            <NumberField
              label={`예금 잔액 (${currency})`}
              value={deposit}
              min={0}
              max={amountStep * 200}
              step={Math.max(1, Math.round(amountStep / 5))}
              display={money(deposit)}
              onChange={setDeposit}
            />
          </div>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>12개월 비교 요약</h3>
            <div className="grid grid-2">
              <div className="kpi">
                <span className="label">변동금리 유지 · 기대 이자</span>
                <span className="value">{money(result.expectedVariableInterest)}</span>
              </div>
              <div className="kpi">
                <span className="label">고정금리 전환 · 이자</span>
                <span className="value">{money(result.fixed.totalInterest)}</span>
              </div>
              <div className="kpi">
                <span className="label">변동금리가 유리한 시나리오 확률</span>
                <span className="value">{formatPct(result.variableFavoredProb)}</span>
              </div>
              <div className="kpi">
                <span className="label">예금 이자 기대 변화 (세전)</span>
                <span className="value">{signedMoney(result.expectedDepositChange)}</span>
              </div>
            </div>
            <hr className="divider" />
            <p className="small">
              {diff < 0
                ? `기대값 기준으로는 변동금리 유지가 고정금리 전환보다 12개월 이자가 약 ${money(-diff)} 적습니다.`
                : `기대값 기준으로는 고정금리 전환이 변동금리 유지보다 12개월 이자가 약 ${money(diff)} 적습니다.`}{' '}
              가장 불리한 {nameOf(worst.id)} 시나리오에서는 변동금리 12개월 이자가 {money(worst.variable.totalInterest)}이고, 12개월 후 월
              상환액은 {money(worst.variable.lastPayment)}입니다.
            </p>
          </div>

          <div className="card">
            <h3>시나리오별 결과</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>시나리오</th>
                    <th className="num">변동 12M 이자</th>
                    <th className="num">차이 (변동−고정)</th>
                    <th className="num">12개월 후 월 상환액</th>
                    <th className="num">예금 이자 변화</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {nameOf(r.id)} <span className="muted small">{r.prob}%</span>
                      </td>
                      <td className="num">{money(r.variable.totalInterest)}</td>
                      <td className="num">{signedMoney(r.variable.totalInterest - result.fixed.totalInterest)}</td>
                      <td className="num">{money(r.variable.lastPayment)}</td>
                      <td className="num">{signedMoney(r.depositChange)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul>
              <li>원리금균등상환이며, 변동금리는 매달 그 달 금리로 다시 계산한다고 단순화했습니다.</li>
              <li>기준금리 변동폭이 대출·예금 금리에 1:1로 반영된다고 가정했습니다(가산금리 고정).</li>
              <li>중도상환수수료, 세금, 우대금리는 반영하지 않았습니다. 정보 제공용이며 상품 가입을 권하지 않습니다.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  )
}
