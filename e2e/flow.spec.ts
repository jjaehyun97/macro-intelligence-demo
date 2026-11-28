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

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  // 실데이터 스냅샷이 로드될 때까지 기다린다
  await expect(page.locator('.demo-banner')).toContainText('실데이터 연결', { timeout: 20_000 })
})

test('대시보드 → 근거 → 시뮬레이션 흐름이 오류 없이 이어진다', async ({ page }) => {
  const errors = watchErrors(page)

  // 대시보드: 일부 실데이터 표시와 한국은행 확률
  await expect(page.locator('.src-strip.mixed')).toBeVisible()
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

  // 시뮬레이션: 일부 실데이터 표시, 숫자 입력을 바꿔도 깨지지 않는다
  await openTab(page, 'simulator')
  await expect(page.locator('.src-strip.mixed')).toBeVisible()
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
  const expected: Record<string, string | null> = {
    dashboard: 'mixed', global: 'mock', agents: 'live', scenarios: 'mixed', markets: 'mock', advisory: 'mixed',
    occupations: 'mixed', household: 'mock', simulator: 'mixed', ask: 'mixed', backtest: 'live', news: 'live', architecture: null,
  }
  for (const id of TAB_IDS) {
    await openTab(page, id)
    await expect(page.locator('#tab-panel')).not.toBeEmpty()
    const strip = page.locator('.src-strip')
    if (expected[id] === null) await expect(strip).toHaveCount(0)
    else await expect(strip).toHaveClass(new RegExp(`\\b${expected[id]}\\b`))
  }
  // 예시 탭은 예시라고 적혀 있다
  await openTab(page, 'markets')
  await expect(page.locator('.src-strip')).toContainText('예시 데이터')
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
  await expect(real).toContainText('평가가 아닙니다')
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
