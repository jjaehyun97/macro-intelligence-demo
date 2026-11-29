import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import snapshot from '../../public/data/dashboard-KR.json'
import App from '../App'
import { buildDataset } from '../data/dataset'
import type { Lang } from '../data/i18n'
import { compareLoanScenarios } from '../lib/finance'
import { formatMoney } from '../lib/format'
import { applyLive, parseLive, setLive } from '../lib/liveData'
import { EMPTY_MORE, parseRealMore, withRealPaths, type RealMore } from '../lib/liveTargets'
import { Ask } from './Ask'
import { DEFAULT_SETTINGS, SettingsContext } from './Settings'
import { Simulator } from './Simulator'

const raw = snapshot as unknown as Record<string, unknown>
const MORE = parseRealMore(raw.real)

function load(more: RealMore, household = true): void {
  const live = parseLive(raw)!
  const real = { ...live.extras.real, ...more, ...(household ? {} : { household: null }) }
  setLive({ ...live, extras: { ...live.extras, real } })
}

const render = (el: ReactElement, lang: Lang = 'ko') => renderToString(<SettingsContext.Provider value={{ ...DEFAULT_SETTINGS, lang }}>{el}</SettingsContext.Provider>)

afterEach(() => setLive(null))

describe('시뮬레이션 탭', () => {
  it('새 블록이 없으면 입력 예시값과 기존 경로로 계산한다', () => {
    load(EMPTY_MORE)
    const h = render(<Simulator />)
    expect(h).not.toContain('data-testid="sim-real-basis"')
    expect(h).toContain('value="4.2"')
    expect(h).toContain('step="0.05"')
  })

  it('금리 칸은 실제 대출 금리 통계에서, 금리 경로는 정의된 가정에서 시작한다', () => {
    load(MORE)
    const h = render(<Simulator />)
    expect(h).toContain('data-testid="sim-real-basis"')
    expect(h).toContain('현재 기준금리 3.25% (2026-11-27 · 한국은행 ECOS)')
    expect(h).toContain('주택담보대출 금리(신규) 4.98% (2026-10 · 한국은행 ECOS)')
    expect(h).toContain('추가 인상 31%: 1개월 뒤 +25bp, 4개월 뒤 +25bp (정의된 가정, 모형 예측 아님)')
    expect(h.match(/value="4\.98"/g)).toHaveLength(4) // 변동·고정 칸의 슬라이더와 숫자 입력
    expect(h).toContain('step="0.01"')
    expect(h).not.toContain('value="4.2"')
    expect(h).toContain('동결 지속')
    expect(h).not.toContain('동결 장기화') // 예시 시나리오 이름
    expect(h).toContain('단순 산술 계산기') // 사용자 입력 계산이라는 설명은 그대로
    expect(h).toContain('입력 예시값입니다')
    // 화면의 기대 이자는 가정 경로와 4.98%로 계산한 값이다
    const ds = applyLive(buildDataset('KR', 'US', 'ko'), parseLive(raw))
    const expected = compareLoanScenarios(
      { principal: ds.loan.principal, totalMonths: ds.loan.years * 12, variableRatePct: 4.98, fixedRatePct: 4.98, deposit: ds.loan.deposit },
      withRealPaths(ds.scenarios, MORE.scenarios!),
    )
    expect(h).toContain(formatMoney(expected.expectedVariableInterest, 'KRW', 'ko'))
    expect(h).toContain(formatMoney(expected.fixed.totalInterest, 'KRW', 'ko'))
  })

  it('대출 금리 통계가 없으면 금리 칸은 입력 예시값이라고 밝힌다', () => {
    load({ ...MORE, transmission: null }, false)
    const h = render(<Simulator />)
    expect(h).toContain('data-testid="sim-real-basis"')
    expect(h).toContain('대출 금리 통계를 받지 못해 금리 칸은 입력 예시값으로 시작합니다')
    expect(h).toContain('value="4.2"')
    expect(h).not.toContain('value="4.98"')
  })

  it('가계 지표가 없어도 전파 경로의 같은 통계를 쓴다', () => {
    load(MORE, false)
    expect(render(<Simulator />).match(/value="4\.98"/g)).toHaveLength(4)
  })

  it('한국이 아닌 나라와 영어 화면', () => {
    load(MORE)
    expect(renderToString(<App initialTab="simulator" initialSettings={{ country: 'US' }} />)).not.toContain('data-testid="sim-real-basis"')
    const en = render(<Simulator />, 'en')
    expect(en).toContain('Starting points (actual values and assumptions)')
    expect(en).toContain('not forecasts')
    expect(en).toContain('Hawkish 31%')
  })
})

describe('질의응답 탭', () => {
  it('새 블록이 있어도 없어도 첫 화면을 그린다', () => {
    load(EMPTY_MORE)
    expect(render(<Ask />)).toContain('class="composer"')
    load(MORE)
    const h = render(<Ask />)
    expect(h).toContain('class="composer"')
    expect(h).toContain('미국 연준은 금리를 더 올릴까?')
  })
})
