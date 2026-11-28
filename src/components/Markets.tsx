import { useState } from 'react'
import { assetClassLabel, pick, sensitivityLabel } from '../data/i18n'
import { trText } from '../data/localize'
import {
  buildWatchAsset,
  searchCatalog,
  watchCatalog,
  WATCHLIST_MAX,
  type AssetClass,
  type MarketAsset,
} from '../data/markets'
import type { ScenarioId } from '../data/mock'
import { formatRange, midpoint, upProbability, weightedMidpoint } from '../lib/markets'
import { readPref, useData, useSettings, writePref } from './Settings'
import { RealMarkets, useReal } from './RealTabs'
import { MoveMark, SectionTitle, Segmented } from './ui'

/** 저장된 관심 자산 id 목록을 읽는다. 카탈로그에 없는 값과 초과분은 버린다. */
function loadWatchlist(): string[] {
  try {
    const raw = JSON.parse(readPref('watchlist') ?? '[]')
    if (!Array.isArray(raw)) return []
    const ids = new Set(watchCatalog.map((w) => w.id))
    return raw.filter((v): v is string => typeof v === 'string' && ids.has(v)).slice(0, WATCHLIST_MAX)
  } catch {
    return []
  }
}

function Watchlist({ view }: { view: View }) {
  const { t, lang } = useSettings()
  
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [ids, setIds] = useState<string[]>(loadWatchlist)
  const save = (next: string[]) => {
    setIds(next)
    writePref('watchlist', JSON.stringify(next))
  }
  const results = searchCatalog(query, lang)
  const full = ids.length >= WATCHLIST_MAX
  const items = ids.map((id) => watchCatalog.find((w) => w.id === id)).filter((w) => w !== undefined)

  return (
    <div className="stack-col section-gap">
      <div className="card">
        <div className="card-head">
          <h3>{`${t('wl.title')} (${ids.length}/${WATCHLIST_MAX})`}</h3>
          <button type="button" className="btn primary" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? t('wl.close') : `＋ ${t('wl.toggle')}`}
          </button>
        </div>
        {open && (
          <div className="watch-panel">
            <input
              className="input"
              type="search"
              maxLength={40}
              value={query}
              placeholder={t('wl.search')}
              aria-label={t('wl.search')}
              onChange={(e) => setQuery(e.target.value)}
            />
            {results.length === 0 ? (
              <p className="small muted">{t('wl.noResult')}</p>
            ) : (
              <ul className="watch-results">
                {results.map((w) => {
                  const added = ids.includes(w.id)
                  return (
                    <li key={w.id}>
                      <span className="badge plain">{assetClassLabel(w.cls, lang)}</span>
                      <span className="small">{trText(w.name, lang)}</span>
                      <span className="tiny faint num">{w.ticker}</span>
                      <button
                        type="button"
                        className="btn"
                        disabled={added || full}
                        onClick={() => save([...ids, w.id])}
                      >
                        {added ? t('wl.added') : full ? t('wl.limit') : t('wl.add')}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
        {items.length === 0 && !open && <p className="small muted">{t('wl.empty')}</p>}
        <p className="note">{t('wl.method')}</p>
      </div>
      {items.length > 0 && (
        <div className="grid grid-3">
          {items.map((w) => (
            <div key={w.id} className="watch-card">
              <AssetCard a={buildWatchAsset(w, lang)} view={view} badge={t('wl.estimated')} />
              <button type="button" className="btn small watch-remove" onClick={() => save(ids.filter((x) => x !== w.id))}>
                {`✕ ${t('wl.remove')}`}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

type ClassFilter = 'all' | AssetClass
type View = 'expected' | ScenarioId

function moveClass(v: number): string {
  return v > 0 ? 'move-up-good' : v < 0 ? 'move-down-bad' : 'muted'
}

function signed(v: number): string {
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
}

function AssetCard({ a, view, badge }: { a: MarketAsset; view: View; badge?: string }) {
  const { scenarios } = useData()
  const { lang } = useSettings()
  
  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const value = view === 'expected' ? weightedMidpoint(a.scenarios, probs) : midpoint(a.scenarios[view])
  const scnName = view === 'expected' ? '' : scenarios.find((s) => s.id === view)?.ko
  const label =
    view === 'expected'
      ? pick(lang, {
          ko: '확률 가중 중앙값',
          en: 'Probability-weighted midpoint',
          ja: '確率加重中央値',
          zh: '概率加权中位数',
          tr: 'Olasılık ağırlıklı medyan',
          id: 'Titik tengah tertimbang probabilitas',
          vi: 'Trung điểm theo trọng số xác suất',
        })
      : pick(lang, {
          ko: `${scnName} 시 범위 ${formatRange(a.scenarios[view])}`,
          en: `${scnName} range ${formatRange(a.scenarios[view])}`,
          ja: `${scnName}時レンジ ${formatRange(a.scenarios[view])}`,
          zh: `${scnName}时区间 ${formatRange(a.scenarios[view])}`,
          tr: `${scnName} aralığı ${formatRange(a.scenarios[view])}`,
          id: `Kisaran saat ${scnName} ${formatRange(a.scenarios[view])}`,
          vi: `Biên độ khi ${scnName} ${formatRange(a.scenarios[view])}`,
        })
  const upProb = upProbability(a.scenarios, probs)
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <span className="tiny faint">{assetClassLabel(a.cls, lang)}</span>
          {badge && <span className="badge watch" style={{ marginLeft: 6 }}>{badge}</span>}
          <h3>{a.name}</h3>
        </div>
        <span className="small num muted">{a.current}</span>
      </div>
      <div className="row">
        <span className={`big num ${moveClass(value)}`}>{signed(value)}</span>
        <span className="small muted">{label}</span>
      </div>
      <p className="tiny faint">
        {pick(lang, {
          ko: `상승 시나리오 확률 합 ${upProb}% · 3개월 기준`,
          en: `Combined upside scenario probability ${upProb}% · 3M horizon`,
          ja: `上昇シナリオ確率合計 ${upProb}%・3か月基準`,
          zh: `上涨情景概率合计 ${upProb}% · 3个月基准`,
          tr: `Yükseliş senaryosu toplam olasılığı %${upProb} · 3A bazında`,
          id: `Total probabilitas skenario kenaikan ${upProb}% · basis 3 bulan`,
          vi: `Tổng xác suất các kịch bản tăng ${upProb}% · kỳ hạn 3 tháng`,
        })}
      </p>
      <div className="mini-scn">
        {scenarios.map((s) => (
          <span key={s.id} className="small">
            <span className="faint">{s.ko}</span> <span className="num">{formatRange(a.scenarios[s.id])}</span>
          </span>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        {pick(lang, {
          ko: `금리 ${sensitivityLabel(a.sensitivity.rate, lang)} · 달러 ${sensitivityLabel(a.sensitivity.usd, lang)} · 위험선호 ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          en: `Rates: ${sensitivityLabel(a.sensitivity.rate, lang)} · USD: ${sensitivityLabel(a.sensitivity.usd, lang)} · Risk appetite: ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          ja: `金利 ${sensitivityLabel(a.sensitivity.rate, lang)}・ドル ${sensitivityLabel(a.sensitivity.usd, lang)}・リスク選好 ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          zh: `利率 ${sensitivityLabel(a.sensitivity.rate, lang)} · 美元 ${sensitivityLabel(a.sensitivity.usd, lang)} · 风险偏好 ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          tr: `Faiz: ${sensitivityLabel(a.sensitivity.rate, lang)} · USD: ${sensitivityLabel(a.sensitivity.usd, lang)} · Risk iştahı: ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          id: `Suku bunga ${sensitivityLabel(a.sensitivity.rate, lang)} · Dolar ${sensitivityLabel(a.sensitivity.usd, lang)} · Selera risiko ${sensitivityLabel(a.sensitivity.risk, lang)}`,
          vi: `Lãi suất ${sensitivityLabel(a.sensitivity.rate, lang)} · Đô la ${sensitivityLabel(a.sensitivity.usd, lang)} · Khẩu vị rủi ro ${sensitivityLabel(a.sensitivity.risk, lang)}`,
        })}
      </p>
      <details className="asset-detail">
        <summary className="small">
          {pick(lang, {
            ko: '전파 경로·과거 사례·위험 보기',
            en: 'View transmission channel, historical precedent & risks',
            ja: '波及経路・過去事例・リスクを見る',
            zh: '查看传导路径、历史先例与风险',
            tr: 'Aktarım kanalı, geçmiş örnekler ve riskleri gör',
            id: 'Lihat jalur transmisi, kasus historis & risiko',
            vi: 'Xem kênh truyền dẫn, tiền lệ lịch sử và rủi ro',
          })}
        </summary>
        <p className="small">
          <strong>{pick(lang, { ko: '전파 경로: ', en: 'Transmission channel: ', ja: '波及経路: ', zh: '传导路径：', tr: 'Aktarım kanalı: ', id: 'Jalur transmisi: ', vi: 'Kênh truyền dẫn: ' })}</strong>
          {a.channel}
        </p>
        <p className="small">
          <strong>{pick(lang, { ko: '주요 변수: ', en: 'Key drivers: ', ja: '主要変数: ', zh: '主要变量：', tr: 'Temel değişkenler: ', id: 'Variabel utama: ', vi: 'Biến số chính: ' })}</strong>
          {a.drivers.join(' · ')}
        </p>
        <p className="small">
          <strong>{pick(lang, { ko: '과거 비슷한 국면: ', en: 'Historical precedent: ', ja: '過去の類似局面: ', zh: '历史相似阶段：', tr: 'Geçmiş benzer dönemler: ', id: 'Fase serupa di masa lalu: ', vi: 'Giai đoạn tương tự trong quá khứ: ' })}</strong>
          {a.history}
        </p>
        <p className="small">
          <strong>{pick(lang, { ko: '주의할 위험: ', en: 'Key risk: ', ja: '注意すべきリスク: ', zh: '需注意的风险：', tr: 'Dikkat edilmesi gereken risk: ', id: 'Risiko yang perlu diperhatikan: ', vi: 'Rủi ro cần lưu ý: ' })}</strong>
          {a.risk}
        </p>
        <p className="note">
          {pick(lang, {
            ko: `확인할 지표: ${a.watch.join(' · ')}`,
            en: `Indicators to watch: ${a.watch.join(' · ')}`,
            ja: `確認すべき指標: ${a.watch.join(' · ')}`,
            zh: `需关注指标：${a.watch.join(' · ')}`,
            tr: `İzlenecek göstergeler: ${a.watch.join(' · ')}`,
            id: `Indikator yang perlu dipantau: ${a.watch.join(' · ')}`,
            vi: `Chỉ số cần theo dõi: ${a.watch.join(' · ')}`,
          })}
        </p>
      </details>
    </div>
  )
}

/** 실데이터(실제 시세)가 있으면 그것만, 없으면 예시 화면을 보여 준다 */
export function Markets() {
  return useReal()?.markets ? <RealMarkets /> : <MarketsSample />
}

function MarketsSample() {
  const [cls, setCls] = useState<ClassFilter>('all')
  const [view, setView] = useState<View>('expected')
  const { marketAssets, sectorImpacts, linkages, scenarios, isBase, labels } = useData()
  const { lang } = useSettings()
  
  const assets = marketAssets.filter((a) => cls === 'all' || a.cls === cls)
  const cbName = isBase ? pick(lang, { ko: '한국은행', en: 'Bank of Korea', ja: '韓国銀行', zh: '韩国银行', tr: 'Kore Merkez Bankası', id: 'Bank of Korea', vi: 'Ngân hàng Trung ương Hàn Quốc' }) : labels.cb

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '자산시장 영향', en: 'Asset Market Impact', ja: '資産市場への影響', zh: '资产市场影响', tr: 'Varlık Piyasası Etkisi', id: 'Dampak Pasar Aset', vi: 'Tác động đến thị trường tài sản' })}
        desc={pick(lang, {
          ko: '기준금리 시나리오에 따라 주식·코인·원자재가 어떻게 움직일 수 있는지, 어떤 경로로 영향을 받는지 정리했습니다.',
          en: 'How equities, crypto, and commodities may move across policy rate scenarios and through which transmission channels.',
          ja: '政策金利シナリオに応じて株式・暗号資産・コモディティがどう動き得るか、どの経路で影響を受けるかを整理しました。',
          zh: '整理了不同政策利率情景下股票、加密货币与大宗商品的潜在走势及传导路径。',
          tr: 'Politika faizi senaryolarına göre hisse senedi, kripto ve emtiaların nasıl hareket edebileceği ve hangi kanallardan etkilendiği özetlenmiştir.',
          id: 'Rangkuman tentang bagaimana saham, kripto, dan komoditas dapat bergerak menurut skenario suku bunga acuan serta melalui jalur apa pengaruhnya terjadi.',
          vi: 'Tổng hợp cách cổ phiếu, tiền mã hóa và hàng hóa có thể biến động theo từng kịch bản lãi suất điều hành, cũng như kênh tác động tương ứng.',
        })}
      />

      <div className="card section-gap">
        <div className="row between">
          <Segmented
            label={pick(lang, { ko: '자산군', en: 'Asset Class', ja: '資産クラス', zh: '资产类别', tr: 'Varlık Sınıfı', id: 'Kelas Aset', vi: 'Lớp tài sản' })}
            value={cls}
            onChange={setCls}
            options={[
              { value: 'all', label: pick(lang, { ko: '전체', en: 'All', ja: 'すべて', zh: '全部', tr: 'Tümü', id: 'Semua', vi: 'Tất cả' }) },
              { value: 'equity', label: assetClassLabel('equity', lang) },
              { value: 'crypto', label: assetClassLabel('crypto', lang) },
              { value: 'commodity', label: assetClassLabel('commodity', lang) },
            ]}
          />
          <Segmented
            label={pick(lang, { ko: '시나리오', en: 'Scenario', ja: 'シナリオ', zh: '情景', tr: 'Senaryo', id: 'Skenario', vi: 'Kịch bản' })}
            value={view}
            onChange={setView}
            options={[
              { value: 'expected' as View, label: pick(lang, { ko: '확률 가중', en: 'Prob-weighted', ja: '確率加重', zh: '概率加权', tr: 'Olasılık ağırlıklı', id: 'Tertimbang probabilitas', vi: 'Theo trọng số xác suất' }) },
              ...scenarios.map((s) => ({ value: s.id as View, label: `${s.ko} ${s.prob}%` })),
            ]}
          />
        </div>
        <p className="note">
          {pick(lang, {
            ko: `범위는 그 시나리오가 실현될 때 3개월 동안의 대략적인 변동 폭(예시)이며 목표 가격이 아닙니다. 확률은 시나리오·전망 탭의 ${cbName} 3M 시나리오 확률입니다.`,
            en: `Ranges represent illustrative 3-month percentage moves if that scenario materializes, not price targets. Probabilities match the 3M ${cbName} scenario probabilities in the Scenarios tab.`,
            ja: `レンジはそのシナリオが実現した際の3か月間の概算変動幅（例示）であり、目標価格ではありません。確率はシナリオ・見通しタブの${cbName} 3Mシナリオ確率です。`,
            zh: `区间为该情景实现时3个月内的大致波动幅度（示例），并非目标价格。概率采用情景展望标签页中的${cbName} 3个月情景概率。`,
            tr: `Aralıklar ilgili senaryo gerçekleştiğinde 3 aylık yaklaşık değişim bandını (örnek) gösterir, hedef fiyat değildir. Olasılıklar Senaryolar sekmesindeki ${cbName} 3A senaryo olasılıklarıdır.`,
            id: `Kisaran menunjukkan perkiraan besaran pergerakan selama 3 bulan jika skenario tersebut terwujud (contoh), bukan target harga. Probabilitas yang dipakai adalah probabilitas skenario 3M ${cbName} pada tab Skenario & Proyeksi.`,
            vi: `Biên độ là mức biến động ước tính trong 3 tháng nếu kịch bản đó xảy ra (ví dụ), không phải giá mục tiêu. Xác suất được dùng là xác suất kịch bản 3M của ${cbName} trong tab Kịch bản & Triển vọng.`,
          })}
        </p>
      </div>

      <Watchlist view={view} />

      <div className="grid grid-3 section-gap">
        {assets.map((a) => (
          <AssetCard key={a.id} a={a} view={view} />
        ))}
      </div>

      {(cls === 'all' || cls === 'equity') && (
        <>
          <SectionTitle
            title={pick(lang, { ko: '업종별 영향', en: 'Impact by Equity Sector', ja: '業種別の影響', zh: '分行业影响', tr: 'Sektörlere Göre Etki', id: 'Dampak per Sektor', vi: 'Tác động theo ngành' })}
            desc={pick(lang, {
              ko: '같은 주식시장 안에서도 금리 경로에 따라 유리한 업종이 다릅니다.',
              en: 'Even within the same equity market, favored sectors differ depending on the interest rate path.',
              ja: '同じ株式市場内でも金利経路によって有利な業種が異なります。',
              zh: '同一股票市场内，不同利率路径下占优的行业也有所不同。',
              tr: 'Aynı hisse senedi piyasasında bile faiz patikasına göre avantajlı sektörler farklılık gösterir.',
              id: 'Dalam pasar saham yang sama pun, sektor yang diuntungkan berbeda menurut jalur suku bunga.',
              vi: 'Ngay trong cùng một thị trường chứng khoán, nhóm ngành được hưởng lợi cũng khác nhau tùy theo lộ trình lãi suất.',
            })}
          />
          <div className="card table-wrap section-gap">
            <table className="wrap-cells">
              <thead>
                <tr>
                  <th>{pick(lang, { ko: '시장', en: 'Market', ja: '市場', zh: '市场', tr: 'Piyasa', id: 'Pasar', vi: 'Thị trường' })}</th>
                  <th>{pick(lang, { ko: '업종', en: 'Sector', ja: '業種', zh: '行业', tr: 'Sektör', id: 'Sektor', vi: 'Ngành' })}</th>
                  {scenarios.map((s) => (
                    <th key={s.id} className="center">
                      {s.ko}
                    </th>
                  ))}
                  <th>{pick(lang, { ko: '이유', en: 'Rationale', ja: '理由', zh: '原因', tr: 'Gerekçe', id: 'Alasan', vi: 'Lý do' })}</th>
                </tr>
              </thead>
              <tbody>
                {sectorImpacts.map((s) => (
                  <tr key={`${s.region}-${s.sector}`}>
                    <td>
                      <span className="badge plain">{s.region}</span>
                    </td>
                    <td>{s.sector}</td>
                    {scenarios.map((sc) => (
                      <td key={sc.id} className="center">
                        <MoveMark move={s.impacts[sc.id]} />
                      </td>
                    ))}
                    <td className="small muted">{s.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <SectionTitle
        title={pick(lang, { ko: '자산 간 연결 고리', en: 'Cross-Asset Linkages', ja: '資産間の連動関係', zh: '跨资产联动关系', tr: 'Varlıklar Arası Bağlantılar', id: 'Keterkaitan Antaraset', vi: 'Mối liên kết giữa các tài sản' })}
        desc={pick(lang, {
          ko: '한 자산의 움직임이 다른 자산에 어떻게 이어지는지입니다.',
          en: 'How moves in one asset class spill over into others.',
          ja: 'ある資産の動きが他の資産にどう波及するかを示します。',
          zh: '展示一种资产的价格波动如何传导至其他资产。',
          tr: 'Bir varlıktaki hareketin diğer varlıklara nasıl yansıdığını gösterir.',
          id: 'Bagaimana pergerakan satu aset merambat ke aset lain.',
          vi: 'Cách biến động của một tài sản lan sang các tài sản khác.',
        })}
      />
      <div className="grid grid-2">
        {linkages.map((l) => (
          <div key={l.pair} className="card">
            <div className="card-head">
              <h3>{l.pair}</h3>
              <span className="badge plain">{l.relation}</span>
            </div>
            <p className="small muted">{l.meaning}</p>
          </div>
        ))}
      </div>
      <p className="note">
        {pick(lang, {
          ko: '자산 가격의 일반적인 반응을 설명하는 정보이며 특정 종목·코인·상품의 매수·매도 권유가 아닙니다. 코인과 원자재는 변동성이 매우 크고 원금 손실 위험이 있습니다.',
          en: 'This explains general asset price sensitivities and is not a recommendation to buy or sell any security, crypto asset, or commodity. Crypto assets and commodities carry high volatility and risk of principal loss.',
          ja: '資産価格の一般的な反応を説明する情報であり、特定の銘柄・暗号資産・商品の売買勧誘ではありません。暗号資産やコモディティは変動性が非常に大きく、元本割れリスクがあります。',
          zh: '以上信息仅用于说明资产价格的一般反应规律，不构成任何股票、加密货币或商品的买卖建议。加密货币与大宗商品波动极高，存在本金损失风险。',
          tr: 'Bu bilgiler varlık fiyatlarının genel tepkilerini açıklar; belirli bir hisse, kripto veya emtia için alım-satım tavsiyesi değildir. Kripto varlıklar ve emtialar yüksek oynaklık ve anapara kaybı riski taşır.',
          id: 'Informasi ini menjelaskan reaksi umum harga aset dan bukan ajakan membeli atau menjual saham, koin, atau produk tertentu. Kripto dan komoditas memiliki volatilitas sangat tinggi serta risiko kehilangan pokok.',
          vi: 'Đây là thông tin giải thích phản ứng thông thường của giá tài sản, không phải khuyến nghị mua bán cổ phiếu, tiền mã hóa hay sản phẩm cụ thể nào. Tiền mã hóa và hàng hóa biến động rất mạnh và có rủi ro mất vốn gốc.',
        })}
      </p>
    </>
  )
}
