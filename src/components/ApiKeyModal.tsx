import { useState, useEffect } from 'react'
import { getStoredApiKey, getStoredProvider, saveApiKey, clearApiKey, maskApiKey, type ApiProvider } from '../lib/apiKey'
import { pick } from '../data/i18n'
import { useSettings } from './Settings'

export function ApiKeyModal() {
  const { lang } = useSettings()
  const [isOpen, setIsOpen] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [provider, setProvider] = useState<ApiProvider>('aitestbed')
  const [savedKey, setSavedKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const k = getStoredApiKey()
    const p = getStoredProvider()
    setSavedKey(k)
    setApiKey(k)
    setProvider(p)
  }, [isOpen])

  const handleSave = () => {
    if (!apiKey.trim()) {
      clearApiKey()
      setSavedKey('')
      setMessage(pick(lang, {
        ko: 'API 키가 해제되었습니다.',
        en: 'API key cleared.',
        ja: 'APIキーが解除されました。',
        zh: '已清除 API 密钥。',
        tr: 'API anahtari temizlendi.',
        id: 'Kunci API telah dihapus.',
        vi: 'Đã gỡ khóa API.'
      }))
    } else {
      saveApiKey(apiKey, provider)
      setSavedKey(apiKey.trim())
      setMessage(pick(lang, {
        ko: 'API 키가 성공적으로 연결되었습니다!',
        en: 'API key successfully connected!',
        ja: 'APIキーが正常に接続されました！',
        zh: 'API 密钥连接成功！',
        tr: 'API anahtari basariyla baglandi!',
        id: 'Kunci API berhasil terhubung!',
        vi: 'Kết nối khóa API thành công!'
      }))
    }
    setTimeout(() => {
      setMessage('')
      setIsOpen(false)
    }, 1200)
  }

  const handleDisconnect = () => {
    clearApiKey()
    setSavedKey('')
    setApiKey('')
    setMessage(pick(lang, {
      ko: '연결이 해제되었습니다.',
      en: 'Disconnected.',
      ja: '接続が解除されました。',
      zh: '已断开连接。',
      tr: 'Baglanti kesildi.',
      id: 'Koneksi diputus.',
      vi: 'Đã ngắt kết nối.'
    }))
    setTimeout(() => {
      setMessage('')
      setIsOpen(false)
    }, 1000)
  }

  const isConnected = Boolean(savedKey)

  return (
    <>
      <button
        type="button"
        className={`chip ${isConnected ? 'brand' : ''}`}
        style={{
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontWeight: isConnected ? 600 : 400,
          border: isConnected ? '1px solid var(--brand)' : '1px solid var(--border)'
        }}
        onClick={() => setIsOpen(true)}
        title={pick(lang, {
          ko: '실시간 시뮬레이션을 위한 사용자 API Key 연결',
          en: 'Connect custom API Key for live scenario simulation',
          ja: 'リアルタイムシミュレーション用のAPIキー接続',
          zh: '用于实时情景模拟的 API 密钥连接',
          tr: 'Canli senaryo simulasyonu icin API anahtari bagla',
          id: 'Hubungkan API Key Anda untuk simulasi real-time',
          vi: 'Kết nối API Key của bạn để chạy mô phỏng thời gian thực'
        })}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: isConnected ? 'var(--ok, #10b981)' : 'var(--muted, #94a3b8)',
            display: 'inline-block'
          }}
        />
        <span>
          {isConnected
            ? pick(lang, { ko: 'API 연결됨', en: 'API Connected', ja: 'API接続中', zh: 'API 已连接', tr: 'API Bagli', id: 'API Terhubung', vi: 'Đã kết nối API' })
            : pick(lang, { ko: '🔑 API 연결', en: '🔑 Connect API', ja: '🔑 API接続', zh: '🔑 连接 API', tr: '🔑 API Bagla', id: '🔑 Hubungkan API', vi: '🔑 Kết nối API' })}
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false)
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: 480,
              width: '100%',
              backgroundColor: 'var(--surface, #1e293b)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
              borderRadius: 12,
              padding: 24,
              border: '1px solid var(--border)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>🔑</span>
                <span>
                  {pick(lang, {
                    ko: 'API Key 연결 설정 (BYOK)',
                    en: 'API Key Connection (BYOK)',
                    ja: 'APIキー接続設定 (BYOK)',
                    zh: 'API 密钥连接设置 (BYOK)',
                    tr: 'API Anahtari Baglanti Ayari (BYOK)',
                    id: 'Pengaturan Koneksi API Key (BYOK)',
                    vi: 'Thiết lập kết nối API Key (BYOK)'
                  })}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  color: 'var(--muted)'
                }}
              >
                ✕
              </button>
            </div>

            <p style={{ fontSize: '0.88rem', color: 'var(--muted)', margin: '0 0 16px 0', lineHeight: 1.5 }}>
              {pick(lang, {
                ko: 'API Key를 연결하면 시나리오 탭에서 최신 거시경제 데이터를 바탕으로 실시간 예측 시뮬레이션을 실행할 수 있습니다.',
                en: 'Connecting your API Key enables live scenario simulation based on current macroeconomic data.',
                ja: 'APIキーを接続すると、最新のマクロ経済データに基づくリアルタイム予測シミュレーションを実行できます。',
                zh: '连接 API 密钥后，可在情景标签页基于最新宏观经济数据运行实时预测模拟。',
                tr: 'API anahtarinizi baglayarak guncel makroekonomik verilere dayali canli senaryo simulasyonunu calistirabilirsiniz.',
                id: 'Dengan menghubungkan API Key, Anda dapat menjalankan simulasi prakiraan real-time berbasis data makroekonomi terbaru di tab Skenario.',
                vi: 'Khi kết nối API Key, bạn có thể chạy mô phỏng dự báo thời gian thực dựa trên dữ liệu kinh tế vĩ mô mới nhất tại tab Kịch bản.'
              })}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                {pick(lang, { ko: '게이트웨이 / 제공자', en: 'Provider / Gateway', ja: 'プロバイダー', zh: '提供商', tr: 'Saglayici', id: 'Gateway / Penyedia', vi: 'Cổng kết nối / Nhà cung cấp' })}
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as ApiProvider)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'var(--bg, #0f172a)',
                  color: 'inherit',
                  fontSize: '0.9rem'
                }}
              >
                <option value="aitestbed">
                  {pick(lang, {
                    ko: '모두의 AI 실험실 (AITESTBED Gateway)',
                    en: 'Modoo AI Testbed (AITESTBED Gateway)',
                    ja: 'Modoo AI Testbed (AITESTBED Gateway)',
                    zh: 'Modoo AI Testbed (AITESTBED Gateway)',
                    tr: 'Modoo AI Testbed (AITESTBED Gateway)',
                    id: 'Modoo AI Testbed (AITESTBED Gateway)',
                    vi: 'Modoo AI Testbed (AITESTBED Gateway)'
                  })}
                </option>
                <option value="openai">OpenAI (GPT-4o / o1)</option>
                <option value="anthropic">Anthropic (Claude 3.5 Sonnet / Fable)</option>
                <option value="gemini">Google Gemini (Gemini 2.0 / 1.5 Pro)</option>
              </select>

              <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                <span>{pick(lang, { ko: 'API Key 입력', en: 'API Key', ja: 'APIキー入力', zh: '输入 API 密钥', tr: 'API Anahtari', id: 'Masukkan API Key', vi: 'Nhập API Key' })}</span>
                {isConnected && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--ok, #10b981)', fontWeight: 'normal' }}>
                    ● {maskApiKey(savedKey)}
                  </span>
                )}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showKey ? 'text' : 'password'}
                  placeholder="aitestbed-... / sk-..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '8px 40px 8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                    background: 'var(--bg, #0f172a)',
                    color: 'inherit',
                    fontSize: '0.9rem',
                    fontFamily: showKey ? 'monospace' : 'inherit'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    color: 'var(--muted)'
                  }}
                >
                  {showKey ? '🙈' : '👁️'}
                </button>
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 6,
                  backgroundColor: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.2)',
                  fontSize: '0.8rem',
                  lineHeight: 1.4,
                  color: 'var(--muted)'
                }}
              >
                🔒 {pick(lang, {
                  ko: '보안 안내: 입력하신 API Key는 외부 서버로 전송되지 않으며, 이 탭의 세션 저장소에만 보관되어 탭을 닫으면 지워집니다.',
                  en: 'Security Notice: Your API Key is never sent to our servers and is kept only in the sessionStorage of this tab and is erased when the tab closes.',
                  ja: 'セキュリティ通知: 入力されたAPIキーはサーバーへ送信されず、このタブのsessionStorageにのみ保存され、タブを閉じると消去されます。',
                  zh: '安全提示: 您输入的 API 密钥绝不会发送至服务器，仅保存在当前标签页的 sessionStorage 中，关闭标签页后即被清除。',
                  tr: 'Guvenlik Uyarisi: API anahtariniz sunucuya iletilmez, yalnızca bu sekmenin sessionStorage alanında tutulur ve sekme kapanınca silinir.',
                  id: 'Info keamanan: API Key yang Anda masukkan tidak dikirim ke server eksternal dan hanya disimpan di sessionStorage tab ini dan terhapus saat tab ditutup.',
                  vi: 'Lưu ý bảo mật: API Key bạn nhập không được gửi tới máy chủ bên ngoài và chỉ được lưu trong sessionStorage của tab này và bị xóa khi đóng tab.'
                })}
              </div>

              {message && (
                <div style={{ color: 'var(--ok, #10b981)', fontSize: '0.85rem', fontWeight: 600, textAlign: 'center' }}>
                  {message}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {isConnected && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 6,
                    border: '1px solid var(--warn, #ef4444)',
                    background: 'transparent',
                    color: 'var(--warn, #ef4444)',
                    cursor: 'pointer',
                    fontSize: '0.88rem'
                  }}
                >
                  {pick(lang, { ko: '연결 해제', en: 'Disconnect', ja: '接続解除', zh: '断开连接', tr: 'Baglantiyi Kes', id: 'Putuskan Koneksi', vi: 'Ngắt kết nối' })}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                  fontSize: '0.88rem'
                }}
              >
                {pick(lang, { ko: '취소', en: 'Cancel', ja: 'キャンセル', zh: '取消', tr: 'Iptal', id: 'Batal', vi: 'Hủy' })}
              </button>
              <button
                type="button"
                onClick={handleSave}
                style={{
                  padding: '8px 16px',
                  borderRadius: 6,
                  border: 'none',
                  background: 'var(--brand, #3b82f6)',
                  color: '#fff',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.88rem'
                }}
              >
                {pick(lang, { ko: '저장 및 연결', en: 'Save & Connect', ja: '保存・接続', zh: '保存并连接', tr: 'Kaydet ve Baglan', id: 'Simpan & Hubungkan', vi: 'Lưu và kết nối' })}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
