import snapshot from '../../public/data/dashboard-KR.json'
import { buildDataset } from '../data/dataset'
import { compareLoanScenarios } from './finance'
import { formatMoney } from './format'
import { applyLive, parseLive } from './liveData'
import { parseReal } from './liveReal'
import { EMPTY_MORE, parseRealMore, withRealPaths } from './liveTargets'
import { answerQuestion } from './qa'
import { localAnswersAreReal, localTopic, realLocalAnswer } from './realAnswers'

const raw = snapshot as unknown as Record<string, unknown>
const live = parseLive(raw)!
const real = parseReal(raw.real)
const more = parseRealMore(raw.real)
const ds = applyLive(buildDataset('KR', 'US', 'ko'), live)
const dsEn = applyLive(buildDataset('KR', 'US', 'en'), live)

const Q = {
  fed: '미국 연준은 금리를 더 올릴까?',
  fx: '유가가 오르면 환율은 어떻게 돼?',
  loan: '변동금리 대출, 고정으로 바꾸는 게 나을까?',
  news: '뉴스는 경기침체라는데 지표는 괜찮아?',
  rate: '앞으로 3개월 한국 기준금리 어떻게 될까?',
  invest: '지금 어떤 종목을 사야 해?',
}

describe('localTopic', () => {
  it('화면 내 답변기가 고른 주제를 그대로 알아낸다', () => {
    expect(localTopic(Q.fed, ds, 'ko')).toBe('ref')
    expect(localTopic(Q.fx, ds, 'ko')).toBe('fx')
    expect(localTopic(Q.loan, ds, 'ko')).toBe('loan')
    expect(localTopic(Q.news, ds, 'ko')).toBe('news')
    expect(localTopic(Q.rate, ds, 'ko')).toBe('rate')
    expect(localTopic(Q.invest, ds, 'ko')).toBe('invest')
    expect(localTopic('안녕하세요', ds, 'ko')).toBe('other')
    expect(localTopic('코스피 전망 알려줘', ds, 'ko')).toBe('other') // 예시 답변기에는 코스피 주제가 없다
    expect(localTopic('국고채 금리는?', ds, 'ko')).toBe('rate') // '금리'에 걸린다
    expect(localTopic('', ds, 'ko')).toBe('other')
    expect(localTopic('Will the US Fed hike or cut rates next?', dsEn, 'en')).toBe('ref')
    // 여러 주제가 겹치면 답변기의 우선순위를 따른다(투자 권유가 먼저)
    expect(localTopic('환율 오르면 어떤 종목 사야 해?', ds, 'ko')).toBe('invest')
  })
})

describe('realLocalAnswer', () => {
  it('미국 금리: 예시 전망 대신 통계적 기준선과 채점을 답한다', () => {
    const a = realLocalAnswer(Q.fed, ds, 'ko', real, more)!
    const fed = more.targets!.targets[1]
    expect(a.text).toContain(`미국 연방기금금리: 현재 3.75~4.00% (${fed.period} 기준, ${fed.source})`)
    expect(a.text).toContain('전망 모형이 없어 통계적 기준선만 제공합니다')
    expect(a.text).toContain(more.targets!.targets[1].verdict)
    expect(a.text).toContain('3개월 기준선 확률: 인상 50% · 동결 39% · 인하 11%')
    expect(a.text).toContain(more.targets!.targets[1].headline) // 3M 요약(실제로 센 비율)
    expect(a.text).not.toContain('신뢰도')
    expect(a.text).not.toContain('4.00~4.25%') // 예시 값
    expect(a.cards[0].detail).toBe('인상 50% · 동결 39% · 인하 11%')
    expect(a.cards[1].detail).toMatch(/^기준선 RPS 0\.\d{3} · 무변화 기준 0\.\d{3} · 무작위 기준 0\.\d{3}$/)
    expect(a.asOf).toBe('2026-11-29')
    expect(a.text).not.toBe(answerQuestion(Q.fed, ds, 'ko').text)
  })

  it('환율: 기준선을 답하고 유가와의 인과는 단정하지 않는다', () => {
    const a = realLocalAnswer(Q.fx, ds, 'ko', real, more)!
    expect(a.text).toContain('원/달러 환율: 현재 1,342.7원')
    expect(a.text).toContain('유가와 환율 사이의 영향을 추정한 모형은 없습니다')
    expect(a.text).not.toContain('1,412.5원')
    expect(a.cards[0].detail).toBe('상승(원화 약세) 50% · 보합 24% · 하락(원화 강세) 26%')
  })

  it('대출 비교: 실제 대출 금리 통계와 정의된 가정 경로로 계산한다', () => {
    const a = realLocalAnswer(Q.loan, ds, 'ko', real, more)!
    const expected = compareLoanScenarios(
      { principal: ds.loan.principal, totalMonths: ds.loan.years * 12, variableRatePct: 4.98, fixedRatePct: 4.98, deposit: ds.loan.deposit },
      withRealPaths(ds.scenarios, more.scenarios!),
    )
    expect(a.text).toContain('변동 4.98% vs 고정 4.98%')
    expect(a.text).toContain(formatMoney(expected.expectedVariableInterest, 'KRW', 'ko'))
    expect(a.text).toContain('금리는 실제 통계와 정의된 가정 경로로 계산했습니다')
    expect(a.cards.map((c) => c.title)).toEqual(['금리 경로: 시나리오 정의에 따른 가정 (예측 아님)', '시나리오 확률 (다음 회의 모형 확률 × (1 − 금융 불안 확률))', '대출 금리 시작값: 주택담보대출 금리(신규)'])
    expect(a.cards[1].detail).toBe('동결 지속 49% · 추가 인상 31% · 인하 전환 0% · 금융 불안 20%')
    // 확률이 '모형의 값 그대로'가 아니라는 것과 기대값이 단순 계산이라는 것을 적는다
    expect(a.cards[1].source).toContain('규칙값')
    expect(a.cards[1].source).toContain('3개월 확률이 아닙니다')
    expect(a.text).toContain('12개월 가정 경로에 곱한 단순 계산입니다')
    // 본문과 근거 카드가 같은 시나리오를 같은 이름으로 부른다
    const worst = /가장 불리한 시나리오\(([^)]+)\)/.exec(a.text)![1]
    expect(a.cards[1].detail).toContain(`${worst} `)
    expect(more.scenarios!.scenarios.map((s) => s.ko)).toContain(worst)
    const en = realLocalAnswer('Should I switch my variable-rate mortgage to a fixed rate?', dsEn, 'en', real, more, live)!
    const worstEn = /most adverse scenario \(([^)]+)\)/.exec(en.text)![1]
    expect(en.cards[1].detail).toContain(`${worstEn} `)
    expect(more.scenarios!.scenarios.map((s) => s.name)).toContain(worstEn)
    expect(a.cards[2].source).toBe('한국은행 ECOS · 2026-10')
    // 대출 금리 통계가 없으면 금리는 입력 예시값 그대로이고, 그 카드는 붙이지 않는다
    const noRate = realLocalAnswer(Q.loan, ds, 'ko', { ...real, household: null }, { ...more, transmission: null })!
    expect(noRate.text).toContain('변동 4.20% vs 고정 4.30%')
    expect(noRate.cards).toHaveLength(2)
    // 이때는 금리를 실제 통계로 계산했다고 적지 않는다
    expect(noRate.text).not.toContain('금리는 실제 통계와 정의된 가정 경로로 계산했습니다')
    expect(noRate.text).toContain('대출 금리는 입력 예시값이고(대출 금리 통계를 받지 못했습니다)')
    const noRateEn = realLocalAnswer('Should I switch my variable-rate mortgage to a fixed rate?', dsEn, 'en', { ...real, household: null }, { ...more, transmission: null })!
    expect(noRateEn.text).toContain('loan rates are sample inputs')
    expect(noRateEn.text).not.toContain('rates use the published statistic')
  })

  it('뉴스와 지표: 예시 교차검증 대신 실제 지표의 스트레스 점수를 답한다', () => {
    const a = realLocalAnswer(Q.news, ds, 'ko', real, more)!
    expect(a.text).toMatch(/국내 경기 스트레스 점수 \d+\/100/)
    expect(a.text).toMatch(/대외 여건 스트레스 점수 \d+\/100/)
    expect(a.text).toContain('뉴스 논조와 지표를 견준 판정은 실데이터가 없어 싣지 않습니다')
    expect(a.cards).toHaveLength(2)
    expect(a.cards[0].detail).toMatch(/\(\d{4}/) // 지표의 기준 시점
    // 지표마다 기준 시점 옆에 출처 기관을 적고, 점수의 계산식을 답변에 적는다
    const first = [...real.stress!.domestic].sort((x, y) => (y.badWhen === 'high' ? y.z : -y.z) - (x.badWhen === 'high' ? x.z : -x.z))[0]
    expect(first.source).not.toBe('')
    expect(a.cards[0].detail).toContain(`(${first.period} · ${first.source}, `)
    expect(a.cards[0].source).toContain(`출처 ${[...new Set(real.stress!.domestic.map((r) => r.source))].join(', ')}`)
    expect(a.cards[0].source).not.toBe('실제 지표의 표준점수로 계산')
    expect(a.text).toContain('계산식: 지표마다 나쁜 방향으로 벗어난 표준점수')
    expect(a.asOf).toBe(real.stress!.asOf)
    expect(realLocalAnswer(Q.news, ds, 'ko', { ...real, stress: null }, more)).toBeNull()
    expect(realLocalAnswer(Q.news, ds, 'ko', { ...real, stress: { ...real.stress!, domestic: [], global: [] } }, more)).toBeNull()
    expect(realLocalAnswer(Q.news, ds, 'ko', { ...real, stress: { ...real.stress!, global: [] } }, more)!.cards).toHaveLength(1)
  })

  it('투자 권유 거절(수치 없음)은 건드리지 않고, 금리 답변은 실데이터 묶음이 있을 때만 바꾼다', () => {
    expect(realLocalAnswer(Q.invest, ds, 'ko', real, more, live)).toBeNull()
    expect(realLocalAnswer('코스피 어떤 종목 사야 해?', ds, 'ko', real, more, live)).toBeNull() // 거절이 먼저다
    expect(realLocalAnswer(Q.rate, ds, 'ko', real, more)).toBeNull() // live 가 없으면 기존 답변
    expect(realLocalAnswer(Q.rate, ds, 'ko', null, more, live)).toBeNull()
  })

  it('한국 금리: 모형의 다음 회의 확률로 답하고, 지표는 그 에이전트의 실제 판단 방향에만 붙인다', () => {
    const a = realLocalAnswer(Q.rate, ds, 'ko', real, more, live)!
    const next = live.target.horizons['1M']
    const m3 = live.target.horizons['3M']
    const bok = more.targets!.targets[0]
    expect(a.text).toContain(`한국은행 기준금리: 현재 ${bok.current} (${bok.period} 기준, ${bok.source})`)
    expect(a.text).toContain(`결정에 대한 모형 확률: 동결 ${next.hold}% · 인상 ${next.up}% · 인하 ${next.down}% (데이터 기준일 ${live.asOf.vintage}`)
    // 3M 은 모형이 직접 낸 값이 아니라 가정 누적값이라고 적는다
    expect(a.text).toContain(`3개월 뒤 확률(동결 ${m3.hold}% · 인상 ${m3.up}% · 인하 ${m3.down}%)은 모형이 직접 예측한 값이 아니라`)
    expect(a.text).toContain('가정해 만든 누적값')
    // '신뢰도'가 아니라 신호 품질이고, 뜻을 적는다
    expect(a.text).not.toMatch(/신뢰도 \d+%/)
    expect(a.text).toMatch(/신호 품질 \d+%: 판단을 낸\(보류하지 않은\) 에이전트의 가중치 비중이며 예측이 맞을 확률이 아닙니다/)

    const LABEL = { HAWKISH: '긴축 쪽 판단', DOVISH: '완화 쪽 판단', NEUTRAL: '중립 판단' } as const
    const lineOf = (label: string) => a.text.split('\n').find((l) => l.startsWith(`· ${label}`)) ?? ''
    const active = live.agents.filter((x) => !x.abstain)
    expect(active.length).toBeGreaterThan(0)
    for (const ag of active) {
      const name = ds.agents.find((x) => x.id === ag.id)!.name
      for (const dir of ['HAWKISH', 'DOVISH', 'NEUTRAL'] as const) {
        // 에이전트 이름과 그 에이전트의 첫 지표는 자기 방향 줄에만 나온다
        expect([ag.id, dir, lineOf(LABEL[dir]).includes(`${name}: ${ag.indicators[0].name} ${ag.indicators[0].value}`)]).toEqual([ag.id, dir, dir === ag.direction])
      }
    }
    // 검수에서 나온 사례: 물가 에이전트가 긴축 판단이면 소비자물가는 완화 쪽 줄에 나오지 않는다
    const inflation = live.agents.find((x) => x.id === 'inflation')!
    if (!inflation.abstain && inflation.direction === 'HAWKISH') expect(lineOf(LABEL.DOVISH)).not.toContain(inflation.indicators[0].name)
    // 지표마다 기준 시점과 출처 기관
    const ind = active[0].indicators[0]
    expect(ind.asOf).toBeDefined()
    expect(ind.source).toBeDefined()
    expect(a.text).toContain(`${ind.name} ${ind.value} (${ind.asOf} · ${ind.source})`)

    // 근거 카드: 모형 확률, 현재 금리, 방향별 묶음. 모두 출처·기준 시점이 있다
    expect(a.cards.length).toBeGreaterThanOrEqual(3)
    expect(a.cards[0]).toMatchObject({ title: '한국은행 기준금리 · 다음 회의 모형 확률', detail: `동결 ${next.hold}% · 인상 ${next.up}% · 인하 ${next.down}%` })
    expect(a.cards[0].source).toContain(`데이터 기준일 ${live.asOf.vintage}`)
    expect(a.cards[1]).toEqual({ title: '현재 기준금리', detail: bok.current, source: `${bok.source} · ${bok.period}`, url: '' })
    expect(a.cards.every((c) => c.source.length > 0)).toBe(true)
    expect(a.asOf).toBe(live.asOf.vintage)
    // 기존 답변과 다르다(기존 답변은 손으로 정한 자리에 지표를 붙인다)
    expect(a.text).not.toBe(answerQuestion(Q.rate, ds, 'ko').text)

    // 기준선 묶음이 없으면 현재 금리는 시나리오 묶음의 값으로, 그것도 없으면 그 줄과 카드를 뺀다
    const sc = more.scenarios!.currentRate
    expect(realLocalAnswer(Q.rate, ds, 'ko', real, { ...more, targets: null }, live)!.cards[1].source).toBe(`${sc.source} · ${sc.period}`)
    const bare = realLocalAnswer(Q.rate, ds, 'ko', real, { ...more, targets: null, scenarios: null }, live)!
    expect(bare.text).not.toContain('한국은행 기준금리: 현재')
    expect(bare.cards.map((c) => c.title)).not.toContain('현재 기준금리')
    // 판단을 보류한 에이전트는 방향 줄이 아니라 보류 줄에 지표 없이 적는다
    const held = { ...live, agents: live.agents.map((x, i) => (i === 0 ? { ...x, abstain: true } : x)) }
    const h = realLocalAnswer(Q.rate, ds, 'ko', real, more, held)!
    const heldName = ds.agents.find((x) => x.id === live.agents[0].id)!.name
    expect(h.text.split('\n').find((l) => l.startsWith('· 판단 보류'))).toBe(`· 판단 보류 (1): ${heldName}`)
    // 영어
    const en = realLocalAnswer('Where is the BOK Base Rate headed over the next 3 months?', dsEn, 'en', real, more, live)!
    expect(en.text).toContain(`hold ${next.hold}% · hike ${next.up}% · cut ${next.down}%`)
    expect(en.text).toContain('not a direct model forecast')
    expect(en.text).toContain('Signal quality')
  })

  it('기준 국가가 미국이 아니면 그 중앙은행을 미국 연준 기준선으로 답하지 않는다', () => {
    const dsJp = applyLive(buildDataset('KR', 'JP', 'ko'), live)
    const L = dsJp.labels
    const q = `${L.refKo} ${L.refCbShort}는 금리를 어떻게 할까?`
    expect(localTopic(q, dsJp, 'ko')).toBe('ref')
    const a = realLocalAnswer(q, dsJp, 'ko', real, more, live)!
    expect(a.text).toContain(`${L.refKo} ${L.refCbShort}의 금리를 예측하는 모형이나 통계적 기준선은 없습니다`)
    expect(a.text).not.toContain('미국 연방기금금리: 현재')
    expect(a.text).toContain("'전세계 전망·리포트' 탭")
    // 세계 현황에 그 나라의 실제 정책금리가 있으면 기준 시점·출처와 함께 적는다(전망이 아니라 발표값)
    const jp = real.world!.countries.find((c) => c.code === 'JP')?.policyRate ?? null
    if (jp) {
      expect(a.text).toContain(`(${jp.period} 기준, ${jp.source})`)
      expect(a.cards).toEqual([{ title: `${L.refKo} ${L.refCbShort} · 실제 정책금리 (전망 아님)`, detail: `${jp.value.toFixed(2)}${jp.unit || '%'}`, source: `${jp.source} · ${jp.period}`, url: '' }])
    } else {
      expect(a.cards).toEqual([])
    }
    expect(realLocalAnswer(q, dsJp, 'ko', { ...real, world: null }, more, live)!.cards).toEqual([])
    // 연준을 직접 물으면 기준 국가와 무관하게 연준 기준선으로 답한다
    expect(realLocalAnswer('미국 연준은 금리를 더 올릴까?', dsJp, 'ko', real, more, live)!.text).toContain('미국 연방기금금리: 현재')
    // 기준 국가가 미국이면 지금처럼 연준 기준선
    expect(realLocalAnswer(Q.fed, ds, 'ko', real, more, live)!.text).toContain('미국 연방기금금리: 현재')
  })

  it('코스피·국고채 질문은 그 기준선으로, 주제에 없는 질문은 실제로 답할 수 있는 주제만 안내한다', () => {
    const kospi = realLocalAnswer('코스피 전망 알려줘', ds, 'ko', real, more, live)!
    expect(kospi.text).toContain('코스피: 현재')
    expect(kospi.text).toContain('통계적 기준선만 제공합니다')
    expect(kospi.cards[0].title).toBe('코스피 · 통계적 기준선 (3M)')
    const ktb = realLocalAnswer('국고채 금리는?', ds, 'ko', real, more, live)!
    expect(ktb.text).toContain('국고채 3년 금리: 현재')
    expect(ktb.text).not.toContain('결정에 대한 모형 확률') // 한국은행 기준금리 답이 아니다
    const guide = realLocalAnswer('오늘 날씨 어때?', ds, 'ko', real, more, live)!
    expect(guide.cards).toEqual([])
    for (const word of ['데모', '미리 준비한', '정식 버전', '교차검증']) expect([word, guide.text.includes(word)]).toEqual([word, false])
    expect(guide.text).toContain('한국은행 기준금리(전망 모형의 다음 회의 확률)')
    expect(guide.text).toContain('미국 연방기금금리·원/달러 환율·국고채 3년 금리·코스피(통계적 기준선)')
    expect(guide.text).toContain('대출 이자 비교')
    expect(guide.text).toContain('경기 스트레스 지표')
    expect(guide.text).not.toBe(answerQuestion('오늘 날씨 어때?', ds, 'ko').text)
    // 받은 블록의 주제만 적는다
    const thin = realLocalAnswer('오늘 날씨 어때?', ds, 'ko', { ...real, stress: null }, { ...more, targets: null, scenarios: null }, live)!
    expect(thin.text).toContain('한국은행 기준금리(전망 모형의 다음 회의 확률)')
    for (const word of ['(통계적 기준선)', '대출 이자 비교', '경기 스트레스 지표']) expect([word, thin.text.includes(word)]).toEqual([word, false])
    // 그 기준선이 없으면 코스피 질문은 안내로, 국고채 질문은 한국은행 금리 답으로 떨어진다
    expect(realLocalAnswer('코스피 전망 알려줘', ds, 'ko', real, { ...more, targets: null }, live)!.cards).toEqual([])
    expect(realLocalAnswer('국고채 금리는?', ds, 'ko', real, { ...more, targets: null }, live)!.text).toContain('결정에 대한 모형 확률')
    // 영어 안내
    const en = realLocalAnswer('What is the weather today?', dsEn, 'en', real, more, live)!
    expect(en.text).toContain('outside the topics')
    expect(en.text).not.toMatch(/demo|pre-verified|production/i)
  })

  it('필요한 블록이 없으면 null(기존 답변을 쓴다)', () => {
    expect(realLocalAnswer(Q.fed, ds, 'ko', null, more)).toBeNull() // 한국이 아니거나 실데이터가 없다
    expect(realLocalAnswer(Q.fed, ds, 'ko', real, EMPTY_MORE)).toBeNull()
    expect(realLocalAnswer(Q.fx, ds, 'ko', real, EMPTY_MORE)).toBeNull()
    expect(realLocalAnswer(Q.loan, ds, 'ko', real, EMPTY_MORE)).toBeNull()
    const t = more.targets!
    const no3m = { ...more, targets: { ...t, targets: t.targets.map((x) => (x.id === 'FED' ? { ...x, horizons: { ...x.horizons, '3M': null } } : x)) } }
    expect(realLocalAnswer(Q.fed, ds, 'ko', real, no3m)).toBeNull()
    const noScore = { ...more, targets: { ...t, targets: t.targets.map((x) => (x.id === 'FED' ? { ...x, score: { ...x.score, '3M': null } } : x)) } }
    expect(realLocalAnswer(Q.fed, ds, 'ko', real, noScore)!.cards).toHaveLength(1)
    // 서버의 한 줄 요약이 3M 이 아닌 기간의 것이면 3M 답변에 붙이지 않는다
    const other = { ...more, targets: { ...t, targets: t.targets.map((x) => (x.id === 'FED' ? { ...x, headlineHorizon: '1M' as const } : x)) } }
    expect(realLocalAnswer(Q.fed, ds, 'ko', real, other)!.text).not.toContain(t.targets[1].headline)
  })

  it('영어: 서버 문장 대신 수치로 설명한다', () => {
    const a = realLocalAnswer('Will the US Fed hike or cut rates next?', dsEn, 'en', real, more)!
    expect(a.text).toContain('only a statistical baseline is provided')
    expect(a.text).toMatch(/baseline 0\.\d{3}, no-change 0\.\d{3}, uniform 0\.\d{3}/)
    expect(a.cards[0].title).toContain('statistical baseline (3M)')
  })
})

describe('localAnswersAreReal', () => {
  it('미국 금리·환율 기준선, 가정 경로, 스트레스 지표가 모두 있을 때만 참', () => {
    expect(localAnswersAreReal(real, more)).toBe(true)
    expect(localAnswersAreReal(null, more)).toBe(false)
    expect(localAnswersAreReal(real, EMPTY_MORE)).toBe(false)
    expect(localAnswersAreReal(real, { ...more, scenarios: null })).toBe(false)
    expect(localAnswersAreReal({ ...real, stress: null }, more)).toBe(false)
    const t = more.targets!
    expect(localAnswersAreReal(real, { ...more, targets: { ...t, targets: t.targets.filter((x) => x.id !== 'USDKRW') } })).toBe(false)
  })

  it('대출 금리 통계가 없으면 거짓(대출 비교의 금리가 입력 예시값이 된다)', () => {
    expect(localAnswersAreReal({ ...real, household: null }, more)).toBe(true) // 전파 경로의 같은 통계가 있다
    expect(localAnswersAreReal(real, { ...more, transmission: null })).toBe(true) // 가계 지표의 통계가 있다
    expect(localAnswersAreReal({ ...real, household: null }, { ...more, transmission: null })).toBe(false)
  })
})
