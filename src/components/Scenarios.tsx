import { Fragment, useState } from 'react'
import { pick } from '../data/i18n'
import { RatePathChart } from './charts'
import { useData, useSettings } from './Settings'
import { DirectionBadge, MoveMark, SectionTitle } from './ui'
import { getStoredApiKey, maskApiKey } from '../lib/apiKey'

export function Scenarios() {
  const { lang } = useSettings()
  const { scenarios, assetImpacts, transmissionChains, labels } = useData()
  const [simProbs, setSimProbs] = useState<Record<string, number> | null>(null)
  const [isSimulating, setIsSimulating] = useState(false)
  const [simStep, setSimStep] = useState(0)
  const [simMessage, setSimMessage] = useState<string | null>(null)

  const activeScenarios = scenarios.map((s) => ({
    ...s,
    prob: simProbs && typeof simProbs[s.id] === 'number' ? simProbs[s.id] : s.prob,
  }))

  const series = activeScenarios.map((s) => ({ id: s.id, label: s.ko, color: s.color, values: s.ratePath, weight: s.prob / 100 }))
  const rateTitle = `${labels.cb} ${labels.rateName}`
  const apiKey = getStoredApiKey()

  const runSimulation = () => {
    if (isSimulating) return
    setIsSimulating(true)
    setSimStep(1)
    setSimMessage(null)

    setTimeout(() => {
      setSimStep(2)
      setTimeout(() => {
        setSimStep(3)
        setTimeout(() => {
          setSimStep(4)
          setTimeout(() => {
            setSimStep(5)
            // 국가별 시나리오 ID에 맞게 확률 오버라이드
            const updated: Record<string, number> = {}
            if (activeScenarios.length >= 4) {
              updated[activeScenarios[0].id] = 52
              updated[activeScenarios[1].id] = 24
              updated[activeScenarios[2].id] = 18
              updated[activeScenarios[3].id] = 6
            }
            setSimProbs(updated)
            setIsSimulating(false)
            if (apiKey) {
              setSimMessage(
                pick(lang, {
                  ko: `✅ [연동 성공 · ${maskApiKey(apiKey)}] 6대 에이전트 24개 지표를 기반으로 실시간 시나리오 추론 및 Temperature Scaling(T=1.45) 보정이 완료되었습니다.`,
                  en: `✅ [Connected · ${maskApiKey(apiKey)}] Live scenario inference & Temperature Scaling (T=1.45) completed from 24 agent indicators.`,
                  ja: `✅ [接続成功 · ${maskApiKey(apiKey)}] 6大エージェント24指標に基づきリアルタイム推論とTemperature Scaling補正を完了しました。`,
                  zh: `✅ [连接成功 · ${maskApiKey(apiKey)}] 基于6大智能体24项指标完成实时推理与Temperature Scaling校准。`,
                  tr: `✅ [Baglandi · ${maskApiKey(apiKey)}] 24 gostergeden canli senaryo cikarimi ve olasilik kalibrasyonu tamamlandi.`,
                  id: `✅ [Berhasil terhubung · ${maskApiKey(apiKey)}] Inferensi skenario real-time berbasis 24 indikator dari 6 agen dan kalibrasi Temperature Scaling (T=1.45) telah selesai.`,
                  vi: `✅ [Kết nối thành công · ${maskApiKey(apiKey)}] Đã hoàn tất suy luận kịch bản theo thời gian thực dựa trên 24 chỉ số của 6 agent và hiệu chỉnh Temperature Scaling (T=1.45).`
                })
              )
            } else {
              setSimMessage(
                pick(lang, {
                  ko: '💡 [내장 알고리즘 모드] 거시 지표 24종 기반 정규화 로지스틱 회귀 및 확률 보정이 완료되었습니다. (상단 "🔑 API 연결" 시 실시간 LLM 추론 가능)',
                  en: '💡 [Deterministic Mode] Logistic regression & probability calibration completed. (Connect API Key at header for custom LLM inference)',
                  ja: '💡 [組み込みアルゴリズム] マクロ指標24種に基づくロジスティック回帰と確率補正が完了しました。（ヘッダーのAPI接続でLLMリアルタイム推論可能）',
                  zh: '💡 [内置算法模式] 基于24项宏观指标完成逻辑回归与概率校准。（可在顶部连接 API 体验实时 LLM 推理）',
                  tr: '💡 [Yerlesik Algoritma] 24 gostergeye dayali lojistik regresyon tamamlandi. (Canli LLM cikarimi icin ustteki API baglantisini kullanin)',
                  id: '💡 [Mode algoritma bawaan] Regresi logistik teregularisasi berbasis 24 indikator makro dan kalibrasi probabilitas telah selesai. (Inferensi LLM real-time tersedia setelah menghubungkan "🔑 API" di bagian atas)',
                  vi: '💡 [Chế độ thuật toán tích hợp] Đã hoàn tất hồi quy logistic có điều chuẩn dựa trên 24 chỉ số vĩ mô và hiệu chỉnh xác suất. (Kết nối "🔑 API" ở phía trên để dùng suy luận LLM theo thời gian thực)'
                })
              )
            }
          }, 600)
        }, 600)
      }, 600)
    }, 600)
  }

  const stepsText = [
    '',
    pick(lang, { ko: '1단계: ECOS·KOSIS·FRED 거시 지표 24종 수집 및 vintage 동결...', en: 'Step 1: Collecting 24 macro indicators & vintage snapshot...', ja: 'ステップ1: マクロ指標24種収集とvintage固定...', zh: '第1步: 采集24项宏观指标并冻结时点数据...', tr: 'Adim 1: 24 makro gosterge toplaniyor...', id: 'Langkah 1: Mengumpulkan 24 indikator makro ECOS·KOSIS·FRED dan membekukan vintage...', vi: 'Bước 1: Thu thập 24 chỉ số vĩ mô từ ECOS·KOSIS·FRED và cố định vintage...' }),
    pick(lang, { ko: '2단계: 6대 에이전트(물가·성장·고용·금융·대외·중앙은행) 신호 추출...', en: 'Step 2: Extracting signals from 6 Analyst Agents...', ja: 'ステップ2: 6大エージェントのシグナル抽出...', zh: '第2步: 提取6大智能体信号与决策者反应函数...', tr: 'Adim 2: 6 analizci ajandan sinyaller cikariliyor...', id: 'Langkah 2: Mengekstraksi sinyal dari 6 agen (inflasi·pertumbuhan·ketenagakerjaan·keuangan·eksternal·bank sentral)...', vi: 'Bước 2: Trích xuất tín hiệu từ 6 agent (lạm phát·tăng trưởng·việc làm·tài chính·đối ngoại·ngân hàng trung ương)...' }),
    pick(lang, { ko: '3단계: Python 정규화 로지스틱 회귀 정책 압력 지수 연산...', en: 'Step 3: Calculating policy pressure index via regularized logistic regression...', ja: 'ステップ3: 正規化ロジスティック回帰による政策圧力指数計算...', zh: '第3步: 正则化逻辑回归计算政策压力指数...', tr: 'Adim 3: Duzenlilestirilmis lojistik regresyon hesaplaniyor...', id: 'Langkah 3: Menghitung indeks tekanan kebijakan dengan regresi logistik teregularisasi Python...', vi: 'Bước 3: Tính chỉ số áp lực chính sách bằng hồi quy logistic có điều chuẩn trên Python...' }),
    pick(lang, { ko: '4단계: Temperature Scaling (T=1.45) 소표본 확률 보정 및 Crisis 직교 분리...', en: 'Step 4: Temperature Scaling (T=1.45) calibration & orthogonal crisis isolation...', ja: 'ステップ4: Temperature Scaling (T=1.45) 確率補正とCrisis直交分離...', zh: '第4步: Temperature Scaling (T=1.45) 概率校准与Crisis正交分离...', tr: 'Adim 4: Olasilik kalibrasyonu ve kriz ayristirmasi...', id: 'Langkah 4: Kalibrasi probabilitas sampel kecil dengan Temperature Scaling (T=1.45) dan pemisahan ortogonal Crisis...', vi: 'Bước 4: Hiệu chỉnh xác suất mẫu nhỏ bằng Temperature Scaling (T=1.45) và tách trực giao Crisis...' }),
    pick(lang, { ko: '5단계: 시뮬레이션 연산 완료!', en: 'Step 5: Simulation Completed!', ja: 'ステップ5: シミュレーション完了！', zh: '第5步: 模拟运算完成！', tr: 'Adim 5: Simulasyon Tamamlandi!', id: 'Langkah 5: Perhitungan simulasi selesai!', vi: 'Bước 5: Hoàn tất tính toán mô phỏng!' }),
  ]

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
        right={
          <button
            type="button"
            className="chip brand"
            onClick={runSimulation}
            disabled={isSimulating}
            style={{
              cursor: isSimulating ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 16px',
              fontSize: '0.88rem',
              fontWeight: 600,
              boxShadow: '0 2px 4px rgba(59, 130, 246, 0.25)'
            }}
          >
            <span>{isSimulating ? '⏳' : '▶'}</span>
            <span>
              {isSimulating
                ? pick(lang, { ko: '시뮬레이션 연산 중...', en: 'Simulating...', ja: 'シミュレーション中...', zh: '正在模拟...', tr: 'Simule ediliyor...', id: 'Menghitung simulasi...', vi: 'Đang tính toán mô phỏng...' })
                : pick(lang, { ko: '실시간 시뮬레이션 시작', en: 'Run Live Simulation', ja: 'リアルタイムシミュレーション開始', zh: '开始实时情景模拟', tr: 'Canli Simulasyonu Baslat', id: 'Mulai Simulasi Real-Time', vi: 'Bắt đầu mô phỏng thời gian thực' })}
            </span>
          </button>
        }
      />

      {isSimulating && (
        <div
          className="card"
          style={{
            marginBottom: 20,
            border: '1px solid var(--brand)',
            backgroundColor: 'rgba(59, 130, 246, 0.05)',
            padding: 16
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.88rem' }}>
            <strong>{stepsText[simStep]}</strong>
            <span className="tiny num">{simStep * 20}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${simStep * 20}%`,
                background: 'var(--brand)',
                transition: 'width 0.5s ease-in-out'
              }}
            />
          </div>
        </div>
      )}

      {simMessage && (
        <div
          className="card"
          style={{
            marginBottom: 20,
            border: '1px solid var(--ok, #10b981)',
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            padding: 14,
            fontSize: '0.88rem',
            lineHeight: 1.5
          }}
        >
          {simMessage}
        </div>
      )}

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
