import { renderToString } from 'react-dom/server'
import App, { TABS } from './App'

describe('App (SSR smoke test)', () => {
  it.each(TABS.map((t) => t.id))('renders the %s tab without throwing', (tab) => {
    const html = renderToString(<App initialTab={tab} />)
    expect(html).toContain('Macro Intelligence')
    expect(html).toContain('예시(Mock) 데이터')
  })

  it('shows the BOK 3M forecast on the dashboard by default', () => {
    const html = renderToString(<App initialTab="dashboard" />)
    expect(html).toContain('한국은행 기준금리')
    expect(html).toContain(' 55%')
  })

  it('renders the policy advisory tab with causes, AI speech disclaimer and prescriptions', () => {
    const html = renderToString(<App initialTab="advisory" />)
    expect(html).toContain('원인 분석')
    expect(html).toContain('AI가 쓴 가상 연설')
    expect(html).toContain('실제 한국은행 총재나 연준 의장의 발언이 아닙니다')
    expect(html).toContain('해결 방안')
  })

  it('renders the occupations tab with current/future impact and advice', () => {
    const html = renderToString(<App initialTab="occupations" />)
    expect(html).toContain('직업군별 금리 영향')
    expect(html).toContain('내수 자영업')
    expect(html).toContain('확률 가중 기대')
    expect(html).toContain('매매 권유가 아닙니다')
  })

  it('renders the household tab with patterns, stress test and disclaimer', () => {
    const html = renderToString(<App initialTab="household" />)
    expect(html).toContain('가계·개인 행동 진단')
    expect(html).toContain('영끌')
    expect(html).toContain('지양할 행동')
    expect(html).toContain('DSR')
    expect(html).toContain('매수·매도 권유가 아닙니다')
  })

  it('renders government policy review on the advisory tab and infra modes on the architecture tab', () => {
    expect(renderToString(<App initialTab="advisory" />)).toContain('정부 정책 점검')
    const arch = renderToString(<App initialTab="architecture" />)
    expect(arch).toContain('인프라 경우의 수와 기능 보장')
    expect(arch).toContain('Mac mini 없음')
  })

  it('renders the markets tab with stocks, crypto, commodities and sectors', () => {
    const html = renderToString(<App initialTab="markets" />)
    expect(html).toContain('자산시장 영향')
    expect(html).toContain('코스피')
    expect(html).toContain('비트코인')
    expect(html).toContain('WTI 원유')
    expect(html).toContain('업종별 영향')
    expect(html).toContain('매수·매도 권유가 아닙니다')
  })

  it('never renders personal contact information', () => {
    const html = TABS.map((t) => renderToString(<App initialTab={t.id} />)).join('')
    expect(html).not.toMatch(/010-\d{3,4}-\d{4}/)
    expect(html).not.toMatch(/@gmail\.com/i)
  })
})
