import snapshot from '../../public/data/dashboard-KR.json'
import { EMPTY_REAL, parseReal, type LiveReal } from './liveReal'
import { parseSectors } from './liveSectors'
import { EMPTY_MORE, moreOf, parseRealMore } from './liveTargets'

/** 운영 GET /v1/dashboard/KR 응답의 real 묶음 */
const raw = (snapshot as unknown as { real: Record<string, unknown> }).real
const OLD = ['world', 'markets', 'household', 'stress', 'diagnosis'] as const
const NEW = ['sectors', 'targets', 'transmission', 'scenarios', 'learning'] as const
const KEYS: readonly (keyof LiveReal)[] = [...OLD, ...NEW]
const obj = (k: string) => raw[k] as Record<string, unknown>

describe('parseReal: real 묶음 전체', () => {
  it('운영 응답의 블록 10개를 모두 싣는다', () => {
    const r = parseReal(raw)
    expect(Object.keys(r).sort()).toEqual([...KEYS].sort())
    for (const k of KEYS) expect([k, r[k] !== null]).toEqual([k, true])
    // 새 블록은 각 모듈의 파서 결과 그대로다(따로 한 번 더 해석하지 않는다)
    expect(r.sectors).toEqual(parseSectors(raw.sectors))
    expect(moreOf(r)).toEqual(parseRealMore(raw))
    expect(r.sectors?.groups).toHaveLength(10)
    expect(r.targets?.targets.map((t) => t.id)).toEqual(['BOK', 'FED', 'USDKRW', 'KTB3Y', 'KOSPI'])
    expect(r.scenarios?.scenarios.map((s) => s.id)).toEqual(['BASE', 'HAWKISH', 'DOVISH', 'CRISIS'])
    expect(r.transmission?.lastChange.to).toBe(r.scenarios?.currentRate.value)
    expect(r.learning?.models.length).toBeGreaterThan(0)
  })

  it('묶음이 없거나 비어 있으면 열 개가 모두 null', () => {
    expect(Object.keys(EMPTY_REAL).sort()).toEqual([...KEYS].sort())
    for (const k of KEYS) expect(EMPTY_REAL[k]).toBeNull()
    expect(parseReal(null)).toBe(EMPTY_REAL)
    expect(parseReal('x')).toBe(EMPTY_REAL)
    expect(parseReal([])).toBe(EMPTY_REAL)
    expect(parseReal({})).toEqual(EMPTY_REAL)
    expect(moreOf(EMPTY_REAL)).toEqual(EMPTY_MORE)
    // 새 키가 아예 없는 예전 응답: 기존 다섯 블록은 그대로 쓰고 새 블록만 null
    const old = parseReal(Object.fromEntries(OLD.map((k) => [k, raw[k]])))
    for (const k of OLD) expect(old[k]).not.toBeNull()
    for (const k of NEW) expect(old[k]).toBeNull()
  })

  it('새 블록 하나가 잘못되면 그 블록만 null 이고 나머지는 그대로다', () => {
    for (const bad of NEW) {
      for (const value of ['broken', null, 7, [], {}]) {
        const r = parseReal({ ...raw, [bad]: value })
        expect([bad, r[bad]]).toEqual([bad, null])
        for (const k of KEYS) if (k !== bad) expect([bad, k, r[k] !== null]).toEqual([bad, k, true])
      }
    }
  })

  it('표시가 빠지거나 값이 어긋난 블록은 받지 않는다', () => {
    expect(parseReal({ ...raw, targets: { ...obj('targets'), isBaseline: false } }).targets).toBeNull() // 기준선 표시가 없다
    expect(parseReal({ ...raw, scenarios: { ...obj('scenarios'), currentRate: null } }).scenarios).toBeNull() // 경로의 출발점(실제 금리)이 없다
    expect(parseReal({ ...raw, sectors: { ...obj('sectors'), scenarios: [] } }).sectors).toBeNull() // 금리 가정이 없다
    expect(parseReal({ ...raw, transmission: { ...obj('transmission'), lastChange: { ...(obj('transmission').lastChange as object), bp: -25 } } }).transmission).toBeNull() // 인상인데 음수
    expect(parseReal({ ...raw, learning: { ...obj('learning'), cycles: 0 } }).learning).toBeNull() // 학습 주기가 돈 적이 없다
    expect(parseReal({ ...raw, sectors: { ...obj('sectors'), asOf: '어제' } }).sectors).toBeNull()
  })

  it('정해 둔 필드만 읽는다: 주소·키 같은 여분의 값은 결과에 실리지 않는다', () => {
    const secret = 'https://example.invalid/api?key=SECRET-TOKEN'
    const sectors = obj('sectors')
    const targets = obj('targets')
    const dirty = {
      ...raw,
      source_url: secret,
      sectors: { ...sectors, source_url: secret, baseRate: { ...(sectors.baseRate as object), source_url: secret } },
      targets: { ...targets, source_url: secret, targets: (targets.targets as object[]).map((t) => ({ ...t, source_url: secret })) },
      scenarios: { ...obj('scenarios'), currentRate: { ...(obj('scenarios').currentRate as object), source_url: secret } },
    }
    const r = parseReal(dirty)
    for (const k of KEYS) expect(r[k]).not.toBeNull()
    expect(JSON.stringify(r)).not.toContain('SECRET-TOKEN')
    expect(JSON.stringify(r)).not.toContain('source_url')
  })
})
