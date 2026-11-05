/**
 * BYOK (Bring Your Own Key) 클라이언트 사이드 키 관리 유틸리티.
 *
 * 사용자가 입력한 API Key는 서버나 백엔드로 절대 전송되지 않으며,
 * 사용자의 브라우저 로컬 스토리지에만 저장됩니다.
 */

const STORAGE_KEY = 'macro_intelligence_api_key'
const PROVIDER_KEY = 'macro_intelligence_api_provider'

export type ApiProvider = 'aitestbed' | 'openai' | 'anthropic' | 'gemini'

export function getStoredApiKey(): string {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem(STORAGE_KEY) || ''
}

export function getStoredProvider(): ApiProvider {
  if (typeof window === 'undefined') return 'aitestbed'
  const p = localStorage.getItem(PROVIDER_KEY) as ApiProvider
  return p || 'aitestbed'
}

export function saveApiKey(key: string, provider: ApiProvider = 'aitestbed'): void {
  if (typeof window === 'undefined') return
  if (!key.trim()) {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(PROVIDER_KEY)
  } else {
    localStorage.setItem(STORAGE_KEY, key.trim())
    localStorage.setItem(PROVIDER_KEY, provider)
  }
}

export function clearApiKey(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(PROVIDER_KEY)
}

export function maskApiKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return '••••••••'
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`
}
