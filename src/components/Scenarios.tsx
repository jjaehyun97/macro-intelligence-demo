import { Fragment } from 'react'
import { pick } from '../data/i18n'
import { RatePathChart } from './charts'
import { useRealMore } from './RealDashboardParts'
import { RealScenarios } from './RealScenarioParts'
import { useData, useSettings } from './Settings'
import { DirectionBadge, MoveMark, SectionTitle } from './ui'

/** 가정 경로와 과거 집계(real.scenarios)가 오면 실데이터 화면, 없으면 기존 예시 화면 */
export function Scenarios() {
  const { scenarios, transmission } = useRealMore()
  return scenarios ? <RealScenarios real={scenarios} transmission={transmission} /> : <ScenariosSample />
}

function ScenariosSample() {
  const { lang } = useSettings()
  const { scenarios, assetImpacts, transmissionChains, labels } = useData()
  const activeScenarios = scenarios

  const series = activeScenarios.map((s) => ({ id: s.id, label: s.ko, color: s.color, values: s.ratePath, weight: s.prob / 100 }))
  const rateTitle = `${labels.cb} ${labels.rateName}`
  const ui = pick(lang, {
    ko: {
      title: '4대 시나리오',
      desc: `${rateTitle} 3M 기준 확률입니다. 네 시나리오의 합은 100%입니다.`,
      after12m: (v: string) => `12개월 후 ${labels.rateName} ${v}%`,
      pathTitle: `시나리오별 ${labels.rateName} 경로`,
      pathNote: '선 두께는 시나리오 확률에 비례합니다. 경로는 대표 경로이고, 기간별 확률은 예측 엔진이 따로 계산합니다.',
      chainTitle: '전파 경로',
      impactTitle: '시나리오별 자산 영향 방향',
      impactBadge: '정보 제공용 · 매수/매도 권유 아님',
      thAsset: '자산',
      impactNote:
        '▲ 상승 · ▼ 하락 · − 큰 변화 없음. 주식·코인·원자재의 범위·전파 경로·업종별 영향은 "자산시장 영향" 탭에서 자세히 봅니다. 정식 서비스에서는 경제 전망과 투자 판단을 분리해서 보여주고, 규제 검토를 거쳐 범위를 정합니다.',
    },
    en: {
      title: 'Four Core Scenarios',
      desc: `3M scenario probabilities for ${rateTitle}. The four scenarios sum to 100%.`,
      after12m: (v: string) => `${labels.rateName} in 12M: ${v}%`,
      pathTitle: `${labels.rateName} Path by Scenario`,
      pathNote: 'Line thickness is proportional to scenario probability. Paths show representative trajectories; horizon probabilities are computed separately by the Forecast Engine.',
      chainTitle: 'Transmission Channels',
      impactTitle: 'Asset Direction by Scenario',
      impactBadge: 'For Information Only · Not Buy/Sell Advice',
      thAsset: 'Asset',
      impactNote:
        '▲ Up · ▼ Down · − Flat. Detailed ranges, transmission channels, and sector impacts across equities, crypto, and commodities are available in the "Markets" tab. In production, macroeconomic forecasts are strictly separated from investment advice.',
    },
    ja: {
      title: '4大シナリオ',
      desc: `${rateTitle}の3M基準確率です。4つのシナリオの合計は100%です。`,
      after12m: (v: string) => `12か月後の${labels.rateName} ${v}%`,
      pathTitle: `シナリオ別 ${labels.rateName} パス`,
      pathNote: '線の太さはシナリオ確率に比例します。パスは代表経路であり、期間別確率は予測エンジンが別途計算します。',
      chainTitle: '波及経路',
      impactTitle: 'シナリオ別資産影響の方向',
      impactBadge: '情報提供用 · 売買勧誘ではありません',
      thAsset: '資産',
      impactNote:
        '▲ 上昇 · ▼ 下落 · − 横ばい。株式・暗号資産・コモディティのレンジ、波及経路、業種別影響は「資産市場」タブで詳しく確認できます。',
    },
    zh: {
      title: '四大情景展望',
      desc: `基于${rateTitle} 3M的概率分布，四个情景概率之和为100%。`,
      after12m: (v: string) => `12个月后${labels.rateName} ${v}%`,
      pathTitle: `各情景${labels.rateName}路径`,
      pathNote: '线条粗细与情景概率成正比。路径为代表性轨迹，各期限概率由预测引擎单独计算。',
      chainTitle: '传导路径',
      impactTitle: '各情景资产影响方向',
      impactBadge: '仅供参考 · 非买卖建议',
      thAsset: '资产',
      impactNote: '▲ 上涨 · ▼ 下跌 · − 基本持平。股票、加密货币、大宗商品的波动区间、传导路径及行业影响详见“资产市场”标签页。',
    },
    tr: {
      title: 'Dort Temel Senaryo',
      desc: `${rateTitle} 3A bazli senaryo olasiliklaridir. Dort senaryonun toplami %100'dur.`,
      after12m: (v: string) => `12 ay sonra ${labels.rateName}: %${v}`,
      pathTitle: `Senaryolara Gore ${labels.rateName} Patikasi`,
      pathNote: 'Cizgi kalinligi senaryo olasiligiyla orantilidir. Patikalar temsili olup vadeye gore olasiliklar Tahmin Motoru tarafindan ayrica hesaplanir.',
      chainTitle: 'Aktarim Kanallari',
      impactTitle: 'Senaryolara Gore Varlik Yonu',
      impactBadge: 'Bilgi Amaclidir · Al/Sat Tavsiyesi Degildir',
      thAsset: 'Varlik',
      impactNote: '▲ Yukselis · ▼ Dusus · − Yatay. Hisse, kripto ve emtia araliklari, aktarim kanallari ve sektor etkileri "Piyasalar" sekmesinde yer alir.',
    },
    id: {
      title: 'Empat Skenario Utama',
      desc: `Probabilitas ${rateTitle} berbasis 3M. Jumlah keempat skenario adalah 100%.`,
      after12m: (v: string) => `${labels.rateName} setelah 12 bulan: ${v}%`,
      pathTitle: `Jalur ${labels.rateName} per Skenario`,
      pathNote: 'Ketebalan garis sebanding dengan probabilitas skenario. Jalur yang ditampilkan adalah jalur representatif; probabilitas per horizon dihitung terpisah oleh mesin prediksi.',
      chainTitle: 'Jalur Transmisi',
      impactTitle: 'Arah Dampak Aset per Skenario',
      impactBadge: 'Hanya untuk informasi · Bukan ajakan beli/jual',
      thAsset: 'Aset',
      impactNote:
        '▲ Naik · ▼ Turun · − Tidak banyak berubah. Kisaran, jalur transmisi, dan dampak per sektor untuk saham, kripto, dan komoditas dapat dilihat secara rinci pada tab "Dampak Pasar Aset". Pada layanan resmi, proyeksi ekonomi dan penilaian investasi ditampilkan terpisah, dan cakupannya ditetapkan setelah tinjauan regulasi.',
    },
    vi: {
      title: 'Bốn kịch bản chính',
      desc: `Xác suất của ${rateTitle} theo kỳ hạn 3M. Tổng xác suất của bốn kịch bản là 100%.`,
      after12m: (v: string) => `${labels.rateName} sau 12 tháng: ${v}%`,
      pathTitle: `Lộ trình ${labels.rateName} theo kịch bản`,
      pathNote: 'Độ dày của đường tỷ lệ thuận với xác suất kịch bản. Đây là lộ trình đại diện; xác suất theo từng kỳ hạn do bộ máy dự báo tính riêng.',
      chainTitle: 'Kênh truyền dẫn',
      impactTitle: 'Hướng tác động lên tài sản theo kịch bản',
      impactBadge: 'Chỉ nhằm cung cấp thông tin · Không phải khuyến nghị mua/bán',
      thAsset: 'Tài sản',
      impactNote:
        '▲ Tăng · ▼ Giảm · − Không thay đổi đáng kể. Biên độ, kênh truyền dẫn và tác động theo ngành của cổ phiếu, tiền mã hóa và hàng hóa được trình bày chi tiết trong tab "Tác động đến thị trường tài sản". Ở dịch vụ chính thức, triển vọng kinh tế và nhận định đầu tư được hiển thị tách biệt, và phạm vi được xác định sau khi rà soát quy định.',
    },
  })

  return (
    <>
      <SectionTitle
        title={ui.title}
        desc={ui.desc}
      />

      <div className="grid grid-4">
        {activeScenarios.map((s) => (
          <article key={s.id} className="card scenario" style={{ borderTopColor: s.color }}>
            <div className="card-head">
              <div>
                <h3>{lang === 'ko' ? s.ko : s.name}</h3>
                <span className="tiny muted">{lang === 'ko' ? '' : s.ko}</span>
              </div>
              <span className="big num" style={{ color: s.color }}>
                {s.prob}%
              </span>
            </div>
            <p className="small">{s.summary}</p>
            <ul>
              {s.triggers.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="note">{ui.after12m(s.ratePath[s.ratePath.length - 1].toFixed(2))}</p>
          </article>
        ))}
      </div>

      <div className="grid grid-wide">
        <div className="card">
          <h3>{ui.pathTitle}</h3>
          <RatePathChart series={series} />
          <div className="legend">
            {activeScenarios.map((s) => (
              <span key={s.id}>
                <i style={{ background: s.color }} />
                {`${s.ko} ${s.prob}%`}
              </span>
            ))}
          </div>
          <p className="note">{ui.pathNote}</p>
        </div>

        <div className="card">
          <h3>{ui.chainTitle}</h3>
          <div className="stack-col" style={{ gap: 16 }}>
            {transmissionChains.map((c) => (
              <div key={c.title}>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <strong className="small">{c.title}</strong>
                  <DirectionBadge direction={c.direction} />
                </div>
                <div className="chain">
                  {c.steps.map((st, i) => (
                    <Fragment key={st.label}>
                      {i > 0 && <span className="chain-arrow">→</span>}
                      <span className="chain-step">
                        <MoveMark move={st.move} /> {st.label}
                        <small>{st.detail}</small>
                      </span>
                    </Fragment>
                  ))}
                </div>
                <p className="tiny muted" style={{ marginTop: 6 }}>
                  {c.effect}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{ui.impactTitle}</h3>
          <span className="badge watch">{ui.impactBadge}</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{ui.thAsset}</th>
                {activeScenarios.map((s) => (
                  <th key={s.id}>{lang === 'ko' ? s.ko : s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assetImpacts.map((a) => (
                <tr key={a.asset}>
                  <td>
                    <strong>{a.asset}</strong>
                  </td>
                  {activeScenarios.map((s) => {
                    const move = a.impacts ? a.impacts[s.id as keyof typeof a.impacts] : undefined
                    return (
                      <td key={s.id} className="center">
                        {move ? <MoveMark move={move} /> : '-'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note" style={{ marginTop: 12 }}>
          {ui.impactNote}
        </p>
      </div>
    </>
  )
}
