import { answerQuestion, MAX_QUESTION_LENGTH } from './qa'

describe('answerQuestion', () => {
  it('refuses investment advice before any other topic', () => {
    const a = answerQuestion('금리 오르면 무슨 종목 사야 해?')
    expect(a.text).toContain('매수·매도 판단은 제공하지 않습니다')
  })

  it('answers the BOK outlook with the forecast probabilities', () => {
    const a = answerQuestion('앞으로 3개월 한국 기준금리 어떻게 될까?')
    expect(a.text).toContain('동결 55%')
    expect(a.refs.length).toBeGreaterThan(0)
  })

  it('routes Fed questions', () => {
    expect(answerQuestion('미국 연준은 금리를 더 올릴까?').text).toContain('인상 42%')
  })

  it('computes the loan comparison with won amounts', () => {
    const a = answerQuestion('변동금리 대출, 고정으로 바꾸는 게 나을까?')
    expect(a.text).toContain('고정금리')
    expect(a.text).toMatch(/\d{1,3}(,\d{3})+원/)
  })

  it('explains oil and FX transmission', () => {
    expect(answerQuestion('유가가 오르면 환율은 어떻게 돼?').text).toContain('→')
  })

  it('explains news cross-validation', () => {
    expect(answerQuestion('뉴스는 경기침체라는데 지표는 괜찮아?').text).toContain('0.35')
  })

  it('falls back for unknown or empty questions', () => {
    expect(answerQuestion('오늘 점심 뭐 먹지').refs).toEqual([])
    expect(answerQuestion('   ').refs).toEqual([])
  })

  it('ignores text beyond the length limit', () => {
    const long = 'ㅋ'.repeat(MAX_QUESTION_LENGTH + 100) + '종목'
    expect(answerQuestion(long).refs).toEqual([])
  })
})
