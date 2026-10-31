/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    // vitest 5.0.5 + Windows 환경에서 테스트 파일이 'vitest'를 직접 import하면
    // 러너와 다른 모듈 인스턴스가 로드되어 describe가 실패한다. 전역 API를 쓴다.
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
