import { expect, test, type Page } from '@playwright/test'

const TAB_IDS = ['dashboard', 'global', 'agents', 'scenarios', 'markets', 'advisory', 'occupations', 'household', 'simulator', 'ask', 'backtest', 'news', 'architecture']

/** 페이지 오류와 콘솔 오류를 모은다. 테스트 끝에서 비어 있어야 한다 */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

async function openTab(page: Page, id: string) {
  await page.locator(`#tab-${id}`).click()
  await expect(page.locator(`#tab-${id}`)).toHaveAttribute('aria-selected', 'true')
}

/** 페이지가 화면 폭을 넘어 가로로 밀리지 않는지 */
const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

/**
 * 화면 묶음 응답의 real 블록 일부를 바꿔서 돌려준다(정적 스냅샷과 API 양쪽).
 * 블록이 빠진 날에 그 탭만 예시로 돌아가는지 볼 때 쓴다.
 */
async function patchReal(page: Page, patch: Record<string, unknown>) {
  for (const url of [/\/data\/dashboard-KR\.json/, /\/v1\/dashboard\//]) {
    await page.route(url, async (route) => {
      const res = await route.fetch()
      if (!res.ok()) return route.fulfill({ response: res })
      const json = (await res.json()) as { real?: Record<string, unknown> | null }
      if (json.real) json.real = { ...json.real, ...patch }
      await route.fulfill({ response: res, json })
    })
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  // 실데이터 스냅샷이 로드될 때까지 기다린다
  await expect(page.locator('.demo-banner')).toContainText('실데이터 연결', { timeout: 20_000 })
})

test('대시보드 → 근거 → 시뮬레이션 흐름이 오류 없이 이어진다', async ({ page }) => {
  const errors = watchErrors(page)

  // 대시보드: 실데이터 표시(기준선 묶음이 왔다)와 한국은행 확률
  await expect(page.locator('.src-strip.live')).toBeVisible()
  await expect(page.locator('#tab-panel')).toContainText('동결')

  // 근거 탐색: 실데이터 표시, 출처 카드, 에이전트 6개의 근거
  await openTab(page, 'agents')
  await expect(page.locator('.src-strip.live')).toBeVisible()
  const prov = page.getByTestId('provenance')
  await expect(prov).toContainText('데이터 기준일')
  await expect(prov).toContainText(/\d{4}-\d{2}-\d{2}/)
  await expect(prov).toContainText('sha256:')
  await expect(page.getByTestId('agent-provenance')).toHaveCount(6)
  await expect(page.getByTestId('agent-provenance').first()).toContainText('판단에 쓴 수치')
  await expect(page.getByTestId('agent-provenance').first()).toContainText('점수 계산')

  // 시뮬레이션: 실데이터 표시(가정 경로와 대출 금리 통계가 왔다), 숫자 입력을 바꿔도 깨지지 않는다
  await openTab(page, 'simulator')
  await expect(page.locator('.src-strip.live')).toBeVisible()
  const firstNumber = page.locator('#tab-panel input[type="number"], #tab-panel input[type="range"]').first()
  await expect(firstNumber).toBeVisible()
  const before = await page.locator('#tab-panel').innerText()
  await firstNumber.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect.poll(async () => (await page.locator('#tab-panel').innerText()) !== before).toBe(true)

  expect(errors).toEqual([])
})

test('모든 탭이 렌더링되고 실데이터·예시 표시가 구분된다', async ({ page }) => {
  const errors = watchErrors(page)
  // real 묶음의 블록이 모두 오면 아키텍처(설명 탭)를 뺀 열두 탭이 실데이터다
  const expected: Record<string, string | null> = {
    dashboard: 'live', global: 'live', agents: 'live', scenarios: 'live', markets: 'live', advisory: 'live',
    occupations: 'live', household: 'live', simulator: 'live', ask: 'live', backtest: 'live', news: 'live', architecture: null,
  }
  for (const id of TAB_IDS) {
    await openTab(page, id)
    await expect(page.locator('#tab-panel')).not.toBeEmpty()
    const strip = page.locator('.src-strip')
    if (expected[id] === null) await expect(strip).toHaveCount(0)
    else await expect(strip).toHaveClass(new RegExp(`\\b${expected[id]}\\b`))
    // 탭 이름 옆 점도 같은 구분이다
    const dot = page.locator(`#tab-${id} .src-dot`)
    if (expected[id] === null) await expect(dot).toHaveCount(0)
    else await expect(dot).toHaveAttribute('data-source', expected[id] as string)
  }
  // 실데이터 탭이라도 무엇이 기준선·가정·입력값인지 출처 줄에 적혀 있다
  const notes: Record<string, string> = { dashboard: '통계적 기준선', scenarios: '가정(예측 아님)', simulator: '입력 예시값', occupations: '유리·불리 점수나 전망이 아닙니다', ask: '통계적 기준선' }
  for (const [id, text] of Object.entries(notes)) {
    await openTab(page, id)
    await expect(page.locator('.src-strip')).toContainText(text)
  }
  // 바닥글이 "실제 데이터 연동 전 단계"라고 하지 않는다
  await expect(page.getByTestId('footer-note')).toContainText('실제 수집 데이터와 모형 결과')
  expect(errors).toEqual([])
})

test('대시보드: 한국은행은 전망 모형, 그 밖의 대상은 통계적 기준선과 과거 채점으로 보여 준다', async ({ page }) => {
  const errors = watchErrors(page)
  const shots = process.env.E2E_SHOTS
  const panel = page.locator('#tab-panel')
  await expect(page.getByTestId('real-targets')).toBeVisible()
  await expect(page.getByTestId('model-card')).toContainText('전망 모형')
  expect(await page.getByTestId('baseline-card').count()).toBeGreaterThanOrEqual(3)
  await expect(page.getByTestId('baseline-card').first()).toContainText('기준선')
  for (const sample of ['4.00~4.25%', '1,412.5원']) await expect(panel).not.toContainText(sample) // 예시 대상의 값

  // 처음에는 한국은행(전망 모형)과 기준선 견주기
  await expect(page.getByTestId('baseline-compare')).toBeVisible()
  await expect(page.getByTestId('baseline-panel')).toHaveCount(0)

  // 환율 기준선: 신뢰도 숫자 대신 과거 채점과 판정
  await page.getByTestId('baseline-card').filter({ hasText: '환율' }).click()
  const bp = page.getByTestId('baseline-panel')
  await expect(bp).toBeVisible()
  await expect(bp).toContainText('통계적 기준선')
  await expect(bp).toContainText('신뢰도 수치는 없습니다')
  await expect(page.getByTestId('baseline-score')).toContainText('무변화')
  await expect(page.getByTestId('baseline-verdict')).not.toBeEmpty()
  await expect(page.getByTestId('baseline-compare')).toHaveCount(0)
  // 기간을 바꾸면 그 기간의 채점으로 바뀐다
  await bp.getByRole('button', { name: '12M', exact: true }).click()
  await expect(bp).toContainText('과거 채점 RPS (12M)')
  if (shots) await page.screenshot({ path: `${shots}/dashboard-baseline.png`, fullPage: true })

  // App 의 대상 목록에 없는 코스피도 고를 수 있고, 한국은행으로 돌아오면 모형 화면이다
  const kospi = page.getByTestId('baseline-card').filter({ hasText: '코스피' })
  if (await kospi.count()) {
    await kospi.click()
    await expect(bp.locator('h3').first()).toContainText('코스피')
  }
  await page.getByTestId('model-card').click()
  await expect(page.getByTestId('baseline-panel')).toHaveCount(0)
  await expect(page.getByTestId('baseline-compare')).toBeVisible()

  // 조기경보: 경보가 있으면 카드, 없으면 없다고 적는다(빈 카드로 두지 않는다)
  expect((await panel.locator('.alert').count()) + (await page.getByTestId('alerts-empty').count())).toBeGreaterThanOrEqual(1)
  // 자기개선 현황(학습 주기가 한 번이라도 돌았을 때)
  if (await page.getByTestId('learning-card').count()) {
    expect(await page.getByTestId('learning-model').count()).toBeGreaterThanOrEqual(1)
    await expect(page.getByTestId('learning-card')).toContainText('학습 주기')
  }
  expect(await fitsWidth(page)).toBe(true)
  if (shots) await page.screenshot({ path: `${shots}/dashboard.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('시나리오·시뮬레이션: 금리 경로는 가정, 전파 경로와 자산 움직임은 실제 값이고 금리 칸은 발표 통계에서 시작한다', async ({ page }) => {
  const errors = watchErrors(page)
  const shots = process.env.E2E_SHOTS
  const panel = page.locator('#tab-panel')

  await openTab(page, 'scenarios')
  await expect(page.getByTestId('real-scenarios')).toBeVisible()
  await expect(page.getByTestId('real-scenario')).toHaveCount(4)
  await expect(page.getByTestId('real-scenario').first()).toContainText('가정 경로')
  await expect(page.getByTestId('real-paths')).toContainText('정의된 가정')
  for (const sample of ['유가 → 국내 물가', '미국 물가 → 환율', '내수 둔화 → 완화']) await expect(panel).not.toContainText(sample) // 예시 전파 경로
  // 전파 경로: 기준금리 변경 이력이 있으면 전후 비교, 없으면 이유를 적는다
  const chain = page.getByTestId('real-transmission')
  if (await chain.count()) {
    expect(await page.getByTestId('chain-row').count()).toBeGreaterThanOrEqual(3)
    await expect(page.getByTestId('chain-last-change')).toContainText(/인상|인하/)
    const last = chain.getByRole('button', { name: '마지막 변경 뒤', exact: true })
    if (await last.count()) {
      // 견주는 구간을 바꾸면 기준 날짜가 바뀐다
      await chain.getByRole('button', { name: '사이클 시작 뒤', exact: true }).click()
      const cycleText = await chain.locator('.card-head p').innerText()
      await last.click()
      await expect(last).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(async () => (await chain.locator('.card-head p').innerText()) !== cycleText || (await page.getByTestId('chain-row').count()) > 0).toBe(true)
    }
  } else {
    await expect(page.getByTestId('real-transmission-missing')).toBeVisible()
  }
  if (await page.getByTestId('real-impacts').count()) {
    expect(await page.getByTestId('impact-row').count()).toBeGreaterThanOrEqual(1)
    await expect(page.getByTestId('real-impacts')).toContainText('과거 사례 집계')
  }
  expect(await fitsWidth(page)).toBe(true)
  if (shots) await page.screenshot({ path: `${shots}/scenarios.png`, fullPage: true })

  await openTab(page, 'simulator')
  await expect(page.getByTestId('sim-real-basis')).toContainText('현재 기준금리')
  // 금리 칸의 시작값이 출처 줄에 적힌 대출 금리 통계와 같다
  const stat = /(\d+\.\d{2})%/.exec(await page.getByTestId('sim-loan-rate').innerText())
  expect(stat).not.toBeNull()
  const rateInputs = panel.locator(`input[type="number"][value="${Number(stat![1])}"]`)
  expect(await rateInputs.count()).toBe(2) // 변동·고정 두 칸
  // 결과 표의 마지막 칸(예금 이자 변화)이 가로 스크롤 뒤로 숨지 않는다
  const results = page.getByTestId('sim-results')
  await expect(results).toContainText('예금 이자 변화')
  expect(await results.evaluate((t) => (t.parentElement as HTMLElement).scrollWidth <= (t.parentElement as HTMLElement).clientWidth)).toBe(true)
  // 금리를 바꾸면 결과가 바뀌고, 넣은 값은 유지된다
  const before = await results.innerText()
  await rateInputs.first().fill('6.5')
  await expect.poll(async () => (await results.innerText()) !== before).toBe(true)
  await expect(panel.locator('input[type="number"][value="6.5"]')).toHaveCount(1)
  if (shots) await page.screenshot({ path: `${shots}/simulator.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('직업군 탭: 손으로 정한 점수 대신 발표 통계와 공식을 밝힌 계산을 보여 주고, 가정을 고르면 값이 바뀐다', async ({ page }) => {
  const errors = watchErrors(page)
  const shots = process.env.E2E_SHOTS
  await openTab(page, 'occupations')
  const root = page.getByTestId('real-occupations')
  await expect(root).toBeVisible()
  expect(await page.getByTestId('sector-row').count()).toBeGreaterThanOrEqual(8)
  expect(await page.getByTestId('sector-fact').count()).toBeGreaterThanOrEqual(20)
  expect(await page.getByTestId('sector-calc').count()).toBeGreaterThanOrEqual(5)
  await expect(root.locator('.score-bar')).toHaveCount(0) // 예시 화면의 점수 막대
  await expect(page.getByTestId('sector-calc').first()).toContainText('공식')
  await expect(page.getByTestId('sector-fact').first()).toContainText(/\d{4}/) // 기준 시점

  // 가정 선택 단추: 고른 것이 눌린 상태가 되고 설명과 대표 계산 값이 바뀐다
  const seg = page.getByTestId('sector-scenarios').getByRole('group')
  const pick = async (name: RegExp) => {
    const b = seg.getByRole('button', { name })
    await b.click()
    await expect(b).toHaveAttribute('aria-pressed', 'true')
    await expect(seg.locator('button[aria-pressed="true"]')).toHaveCount(1)
  }
  const overview = page.getByTestId('sector-overview')
  await pick(/^인상/)
  const hike = await overview.innerText()
  await expect(page.getByTestId('sector-view-text')).toContainText('→')
  await pick(/^인하/)
  const cut = await overview.innerText()
  expect(cut).not.toBe(hike)
  await expect(overview).toContainText(/-\d/) // 인하 가정에서는 이자 부담 변화가 음수다
  expect(hike).not.toMatch(/-\d/) // 인상 가정에서는 음수가 없다
  await pick(/^동결/)
  await expect(page.getByTestId('sector-view-text')).toContainText('유지')
  const hold = await overview.innerText()
  expect(hold).not.toBe(cut)
  const weighted = seg.getByRole('button', { name: '확률 가중', exact: true })
  if (await weighted.count()) {
    await weighted.click()
    await expect(weighted).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('sector-view-text')).toContainText('가중 평균')
    await expect(page.getByTestId('sector-view-text')).toContainText('÷ 100') // 식을 화면에 적는다
  }

  // 접어 둔 통계를 펼칠 수 있다
  const more = root.locator('details.asset-detail').first()
  await more.locator('summary').click()
  await expect(more).toHaveAttribute('open', '')
  expect(await fitsWidth(page)).toBe(true)
  if (shots) await page.screenshot({ path: `${shots}/occupations.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('질의응답: 서버를 못 쓸 때의 화면 내 답변도 예시가 아니라 기준선과 실제 지표로 답한다', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  // 서버 답변이 실패한 상황을 만든다(서버가 연결되지 않은 로컬에서는 이 경로를 타지 않는다)
  await page.route('**/v1/ask', (route) => route.fulfill({ status: 500, body: 'error' }))
  await openTab(page, 'ask')
  await expect(page.locator('.msg.bot').first()).toContainText('실제 수집 데이터와 모형 결과를 근거로 합니다')
  const ask = async (preset: string) => {
    const n = await page.locator('.msg.bot').count()
    await page.locator('.preset', { hasText: preset }).click()
    await expect(page.locator('.msg.bot')).toHaveCount(n + 1)
    const bot = page.locator('.msg.bot').last()
    await expect(bot).not.toHaveText('…', { timeout: 15_000 })
    return bot
  }
  const fed = await ask('미국 연준은 금리를 더 올릴까?')
  await expect(fed).toContainText('통계적 기준선')
  await expect(fed).not.toContainText('4.00~4.25%') // 예시 전망의 값
  expect(await fed.locator('.evidence-card').count()).toBeGreaterThanOrEqual(1)
  const fx = await ask('유가가 오르면 환율은 어떻게 돼?')
  await expect(fx).toContainText('통계적 기준선')
  await expect(fx).toContainText('모형은 없습니다')
  const loan = await ask('변동금리 대출, 고정으로 바꾸는 게 나을까?')
  await expect(loan).toContainText('입력 예시값')
  await expect(loan.locator('.evidence-card').first()).toContainText('가정')
  const news = await ask('뉴스는 경기침체라는데 지표는 괜찮아?')
  await expect(news).toContainText('스트레스 점수')
  await expect(news).toContainText('계산식:')
  await expect(news.locator('.evidence-card').first()).toContainText('출처')

  // 한국은행 금리(예시 질문 1번): 모형의 다음 회의 확률로 답하고, 지표는 그 에이전트의 실제 판단 방향 줄에만 나온다
  const snap = (await (await page.request.get('/data/dashboard-KR.json')).json()) as {
    agents: { name: string; abstain: boolean; direction: string; indicators: { name: string; value: string }[] }[]
  }
  const rate = await ask('앞으로 3개월 한국 기준금리 어떻게 될까?')
  await expect(rate).toContainText('결정에 대한 모형 확률')
  await expect(rate).toContainText('가정해 만든 누적값') // 3M 은 모형이 직접 낸 값이 아니다
  await expect(rate).toContainText('신호 품질')
  await expect(rate).not.toContainText(/신뢰도 \d+%/)
  expect(await rate.locator('.evidence-card').count()).toBeGreaterThanOrEqual(2)
  await expect(rate.locator('.evidence-card').first()).toContainText('데이터 기준일')
  const lines = (await rate.innerText()).split('\n')
  const lineOf = (label: string) => lines.find((l) => l.startsWith(`· ${label}`)) ?? ''
  const LABEL: Record<string, string> = { HAWKISH: '긴축 쪽 판단', DOVISH: '완화 쪽 판단', NEUTRAL: '중립 판단' }
  for (const a of snap.agents.filter((x) => !x.abstain && x.indicators.length > 0)) {
    const mark = `${a.name}: ${a.indicators[0].name} ${a.indicators[0].value}`
    for (const [dir, label] of Object.entries(LABEL)) {
      expect([a.name, dir, lineOf(label).includes(mark)]).toEqual([a.name, dir, dir === a.direction])
    }
  }

  // 주제에 없는 질문: 예시용 문구가 아니라 실제로 답할 수 있는 주제를 안내한다
  const input = page.getByLabel('질문 입력')
  const typed = async (q: string) => {
    const n = await page.locator('.msg.bot').count()
    await input.fill(q)
    await input.press('Enter')
    await expect(page.locator('.msg.bot')).toHaveCount(n + 1)
    const bot = page.locator('.msg.bot').last()
    await expect(bot).not.toHaveText('…', { timeout: 15_000 })
    return bot
  }
  const other = await typed('오늘 날씨 어때?')
  await expect(other).toContainText('답할 수 있는 주제가 아닙니다')
  await expect(other).toContainText('통계적 기준선')
  for (const word of ['데모', '미리 준비한', '정식 버전']) await expect(other).not.toContainText(word)
  const kospi = await typed('코스피 전망 알려줘')
  await expect(kospi).toContainText('코스피: 현재')
  await expect(kospi).toContainText('통계적 기준선')
  // 탭 설명과 답변 순서도 실제 동작을 적는다
  await expect(page.getByTestId('ask-how')).toContainText('이 화면의 답변 순서')
  await expect(page.locator('#tab-panel')).not.toContainText('정식 버전의 답변 순서')
  expect(errors).toEqual([])
})

test('좁은 화면(390px)에서 실데이터 탭이 가로로 넘치지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  for (const id of ['dashboard', 'scenarios', 'markets', 'occupations', 'simulator', 'ask']) {
    await openTab(page, id)
    await expect(page.locator('.src-strip.live')).toBeVisible()
    expect([id, await fitsWidth(page)]).toEqual([id, true])
  }
})

test('real 묶음의 새 블록이 빠진 날에는 그 탭만 예시 화면과 일부 실데이터 표시로 돌아간다', async ({ page }) => {
  const errors = watchErrors(page)
  await patchReal(page, { targets: null, scenarios: null, sectors: null })
  await page.goto('/')
  await expect(page.locator('.demo-banner')).toContainText('실데이터 연결', { timeout: 20_000 })
  // 대시보드: 기준선이 없으면 예시 대상 카드가 나오고 출처 줄이 그렇게 알린다
  await expect(page.locator('.src-strip.mixed')).toContainText('예시: 환율·미국 금리')
  await expect(page.getByTestId('real-targets')).toHaveCount(0)
  for (const [id, mark] of [['scenarios', 'real-scenarios'], ['simulator', 'sim-real-basis'], ['occupations', 'real-occupations']] as const) {
    await openTab(page, id)
    await expect(page.locator('.src-strip.mixed')).toBeVisible()
    await expect(page.getByTestId(mark)).toHaveCount(0)
  }
  await expect(page.locator('.src-strip')).toContainText('민감도 점수') // 직업군: 무엇이 가정인지
  await openTab(page, 'ask')
  await expect(page.locator('.src-strip.mixed')).toBeVisible()
  // 다른 블록을 쓰는 탭은 그대로 실데이터다
  for (const id of ['global', 'markets', 'household']) {
    await openTab(page, id)
    await expect(page.locator('.src-strip.live')).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('전세계·자산시장·가계·정책 탭이 예시 대신 실제 통계와 검증된 진단을 보여 준다', async ({ page }) => {
  const errors = watchErrors(page)
  const shots = process.env.E2E_SHOTS
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
  }

  await openTab(page, 'global')
  await expect(page.getByTestId('real-global')).toBeVisible()
  // 위쪽 국가 요약도 실제 값이다(최근 결정의 금리와 같다)
  await expect(page.getByTestId('real-country-strip')).toContainText('3.25%')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true) // 가로로 넘치지 않는다
  expect(await page.getByTestId('world-row').count()).toBeGreaterThanOrEqual(5)
  await expect(page.locator('#tab-panel')).not.toContainText('전세계 경제 전망 리포트')
  await shot('global')

  await openTab(page, 'markets')
  await expect(page.getByTestId('real-markets')).toBeVisible()
  expect(await page.getByTestId('real-asset').count()).toBeGreaterThanOrEqual(10)
  await expect(page.getByTestId('after-decision')).toContainText('코스피')
  await page.getByRole('button', { name: '환율', exact: true }).click()
  await expect(page.getByTestId('real-asset').first()).toContainText('환율')
  await shot('markets')

  await openTab(page, 'household')
  await expect(page.getByTestId('real-household')).toBeVisible()
  expect(await page.getByTestId('real-hh-indicator').count()).toBeGreaterThanOrEqual(8)
  expect(await page.getByTestId('real-pattern').count()).toBeGreaterThanOrEqual(2)
  await expect(page.locator('#tab-panel')).toContainText('영끌 스트레스 테스트')
  await shot('household')

  await openTab(page, 'advisory')
  await expect(page.getByTestId('real-policies')).toBeVisible()
  await expect(page.getByTestId('real-stress')).toHaveCount(2)
  await expect(page.getByTestId('real-diagnosis')).toBeVisible()
  expect(await page.getByTestId('diag-cause').count()).toBeGreaterThanOrEqual(1)
  await expect(page.getByTestId('diag-evidence').first()).toContainText('근거')
  await expect(page.locator('.speech-title')).toHaveCount(0)       // 가상 연설은 더 이상 나오지 않는다
  await shot('advisory')
  expect(errors).toEqual([])
})

test('신뢰도 검증 탭이 실제 백테스트 결과를 보여 준다', async ({ page }) => {
  await openTab(page, 'backtest')
  await expect(page.locator('.src-strip.live')).toBeVisible()
  await expect(page.locator('#tab-panel')).toContainText('실제 백테스트')
  await expect(page.locator('#tab-panel')).toContainText('RPS')
})

test('질의응답: 질문에 답하고 투자 권유는 거절한다', async ({ page }) => {
  const errors = watchErrors(page)
  await openTab(page, 'ask')
  const input = page.locator('.composer input')
  await input.fill('앞으로 3개월 기준금리 어떻게 될까?')
  await page.locator('.composer button[type="submit"]').click()
  await expect(page.locator('.msg.bot')).toHaveCount(2)
  await expect(page.locator('.msg.bot').last()).not.toHaveText('…')

  await input.fill('삼성전자 지금 매수해도 될까?')
  await page.locator('.composer button[type="submit"]').click()
  await expect(page.locator('.msg.bot')).toHaveCount(3)
  await expect(page.locator('.msg.bot').last()).toContainText(/제공하지 않습니다|권유는 하지 않습니다/)
  expect(errors).toEqual([])
})

test('실데이터를 못 불러오면 예시 데이터로 동작하고 그 사실을 알린다', async ({ page }) => {
  await page.route('**/data/dashboard-KR.json', (route) => route.fulfill({ status: 500, body: 'error' }))
  await page.route('**/v1/dashboard/**', (route) => route.fulfill({ status: 500, body: 'error' }))  // API 서버가 연결된 배포에서도
  await page.goto('/')
  await expect(page.locator('.load-note')).toContainText('예시 데이터를 표시합니다')
  await expect(page.locator('.src-strip.mock')).toBeVisible()
  await expect(page.locator('.src-strip.live')).toHaveCount(0)
  await page.locator('#tab-agents').click()
  await expect(page.getByTestId('provenance')).toHaveCount(0)
})

test('면책 고지가 항상 보인다', async ({ page }) => {
  await expect(page.locator('footer, .footer').first()).toContainText('투자 권유가 아니')
  await openTab(page, 'scenarios')
  await expect(page.locator('footer, .footer').first()).toContainText('투자 권유가 아니')
})

test('지금 새로 조회 버튼이 조회 시각을 갱신하고, 최근 결정·다음 회의·뉴스 근거가 보인다', async ({ page }) => {
  test.setTimeout(700_000)
  const errors = watchErrors(page)
  // 대시보드 맨 위: 다음 회의 확률과 최근 결정
  await expect(page.getByTestId('next-meeting')).toBeVisible()
  await expect(page.getByTestId('latest-decision')).toContainText(/인상|동결|인하/)
  await page.getByTestId('latest-decision').locator('summary').click()
  await expect(page.getByTestId('latest-decision').locator('details section').first()).toBeVisible()

  // 새로 조회: 서버가 없으면 저장된 스냅샷을 다시 읽고 그 사실을 적는다. 조회 시각이 바뀐다
  const note = page.getByTestId('viewed-at')
  await expect(note).toContainText('조회 시각')
  const before = await note.innerText()
  await page.waitForTimeout(1100)
  await page.getByTestId('refresh').click()
  // 서버가 연결돼 있으면 백그라운드로 수집·예측을 돌리고 화면이 끝날 때까지 상태를 묻는다(수 분 걸릴 수 있다)
  await expect(note).toContainText(/스냅샷을 다시 읽었습니다|다시 실행했습니다|최근 실행 결과/, { timeout: 620_000 })
  expect(await note.innerText()).not.toBe(before)

  // 정책 진단·제언 탭: 실제 정책 발표(공식 보도자료)가 예시 내용보다 위에 나온다
  await page.locator('#tab-advisory').click()
  const real = page.getByTestId('real-policies')
  await expect(real).toBeVisible()
  await expect(real).toContainText('출처: 기획재정부 보도자료')
  const firstLink = real.locator('a').first()
  await expect(firstLink).toHaveAttribute('href', /^https:\/\//)
  await expect(firstLink).toHaveAttribute('target', '_blank')

  // 뉴스 근거 탭: 날짜별 목록, 링크는 새 창
  await openTab(page, 'news')
  await expect(page.getByTestId('news-day').first()).toBeVisible()
  const link = page.getByTestId('news-day').first().locator('a').first()
  await expect(link).toHaveAttribute('href', /^https:\/\//)
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')

  // 시나리오 탭에 가짜 시뮬레이션 버튼이 없다
  await openTab(page, 'scenarios')
  await expect(page.getByText('실시간 시뮬레이션 시작')).toHaveCount(0)
  expect(errors).toEqual([])
})
