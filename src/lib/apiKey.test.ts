import { clearApiKey, getStoredApiKey, getStoredProvider, maskApiKey, saveApiKey } from './apiKey'

const KEY = 'macro_intelligence_api_key'
const PROVIDER = 'macro_intelligence_api_provider'

/** jsdom 없이 쓰는 최소 Storage 대역 */
class FakeStorage {
  data = new Map<string, string>()
  blocked = false
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (this.blocked) throw new Error('blocked')
    this.data.set(k, v)
  }
  removeItem(k: string) {
    this.data.delete(k)
  }
}

describe('apiKey (BYOK)', () => {
  let local: FakeStorage
  let session: FakeStorage

  beforeEach(() => {
    local = new FakeStorage()
    session = new FakeStorage()
    vi.stubGlobal('window', { localStorage: local, sessionStorage: session })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('stores the key in sessionStorage only, trimmed', () => {
    saveApiKey('  sk-test-1234567890  ', 'openai')
    expect(session.getItem(KEY)).toBe('sk-test-1234567890')
    expect(local.getItem(KEY)).toBeNull()
    expect(getStoredApiKey()).toBe('sk-test-1234567890')
    expect(getStoredProvider()).toBe('openai')
  })

  it('deletes a legacy plaintext key from localStorage without migrating it', () => {
    local.setItem(KEY, 'legacy-secret')
    local.setItem(PROVIDER, 'gemini')
    expect(getStoredApiKey()).toBe('')
    expect(local.getItem(KEY)).toBeNull()
    expect(local.getItem(PROVIDER)).toBeNull()
    expect(getStoredProvider()).toBe('aitestbed')
  })

  it('clears on empty input and on clearApiKey', () => {
    saveApiKey('abc', 'anthropic')
    saveApiKey('   ')
    expect(getStoredApiKey()).toBe('')
    saveApiKey('abc')
    clearApiKey()
    expect(session.getItem(KEY)).toBeNull()
    expect(session.getItem(PROVIDER)).toBeNull()
  })

  it('falls back to the default provider for unknown stored values', () => {
    session.setItem(PROVIDER, '<script>')
    expect(getStoredProvider()).toBe('aitestbed')
  })

  it('survives blocked or missing storage', () => {
    session.blocked = true
    expect(() => saveApiKey('abc')).not.toThrow()
    expect(getStoredApiKey()).toBe('')
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('denied')
      },
      get sessionStorage(): never {
        throw new Error('denied')
      },
    })
    expect(() => saveApiKey('abc')).not.toThrow()
    expect(getStoredApiKey()).toBe('')
    expect(getStoredProvider()).toBe('aitestbed')
  })

  it('does nothing without a window (SSR)', () => {
    vi.unstubAllGlobals()
    expect(getStoredApiKey()).toBe('')
    expect(() => saveApiKey('abc')).not.toThrow()
  })

  it('masks keys', () => {
    expect(maskApiKey('')).toBe('')
    expect(maskApiKey('short')).toBe('••••••••')
    expect(maskApiKey('sk-1234567890abcd')).toBe('sk-1••••••••abcd')
  })
})
