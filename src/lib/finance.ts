/**
 * 결정론적 계산 함수 모음.
 *
 * 설계 원칙(design.md): 수치 계산은 LLM이 아니라 코드가 한다.
 * 데모 화면과 이후 실제 서비스가 같은 함수를 쓰도록 순수 함수로만 구성한다.
 * 잘못된 입력은 조용히 보정하지 않고 RangeError로 알린다.
 */

export type Direction = 'HAWKISH' | 'NEUTRAL' | 'DOVISH'

/** 결과 범주별 값. 인상/동결/인하 또는 상승/보합/하락에 쓴다. */
export interface OutcomeProbs {
  up: number
  hold: number
  down: number
}

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number`)
  }
}

function assertPositiveInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`)
  }
}

function deltaAt(rateDeltas: readonly number[], month: number): number {
  if (rateDeltas.length === 0) return 0
  return rateDeltas[Math.min(month, rateDeltas.length - 1)]
}

/** 원리금균등상환 월 상환액. 연 금리는 % 단위(4.2 = 연 4.2%). */
export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
  assertFinite('principal', principal)
  assertFinite('annualRatePct', annualRatePct)
  if (principal < 0) throw new RangeError('principal must be >= 0')
  if (annualRatePct < 0) throw new RangeError('annualRatePct must be >= 0')
  assertPositiveInteger('months', months)

  const r = annualRatePct / 100 / 12
  if (r === 0) return principal / months
  return (principal * r) / (1 - Math.pow(1 + r, -months))
}

export interface LoanSimulationInput {
  /** 대출 잔액(원) */
  principal: number
  /** 현재 대출 금리(연 %) */
  annualRatePct: number
  /** 잔여 상환 기간(개월) */
  totalMonths: number
  /** 월별 금리 변동폭(%p). index m은 m번째 달에 적용하고, 길이가 짧으면 마지막 값을 유지한다. */
  rateDeltas: readonly number[]
  /** 계산 기간(개월). 기본 12 */
  horizon?: number
}

export interface LoanSimulationResult {
  totalInterest: number
  totalPayment: number
  firstPayment: number
  lastPayment: number
  endingBalance: number
}

/**
 * 금리 경로를 반영한 원리금균등상환 시뮬레이션.
 *
 * 단순화 가정: 매달 그 달의 금리로 남은 기간에 대해 상환액을 다시 계산한다(변동금리 월 재산정).
 * 금리가 0 미만으로 내려가면 0으로 둔다. 변동폭이 모두 0이면 일반 원리금균등상환과 결과가 같다.
 */
export function simulateLoan(input: LoanSimulationInput): LoanSimulationResult {
  const { principal, annualRatePct, totalMonths, rateDeltas } = input
  const horizon = input.horizon ?? 12

  monthlyPayment(principal, annualRatePct, totalMonths) // 입력 검증
  assertPositiveInteger('horizon', horizon)
  rateDeltas.forEach((d, i) => assertFinite(`rateDeltas[${i}]`, d))

  const months = Math.min(horizon, totalMonths)
  let balance = principal
  let totalInterest = 0
  let totalPayment = 0
  let firstPayment = 0
  let lastPayment = 0

  for (let m = 0; m < months; m++) {
    const rate = Math.max(0, annualRatePct + deltaAt(rateDeltas, m))
    const payment = monthlyPayment(balance, rate, totalMonths - m)
    const interest = balance * (rate / 100 / 12)
    balance = Math.max(0, balance - (payment - interest))
    totalInterest += interest
    totalPayment += payment
    if (m === 0) firstPayment = payment
    lastPayment = payment
  }

  return { totalInterest, totalPayment, firstPayment, lastPayment, endingBalance: balance }
}

/**
 * 예금 잔액에 금리 변동폭 경로를 반영했을 때 기간 이자(세전, 단리)의 변화량.
 * 가정: 예금 금리가 기준금리 변동폭만큼 그대로 움직인다.
 */
export function depositInterestChange(balance: number, rateDeltas: readonly number[], horizon = 12): number {
  assertFinite('balance', balance)
  if (balance < 0) throw new RangeError('balance must be >= 0')
  assertPositiveInteger('horizon', horizon)
  rateDeltas.forEach((d, i) => assertFinite(`rateDeltas[${i}]`, d))

  let change = 0
  for (let m = 0; m < horizon; m++) {
    change += balance * (deltaAt(rateDeltas, m) / 100 / 12)
  }
  return change
}

/** 가중 평균. 가중치는 확률(%)이나 비율 어느 쪽이든 된다. */
export function expectedValue(items: readonly { weight: number; value: number }[]): number {
  if (items.length === 0) throw new RangeError('items must not be empty')
  let weightSum = 0
  let acc = 0
  for (const { weight, value } of items) {
    assertFinite('weight', weight)
    assertFinite('value', value)
    if (weight < 0) throw new RangeError('weight must be >= 0')
    weightSum += weight
    acc += weight * value
  }
  if (weightSum === 0) throw new RangeError('sum of weights must be > 0')
  return acc / weightSum
}

export interface ProbabilisticRecord {
  /** 범주별 확률(0~1, 합 1) */
  probs: readonly number[]
  /** 실제로 일어난 범주의 index */
  outcome: number
}

/**
 * 다중 범주 Brier Score. 기록별 Σ(p_k − o_k)²의 평균이며 0(완벽)~2(최악) 범위다.
 */
export function brierScore(records: readonly ProbabilisticRecord[]): number {
  if (records.length === 0) throw new RangeError('records must not be empty')
  let total = 0
  for (const { probs, outcome } of records) {
    if (probs.length < 2) throw new RangeError('at least two categories are required')
    if (!Number.isInteger(outcome) || outcome < 0 || outcome >= probs.length) {
      throw new RangeError('outcome index out of range')
    }
    let sum = 0
    for (const p of probs) {
      assertFinite('probability', p)
      if (p < 0 || p > 1) throw new RangeError('probabilities must be within [0, 1]')
      sum += p
    }
    if (Math.abs(sum - 1) > 1e-6) throw new RangeError('probabilities must sum to 1')
    probs.forEach((p, k) => {
      const observed = k === outcome ? 1 : 0
      total += (p - observed) ** 2
    })
  }
  return total / records.length
}

/**
 * 비율을 합이 정확히 100인 정수 퍼센트로 바꾼다(최대 잔여 방식).
 * 반올림만 하면 합이 99나 101이 될 수 있어 화면 표시용으로 쓴다.
 */
export function toPercentages(weights: readonly number[]): number[] {
  if (weights.length === 0) throw new RangeError('weights must not be empty')
  weights.forEach((w) => {
    assertFinite('weight', w)
    if (w < 0) throw new RangeError('weights must be >= 0')
  })
  const total = weights.reduce((a, b) => a + b, 0)
  if (total === 0) throw new RangeError('sum of weights must be > 0')

  const raw = weights.map((w) => (w / total) * 100)
  const result = raw.map((v) => Math.floor(v))
  const remainder = 100 - result.reduce((a, b) => a + b, 0)
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (let k = 0; k < remainder; k++) {
    result[order[k % order.length].i] += 1
  }
  return result
}

export interface AgentSignalLike {
  direction: Direction
  /** 판단 강도 0~1 */
  strength: number
  /** 판단 신뢰도 0~1 */
  confidence: number
  /** 축 가중치(0 이상) */
  weight: number
}

const DIRECTION_SIGN: Record<Direction, number> = { HAWKISH: 1, NEUTRAL: 0, DOVISH: -1 }

/**
 * 정책 압력 지수: Σ(w·c·s·d) / Σ(w·c). −1(완화)~+1(긴축).
 * 모든 신뢰도가 0이면 판단할 정보가 없으므로 0을 돌려준다.
 */
export function policyPressureIndex(signals: readonly AgentSignalLike[]): number {
  if (signals.length === 0) throw new RangeError('signals must not be empty')
  let numerator = 0
  let denominator = 0
  for (const s of signals) {
    assertFinite('strength', s.strength)
    assertFinite('confidence', s.confidence)
    assertFinite('weight', s.weight)
    if (s.strength < 0 || s.strength > 1) throw new RangeError('strength must be within [0, 1]')
    if (s.confidence < 0 || s.confidence > 1) throw new RangeError('confidence must be within [0, 1]')
    if (s.weight < 0) throw new RangeError('weight must be >= 0')
    numerator += s.weight * s.confidence * s.strength * DIRECTION_SIGN[s.direction]
    denominator += s.weight * s.confidence
  }
  return denominator === 0 ? 0 : numerator / denominator
}

/**
 * 압력 지수를 인상(up)/동결(hold)/인하(down) 확률로 바꾸는 다항 로지스틱.
 *
 * anchor는 "압력 지수가 p0일 때의 확률"이다. 절편을 anchor에 맞추므로 p = p0이면 anchor를 그대로 재현하고,
 * 압력 지수가 긴축 쪽(+)으로 움직이면 up, 완화 쪽(−)으로 움직이면 down 확률이 커진다.
 * 실제 서비스에서는 sensitivity와 절편을 백테스트로 다시 적합한다.
 */
export function pressureToProbabilities(
  p: number,
  anchor: { p0: number; probs: OutcomeProbs },
  sensitivity = 4,
): OutcomeProbs {
  assertFinite('p', p)
  assertFinite('p0', anchor.p0)
  assertFinite('sensitivity', sensitivity)
  for (const v of Object.values(anchor.probs)) {
    assertFinite('anchor probability', v)
    if (v < 0) throw new RangeError('anchor probabilities must be >= 0')
  }
  const rawTotal = anchor.probs.up + anchor.probs.hold + anchor.probs.down
  if (rawTotal <= 0) throw new RangeError('anchor probabilities must not all be 0')
  // 실제 모형 확률은 반올림하면 0%가 될 수 있다(예: 인하 0.2%). log(0)을 피하려고 전체의 0.1%를 하한으로 둔다.
  const floor = rawTotal * 0.001
  const up = Math.max(anchor.probs.up, floor)
  const hold = Math.max(anchor.probs.hold, floor)
  const down = Math.max(anchor.probs.down, floor)

  const total = up + hold + down
  const shift = sensitivity * (p - anchor.p0)
  const logits = [Math.log(up / total) + shift, Math.log(hold / total), Math.log(down / total) - shift]
  const max = Math.max(...logits)
  const exps = logits.map((l) => Math.exp(l - max))
  const sum = exps[0] + exps[1] + exps[2]
  return { up: exps[0] / sum, hold: exps[1] / sum, down: exps[2] / sum }
}

/** 압력 지수를 사람이 읽는 문구로 바꾼다. 경계값은 양쪽이 대칭이다. */
export function pressureLabel(p: number): string {
  assertFinite('p', p)
  if (p <= -0.3) return '완화 압력 강함'
  if (p <= -0.1) return '완화 우위'
  if (p < -0.02) return '약한 완화 우위'
  if (p <= 0.02) return '중립'
  if (p < 0.1) return '약한 긴축 우위'
  if (p < 0.3) return '긴축 우위'
  return '긴축 압력 강함'
}


export interface ScenarioPath {
  id: string
  /** 시나리오 확률(% 또는 비율) */
  prob: number
  /** 대상 금리 경로. index 0 = 현재 */
  ratePath: readonly number[]
}

export interface LoanComparisonInput {
  principal: number
  totalMonths: number
  variableRatePct: number
  fixedRatePct: number
  /** 예금 잔액(원) */
  deposit: number
  horizon?: number
}

export interface LoanComparisonRow {
  id: string
  prob: number
  variable: LoanSimulationResult
  depositChange: number
  variableCheaper: boolean
}

export interface LoanComparison {
  fixed: LoanSimulationResult
  rows: LoanComparisonRow[]
  expectedVariableInterest: number
  expectedDepositChange: number
  /** 변동금리 기간 이자가 고정금리보다 적은 시나리오들의 확률 합(0~1) */
  variableFavoredProb: number
}

/**
 * 시나리오별 금리 경로로 "변동금리 유지"와 "고정금리 전환"의 기간 이자를 비교한다.
 * 가정: 기준금리 변동폭이 변동금리와 예금금리에 1:1로 반영된다(가산금리 고정).
 */
export function compareLoanScenarios(input: LoanComparisonInput, scenarios: readonly ScenarioPath[]): LoanComparison {
  if (scenarios.length === 0) throw new RangeError('scenarios must not be empty')
  const horizon = input.horizon ?? 12
  const { principal, totalMonths } = input
  const fixed = simulateLoan({ principal, annualRatePct: input.fixedRatePct, totalMonths, rateDeltas: [], horizon })

  const rows = scenarios.map((s): LoanComparisonRow => {
    if (s.ratePath.length === 0) throw new RangeError(`ratePath of ${s.id} must not be empty`)
    const deltas = s.ratePath.slice(0, horizon).map((v) => v - s.ratePath[0])
    const variable = simulateLoan({ principal, annualRatePct: input.variableRatePct, totalMonths, rateDeltas: deltas, horizon })
    return {
      id: s.id,
      prob: s.prob,
      variable,
      depositChange: depositInterestChange(input.deposit, deltas, horizon),
      variableCheaper: variable.totalInterest < fixed.totalInterest,
    }
  })

  const expectedVariableInterest = expectedValue(rows.map((r) => ({ weight: r.prob, value: r.variable.totalInterest })))
  const expectedDepositChange = expectedValue(rows.map((r) => ({ weight: r.prob, value: r.depositChange })))
  const totalProb = rows.reduce((acc, r) => acc + r.prob, 0)
  const favored = rows.filter((r) => r.variableCheaper).reduce((acc, r) => acc + r.prob, 0)

  return { fixed, rows, expectedVariableInterest, expectedDepositChange, variableFavoredProb: favored / totalProb }
}
