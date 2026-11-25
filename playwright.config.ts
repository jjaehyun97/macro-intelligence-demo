import { defineConfig } from '@playwright/test'

/**
 * E2E 테스트(tasks 9.6). 실제 브라우저(Chromium)로 주요 흐름을 확인한다.
 *   npm run e2e                                             # 개발 서버를 띄워 로컬 코드 검사
 *   E2E_BASE_URL=https://example.vercel.app npm run e2e      # 배포된 사이트 검사(서버를 띄우지 않는다)
 * 실데이터는 /data/dashboard-KR.json(정적 스냅샷)에서 읽는다.
 */
const PORT = 4173
const remote = (process.env.E2E_BASE_URL ?? '').trim()
// 배포 검사 주소는 https 만 받는다
const baseURL = /^https:\/\/[^\s/]+/.test(remote) ? remote.replace(/\/+$/, '') : `http://localhost:${PORT}`
const local = baseURL.startsWith('http://localhost')

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL, locale: 'ko-KR', viewport: { width: 1280, height: 900 } },
  ...(local
    ? {
        webServer: {
          command: `npx vite --port ${PORT} --strictPort`,
          url: baseURL,
          reuseExistingServer: true,
          timeout: 120_000,
        },
      }
    : {}),
})
