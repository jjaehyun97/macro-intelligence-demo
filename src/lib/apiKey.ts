/**
 * BYOK (Bring Your Own Key) 클라이언트 사이드 키 관리 유틸리티.
 *
 * 사용자가 입력한 API Key는 이 앱의 서버로 전송하지 않는다.
 * 저장 위치는 sessionStorage 다. 탭을 닫으면 사라지고 다른 탭과 공유되지 않는다.
 * 예전 버전이 localStorage 에 평문으로 남긴 키는 처음 접근할 때 지운다(옮기지 않는다).
 */

const STORAGE_KEY = 'macro_intelligence_api_key'
const PROVIDER_KEY = 'macro_intelligence_api_provider'
const PROVIDERS = ['aitestbed', 'openai', 'anthropic', 'gemini'] as const

export type ApiProvider = (typeof PROVIDERS)[number]

function store(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    // 예전 평문 저장분 제거. 저장소 접근이 막힌 환경(프라이빗 모드 등)에서는 예외가 날 수 있다.
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(PROVIDER_KEY)
  } catch {
    // 지울 수 없으면 넘어간다
  }
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function getStoredApiKey(): string {
  try {
    return store()?.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function getStoredProvider(): ApiProvider {
  try {
    const p = store()?.getItem(PROVIDER_KEY)
    return (PROVIDERS as readonly string[]).includes(p ?? '') ? (p as ApiProvider) : 'aitestbed'
  } catch {
    return 'aitestbed'
  }
}

export function saveApiKey(key: string, provider: ApiProvider = 'aitestbed'): void {
  const s = store()
  if (!s) return
  try {
    if (!key.trim()) {
      s.removeItem(STORAGE_KEY)
      s.removeItem(PROVIDER_KEY)
    } else {
      s.setItem(STORAGE_KEY, key.trim())
      s.setItem(PROVIDER_KEY, provider)
    }
  } catch {
    // 저장 실패(용량·차단)는 조용히 무시한다. 키는 이번 입력에만 쓰인다
  }
}

export function clearApiKey(): void {
  saveApiKey('')
}

export function maskApiKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return '••••••••'
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`
}
