import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import App from '../App'
import { parseLive, setLive } from '../lib/liveData'
import { parseSectors, type RealSectors } from '../lib/liveSectors'
import { RealOccupations, scenarioName, unitText } from './RealOccupations'
import { DEFAULT_SETTINGS, SettingsContext } from './Settings'

type Glob = (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, unknown>
const found = Object.values((import.meta as unknown as { glob: Glob }).glob('../../public/data/dashboard-KR.json', { eager: true, import: 'default' }))
const raw = found[0] as Record<string, unknown>
const snapshot = ((raw.real as { sectors?: unknown } | undefined)?.sectors ?? null) as unknown

const AT = { period: '2026Q2', source: '한국은행 ECOS' }
const input = { id: 'KR_FIN_BORROWSALES_F', label: '건설업 차입금대매출액', value: 34.74, unit: '%', ...AT }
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
    {
      id: 'bank', name: '은행·보험 등 금융업', classes: ['K 금융 및 보험업'], basis: '금융 및 보험업 전체 값이다.', headline: null, calcs: [],
      facts: [
        { id: 'KR_EMP_K', label: '금융·보험업 취업자 수', stat: '경제활동인구조사(국가데이터처)', kind: 'level', value: 840, unit: '천명', period: '2026-10', source: '한국은행 ECOS', change: { kind: 'pct', value: 2.94, from: '2025-10' }, formula: null },
        { id: 'KR_LOAN_RATE_STOCK-KR_DEPOSIT_RATE_STOCK', label: '예대금리차(잔액 기준)', stat: '예금은행 가중평균금리(한국은행)', kind: 'ratio', value: 2.2, unit: '%p', period: '2026-10', source: '한국은행 ECOS', change: { kind: 'pp', value: 0.02, from: '2025-10' }, formula: '총대출 금리(잔액 기준) − 총수신 금리(잔액 기준), 같은 달끼리' },
        { id: 'KR_NO_VALUE', label: '아직 발표되지 않은 통계', stat: '통계', kind: 'level', value: null, unit: null, period: null, source: null, change: null, formula: null },
      ],
    },
    {
      id: 'construction', name: '건설·부동산 개발', classes: ['F 건설업', 'L 부동산업'], basis: '건설사는 F(건설업)로 분류된다.', headline: 'interestToSales.F',
      facts: [
        { id: 'KR_INDLOAN_F', label: '건설업 대출금 잔액', stat: '예금취급기관 산업별대출금(한국은행)', kind: 'level', value: 100.4, unit: '조원', ...AT, change: { kind: 'pct', value: -3.43, from: '2025Q2' }, formula: null },
        { id: 'KR_FIN_BORROWSALES_F', label: '건설업 차입금대매출액', stat: '기업경영분석 분기(한국은행, 외부감사 대상 법인기업)', kind: 'ratio', value: 34.74, unit: '%', ...AT, change: { kind: 'pp', value: -5.37, from: '2025Q2' }, formula: null },
        ...[1, 2, 3, 4].map((i) => ({ id: `KR_EXTRA_${i}`, label: `추가 통계 ${i}`, stat: '통계', kind: 'level', value: i, unit: '호', ...AT, change: null, formula: null })),
      ],
      calcs: [
        { id: 'loanInterest.KR_INDLOAN_F', label: '건설업 대출금 연 이자비용 변화', unit: '억원', mode: 'delta', formula: '대출금 잔액 × 금리 변화폭', inputs: [{ id: 'KR_INDLOAN_F', label: '건설업 대출금 잔액', value: 100.4, unit: '조원', ...AT }], byScenario: { cut25: -2510, hold: 0, hike25: 2510 } },
        { id: 'interestToSales.F', label: '건설업 매출액 대비 이자비용 변화', unit: '%p', mode: 'delta', formula: '차입금대매출액 × 금리 변화폭', inputs: [input], byScenario: { cut25: -0.087, hold: 0, hike25: 0.087 } },
        { id: 'coverage.F', label: '건설업 이자보상비율(금리 변화 반영)', unit: '%', mode: 'level', formula: '이자보상비율 × 금융비용대매출액 ÷ (금융비용대매출액 + 차입금대매출액 × 금리 변화폭)', inputs: [input], byScenario: { cut25: 417.7, hold: 394.8, hike25: 374.2 } },
        { id: 'extra.F', label: '네 번째 계산', unit: '만원', mode: 'delta', formula: '가 × 나', inputs: [input], byScenario: { cut25: -24.6, hold: 0, hike25: 24.6 } },
        { id: 'broken.F', label: '입력이 없는 계산', unit: '%p', mode: 'delta', formula: '가 × 나', inputs: [], byScenario: null },
      ],
    },
  ],
  baseline: {
    id: 'all', name: '전산업·전체 가구(비교 기준)', classes: ['전산업', '전체 가구'], basis: '직업군별 값을 견줄 기준이다.', headline: 'interestToSales.ALL',
    facts: [{ id: 'KR_INDLOAN_ALL', label: '전산업 대출금 잔액', stat: '예금취급기관 산업별대출금(한국은행)', kind: 'level', value: 2065.3, unit: '조원', ...AT, change: { kind: 'pct', value: 4.68, from: '2025Q2' }, formula: null }],
    calcs: [
      { id: 'interestToSales.ALL', label: '전산업 매출액 대비 이자비용 변화', unit: '%p', mode: 'delta', formula: '차입금대매출액 × 금리 변화폭', inputs: [{ ...input, id: 'KR_FIN_BORROWSALES_ALL', label: '전산업 차입금대매출액', value: 26.42 }], byScenario: { cut25: -0.066, hold: 0, hike25: 0.066 } },
      { id: 'loanInterest.KR_INDLOAN_ALL', label: '전산업 대출금 연 이자비용 변화', unit: '억원', mode: 'delta', formula: '대출금 잔액 × 금리 변화폭', inputs: [{ id: 'KR_INDLOAN_ALL', label: '전산업 대출금 잔액', value: 2065.3, unit: '조원', ...AT }], byScenario: { cut25: -51633, hold: 0, hike25: 51633 } },
    ],
  },
}
const sectors = parseSectors(SECTORS) as RealSectors
const PROBS = { up: 39, hold: 61, down: 0 }

/** 붙어 있는 글 조각 사이에 React 가 넣는 주석을 지운다 */
const render = (el: ReactElement, lang: 'ko' | 'en' = 'ko'): string =>
  renderToString(<SettingsContext.Provider value={{ ...DEFAULT_SETTINGS, lang }}>{el}</SettingsContext.Provider>).replace(/<!-- -->/g, '')
const count = (h: string, testid: string): number => (h.match(new RegExp(`data-testid="${testid}"`, 'g')) ?? []).length
/** 직업군별 대표 계산 목록에서 그 직업군의 줄 */
const row = (h: string, group: string): string => h.match(new RegExp(`<li data-testid="sector-row" data-group="${group}"[^>]*>.*?</li>`))?.[0] ?? ''

afterEach(() => setLive(null))

describe('unit formatting', () => {
  it('writes statistics in readable Korean units without changing the value', () => {
    expect(unitText(100.4, '조원', 'ko')).toBe('100.4조원')
    expect(unitText(2065.3, '조원', 'ko')).toBe('2,065.3조원')
    expect(unitText(1895, '천명', 'ko')).toBe('189.5만 명')
    expect(unitText(65941, '호', 'ko')).toBe('65,941호')
    expect(unitText(121050000, '천달러', 'ko')).toBe('1,210.5억 달러')
    expect(unitText(5000, '천달러', 'ko')).toBe('5,000천 달러')
    expect(unitText(9835.1, '만원', 'ko')).toBe('9,835.1만원')
    expect(unitText(1342.7, '원', 'ko')).toBe('1,342.7원')
    expect(unitText(90235105872258, '원', 'ko')).toBe('90.2조원')
    expect(unitText(350000000000, '원', 'ko')).toBe('3,500억원')
    expect(unitText(82.24, '달러/배럴', 'ko')).toBe('82.24달러/배럴')
    expect(unitText(394.75, '%', 'ko')).toBe('394.75%')
    expect(unitText(2.2, '%p', 'ko')).toBe('2.2%p')
    expect(unitText(141.36, '지수', 'ko')).toBe('141.36')
    expect(unitText(3, '건', 'ko')).toBe('3 건')
    expect(unitText(3, '', 'ko')).toBe('3')
  })

  it('signs changes and never shows a signed zero', () => {
    expect(unitText(2510, '억원', 'ko', true)).toBe('+2,510억원')
    expect(unitText(-2510, '억원', 'ko', true)).toBe('-2,510억원')
    expect(unitText(0.087, '%p', 'ko', true)).toBe('+0.087%p')
    expect(unitText(0.03393, '%p', 'ko', true)).toBe('+0.034%p')
    expect(unitText(978.9, '억원', 'ko', true)).toBe('+979억원')
    expect(unitText(0, '%p', 'ko', true)).toBe('0%p')
    expect(unitText(0.0001, '%p', 'ko', true)).toBe('0%p')
    expect(unitText(-0.0001, '%p', 'ko', true)).toBe('0%p')
    expect(unitText(-0.04, '만원', 'ko', true)).toBe('0만원')
    expect(unitText(417.7, '%', 'ko')).toBe('417.7%')
  })

  it('converts to English units', () => {
    expect(unitText(100.4, '조원', 'en')).toBe('KRW 100.4tn')
    expect(unitText(2510, '억원', 'en', true)).toBe('KRW +251bn')
    expect(unitText(-24.6, '만원', 'en', true)).toBe('KRW -0.246m')
    expect(unitText(1895, '천명', 'en')).toBe('1,895k people')
    expect(unitText(65941, '호', 'en')).toBe('65,941 units')
    expect(unitText(121050000, '천달러', 'en')).toBe('USD 121.1bn')
    expect(unitText(82.24, '달러/배럴', 'en')).toBe('USD 82.24/bbl')
    expect(unitText(350000000000, '원', 'en')).toBe('KRW 350bn')
    expect(unitText(-0.087, '%p', 'en', true)).toBe('-0.087pp')
  })

  it('names the three assumptions from their step', () => {
    expect(sectors.scenarios.map((s) => scenarioName(s, 'ko'))).toEqual(['인하 0.25%p', '동결', '인상 0.25%p'])
    expect(sectors.scenarios.map((s) => scenarioName(s, 'en'))).toEqual(['Cut 0.25pp', 'Hold', 'Hike 0.25pp'])
  })
})

describe('RealOccupations', () => {
  it('shows the rate assumptions with live probabilities and starts on the likelier move', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} meetingDate="2027-01-14" />)
    expect(h).toContain('data-testid="real-occupations"')
    expect(h).toContain('기준 2026-11-29')
    expect(count(h, 'sector-scenario')).toBe(3)
    expect(h).toContain('3.25%</span><span class="tiny muted num">2026-11-27 · 한국은행 ECOS')
    for (const text of ['>3.00%<', '>3.50%<', '다음 회의 모형 확률 0%', '다음 회의 모형 확률 61%', '다음 회의 모형 확률 39%']) expect(h).toContain(text)
    for (const label of ['인하 0%', '동결 61%', '인상 39%', '확률 가중']) expect(h).toContain(`${label}</button>`)
    expect(h).toContain('aria-pressed="true">인상 39%</button>') // 인상 39% > 인하 0%
    expect(h).toContain('기준금리 0.25%p 인상: 기준금리 3.25% → 3.50%. 다음 금통위(2027-01-14)에서 이 방향으로 결정될 모형 확률은 39%입니다.')
    expect(h).toContain('기준금리 변화폭만큼 대출·예금 금리가 바뀐다고 가정한 계산입니다.') // 서버가 준 가정 문장
    expect(h).toContain('변경 폭이 0.25%p라는 것은 이 계산의 가정이지 모형의 예측이 아닙니다.')
  })

  it('lists each group with its headline calculation and the benchmark by the same formula', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} />)
    expect(count(h, 'sector-row')).toBe(2)
    const c = row(h, 'construction')
    expect(c).toContain('건설업 매출액 대비 이자비용 변화')
    expect(c).toContain('차입금대매출액 × 금리 변화폭')
    expect(c).toContain('+0.087%p')
    expect(c).toContain('+0.066%p')
    expect(c).toContain('전산업 매출액 대비 이자비용 변화')
    expect(row(h, 'bank')).toContain('대표 계산 없음')
    expect(h).toContain('유리·불리 판정이 아니며')
  })

  it('follows the selected assumption', () => {
    const cut = render(<RealOccupations sectors={sectors} probs={{ up: 10, hold: 60, down: 30 }} />)
    expect(cut).toContain('aria-pressed="true">인하 30%</button>') // 인하 확률이 더 높으면 인하부터
    expect(row(cut, 'construction')).toContain('-0.087%p')
    const hold = render(<RealOccupations sectors={sectors} probs={PROBS} initialView="hold" />)
    expect(row(hold, 'construction')).toContain('>0%p<')
    expect(hold).toContain('동결: 기준금리 3.25% 유지.')
    const expected = render(<RealOccupations sectors={sectors} probs={PROBS} initialView="expected" />)
    expect(expected).toContain('aria-pressed="true">확률 가중</button>')
    expect(row(expected, 'construction')).toContain('+0.034%p') // 0.39 × 0.087
    expect(row(expected, 'construction')).toContain('+0.026%p') // 0.39 × 0.066
    expect(expected).toContain('모형 확률(인하 0% · 동결 61% · 인상 39%)로 가중 평균했습니다')
    expect(expected).toContain('다음 금통위(일정 미정)')
  })

  it('shows no probabilities and no weighting without a model forecast', () => {
    const h = render(<RealOccupations sectors={sectors} probs={null} initialView="expected" />)
    expect(h).not.toContain('모형 확률')
    expect(h).not.toContain('확률 가중')
    expect(h).toContain('aria-pressed="true">인상 0.25%p</button>')
    expect(row(h, 'construction')).toContain('+0.087%p')
  })

  it('shows every calculation with its formula, inputs and all assumptions', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} />)
    expect(count(h, 'sector-group')).toBe(3) // 직업군 2개 + 비교 기준
    expect(count(h, 'sector-calc')).toBe(6) // 건설 4개 + 비교 기준 2개
    const card = h.slice(h.indexOf('data-group="construction"', h.indexOf('data-testid="sector-group"')))
    expect(card.indexOf('data-calc="interestToSales.F"')).toBeLessThan(card.indexOf('data-calc="loanInterest.KR_INDLOAN_F"')) // 대표 계산이 먼저
    expect(card).toContain('대표 계산</span>')
    expect(card).toContain('공식: 차입금대매출액 × 금리 변화폭')
    expect(card).toContain('입력: 건설업 차입금대매출액 34.74% (2026Q2 · 한국은행 ECOS)')
    for (const value of ['-0.087%p', '+0.087%p', '+0.034%p', '-2,510억원', '+2,510억원', '+979억원', '417.7%', '394.8%', '374.2%', '386.77%']) expect(card).toContain(`>${value}<`)
    expect(card).toContain('비교 기준 · 전산업 매출액 대비 이자비용 변화: 인하 0.25%p -0.066%p · 동결 0%p · 인상 0.25%p +0.066%p')
    expect(count(card.slice(0, card.indexOf('data-group="all"')), 'sector-calc-baseline')).toBe(1) // 크기를 맞춘 값에만. 합계 금액(억원)은 견주지 않는다
    expect(card.slice(0, card.indexOf('data-group="all"'))).not.toContain('전산업 대출금 연 이자비용 변화')
    expect(card).toContain('나머지 계산 1개 보기')
    expect(card).toContain('싣지 않은 계산: 입력이 없는 계산')
    expect(h).toContain('data-testid="sector-no-calc"') // 금융업은 계산이 없다
  })

  it('shows every statistic with its period, source and change', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} />)
    expect(count(h, 'sector-fact')).toBe(9) // 금융 2 + 건설 6 + 비교 기준 1
    expect(h).toContain('건설업 대출금 잔액</span><strong class="num">100.4조원</strong>')
    expect(h).toContain('2026Q2 · 한국은행 ECOS · 예금취급기관 산업별대출금(한국은행)')
    expect(h).toContain('2025Q2 대비 <span class="move-down">-3.43%</span>')
    expect(h).toContain('2025Q2 대비 <span class="move-down">-5.37%p</span>')
    expect(h).toContain('금융·보험업 취업자 수</span><strong class="num">84만 명</strong>')
    expect(h).toContain('계산식: 총대출 금리(잔액 기준) − 총수신 금리(잔액 기준), 같은 달끼리')
    expect(h).toContain('나머지 통계 2개 보기')
    expect(h).toContain('싣지 않은 통계: 아직 발표되지 않은 통계')
    expect(h).toContain('통계 분류와의 대응: 건설사는 F(건설업)로 분류된다.')
    expect(h).toContain('직업군 2개와 비교 기준의 발표 통계 9개, 계산 6개를 실었습니다.')
    expect(h).toContain('수집처: 한국은행 ECOS.')
  })

  it('carries no hand-written scores or advice from the sample screen', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} />)
    for (const text of ['확률 가중 기대', '매우 불리', '직업군별 대응 방법', '유리해지는 직업군', 'score-bar', '확인할 지표']) expect(h).not.toContain(text)
  })

  it('renders without a base rate, a benchmark or notes', () => {
    const bare = parseSectors({ ...SECTORS, baseRate: null, baseline: null, assumption: '', note: '' }) as RealSectors
    const h = render(<RealOccupations sectors={bare} probs={PROBS} />)
    expect(h).toContain('값을 받지 못했습니다')
    expect(h).toContain('>+0.25%p<') // 금리 수준 대신 변화폭
    expect(h).toContain('기준금리 0.25%p 인상: 기준금리 변화 +0.25%p.')
    expect(count(h, 'sector-group')).toBe(2)
    expect(h).not.toContain('data-testid="sector-calc-baseline"')
    expect(h).toContain('잔액 전체에 바로 적용된다고 가정한 단순 계산입니다. 전망이 아닙니다.')
    expect(h).toContain('직업군 2개의 발표 통계 8개, 계산 4개를 실었습니다.')
  })

  it('escapes text from the server', () => {
    const evil = parseSectors({ ...SECTORS, groups: [{ ...SECTORS.groups[1], name: '<img src=x onerror=alert(1)>', basis: '<script>alert(1)</script>' }] }) as RealSectors
    const h = render(<RealOccupations sectors={evil} probs={null} />)
    expect(h).not.toContain('<img')
    expect(h).not.toContain('<script>')
    expect(h).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('writes the chrome in English for other languages', () => {
    const h = render(<RealOccupations sectors={sectors} probs={PROBS} meetingDate="2027-01-14" />, 'en')
    for (const text of ['Rate exposure by occupation and industry', 'Hike 39%', 'Probability-weighted', 'Model probability at next meeting 61%', 'Formula: ', 'KRW +251bn', 'vs 2025Q2 ', 'Not a forecast.', 'Hike 0.25pp: policy rate 3.25% → 3.50%.']) {
      expect(h).toContain(text)
    }
    expect(h).not.toContain('기준금리 변화 가정')
  })

  it.runIf(snapshot !== null)('renders every group of the bundled API snapshot', () => {
    const s = parseSectors(snapshot) as RealSectors
    const h = render(<RealOccupations sectors={s} probs={PROBS} />)
    const all = [...s.groups, ...(s.baseline ? [s.baseline] : [])]
    expect(count(h, 'sector-row')).toBe(s.groups.length)
    expect(count(h, 'sector-group')).toBe(all.length)
    expect(count(h, 'sector-fact')).toBe(all.reduce((a, g) => a + g.facts.length, 0))
    expect(count(h, 'sector-calc')).toBe(all.reduce((a, g) => a + g.calcs.length, 0))
    expect(h).not.toContain('NaN')
    expect(h).not.toContain('undefined')
    expect(h).not.toContain('Infinity')
  })
})

describe('Occupations tab', () => {
  /** real 묶음에 파싱한 sectors 를 실어 둔다(parseReal 이 sectors 를 채우기 전에도, 채운 뒤에도 같은 모양) */
  function html(sec: RealSectors | null, country?: 'US'): string {
    const live = parseLive(raw)
    if (!live) throw new Error('snapshot is not a live payload')
    const real = { ...live.extras.real, sectors: sec }
    setLive({ ...live, extras: { ...live.extras, real } })
    return renderToString(<App initialTab="occupations" initialSettings={country ? { country } : undefined} />).replace(/<!-- -->/g, '')
  }

  it('draws the statistics screen when the sectors block is present', () => {
    const h = html(sectors)
    expect(h).toContain('data-testid="real-occupations"')
    expect(h).toContain('직업군·산업별 금리 노출 (발표 통계)')
    expect(h).not.toContain('확률 가중 기대') // 예시 화면은 내린다
    expect(h).not.toContain('직업군별 대응 방법')
    const live = parseLive(raw)!
    const p = live.target.horizons['1M']
    expect(h).toContain(`다음 회의 모형 확률 ${p.up}%`) // 확률은 실시간 예측에서 온다
    expect(h).toContain(`동결 ${p.hold}%</button>`)
  })

  it('keeps the sample screen when the block is missing or another country is selected', () => {
    const none = html(null)
    expect(none).not.toContain('data-testid="real-occupations"')
    expect(none).toContain('확률 가중 기대')
    expect(none).toContain('직업군별 대응 방법')
    expect(html(sectors, 'US')).not.toContain('data-testid="real-occupations"')
    setLive(null)
    const off = renderToString(<App initialTab="occupations" />)
    expect(off).not.toContain('data-testid="real-occupations"')
    expect(off).toContain('매매 권유가 아닙니다')
  })
})
