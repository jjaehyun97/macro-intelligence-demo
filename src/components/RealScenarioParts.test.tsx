import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import snapshot from '../../public/data/dashboard-KR.json'
import App from '../App'
import type { Lang } from '../data/i18n'
import { parseLive, setLive } from '../lib/liveData'
import { EMPTY_MORE, parseRealMore, type RealMore } from '../lib/liveTargets'
import { defaultChainView, RealScenarios, spanText, TransmissionCard } from './RealScenarioParts'
import { Scenarios } from './Scenarios'
import { DEFAULT_SETTINGS, SettingsContext } from './Settings'

const raw = snapshot as unknown as Record<string, unknown>
const MORE = parseRealMore(raw.real)
const SCN = MORE.scenarios!
const TR = MORE.transmission!

function load(more: RealMore): void {
  const live = parseLive(raw)!
  setLive({ ...live, extras: { ...live.extras, real: { ...live.extras.real, ...more } } })
}

const render = (el: ReactElement, lang: Lang = 'ko') => renderToString(<SettingsContext.Provider value={{ ...DEFAULT_SETTINGS, lang }}>{el}</SettingsContext.Provider>)

afterEach(() => setLive(null))

describe('시나리오 탭', () => {
  it('새 블록이 없으면 예시 화면을 그대로 그린다', () => {
    load(EMPTY_MORE)
    const h = render(<Scenarios />)
    expect(h).not.toContain('data-testid="real-scenarios"')
    expect(h).toContain('유가 → 국내 물가') // 예시 전파 경로
    expect(h).toContain('변동금리 대출 이자') // 예시 자산 영향
  })

  it('가정 경로·실제 전파 경로·과거 자산 움직임으로 바꾸고 예시는 내린다', () => {
    load(MORE)
    const h = render(<Scenarios />)
    expect(h).toContain('data-testid="real-scenarios"')
    expect(h.match(/data-testid="real-scenario"/g)).toHaveLength(4)
    expect(h).toContain('실제 현재 금리 3.25%(2026-11-27 · 한국은행 ECOS)에서 출발')
    expect(h).toContain('1개월 뒤 +25bp, 4개월 뒤 +25bp (정의된 가정, 모형 예측 아님)')
    expect(h).toContain('가정 경로의 12개월 뒤 기준금리 3.75%')
    expect(h).toContain('49%') // 시나리오 확률은 모형 값 그대로
    expect(h).toContain('data-testid="real-paths"')
    expect(h).toContain('data-testid="real-transmission"')
    expect(h).toContain('data-testid="real-impacts"')
    expect(h.match(/data-testid="impact-row"/g)).toHaveLength(4)
    expect(h).toContain('-2.05%')
    expect(h).toContain('12회 중 상승 33%')
    expect(h).toContain('견줄 과거 사례 없음') // 위기 시나리오
    expect(h).not.toContain('유가 → 국내 물가')
    expect(h).not.toContain('변동금리 대출 이자')
    expect(h).not.toContain('동결 장기화') // 예시 시나리오 이름
  })

  it('기준금리 변경 이력이 없으면 예시 경로 대신 이유를 적는다', () => {
    load({ ...MORE, transmission: null })
    const h = render(<Scenarios />)
    expect(h).toContain('data-testid="real-transmission-missing"')
    expect(h).not.toContain('data-testid="real-transmission"')
    expect(h).not.toContain('유가 → 국내 물가')
  })

  it('한국이 아닌 나라를 보면 예시 화면을 쓴다', () => {
    load(MORE)
    expect(renderToString(<App initialTab="scenarios" initialSettings={{ country: 'US' }} />)).not.toContain('data-testid="real-scenarios"')
    expect(renderToString(<App initialTab="scenarios" />)).toContain('data-testid="real-scenarios"')
  })

  it('영어 화면: 가정임을 밝히고 시나리오 영문 이름을 쓴다', () => {
    const h = render(<RealScenarios real={SCN} transmission={null} />, 'en')
    expect(h).toContain('Rate paths are assumptions defined by each scenario')
    expect(h).toContain('Hawkish')
    expect(h).toContain('no comparable cases')
  })

  it('자산 사례가 하나도 없으면 표를 그리지 않는다', () => {
    const h = render(<RealScenarios real={{ ...SCN, assetImpacts: [], impactDays: null }} transmission={TR} />)
    expect(h).not.toContain('data-testid="real-impacts"')
    expect(h).toContain('data-testid="real-paths"')
  })
})

describe('TransmissionCard', () => {
  it('값이 더 많이 모인 구간을 먼저 보여 준다', () => {
    expect(defaultChainView(TR)).toBe('cycle') // 마지막 변경 직후라 4/12, 사이클 시작 뒤는 11/12
    expect(defaultChainView({ ...TR, sinceCycleStart: null })).toBe('last')
    expect(defaultChainView({ ...TR, sinceCycleStart: { ...TR.sinceCycleStart!, ok: 4 } })).toBe('last')
  })

  it('사이클 시작 뒤: 단계 순서대로 실제 변화와 기준 시점을 적는다', () => {
    const h = render(<TransmissionCard transmission={TR} />)
    expect(h.match(/data-testid="chain-row"/g)).toHaveLength(12)
    expect(h).toContain('2026-11-26 인상 +25bp (3.00% → 3.25%)')
    expect(h).toContain('2026-07-16부터 3회, 누적 +75bp (2.50% → 3.25%)')
    expect(h).toContain('+62bp') // 주택담보대출 금리
    expect(h).toContain('-49.5bp') // 국고채 10년
    expect(h).toContain('-3.5포인트') // 소비자심리지수
    expect(h).toContain('변경 전 4.36% · 2026-06 → 변경 뒤 4.98% · 2026-10')
    expect(h).toContain('변경 전 2026-06 → 변경 뒤 2026-11') // 지수는 원단위를 받지 않아 시점만 적는다
    expect(h).toContain('지표 12개 가운데 11개에 변경 뒤 값이 있습니다')
    expect(h).toContain('변경 뒤 발표값 없음') // 가계신용(분기)
    expect(h).toContain('2026-10-22 동결')
    expect(h.indexOf('시장금리')).toBeLessThan(h.indexOf('대출금리'))
    expect(h.indexOf('대출금리')).toBeLessThan(h.indexOf('주택가격'))
  })

  it('마지막 변경 뒤: 아직 발표되지 않은 통계는 변화를 지어내지 않는다', () => {
    const h = render(<TransmissionCard transmission={TR} initialView="last" />)
    expect(h).toContain('지표 12개 가운데 4개에 변경 뒤 값이 있습니다')
    expect(h.match(/변경 뒤 발표값 없음/g)).toHaveLength(8)
    expect(h).toContain('+10.2bp')
    expect(h).not.toContain('+62bp')
  })

  it('spanText: 값이 없는 쪽은 없다고 적는다', () => {
    const mortgage = TR.sinceLastChange.stages[2].indicators[1]
    expect(spanText(mortgage, 'ko')).toBe('변경 전 4.98% · 2026-10 → 변경 뒤 발표값 없음')
    expect(spanText({ ...mortgage, before: null, status: 'no_before' }, 'ko')).toBe('변경 전 값 없음 → 변경 뒤 발표값 없음')
    expect(spanText(TR.sinceCycleStart!.stages[0].indicators[0], 'en')).toBe('before 2.5% · 2026-07-15 → after 3.25% · 2026-11-27')
  })

  it('사이클 정보가 없으면 구간 선택을 숨기고 마지막 변경만 보여 준다', () => {
    const h = render(<TransmissionCard transmission={{ ...TR, cycle: null, sinceCycleStart: null, decisions: [] }} />)
    expect(h).not.toContain('사이클 시작 뒤')
    expect(h).not.toContain('사이클 안의 결정')
    expect(h).toContain('data-testid="chain-last-change"')
  })
})
