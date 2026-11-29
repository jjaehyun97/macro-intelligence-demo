import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import snapshot from '../../public/data/dashboard-KR.json'
import App from '../App'
import type { Lang } from '../data/i18n'
import type { TargetId } from '../data/mock'
import { parseLive, setLive } from '../lib/liveData'
import { EMPTY_MORE, parseRealMore, type RealMore } from '../lib/liveTargets'
import { Dashboard } from './Dashboard'
import { BaselineCompare, BaselinePanel, cnt, detailText, LearningCard, metricsText, ruleText } from './RealDashboardParts'
import { DEFAULT_SETTINGS, SettingsContext } from './Settings'

const raw = snapshot as unknown as Record<string, unknown>
const MORE = parseRealMore(raw.real)
const TARGETS = MORE.targets!
const LEARNING = MORE.learning!
const byId = (id: string) => TARGETS.targets.find((t) => t.id === id)!

/** real 묶음에 새 블록이 실려 온 상태를 만든다(없는 상태는 EMPTY_MORE) */
function load(more: RealMore): void {
  const live = parseLive(raw)!
  setLive({ ...live, extras: { ...live.extras, real: { ...live.extras.real, ...more } } })
}

const render = (el: ReactElement, lang: Lang = 'ko') => renderToString(<SettingsContext.Provider value={{ ...DEFAULT_SETTINGS, lang }}>{el}</SettingsContext.Provider>)
const noop = () => {}
const dashboard = (targetId: TargetId = 'BOK') => render(<Dashboard targetId={targetId} horizon="3M" onTargetChange={noop} onHorizonChange={noop} onNavigate={noop} />)

afterEach(() => setLive(null))

describe('대시보드: 기준선 대상', () => {
  it('새 블록이 없으면 예시 대상 카드를 그대로 그린다', () => {
    load(EMPTY_MORE)
    const h = dashboard()
    expect(h).not.toContain('data-testid="real-targets"')
    expect(h).not.toContain('data-testid="learning-card"')
    expect(h).toContain('1,412.5원') // 예시 환율
  })

  it('기준선이 오면 한국은행은 모형, 나머지는 기준선 카드로 그리고 예시 수치를 내린다', () => {
    load(MORE)
    const h = dashboard()
    expect(h).toContain('data-testid="real-targets"')
    expect(h.match(/data-testid="model-card"/g)).toHaveLength(1)
    expect(h.match(/data-testid="baseline-card"/g)).toHaveLength(4)
    expect(h).toContain('1,342.7원')
    expect(h).toContain('3.75~4.00%')
    expect(h).toContain('FRED')
    expect(h).not.toContain('1,412.5원')
    expect(h).not.toContain('4.00~4.25%')
    expect(h).toContain('data-testid="baseline-compare"') // 한국은행: 모형과 기준선을 나란히
    expect(h).not.toContain('data-testid="baseline-panel"')
    expect(h).toContain('data-testid="learning-card"')
    expect(h).toContain('동결') // 한국은행 확률은 그대로 보인다
    expect(h).toContain('동결 지속') // 시나리오 이름은 서버 정의를 따른다
    expect(h).not.toContain('동결 장기화')
  })

  it('기준선 대상을 고르면 기준선 화면을 그리고 예시 전망 문구를 쓰지 않는다', () => {
    load(MORE)
    const h = dashboard('USDKRW')
    expect(h).toContain('data-testid="baseline-panel"')
    expect(h).not.toContain('data-testid="baseline-compare"')
    expect(h).toContain('통계적 기준선')
    expect(h).toContain(byId('USDKRW').verdict)
    expect(h).not.toContain('달러 강세와 유가 상승이 원화 약세 압력입니다') // 예시 헤드라인
  })

  it('고른 대상의 기준선이 빠졌으면 예시가 아니라 한국은행 모형으로 돌아간다', () => {
    load({ ...MORE, targets: { ...TARGETS, targets: TARGETS.targets.filter((t) => t.id !== 'USDKRW') } })
    const h = dashboard('USDKRW')
    expect(h).not.toContain('data-testid="baseline-panel"')
    expect(h).toContain('data-testid="baseline-compare"')
    expect(h).not.toContain('1,412.5원')
    expect(h.match(/data-testid="baseline-card"/g)).toHaveLength(3)
  })

  it('한국이 아닌 나라를 보면 실데이터 화면을 쓰지 않는다', () => {
    load(MORE)
    const h = renderToString(<App initialTab="dashboard" initialSettings={{ country: 'US' }} />)
    expect(h).not.toContain('data-testid="real-targets"')
    expect(h).not.toContain('data-testid="learning-card"')
  })
})

describe('BaselinePanel', () => {
  const panel = (id: string, horizon: '1M' | '3M' | '6M' | '12M', lang: Lang = 'ko') =>
    render(<BaselinePanel target={byId(id)} meta={TARGETS} horizon={horizon} onHorizonChange={noop} />, lang)

  it('채점 점수와 무변화·무작위 기준을 함께 보여 주고 신뢰도 숫자는 만들지 않는다', () => {
    const h = panel('USDKRW', '3M')
    expect(h).toContain('data-testid="baseline-score"')
    expect(h).toContain('0.253')
    expect(h).toContain('0.378')
    expect(h).toContain('0.237')
    expect(h).toContain('무변화보다 나음')
    expect(h).toContain('무작위보다 못함')
    expect(h).toContain('신뢰도 수치는 없습니다')
    expect(h).not.toMatch(/신뢰도\s*<[^>]*>\s*\d+%/)
    expect(h).toContain('2026-11-27')
    expect(h).toContain('한국은행 ECOS')
    expect(h).toContain(TARGETS.caveats[0])
    expect(h).toContain('예측 범위가 아닙니다')
  })

  it('기준선이 무변화 기준보다 못한 기간도 그대로 보여 준다', () => {
    const h = panel('BOK', '6M')
    expect(byId('BOK').score['6M']!.beatsNoChange).toBe(false)
    expect(h).toContain('무변화보다 못함')
    expect(h).toContain('0.326')
    expect(h).toContain('직전 변경이 인상')
  })

  it('요약 문장이 어느 기간의 값인지 적는다(다른 기간을 골라도 헷갈리지 않게)', () => {
    const fed = byId('FED')
    expect(fed.headlineHorizon).toBe('3M')
    const twelve = panel('FED', '12M')
    expect(twelve).toContain('<strong>3M 요약: </strong>')
    expect(twelve).toContain(fed.headline)
    expect(panel('FED', '3M')).toContain('<strong>3M 요약: </strong>')
    expect(panel('FED', '12M', 'en')).toContain('3M summary: ')
    // 서버가 기간을 주지 않으면 1주 변화의 기준 기간을 쓰고, 그것도 없으면 붙이지 않는다
    const none = render(<BaselinePanel target={{ ...fed, headlineHorizon: null, weeklyChange: null }} meta={TARGETS} horizon="12M" onHorizonChange={noop} />)
    expect(none).not.toContain('요약: ')
    // 정책금리의 확률은 '실제로 나타난 비율'이 아니라 보정한 값이라고 적는다
    expect(twelve).toContain('전체 빈도 쪽으로 보정')
    expect(panel('USDKRW', '3M')).toContain('실제로 나타난 비율입니다')
  })

  it('점수로 고른 설정이면 전체 이력 점수가 표본 외 점수가 아니라고 적고, 선택일 뒤 점수를 따로 보여 준다', () => {
    expect(panel('USDKRW', '3M')).not.toContain('data-testid="baseline-selection"') // 기본 설정
    const scoreAfter = { '1M': { n: 9, from: '2026-12-01', to: '2027-01-26', rps: 0.2104, rpsNoChange: 0.3, rpsUniform: 0.24 }, '3M': null, '6M': null, '12M': null }
    const chosen = { ...byId('USDKRW'), selection: { selectedOn: '2026-12-01', note: '선택 주의', scoreAfter } }
    const one = render(<BaselinePanel target={chosen} meta={TARGETS} horizon="1M" onHorizonChange={noop} />)
    expect(one).toContain('data-testid="baseline-selection"')
    expect(one).toContain('2026-12-01에 자기개선 루프가 전체 이력 점수로 고른 것입니다')
    expect(one).toContain('순수한 표본 외 점수가 아닙니다')
    expect(one).toContain('선택일 뒤 시점만의 RPS(1M): 0.210 (무변화 0.300 · 무작위 0.240, 2026-12-01 ~ 2027-01-26, 9개 시점)')
    const three = render(<BaselinePanel target={chosen} meta={TARGETS} horizon="3M" onHorizonChange={noop} />)
    expect(three).toContain('선택일 뒤에 낸 3M 예측은 아직 결과가 확정되지 않아 표본 외 점수가 없습니다')
  })

  it('계산하지 못한 기간과 채점이 없는 대상을 빈칸으로 두지 않고 알린다', () => {
    const t = { ...byId('KOSPI'), horizons: { ...byId('KOSPI').horizons, '12M': null }, score: { '1M': null, '3M': null, '6M': null, '12M': null }, weeklyChange: null }
    const h = render(<BaselinePanel target={t} meta={TARGETS} horizon="12M" onHorizonChange={noop} />)
    expect(h).toContain('data-testid="baseline-no-horizon"')
    expect(h).toContain('이 기간의 값을 받지 못했습니다') // 사유를 단정하지 않는다(파서가 버린 경우도 있다)
    expect(h).not.toContain('표본이 부족해 계산하지 않았습니다')
    expect(h).toContain('data-testid="baseline-score-missing"')
    expect(h).toContain('12M –')
  })

  it('영어 화면에서도 기준선임을 밝힌다', () => {
    const h = panel('FED', '3M', 'en')
    expect(h).toContain('Statistical baseline')
    expect(h).toContain('Not a forecast model')
    expect(h).toMatch(/(Better|Worse) than no-change/)
    expect(h).toContain('No confidence figure')
  })

  it('detailText: 정책금리는 같은 상태의 구간 수, 가격은 과거 변화 분포', () => {
    const bok = byId('BOK')
    const d = bok.detail['3M'] as { nState: number; share: { up: number; hold: number; down: number }; changes: number; turns: number }
    const text = detailText(bok, '3M', 'ko')!
    expect(text).toContain(`였던 구간은 ${d.nState.toLocaleString('en-US')}개입니다`)
    // 확률(보정값)과 따로, 실제로 센 비율과 독립 사례 수를 적는다
    expect(text).toContain(`실제로 센 비율은 인상 ${d.share.up}% · 동결 ${d.share.hold}% · 인하 ${d.share.down}%이고, 위 확률은 이 비율을 전체 빈도 쪽으로 보정한 값입니다`)
    expect(text).toContain(`금리 변경은 ${d.changes}회, 방향 전환은 ${d.turns}회입니다`)
    expect(text).toContain('독립 사례는 구간 수가 아니라 이 횟수에 가깝습니다')
    expect(bok.horizons['3M']).not.toEqual({ up: Math.round(d.share.up), hold: Math.round(d.share.hold), down: Math.round(d.share.down) }) // 둘은 다른 값이다
    const old = { ...bok, detail: { ...bok.detail, '3M': { ...bok.detail['3M']!, share: null, changes: null, turns: null } } } as typeof bok
    expect(detailText(old, '3M', 'ko')).toBe(`과거 91일 구간 ${bok.detail['3M']!.n.toLocaleString('en-US')}개 가운데 지금과 같은 상태(직전 변경이 인상)였던 구간은 ${d.nState.toLocaleString('en-US')}개입니다.`)
    const fx = detailText(byId('USDKRW'), '3M', 'ko')!
    expect(fx).toContain('중앙값 +1.44%')
    expect(fx).toContain('하위 10% -5.56%')
    expect(fx).toContain('1,268 원~1,428.7 원')
    expect(detailText(byId('KTB3Y'), '3M', 'ko')).toContain('+10.6bp')
    expect(detailText({ ...byId('FED'), detail: { '1M': null, '3M': null, '6M': null, '12M': null } }, '3M', 'ko')).toBeNull()
  })
})

describe('LearningCard', () => {
  it('주기·채점 수·점수·모형 버전·유지 사유·한계를 보여 준다', () => {
    const h = render(<LearningCard learning={LEARNING} />)
    expect(h).toContain('자기개선 현황')
    expect(h).toContain('1회')
    expect(h).toContain('기록 20 · 채점 1')
    expect(h).toContain('0.170') // 한국은행 모형 실시간 RPS 0.1697
    expect(h).toContain('무변화 0.500')
    expect(h.match(/data-testid="learning-model"/g)).toHaveLength(6)
    expect(h).toContain('ord_logit@loo-n47')
    expect(h).toContain(LEARNING.models[0].lastDecision!.reason)
    expect(h).toContain('아직 승격된 적이 없습니다')
    expect(h).toContain('2026-12-27')
    expect(h).toContain('일정 미공개')
    expect(h).toContain(LEARNING.limits[0])
    expect(h).toContain('data-testid="learning-trend"')
    expect(h).not.toContain('data-testid="learning-errors"')
    expect(h).not.toContain('class="spark"') // 주기가 한 번뿐이면 추이 선을 그리지 않는다
  })

  it('승격·오류·여러 주기가 있으면 그것도 그대로 보여 준다', () => {
    const point = LEARNING.trend[0]
    const h = render(<LearningCard learning={{
      ...LEARNING,
      cycles: 3,
      trend: [point, { ...point, date: '2026-11-30', bokWalkForwardRps: 0.09 }, { ...point, date: '2026-12-01', bokWalkForwardRps: 0.085, liveRps: 0.2 }],
      lastCycle: { ...LEARNING.lastCycle!, promoted: ['BASELINE:FED'], errors: ['수집 실패: KR_KOSPI'] },
      lastPromotion: { model: 'BASELINE:FED', name: '미국 연방기금금리 기준선', date: '2026-12-01', version: 'baseline:FED@all-dir_recent', reason: '표본 외 RPS 개선' },
      models: LEARNING.models.map((m) => (m.key === 'BASELINE:FED' ? { ...m, status: 'promoted' as const, promotions: 1, lastDecision: null } : m)),
      scored: { ...LEARNING.scored, bok: { n: 0, rps: null, rpsNoChange: null, rpsUniform: null } },
      nextScoring: null,
      limits: [],
      rule: {},
    }} />)
    expect(h).toContain('3회')
    expect(h).toContain('data-testid="learning-errors"')
    expect(h).toContain('수집 실패: KR_KOSPI')
    expect(h).toContain('미국 연방기금금리 기준선 · 2026-12-01 · baseline:FED@all-dir_recent · 표본 외 RPS 개선')
    expect(h).toContain('승격된 버전')
    expect(h).toContain('class="spark"')
    expect(h).toContain('아직 채점된 예측이 없습니다')
    expect(h).not.toContain('data-testid="learning-next"')
    expect(h).not.toContain('data-testid="learning-limits"')
    expect(h).not.toContain('승격 기준:')
  })

  it('받지 못한 건수는 0건이 아니라 – 로 적고, "아직 없습니다"는 서버가 0 을 줬을 때만 쓴다', () => {
    expect([cnt(null), cnt(0), cnt(1234)]).toEqual(['–', '0', '1,234'])
    const none = { n: null, rps: null, rpsNoChange: null, rpsUniform: null }
    const h = render(<LearningCard learning={{
      ...LEARNING,
      scored: { n: null, bok: none, baseline: none, byTarget: [] },
      lastCycle: { ...LEARNING.lastCycle!, recorded: null, scored: null },
      models: LEARNING.models.map((m) => ({ ...m, promotions: null, rollbacks: null })),
      trend: LEARNING.trend.map((t) => ({ ...t, totalScored: null })),
    }} />)
    expect(h).toContain('data-testid="learning-scored">–<')
    expect(h).toContain('한국은행 모형 – · 기준선 –')
    expect(h).toContain('기록 – · 채점 –')
    expect(h).toContain('채점 수를 받지 못했습니다')
    expect(h).toContain('승격 – · 되돌림 –')
    expect(h).not.toContain('>0건<')
    expect(h).not.toContain('모형 0건')
    expect(h).not.toContain('기준선 0건')
    expect(h).not.toContain('아직 채점된 예측이 없습니다')
    expect(h).not.toContain('실시간 채점은 아직 0건입니다')
    // 서버가 0 을 줬으면 0건이라고 적는다
    const zero = { n: 0, rps: null, rpsNoChange: null, rpsUniform: null }
    const z = render(<LearningCard learning={{ ...LEARNING, scored: { n: 0, bok: zero, baseline: zero, byTarget: [] } }} />)
    expect(z).toContain('data-testid="learning-scored">0건<')
    expect(z).toContain('아직 채점된 예측이 없습니다')
    expect(z).toContain('실시간 채점은 아직 0건입니다')
  })

  it('metricsText·ruleText: 받은 값만 적는다', () => {
    expect(metricsText(LEARNING.models[0], 'ko')).toBe('현 버전 RPS 0.082 · 후보 RPS 0.084 · 개선 폭 -2.2% · 새 회의 1회')
    expect(metricsText({ ...LEARNING.models[0], lastDecision: null }, 'ko')).toBe('')
    expect(metricsText({ ...LEARNING.models[0], lastDecision: { ...LEARNING.models[0].lastDecision!, metrics: {} } }, 'ko')).toBe('')
    const rule = ruleText(LEARNING.rule, 'ko')
    expect(rule).toContain('회의 4회 이상에서 개선 폭 5% 이상')
    expect(rule).toContain('표본 외 개선 폭 2% 이상')
    expect(rule).toContain('25%p')
    expect(rule).toContain('되돌린 모형은 364일 동안(한국은행 모형은 되돌린 뒤 새 회의 4회) 다시 승격하지 않음')
    expect(ruleText({ rollbackHoldDays: 364 }, 'en')).toBe('a rolled-back model is not promoted again for 364 days')
    expect(ruleText({}, 'ko')).toBe('')
    expect(ruleText({ maxProbShift: 0.3 }, 'en')).toBe('no automatic promotion if current probabilities would shift by 30pp or more')
  })
})

describe('검수 반영: 모형 확률의 뜻과 기준 시점', () => {
  it('전망 모형 카드는 다음 회의 확률과 현재 금리의 기준 시점·출처를 적는다', () => {
    load(MORE)
    const h = dashboard()
    const card = h.slice(h.indexOf('data-testid="model-card"'), h.indexOf('data-testid="baseline-card"'))
    const live = parseLive(raw)!
    const next = live.target.horizons['1M']
    const top = (['hold', 'up', 'down'] as const).reduce((a, k) => (next[k] > next[a] ? k : a))
    const label = { hold: '동결', up: '인상', down: '인하' }[top]
    expect(card).toContain(`다음 회의 모형 확률 ${label} ${next[top]}%`)
    expect(card).not.toContain('3M') // 가정 누적값을 카드의 대표 숫자로 쓰지 않는다
    const bok = byId('BOK')
    expect(card).toContain('data-testid="model-card-ref"')
    expect(card).toContain(`현재 금리: ${bok.period} 기준 · ${bok.source}`)
    expect(h).toContain('data-testid="model-current-ref"')
    // 기준선 묶음에 한국은행 항목이 없으면 기준 시점을 지어내지 않는다
    load({ ...MORE, targets: { ...TARGETS, targets: TARGETS.targets.filter((t) => t.id !== 'BOK') } })
    expect(dashboard()).not.toContain('data-testid="model-card-ref"')
  })

  it('신뢰도가 아니라 신호 품질이라고 적고 뜻을 밝힌다. 판정 기준과 기간별 확률의 산출 방법은 서버 문장이다', () => {
    load(MORE)
    const h = dashboard()
    expect(h).toContain('신호 품질')
    expect(h).toContain('data-testid="signal-quality-note"')
    expect(h).toContain('예측이 맞을 확률이 아닙니다')
    expect(h).not.toMatch(/class="label">신뢰도</)
    const live = parseLive(raw)!
    expect(live.target.outcomeRule).toContain('회의 전날과 다음 날')
    expect(h).toContain(`판정 기준: ${live.target.outcomeRule}`)
    expect(h).not.toContain('예측 기간 말 기준금리와 현재 기준금리의 차이로') // 예시 데이터의 문구
    expect(h).toContain('data-testid="horizon-method"')
    expect(h).toContain(live.target.horizonMethod)
    expect(h).toContain('data-testid="compare-horizon-method"')
    expect(h).toContain('(가정 누적값)') // 3M 을 보고 있다
    // 예시 화면(실데이터 없음)은 그대로다
    setLive(null)
    const sample = dashboard()
    expect(sample).toMatch(/class="label">신뢰도</)
    expect(sample).not.toContain('data-testid="signal-quality-note"')
    expect(sample).toContain('예측 기간 말 기준금리와 현재 기준금리의 차이로')
  })

  it('견주기 표: 1M 은 다음 회의 예측, 그 밖은 가정 누적값이라고 적는다', () => {
    load(MORE)
    const model = { ...parseLive(raw)!.target, id: 'BOK' as const, name: '한국은행 기준금리', labels: byId('BOK').labels, shortLabels: byId('BOK').shortLabels, current: '3.25%', weeklyChange: { label: '동결', deltaPp: 0 } }
    const one = render(<BaselineCompare baseline={byId('BOK')} model={model} horizon="1M" />)
    expect(one).toContain('(다음 회의 예측)')
    expect(one).not.toContain('(가정 누적값)')
    const six = render(<BaselineCompare baseline={byId('BOK')} model={model} horizon="6M" />)
    expect(six).toContain('(가정 누적값)')
    expect(six).toContain('<strong>기준선 3M 요약: </strong>')
    expect(render(<BaselineCompare baseline={byId('BOK')} model={{ ...model, horizonMethod: '' }} horizon="6M" />)).not.toContain('data-testid="compare-horizon-method"')
  })

  it('시나리오 확률 카드: 3M 이라고 적지 않고 계산식을 적는다', () => {
    load(MORE)
    const h = dashboard()
    expect(h).not.toContain('시나리오 확률 (')
    expect(h).toContain('data-testid="dash-scenario-method"')
    expect(h).toContain('다음 회의 결정 방향(동결·인상·인하)의 모형 확률 × (1 − 금융 불안 확률)')
    expect(h).toContain('(0개 5%, 1개 20%, 2개 이상 60%)')
    load({ ...MORE, scenarios: null }) // 규칙값을 못 받은 날: 숫자 없이 식만 적는다
    const bare = dashboard()
    expect(bare).toContain('data-testid="dash-scenario-method"')
    expect(bare).not.toContain('0개 5%')
    setLive(null)
    expect(dashboard()).toContain('시나리오 확률 (') // 예시 화면은 그대로
  })
})
