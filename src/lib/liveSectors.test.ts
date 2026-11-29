import {
  baselineCalc, calcFamily, calcValue, defaultView, headlineCalc, impliedRate, parseSectors, scenarioProb, weighted, SECTOR_SCENARIOS,
} from './liveSectors'

type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const snapshot = ((found[0] as { real?: { sectors?: unknown } } | undefined)?.real?.sectors ?? null) as Record<string, unknown> | null

type Over = Record<string, unknown>
const AT = { period: '2026Q2', source: '한국은행 ECOS' }
const fact = (over: Over = {}) => ({
  id: 'KR_INDLOAN_F', label: '건설업 대출금 잔액', stat: '예금취급기관 산업별대출금(한국은행)', kind: 'level', value: 100.4, unit: '조원', ...AT,
  change: { kind: 'pct', value: -3.43, from: '2025Q2' }, formula: null, ...over,
})
const ratio = (over: Over = {}) => fact({ id: 'KR_FIN_BORROWSALES_F', label: '건설업 차입금대매출액', kind: 'ratio', value: 34.74, unit: '%', change: { kind: 'pp', value: -5.37, from: '2025Q2' }, ...over })
const calc = (over: Over = {}) => ({
  id: 'interestToSales.F', label: '건설업 매출액 대비 이자비용 변화', unit: '%p', mode: 'delta', formula: '차입금대매출액 × 금리 변화폭',
  inputs: [{ id: 'KR_FIN_BORROWSALES_F', label: '건설업 차입금대매출액', value: 34.74, unit: '%', ...AT }],
  byScenario: { cut25: -0.087, hold: 0, hike25: 0.087 }, ...over,
})
const coverage = (over: Over = {}) => calc({ id: 'coverage.F', label: '건설업 이자보상비율(금리 변화 반영)', unit: '%', mode: 'level', formula: '이자보상비율 × 금융비용대매출액 ÷ (금융비용대매출액 + 차입금대매출액 × 금리 변화폭)', byScenario: { cut25: 417.7, hold: 394.8, hike25: 374.2 }, ...over })
const construction = (over: Over = {}) => ({
  id: 'construction', name: '건설·부동산 개발', classes: ['F 건설업', 'L 부동산업'], basis: '건설사는 F(건설업)로 분류된다.', headline: 'interestToSales.F',
  facts: [fact(), ratio()], calcs: [calc(), coverage()], ...over,
})
const SECTORS = {
  asOf: '2026-11-29',
  baseRate: { value: 3.25, unit: '%', period: '2026-11-27', source: '한국은행 ECOS' },
  scenarios: [
    { id: 'cut25', label: '기준금리 0.25%p 인하', deltaPp: -0.25 },
    { id: 'hold', label: '동결', deltaPp: 0 },
    { id: 'hike25', label: '기준금리 0.25%p 인상', deltaPp: 0.25 },
  ],
  assumption: '기준금리 변화폭만큼 대출·예금 금리가 바뀐다고 가정한 계산입니다.',
  note: '사실 카드는 각 기관이 발표한 통계입니다.',
  groups: [
    { id: 'bank', name: '은행·보험 등 금융업', classes: ['K 금융 및 보험업'], basis: '금융 및 보험업 전체 값이다.', headline: null, calcs: [],
      facts: [fact({ id: 'KR_EMP_K', label: '금융·보험업 취업자 수', value: 840, unit: '천명', period: '2026-10', change: { kind: 'pct', value: 2.94, from: '2025-10' } })] },
    construction(),
  ],
  baseline: {
    id: 'all', name: '전산업·전체 가구(비교 기준)', classes: ['전산업', '전체 가구'], basis: '직업군별 값을 견줄 기준이다.', headline: 'interestToSales.ALL',
    facts: [fact({ id: 'KR_INDLOAN_ALL', label: '전산업 대출금 잔액', value: 2065.3 })],
    calcs: [calc({ id: 'interestToSales.ALL', label: '전산업 매출액 대비 이자비용 변화', byScenario: { cut25: -0.066, hold: 0, hike25: 0.066 } })],
  },
}
const withGroup = (g: unknown) => parseSectors({ ...SECTORS, groups: [g] })?.groups[0] ?? null

describe('parseSectors', () => {
  it('keeps a well-formed block', () => {
    const s = parseSectors(SECTORS)
    expect(s?.asOf).toBe('2026-11-29')
    expect(s?.baseRate).toEqual({ value: 3.25, unit: '%', period: '2026-11-27', source: '한국은행 ECOS' })
    expect(s?.scenarios.map((x) => [x.id, x.deltaPp])).toEqual([['cut25', -0.25], ['hold', 0], ['hike25', 0.25]])
    expect(s?.groups.map((g) => g.id)).toEqual(['bank', 'construction'])
    expect(s?.baseline?.id).toBe('all')
    const g = s?.groups[1]
    expect(g?.classes).toEqual(['F 건설업', 'L 부동산업'])
    expect(g?.headline).toBe('interestToSales.F')
    expect(g?.facts[0]).toEqual({
      id: 'KR_INDLOAN_F', label: '건설업 대출금 잔액', stat: '예금취급기관 산업별대출금(한국은행)', kind: 'level', value: 100.4, unit: '조원',
      period: '2026Q2', source: '한국은행 ECOS', change: { kind: 'pct', value: -3.43, from: '2025Q2' }, formula: null,
    })
    expect(g?.calcs.map((c) => [c.id, c.mode, c.byScenario.hike25])).toEqual([['interestToSales.F', 'delta', 0.087], ['coverage.F', 'level', 374.2]])
    expect(g?.missingFacts).toEqual([])
    expect(g?.skippedCalcs).toEqual([])
    expect(s?.groups[0].headline).toBeNull() // 계산이 없는 묶음은 대표 계산도 없다
  })

  it('returns null when the block as a whole cannot be used', () => {
    for (const bad of [null, 'x', [], {}, { ...SECTORS, asOf: '어제' }, { ...SECTORS, groups: [] }, { ...SECTORS, groups: 'x' }, { ...SECTORS, scenarios: SECTORS.scenarios.slice(0, 2) }]) {
      expect(parseSectors(bad)).toBeNull()
    }
    const scn = (i: number, deltaPp: unknown) => ({ ...SECTORS, scenarios: SECTORS.scenarios.map((s, j) => (i === j ? { ...s, deltaPp } : s)) })
    expect(parseSectors(scn(0, 0.25))).toBeNull() // 인하인데 양수
    expect(parseSectors(scn(1, 0.1))).toBeNull() // 동결인데 0이 아님
    expect(parseSectors(scn(2, -0.25))).toBeNull()
    expect(parseSectors(scn(2, 5.01))).toBeNull() // 폭이 5%p를 넘음
    expect(parseSectors(scn(2, 5))).not.toBeNull()
    expect(parseSectors(scn(2, '0.25'))).toBeNull()
    expect(parseSectors({ ...SECTORS, groups: [{ ...construction(), facts: [], calcs: [] }] })).toBeNull() // 남는 묶음이 없음
  })

  it('treats the base rate, notes and baseline as optional', () => {
    const s = parseSectors({ ...SECTORS, baseRate: { value: 3.25 }, assumption: 7, note: null, baseline: 'x' })
    expect(s).toMatchObject({ baseRate: null, assumption: '', note: '', baseline: null })
    expect(parseSectors({ ...SECTORS, baseRate: { value: 250, period: '2026-11-27' } })?.baseRate).toBeNull()
    expect(parseSectors({ ...SECTORS, baseline: { ...SECTORS.baseline, id: 'bank' } })?.baseline).toBeNull() // 묶음과 같은 id
  })

  it('drops facts without a value, period or origin and remembers their names', () => {
    const g = withGroup(construction({
      facts: [
        fact(),
        fact({ id: 'A', label: '값 없음', value: null, unit: null, period: null, source: null, change: null }),
        fact({ id: 'B', label: '기준 시점 형식 오류', period: '2026년 2분기' }),
        fact({ id: 'C', label: '출처 없음', stat: '', source: null }),
        fact({ id: 'D', label: '너무 큰 값', value: 1e18 }),
        fact({ id: 'E', label: '무한대', value: Infinity }),
        fact({ id: 'KR_INDLOAN_F', label: '같은 id 반복' }),
        fact({ id: 'bad id', label: '공백이 든 id' }),
        fact({ id: 'F', label: '종류 오류', kind: 'flow' }),
        'x',
      ],
    }))
    expect(g?.facts.map((f) => f.id)).toEqual(['KR_INDLOAN_F'])
    expect(g?.missingFacts).toEqual(['값 없음', '기준 시점 형식 오류', '출처 없음', '너무 큰 값', '무한대'])
  })

  it('keeps a fact that has only one of stat and source, and drops a change of the wrong kind', () => {
    const g = withGroup(construction({
      facts: [
        fact({ id: 'A', source: null }),
        fact({ id: 'B', stat: null }),
        fact({ id: 'C', change: { kind: 'pp', value: 1, from: '2025Q2' } }), // 수준 값인데 %p
        ratio({ id: 'D', change: { kind: 'pct', value: 1, from: '2025Q2' } }), // 비율 값인데 %
        ratio({ id: 'E', change: { kind: 'pp', value: 1, from: '작년' } }),
        ratio({ id: 'KR_LOAN_RATE_STOCK-KR_DEPOSIT_RATE_STOCK', label: '예대금리차(잔액 기준)', unit: '%p', formula: '총대출 금리 − 총수신 금리' }),
      ],
    }))
    expect(g?.facts.map((f) => [f.id, f.source, f.stat !== '', f.change?.kind ?? null])).toEqual([
      ['A', '', true, 'pct'], ['B', '한국은행 ECOS', false, 'pct'], ['C', '한국은행 ECOS', true, null], ['D', '한국은행 ECOS', true, null], ['E', '한국은행 ECOS', true, null],
      ['KR_LOAN_RATE_STOCK-KR_DEPOSIT_RATE_STOCK', '한국은행 ECOS', true, 'pp'],
    ])
    expect(g?.facts[5].formula).toBe('총대출 금리 − 총수신 금리')
  })

  it('drops calculations that cannot show their formula or inputs', () => {
    const g = withGroup(construction({
      headline: 'no.formula',
      calcs: [
        calc(),
        calc({ id: 'no.formula', label: '공식 없음', formula: '' }),
        calc({ id: 'no.result', label: '결과 없음', byScenario: null }),
        calc({ id: 'all.null', label: '세 값이 모두 없음', byScenario: { cut25: null, hold: null, hike25: null } }),
        calc({ id: 'no.input', label: '입력 없음', inputs: [] }),
        calc({ id: 'bad.input', label: '입력 값 없음', inputs: [{ id: 'X', label: '입력', value: null, unit: null, period: null, source: null }] }),
        calc({ id: 'bad.hold', label: '동결이 0이 아닌 변화분', byScenario: { cut25: -1, hold: 0.5, hike25: 1 } }),
        calc({ id: 'bad.mode', label: '종류 오류', mode: 'ratio' }),
        calc({ id: 'interestToSales.F', label: '같은 id 반복' }),
        calc({ id: 'partial', label: '일부만 있음', byScenario: { cut25: null, hold: 0, hike25: 0.5 } }),
        coverage(),
      ],
    }))
    expect(g?.calcs.map((c) => c.id)).toEqual(['interestToSales.F', 'partial', 'coverage.F'])
    expect(g?.calcs[1].byScenario).toEqual({ cut25: null, hold: 0, hike25: 0.5 })
    expect(g?.skippedCalcs).toEqual(['공식 없음', '결과 없음', '세 값이 모두 없음', '입력 없음', '입력 값 없음', '동결이 0이 아닌 변화분', '종류 오류'])
    expect(g?.headline).toBeNull() // 대표 계산이 빠졌으면 대표도 없다
  })

  it('서버가 계산하지 않은 사유를 주면(영업손실 업종) 그 계산을 싣지 않고 사유를 이름 옆에 적는다', () => {
    const why = '영업손실 업종(이자보상비율 0 이하)이라 계산하지 않습니다. 이 공식은 영업이익이 양수일 때만 뜻이 있습니다.'
    const g = withGroup(construction({ calcs: [calc(), coverage({ byScenario: null, skipped: why })] }))
    expect(g?.calcs.map((c) => c.id)).toEqual(['interestToSales.F'])
    expect(g?.skippedCalcs).toEqual([`건설업 이자보상비율(금리 변화 반영) (${why})`])
    // 사유가 문자열이 아니면 이름만 적는다
    expect(withGroup(construction({ calcs: [calc(), coverage({ byScenario: null, skipped: 7 })] }))?.skippedCalcs).toEqual(['건설업 이자보상비율(금리 변화 반영)'])
  })

  it('drops malformed and repeated groups one by one', () => {
    const s = parseSectors({ ...SECTORS, groups: ['x', { ...construction(), name: '' }, { ...construction(), id: 'a b' }, construction(), construction({ name: '두 번째' }), ...SECTORS.groups.slice(0, 1)] })
    expect(s?.groups.map((g) => [g.id, g.name])).toEqual([['construction', '건설·부동산 개발'], ['bank', '은행·보험 등 금융업']])
  })

  it('cuts overlong text and lists', () => {
    const g = withGroup(construction({ name: '가'.repeat(100), basis: '나'.repeat(1000), classes: Array.from({ length: 20 }, (_, i) => `분류 ${i}`).concat([7 as unknown as string]), facts: Array.from({ length: 100 }, (_, i) => fact({ id: `F${i}` })) }))
    expect(g?.name).toHaveLength(60)
    expect(g?.basis).toHaveLength(600)
    expect(g?.classes).toHaveLength(8)
    expect(g?.facts).toHaveLength(60)
  })

  it.runIf(snapshot !== null)('parses the sectors block of the bundled API snapshot', () => {
    const raw = snapshot as { groups: { id: string; facts: unknown[]; calcs: unknown[] }[]; baseline: { facts: unknown[]; calcs: unknown[] } }
    const s = parseSectors(snapshot)
    expect(s).not.toBeNull()
    expect(s?.groups.map((g) => g.id)).toEqual(raw.groups.map((g) => g.id))
    expect(s?.baseline).not.toBeNull()
    const parsed = [...(s?.groups ?? []), ...(s?.baseline ? [s.baseline] : [])]
    const kept = parsed.reduce((a, g) => a + g.facts.length + g.missingFacts.length, 0)
    expect(kept).toBe([...raw.groups, raw.baseline].reduce((a, g) => a + g.facts.length, 0)) // 버린 통계는 이름으로 남는다
    const keptCalcs = parsed.reduce((a, g) => a + g.calcs.length + g.skippedCalcs.length, 0)
    expect(keptCalcs).toBe([...raw.groups, raw.baseline].reduce((a, g) => a + g.calcs.length, 0))
    for (const g of parsed) {
      for (const f of g.facts) {
        expect(f.period).toMatch(/^\d{4}/)
        expect(f.stat || f.source).not.toBe('')
      }
      for (const c of g.calcs) {
        expect(c.formula).not.toBe('')
        expect(c.inputs.length).toBeGreaterThan(0)
        if (c.mode === 'delta') expect(c.byScenario.hold ?? 0).toBe(0)
      }
    }
  })
})

describe('sector calculations', () => {
  const s = parseSectors(SECTORS)!
  const [itos, cov] = s.groups[1].calcs
  const probs = { up: 39, hold: 61, down: 0 }

  it('maps scenarios to decision probabilities', () => {
    expect(SECTOR_SCENARIOS.map((id) => scenarioProb(id, { up: 39, hold: 60, down: 1 }))).toEqual([1, 60, 39])
  })

  it('weights scenario values by probability', () => {
    expect(weighted({ cut25: -100, hold: 0, hike25: 100 }, probs)).toBeCloseTo(39, 10)
    expect(weighted({ cut25: 417.7, hold: 394.8, hike25: 374.2 }, probs)).toBeCloseTo(0.61 * 394.8 + 0.39 * 374.2, 10)
    expect(weighted({ cut25: -100, hold: 0, hike25: 100 }, { up: 25, hold: 50, down: 25 })).toBe(0)
    expect(weighted({ cut25: null, hold: 0, hike25: 100 }, probs)).toBeCloseTo(39, 10) // 확률 0인 가정의 값은 없어도 된다
    expect(weighted({ cut25: -100, hold: 0, hike25: null }, probs)).toBeNull()
    expect(weighted({ cut25: -100, hold: 0, hike25: 100 }, { up: 0, hold: 0, down: 0 })).toBeNull()
    expect(weighted({ cut25: -100, hold: 0, hike25: 100 }, { up: NaN, hold: 61, down: 0 })).toBeNull()
    expect(weighted({ cut25: -100, hold: 0, hike25: 100 }, { up: -5, hold: 61, down: 0 })).toBeNull()
  })

  it('reads the value for a view', () => {
    expect(calcValue(itos, 'hike25', probs)).toBe(0.087)
    expect(calcValue(itos, 'cut25', null)).toBe(-0.087)
    expect(calcValue(cov, 'hold', null)).toBe(394.8)
    expect(calcValue(itos, 'expected', probs)).toBeCloseTo(0.39 * 0.087, 10)
    expect(calcValue(itos, 'expected', null)).toBeNull() // 확률이 없으면 가중하지 않는다
  })

  it('finds the headline and the matching baseline calculation', () => {
    expect(headlineCalc(s.groups[1])?.id).toBe('interestToSales.F')
    expect(headlineCalc(s.groups[0])).toBeNull()
    expect(calcFamily('interestToSales.F')).toBe('interestToSales')
    expect(calcFamily('loanInterest.KR_INDLOAN_F')).toBe('loanInterest')
    expect(calcFamily('plain')).toBe('plain')
    expect(calcFamily('.x')).toBe('.x')
    expect(baselineCalc(itos, s.baseline)?.id).toBe('interestToSales.ALL')
    expect(baselineCalc(cov, s.baseline)).toBeNull() // 비교 기준에 같은 공식이 없음
    expect(baselineCalc(itos, null)).toBeNull()
    expect(baselineCalc(s.baseline!.calcs[0], s.baseline)).toBeNull() // 자기 자신과는 견주지 않는다
    expect(baselineCalc({ ...itos, unit: '%' }, s.baseline)).toBeNull() // 단위가 다르면 견주지 않는다
    expect(baselineCalc({ ...itos, formula: '다른 공식' }, s.baseline)).toBeNull()
    // 업종 합계 금액은 집단 크기에 따라 달라지므로 같은 공식이 있어도 견주지 않는다
    const total = { ...itos, id: 'loanInterest.KR_INDLOAN_F', unit: '억원', formula: '대출금 잔액 × 금리 변화폭' }
    const withTotal = { ...s.baseline!, calcs: [{ ...total, id: 'loanInterest.KR_INDLOAN_ALL' }] }
    expect(baselineCalc(total, withTotal)).toBeNull()
    expect(baselineCalc({ ...total, unit: '만원' }, { ...withTotal, calcs: [{ ...withTotal.calcs[0], unit: '만원' }] })?.id).toBe('loanInterest.KR_INDLOAN_ALL')
  })

  it('picks the first view and the implied rate', () => {
    expect(defaultView(null)).toBe('hike25')
    expect(defaultView(probs)).toBe('hike25')
    expect(defaultView({ up: 10, hold: 60, down: 30 })).toBe('cut25')
    expect(defaultView({ up: 20, hold: 60, down: 20 })).toBe('hike25')
    expect(SECTOR_SCENARIOS.map((id) => impliedRate(s, id))).toEqual([3, 3.25, 3.5])
    expect(impliedRate({ ...s, baseRate: null }, 'hike25')).toBeNull()
  })
})
