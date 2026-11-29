import snapshot from '../../public/data/dashboard-KR.json'
import { EMPTY_REAL, parseReal } from './liveReal'
import {
  EMPTY_MORE, moreOf, parseLearning, parseRealMore, parseScenarios, parseTargets, parseTransmission, realLoanRate, scenarioProbText, withRealPaths,
} from './liveTargets'

type Obj = Record<string, unknown>
const real = (snapshot as unknown as { real: Record<string, Obj> }).real
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

describe('real 의 새 블록: 운영 스냅샷', () => {
  const more = parseRealMore(real)

  it('기준선 대상 5개를 순서대로 받고 채점 판정은 RPS 로 직접 정한다', () => {
    const t = more.targets!
    expect(t.targets.map((x) => x.id)).toEqual(['BOK', 'FED', 'USDKRW', 'KTB3Y', 'KOSPI'])
    expect(t.targets.filter((x) => x.core).map((x) => x.id)).toEqual(['BOK', 'FED', 'USDKRW'])
    expect(t.targets.filter((x) => x.modelCovered).map((x) => x.id)).toEqual(['BOK'])
    const fx = t.targets[2]
    expect(fx.horizons['3M']).toEqual({ up: 50, hold: 24, down: 26 })
    expect(fx.score['3M']).toMatchObject({ rps: 0.253, rpsNoChange: 0.3779, rpsUniform: 0.2371, beatsNoChange: true, beatsUniform: false })
    expect(fx.detail['3M']).toMatchObject({ kind: 'price', changeUnit: '%', median: 1.44 })
    expect(t.targets[0].detail['3M']).toMatchObject({ kind: 'policy', state: '직전 변경이 인상' })
    expect(fx).not.toHaveProperty('confidence') // 기준선에는 신뢰도 숫자가 없다
    expect(t.horizonDays).toEqual({ '1M': 30, '3M': 91, '6M': 182, '12M': 365 })
    expect(t.caveats.length).toBeGreaterThan(0)
  })

  it('전파 경로: 마지막 변경과 변경 전후 값이 있는 지표 수를 센다', () => {
    const tr = more.transmission!
    expect(tr.lastChange).toEqual({ date: '2026-11-26', label: 'hike', bp: 25, from: 3, to: 3.25 })
    expect(tr.cycle).toMatchObject({ start: '2026-07-16', changes: 3, totalBp: 75 })
    expect(tr.sinceLastChange.stages.map((s) => s.key)).toEqual(['policy', 'market', 'lending', 'credit', 'housing', 'consumption'])
    expect([tr.sinceLastChange.ok, tr.sinceLastChange.total]).toEqual([4, 12])
    expect([tr.sinceCycleStart!.ok, tr.sinceCycleStart!.total]).toEqual([11, 12])
    const mortgage = tr.sinceLastChange.stages[2].indicators[1]
    expect(mortgage).toMatchObject({ id: 'KR_LOAN_RATE_MORTGAGE', status: 'no_data_after', latest: null, change: null, move: null })
  })

  it('시나리오: 가정 경로 4개와 과거 자산 반응', () => {
    const s = more.scenarios!
    expect(s.currentRate).toMatchObject({ value: 3.25, period: '2026-11-27' })
    expect(s.scenarios.map((x) => x.id)).toEqual(['BASE', 'HAWKISH', 'DOVISH', 'CRISIS'])
    expect(s.scenarios[1].ratePath.slice(0, 5)).toEqual([3.25, 3.5, 3.5, 3.5, 3.75])
    expect(s.scenarios[1].stepsBp.slice(0, 4)).toEqual([25, 0, 0, 25])
    expect(s.scenarios[3].decision).toBeNull()
    const kospi = s.assetImpacts.find((a) => a.id === 'KR_KOSPI')!
    expect(kospi.impacts.HAWKISH).toEqual({ decision: 'hike', n: 12, median: -2.05, upShare: 33, move: 'down' })
    expect(kospi.impacts.CRISIS).toBeNull()
    expect(s.impactDays).toBe(20)
  })

  it('자기개선 현황: 주기·모형·채점 요약', () => {
    const l = more.learning!
    expect(l.cycles).toBe(1)
    expect(l.models).toHaveLength(6)
    expect(l.models.every((m) => m.status === 'seed')).toBe(true)
    expect(l.models[0].lastDecision).toMatchObject({ action: 'hold', candidate: 'ord_logit@learn-n48-20261129' })
    expect(l.models[1].lastDecision!.metrics).not.toHaveProperty('walkForward') // 숫자가 아닌 값은 버린다
    expect(l.models[1].lastDecision!.metrics.championRps).toBe(0.2717)
    expect(l.scored.bok).toEqual({ n: 1, rps: 0.1697, rpsNoChange: 0.5, rpsUniform: 0.2778 })
    expect(l.scored.baseline).toEqual({ n: 0, rps: null, rpsNoChange: null, rpsUniform: null })
    expect(l.lastPromotion).toBeNull()
    expect(l.nextScoring).toMatchObject({ baselineDue: '2026-12-27', bokMeeting: null })
    expect(l.trend).toHaveLength(1)
    expect(l.limits.length).toBeGreaterThan(0)
  })
})

describe('잘못된 입력은 그 부분만 버린다', () => {
  it('real 이 객체가 아니면 전부 null', () => {
    expect(parseRealMore(null)).toBe(EMPTY_MORE)
    expect(parseRealMore('x')).toBe(EMPTY_MORE)
    expect(parseRealMore({})).toEqual(EMPTY_MORE)
    expect(parseRealMore({ targets: [], transmission: 3, scenarios: 'a', learning: null })).toEqual(EMPTY_MORE)
  })

  it('기준선 표시가 없거나 값이 어긋난 대상은 받지 않는다', () => {
    expect(parseTargets({ ...real.targets, isBaseline: false })).toBeNull()
    expect(parseTargets({ ...real.targets, asOf: '어제' })).toBeNull()
    expect(parseTargets({ ...real.targets, targets: [] })).toBeNull()
    const list = clone(real.targets.targets as Obj[])
    list[1].isBaseline = false // 기준선이라고 하지 않은 대상
    list[2].id = 'BTC' // 모르는 대상
    ;(list[3].horizons as Obj)['3M'] = { down: 30, hold: 30, up: 30 } // 합이 100 이 아니다
    list[4].horizons = { '1M': null, '3M': { down: 1.5, hold: 50, up: 48.5 } } // 전 기간 무효
    list.push(clone(list[0])) // 같은 대상 두 번
    const t = parseTargets({ ...real.targets, targets: list })!
    expect(t.targets.map((x) => x.id)).toEqual(['BOK', 'KTB3Y'])
    expect(t.targets[1].horizons['3M']).toBeNull()
    expect(t.targets[1].horizons['1M']).not.toBeNull()
  })

  it('채점 판정과 분위수는 서버 말이 아니라 값으로 확인한다', () => {
    const list = clone(real.targets.targets as Obj[])
    const sc = (list[2].score as Record<string, Obj>)['3M']
    sc.rps = 0.5 // 무변화(0.3779)·무작위(0.2371)보다 나쁘다
    sc.beatsNoChange = true
    sc.beatsUniform = true
    ;(list[2].score as Record<string, Obj>)['6M'].rps = 7 // 범위 밖
    ;(list[2].detail as Record<string, Obj>)['3M'].p10 = 99 // 10% 값이 중앙값보다 크다
    list[2].confidence = 0.9
    const fx = parseTargets({ ...real.targets, targets: list })!.targets[2]
    expect(fx.score['3M']).toMatchObject({ beatsNoChange: false, beatsUniform: false })
    expect(fx.score['6M']).toBeNull()
    expect(fx.detail['3M']).toBeNull()
    expect(fx).not.toHaveProperty('confidence')
  })

  it('전파 경로: 변경 이력이 어긋나면 null, 빈 값을 ok 로 받지 않는다', () => {
    expect(parseTransmission(null)).toBeNull()
    expect(parseTransmission({ ...real.transmission, lastChange: null })).toBeNull()
    expect(parseTransmission({ ...real.transmission, lastChange: { ...(real.transmission.lastChange as Obj), bp: -25 } })).toBeNull() // 인상인데 −25bp
    expect(parseTransmission({ ...real.transmission, sinceLastChange: { since: '2026-11-26', stages: [] } })).toBeNull()
    const win = clone(real.transmission.sinceLastChange as { since: string; stages: { key: string; label: string; indicators: Obj[] }[] })
    win.stages[2].indicators[0].status = 'ok' // 변경 뒤 값이 없는데 ok 라고 한 경우
    win.stages[1].indicators[0].before = null
    win.stages[0].key = 'rumor' // 모르는 단계
    win.stages.reverse()
    const tr = parseTransmission({ ...real.transmission, sinceLastChange: win, cycle: { ...(real.transmission.cycle as Obj), totalBp: -75 } })!
    expect(tr.sinceLastChange.stages.map((s) => s.key)).toEqual(['market', 'lending', 'credit', 'housing', 'consumption'])
    expect(tr.sinceLastChange.stages[1].indicators[0].status).toBe('no_data_after')
    expect(tr.sinceLastChange.stages[0].indicators[0]).toMatchObject({ status: 'no_before', change: null, latest: null })
    expect(tr.cycle).toBeNull() // 인상 사이클인데 누적 −75bp
    expect(tr.sinceCycleStart).toBeNull()
  })

  it('시나리오: 가정 표시·길이·출발점이 맞아야 하고 달별 변화는 경로에서 다시 계산한다', () => {
    const base = real.scenarios
    const list = (edit: (s: Obj[]) => void): Obj => {
      const s = clone(base.scenarios as Obj[])
      edit(s)
      return { ...base, scenarios: s }
    }
    expect(parseScenarios(list((s) => { s[1].isAssumption = false }))).toBeNull()
    expect(parseScenarios(list((s) => { s[2].ratePath = (s[2].ratePath as number[]).slice(0, 12) }))).toBeNull()
    expect(parseScenarios(list((s) => { (s[0].ratePath as number[])[0] = 3.5 }))).toBeNull() // 현재 금리(3.25)에서 출발하지 않는다
    expect(parseScenarios(list((s) => { s.pop() }))).toBeNull()
    expect(parseScenarios({ ...base, currentRate: null })).toBeNull()
    const ok = parseScenarios({
      ...list((s) => { s[1].stepsBp = [999]; s[1].decision = 'panic' }),
      assetImpacts: [
        { id: 'A', name: '가', mode: 'pct', impacts: { BASE: { decision: 'hold', n: 0, median: 1, upShare: 50, move: 'up' }, HAWKISH: null } },
        { id: 'B', name: '나', mode: 'bp', from: '2020-01', impacts: { BASE: { decision: 'hold', n: 5, median: 2, upShare: 60, move: 'flat' }, DOVISH: { decision: 'cut', n: 4, median: -3, upShare: 120, move: 'down' } } },
      ],
      impactRule: null,
    })!
    expect(ok.scenarios[1].stepsBp.slice(0, 4)).toEqual([25, 0, 0, 25])
    expect(ok.scenarios[1].decision).toBeNull()
    expect(ok.assetImpacts.map((a) => a.id)).toEqual(['B']) // 사례 0건뿐인 자산은 뺀다
    expect(ok.assetImpacts[0]).toMatchObject({ unit: 'bp', impacts: { DOVISH: null, CRISIS: null } })
    expect(ok.impactRule).toEqual({ flatBandPct: null, flatBandBp: null, minN: null })
  })

  it('자기개선 현황: 주기가 없거나 모형이 없으면 null', () => {
    expect(parseLearning(null)).toBeNull()
    expect(parseLearning({ ...real.learning, cycles: 0 })).toBeNull()
    expect(parseLearning({ ...real.learning, models: [] })).toBeNull()
    expect(parseLearning({ ...real.learning, asOf: 20261129 })).toBeNull()
    const models = clone(real.learning.models as Obj[])
    models[0].status = 'legendary'
    models[1].lastDecision = { date: '2026-11-29', action: 'hold' } // 사유가 없다
    const l = parseLearning({
      ...real.learning, models,
      lastCycle: { ...(real.learning.lastCycle as Obj), recorded: -3, errors: ['x'.repeat(500), 7] },
      scored: { n: 2, byTarget: { BOK_RATE: { n: 2, rps: 0.2, rpsNoChange: 9, rpsUniform: 0.3 }, EMPTY: { n: 0, rps: 0.1 }, 'bad name!': { n: 1, rps: 0.1 } }, bok: 'x' },
      trend: [{ date: '2026-11-29', totalScored: 2, bokLiveRps: 0.2, liveRps: 'n/a' }, { date: 'soon' }, 5],
      lastPromotion: { model: 'BASELINE:FED', name: '미국 기준선', date: '2026-12-01', version: 'v2', reason: '표본 외 개선' },
      nextScoring: 'later',
      rule: { bokMinOos: 4, note: 'x', nested: { a: 1 } },
    })!
    expect(l.models.map((m) => m.key)).not.toContain('BOK_ORD_LOGIT')
    expect(l.models[0].lastDecision).toBeNull()
    expect(l.lastCycle).toMatchObject({ recorded: null }) // 형식이 틀린 건수는 0 이 아니라 null
    expect(l.lastCycle!.errors).toEqual(['x'.repeat(160)])
    expect(l.scored.byTarget).toEqual([{ name: 'BOK_RATE', n: 2, rps: 0.2, rpsNoChange: null, rpsUniform: 0.3 }])
    expect(l.scored.bok).toEqual({ n: null, rps: null, rpsNoChange: null, rpsUniform: null })
    expect(l.trend).toEqual([{ date: '2026-11-29', recorded: null, scored: null, totalScored: 2, liveRps: null, liveRpsNoChange: null, bokLiveRps: 0.2, bokWalkForwardRps: null, baselineWalkForwardRps: null }])
    expect(l.lastPromotion).toMatchObject({ model: 'BASELINE:FED', date: '2026-12-01' })
    expect(l.nextScoring).toBeNull()
    expect(l.rule).toEqual({ bokMinOos: 4 })
  })
})

describe('검수 반영: 받지 못한 값과 어긋난 값', () => {
  it('자기개선 현황: 건수가 없으면 0 이 아니라 null 이고, 서버가 0 을 준 경우만 0 이다', () => {
    const gone = parseLearning({ ...real.learning, scored: null, lastCycle: null })!
    expect(gone.scored).toEqual({ n: null, bok: { n: null, rps: null, rpsNoChange: null, rpsUniform: null }, baseline: { n: null, rps: null, rpsNoChange: null, rpsUniform: null }, byTarget: [] })
    expect(gone.lastCycle).toBeNull()
    const models = clone(real.learning.models as Obj[])
    delete models[0].promotions
    models[0].rollbacks = '0'
    models[0].versions = 2.5
    const part = parseLearning({
      ...real.learning, models,
      lastCycle: { date: '2026-11-29', scored: 0 },
      scored: { n: 0, bok: { n: 0, rps: 0.3 }, baseline: { rps: 0.2 } },
      trend: [{ date: '2026-11-29' }],
    })!
    expect(part.models[0]).toMatchObject({ versions: null, promotions: null, rollbacks: null })
    expect(part.lastCycle).toMatchObject({ recorded: null, scored: 0, waiting: null, bokPending: null })
    expect(part.scored.n).toBe(0)
    expect(part.scored.bok).toEqual({ n: 0, rps: null, rpsNoChange: null, rpsUniform: null }) // 0건이면 점수도 없다
    expect(part.scored.baseline).toEqual({ n: null, rps: 0.2, rpsNoChange: null, rpsUniform: null }) // 건수만 못 받았다
    expect(part.trend[0]).toMatchObject({ recorded: null, scored: null, totalScored: null })
  })

  it('전파 경로: 방향은 서버 값이 아니라 변화의 부호로 정한다', () => {
    const win = clone(real.transmission.sinceCycleStart as Obj) as { stages: { indicators: Obj[] }[] }
    const row = win.stages.flatMap((s) => s.indicators).find((i) => typeof i.change === 'number' && (i.change as number) > 0)!
    row.move = 'down' // 변화는 양수인데 방향이 하락이라고 온 경우
    const flat = win.stages.flatMap((s) => s.indicators).find((i) => i !== row && typeof i.change === 'number')!
    flat.change = 0
    flat.move = 'up'
    const tr = parseTransmission({ ...real.transmission, sinceCycleStart: win })!
    const all = tr.sinceCycleStart!.stages.flatMap((s) => s.indicators)
    expect(all.find((i) => i.id === row.id)).toMatchObject({ move: 'up', status: 'ok' })
    expect(all.find((i) => i.id === flat.id)).toMatchObject({ move: 'flat', change: 0 })
    for (const i of all) {
      if (i.change !== null) expect([i.id, i.move]).toEqual([i.id, i.change > 0 ? 'up' : i.change < 0 ? 'down' : 'flat'])
    }
  })

  it('자산 영향: 방향과 중앙값의 부호가 어긋난 통계는 버린다', () => {
    const stat = (median: number, move: string) => ({ decision: 'hike', n: 5, median, upShare: 50, move })
    const s = parseScenarios({
      ...real.scenarios,
      assetImpacts: [
        { id: 'A', name: '가', mode: 'pct', source: '한국은행 ECOS', impacts: { HAWKISH: stat(-2, 'up'), BASE: stat(0.2, 'flat') } },
        { id: 'B', name: '나', mode: 'pct', impacts: { HAWKISH: stat(2, 'down') } },
        { id: 'C', name: '다', mode: 'bp', impacts: { HAWKISH: stat(0, 'up'), DOVISH: stat(-3, 'down'), BASE: stat(-0.3, 'flat') } },
      ],
    })!
    expect(s.assetImpacts.map((a) => a.id)).toEqual(['A', 'C']) // B 는 남는 통계가 없다
    expect(s.assetImpacts[0]).toMatchObject({ source: '한국은행 ECOS', impacts: { HAWKISH: null, BASE: { move: 'flat' } } })
    expect(s.assetImpacts[1]).toMatchObject({ source: '', impacts: { HAWKISH: null, DOVISH: { move: 'down', median: -3 }, BASE: { move: 'flat' } } })
    // 운영 응답은 모두 일치한다
    for (const a of parseScenarios(real.scenarios)!.assetImpacts) {
      expect(a.source).not.toBe('')
      for (const st of Object.values(a.impacts)) {
        if (st && st.move !== 'flat') expect([a.id, st.move]).toEqual([a.id, st.median > 0 ? 'up' : 'down'])
      }
    }
  })

  it('시나리오 확률의 계산식: 규칙값을 받으면 숫자와 함께, 못 받으면 숫자 없이 적는다', () => {
    const s = parseScenarios(real.scenarios)!
    expect(s.crisisRule).toEqual({ none: 0.05, one: 0.2, multi: 0.6 })
    const ko = scenarioProbText(s.crisisRule, true)
    expect(ko).toContain('다음 회의 결정 방향(동결·인상·인하)의 모형 확률 × (1 − 금융 불안 확률)')
    expect(ko).toContain('(0개 5%, 1개 20%, 2개 이상 60%)')
    expect(ko).toContain('3개월 확률이 아닙니다')
    expect(scenarioProbText(s.crisisRule, false)).toContain('(0 met: 5%, 1: 20%, 2 or more: 60%)')
    expect(parseScenarios({ ...real.scenarios, probMethod: { crisisByCount: { none: 0.05, one: 2 } } })!.crisisRule).toBeNull()
    expect(parseScenarios({ ...real.scenarios, probMethod: null })!.crisisRule).toBeNull()
    expect(scenarioProbText(null, true)).toBe('시나리오 확률 = 다음 회의 결정 방향(동결·인상·인하)의 모형 확률 × (1 − 금융 불안 확률). 금융 불안 확률은 모형이 추정한 값이 아니라 조건 충족 개수로 정한 규칙값입니다. 3개월 확률이 아닙니다.')
    // 스냅샷의 시나리오 확률이 실제로 이 식을 따른다(다음 회의 확률 × (1 − 금융 불안 확률), 반올림 오차 1%p 이내)
    const snap = snapshot as unknown as { forecast: { crisisProb: number; probs: Record<string, number> }; scenarios: { id: string; prob: number }[] }
    const rest = 1 - snap.forecast.crisisProb
    const prob = (id: string) => snap.scenarios.find((x) => x.id === id)!.prob
    expect(Math.abs(prob('BASE') - snap.forecast.probs.hold * rest)).toBeLessThanOrEqual(1)
    expect(Math.abs(prob('HAWKISH') - snap.forecast.probs.up * rest)).toBeLessThanOrEqual(1)
    expect(prob('CRISIS')).toBe(Math.round(snap.forecast.crisisProb * 100))
    expect(Object.values(s.crisisRule!)).toContain(snap.forecast.crisisProb)
  })

  it('정책금리 기준선: 실제로 센 비율·독립 사례 수·요약의 기간을 받고, 점수로 고른 설정의 표시를 검사한다', () => {
    const t = parseTargets(real.targets)!
    const fed = t.targets[1]
    expect(fed.detail['3M']).toMatchObject({ kind: 'policy', nState: 917, share: { up: 54.2, hold: 35.9, down: 9.9 } })
    const d = fed.detail['3M'] as { changes: number; turns: number }
    expect(d.changes).toBeGreaterThan(d.turns)
    expect(fed.headlineHorizon).toBe('3M')
    expect(fed.headline).toContain('기준선 확률은 이 비율을 전체 빈도 쪽으로 보정한 값입니다')
    expect(t.targets.every((x) => x.selection === null)).toBe(true) // 아직 승격된 설정이 없다
    const raw = clone(real.targets.targets as Obj[])
    raw[2].selection = { selectedOn: '2026-12-01', status: 'promoted', note: '선택 주의', scoreAfter: { '1M': { n: 9, from: '2026-12-01', to: '2027-01-26', rps: 0.21, rpsNoChange: 0.3, rpsUniform: 0.24 }, '3M': { n: 0 }, '6M': null } }
    raw[1].selection = { selectedOn: 'soon', scoreAfter: {} }
    raw[1].headlineHorizon = '2W'
    delete (raw[1].detail as Record<string, Obj>)['3M'].share
    const p = parseTargets({ ...real.targets, targets: raw })!
    expect(p.targets[2].selection).toEqual({ selectedOn: '2026-12-01', note: '선택 주의', scoreAfter: { '1M': { n: 9, from: '2026-12-01', to: '2027-01-26', rps: 0.21, rpsNoChange: 0.3, rpsUniform: 0.24 }, '3M': null, '6M': null, '12M': null } })
    expect(p.targets[1].selection).toBeNull() // 날짜가 틀리면 받지 않는다
    expect(p.targets[1].headlineHorizon).toBeNull()
    expect(p.targets[1].detail['3M']).toMatchObject({ share: null })
  })
})

describe('도우미', () => {
  const more = parseRealMore(real)

  it('withRealPaths: 경로만 바꾸고 나머지는 둔다', () => {
    const mine = [{ id: 'HAWKISH', prob: 31, ratePath: [1, 2] }, { id: 'OTHER', prob: 5, ratePath: [9] }]
    const out = withRealPaths(mine, more.scenarios!)
    expect(out[0]).toMatchObject({ prob: 31 })
    expect(out[0].ratePath).toHaveLength(13)
    expect(out[0].ratePath[1]).toBe(3.5)
    expect(out[1]).toBe(mine[1])
    expect(mine[0].ratePath).toEqual([1, 2]) // 원본은 건드리지 않는다
  })

  it('moreOf: real 묶음에 실려 온 블록만 꺼내고, 없으면 전부 null', () => {
    expect(moreOf(null)).toBe(EMPTY_MORE)
    expect(moreOf(EMPTY_REAL)).toEqual(EMPTY_MORE)
    expect(moreOf({ ...EMPTY_REAL, ...more }).targets).toBe(more.targets)
  })

  it('realLoanRate: 가계 지표의 주택담보대출 금리, 없으면 전파 경로의 같은 지표, 그것도 없으면 null', () => {
    const parsed = parseReal(real)
    expect(realLoanRate(parsed, more.transmission)).toEqual({ name: '주택담보대출 금리(신규)', value: 4.98, unit: '%', period: '2026-10', source: '한국은행 ECOS' })
    expect(realLoanRate({ ...parsed, household: null }, more.transmission)).toMatchObject({ value: 4.98, period: '2026-10' }) // 사이클 시작 이후의 최신값
    const lastOnly = { ...more.transmission!, sinceCycleStart: null }
    expect(realLoanRate(null, lastOnly)).toMatchObject({ value: 4.98, period: '2026-10' }) // 변경 뒤 값이 없으면 변경 전 값
    expect(realLoanRate(null, null)).toBeNull()
    expect(realLoanRate(EMPTY_REAL, null)).toBeNull()
  })
})
