import { defineConfig } from '@playwright/test'

/**
 * E2E 테스트(tasks 9.6). 개발 서버를 띄워 실제 브라우저(Chromium)로 주요 흐름을 확인한다.
 *   npm run e2e
 * 실데이터는 public/data/dashboard-KR.json(정적 스냅샷)에서 읽으므로 외부 네트워크가 필요 없다.
 */
const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'ko-KR', viewport: { width: 1280, height: 900 } },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
