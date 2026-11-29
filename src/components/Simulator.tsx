import { useMemo, useState } from 'react'
import { pick } from '../data/i18n'
import { compareLoanScenarios } from '../lib/finance'
import { formatMoney, formatPct, formatSignedMoney } from '../lib/format'
import { realLoanRate, scenarioProbText, withRealPaths, type RealScenarios, type ValuePoint } from '../lib/liveTargets'
import { two } from './LiveBrief'
import { useRealMore } from './RealDashboardParts'
import { useReal } from './RealTabs'
import { useData, useSettings } from './Settings'
import { SectionTitle } from './ui'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
}

/** 슬라이더와 숫자 입력을 함께 쓰는 필드. 범위를 벗어나거나 숫자가 아닌 값은 받지 않는다. */
export function NumberField({ label, value, min, max, step, display, onChange }: NumberFieldProps) {
  const { lang } = useSettings()
  
  const handle = (raw: string) => {
    const n = Number(raw)
    if (raw.trim() !== '' && Number.isFinite(n)) onChange(clamp(n, min, max))
  }
  return (
    <label className="field">
      <span className="field-label">
        {label}
        <strong>{display}</strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => handle(e.target.value)} />
      <input
        className="input num"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => handle(e.target.value)}
        aria-label={pick(lang, {
          ko: `${label} 직접 입력`,
          en: `${label} numeric input`,
          ja: `${label} 直接入力`,
          zh: `${label} 直接输入`,
          tr: `${label} doğrudan giriş`,
          id: `Input langsung ${label}`,
          vi: `Nhập trực tiếp ${label}`,
        })}
      />
    </label>
  )
}

/** 실제 값에서 가져온 계산의 출발점: 현재 기준금리와 시나리오 가정 경로, 대출 금리 통계(없으면 null) */
export interface SimBasis {
  scenarios: RealScenarios
  loanRate: (ValuePoint & { name: string }) | null
}

/**
 * real.scenarios 가 오면 금리 경로를 정의된 가정 경로로, 금리 칸의 시작값을 실제 대출 금리 통계로 바꾼다.
 * 계산 자체는 사용자가 넣은 값으로 하는 단순 계산이다.
 */
export function Simulator() {
  const real = useReal()
  const more = useRealMore()
  const basis: SimBasis | null = more.scenarios ? { scenarios: more.scenarios, loanRate: realLoanRate(real, more.transmission) } : null
  // 시작값이 바뀌면(실데이터 도착, 새 통계 발표) 입력 칸을 그 값으로 다시 시작한다
  const key = basis ? `real:${basis.scenarios.currentRate.value}:${basis.loanRate?.value ?? 'none'}` : 'sample'
  return <SimulatorForm key={key} basis={basis} />
}

function BasisCard({ basis, probOf }: { basis: SimBasis; probOf: (id: string) => number | null }) {
  const { lang } = useSettings()
  const cur = basis.scenarios.currentRate
  const lr = basis.loanRate
  return (
    <div className="card section-gap" data-testid="sim-real-basis">
      <h3>{two(lang, '계산의 출발점 (실제 값과 가정)', 'Starting points (actual values and assumptions)')}</h3>
      <ul>
        <li>
          {two(
            lang,
            `현재 기준금리 ${cur.value.toFixed(2)}% (${cur.period} · ${cur.source}). 모든 금리 경로가 이 값에서 출발합니다.`,
            `Current policy rate ${cur.value.toFixed(2)}% (${cur.period} · ${cur.source}). Every rate path starts from this value.`,
          )}
        </li>
        <li data-testid="sim-loan-rate">
          {lr
            ? two(
                lang,
                `변동·고정 금리 칸의 시작값: ${lr.name} ${lr.value.toFixed(2)}% (${lr.period} · ${lr.source}). 고정과 변동을 나눈 통계는 수집하지 않아 두 칸 모두 이 값으로 시작합니다. 실제로 적용받는 금리로 바꿔 넣으세요.`,
                `Starting value for both rate fields: ${lr.name} ${lr.value.toFixed(2)}% (${lr.period} · ${lr.source}). No separate fixed/variable statistics are collected, so both fields start here. Replace them with the rates you are actually offered.`,
              )
            : two(
                lang,
                '대출 금리 통계를 받지 못해 금리 칸은 입력 예시값으로 시작합니다. 실제로 적용받는 금리로 바꿔 넣으세요.',
                'No lending rate statistic is available, so the rate fields start from sample inputs. Replace them with the rates you are actually offered.',
              )}
        </li>
        <li>
          {two(lang, '금리 경로는 시나리오마다 미리 정해 둔 가정이며 예측이 아닙니다.', 'Rate paths are predefined assumptions per scenario, not forecasts.')}{' '}
          <span data-testid="sim-prob-method">{scenarioProbText(basis.scenarios.crisisRule, lang === 'ko')}</span>
          <ul>
            {basis.scenarios.scenarios.map((s) => {
              const prob = probOf(s.id)
              return <li key={s.id}>{`${two(lang, s.ko, s.name)}${prob === null ? '' : ` ${prob}%`}: ${s.assumption}`}</li>
            })}
          </ul>
        </li>
        <li data-testid="sim-expected-note">
          {two(
            lang,
            "아래 '기대 이자'와 '변동금리가 유리한 시나리오 확률'은 위 시나리오 확률(다음 회의 확률로 만든 값)을 12개월 가정 경로에 곱한 단순 계산입니다. 12개월 동안의 금리 전망으로 낸 기대값이 아닙니다.",
            'The “expected interest” and “probability variable rate wins” below are simple calculations that weight the 12-month assumed paths by the scenario probabilities above (built from next-meeting probabilities). They are not expectations from a 12-month rate forecast.',
          )}
        </li>
        <li>{two(lang, '대출 잔액, 잔여 기간, 예금 잔액은 입력 예시값입니다. 본인 조건으로 바꾸면 그 값으로만 계산합니다.', 'Loan balance, remaining term and deposit balance are sample inputs. Change them and the calculation uses only your values.')}</li>
      </ul>
    </div>
  )
}

function SimulatorForm({ basis }: { basis: SimBasis | null }) {
  const ds = useData()
  const { currency, labels, isBase } = ds
  const { lang } = useSettings()
  const realScenarios = basis?.scenarios ?? null
  const scenarios = useMemo(() => (realScenarios ? withRealPaths(ds.scenarios, realScenarios) : ds.scenarios), [realScenarios, ds.scenarios])
  const loan = basis?.loanRate ? { ...ds.loan, variableRatePct: basis.loanRate.value, fixedRatePct: basis.loanRate.value } : ds.loan
  /** 실제 통계(소수 둘째 자리)로 시작할 때는 0.01 단위로 고칠 수 있게 한다 */
  const rateStep = basis ? 0.01 : 0.05

  const money = (v: number) => formatMoney(v, currency, lang)
  const signedMoney = (v: number) => formatSignedMoney(v, currency, lang)
  const amountStep = Math.max(1, Math.round(loan.principal / 60))
  const [principal, setPrincipal] = useState(loan.principal)
  const [years, setYears] = useState(loan.years)
  const [variableRate, setVariableRate] = useState(loan.variableRatePct)
  const [fixedRate, setFixedRate] = useState(loan.fixedRatePct)
  const [deposit, setDeposit] = useState(loan.deposit)
  const rateMax = Math.max(15, Math.ceil(Math.max(loan.variableRatePct, loan.fixedRatePct) * 1.5))

  const result = useMemo(
    () =>
      compareLoanScenarios(
        {
          principal,
          totalMonths: years * 12,
          variableRatePct: variableRate,
          fixedRatePct: fixedRate,
          deposit,
        },
        scenarios,
      ),
    [principal, years, variableRate, fixedRate, deposit, scenarios],
  )

  const nameOf = (id: string) => {
    const r = realScenarios?.scenarios.find((s) => s.id === id)
    return r ? two(lang, r.ko, r.name) : scenarios.find((s) => s.id === id)?.ko ?? id
  }
  const diff = result.expectedVariableInterest - result.fixed.totalInterest
  const worst = result.rows.reduce((a, r) => (r.variable.totalInterest > a.variable.totalInterest ? r : a))
  const rateTitle = isBase
    ? pick(lang, {
        ko: '한국은행 기준금리',
        en: 'BOK Base Rate',
        ja: '韓国銀行基準金利',
        zh: '韩国银行基准利率',
        tr: 'BOK Politika Faizi',
        id: 'Suku Bunga Acuan Bank of Korea',
        vi: 'Lãi suất điều hành của Ngân hàng Trung ương Hàn Quốc',
      })
    : `${labels.cb} ${labels.rateName}`

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '대출·자산 시뮬레이션', en: 'Loan & Deposit Simulator', ja: '借入・預金シミュレーション', zh: '贷款与存款模拟', tr: 'Kredi ve Mevduat Simülasyonu', id: 'Simulasi Pinjaman & Aset', vi: 'Mô phỏng khoản vay và tài sản' })}
        desc={pick(lang, {
          ko: `${rateTitle} 시나리오별로 12개월 이자와 예금 이자 변화를 계산합니다.${isBase ? '' : ` 금액 단위: ${currency}`}`,
          en: `Calculates 12-month loan interest and deposit interest changes across ${rateTitle} scenarios.${isBase ? '' : ` Currency: ${currency}`}`,
          ja: `${rateTitle}シナリオ別に12か月の借入利息と預金利息の変化を計算します。${isBase ? '' : ` 通貨単位: ${currency}`}`,
          zh: `按${rateTitle}情景计算12个月贷款利息与存款利息变化。${isBase ? '' : ` 货币单位：${currency}`}`,
          tr: `${rateTitle} senaryolarına göre 12 aylık kredi faizi ve mevduat getirisi değişimini hesaplar.${isBase ? '' : ` Para birimi: ${currency}`}`,
          id: `Menghitung perubahan bunga pinjaman dan bunga simpanan selama 12 bulan untuk tiap skenario ${rateTitle}.${isBase ? '' : ` Satuan mata uang: ${currency}`}`,
          vi: `Tính toán thay đổi lãi vay và lãi tiền gửi trong 12 tháng theo từng kịch bản ${rateTitle}.${isBase ? '' : ` Đơn vị tiền tệ: ${currency}`}`,
        })}
        right={
          // 320px 화면에서 한 줄로는 화면 밖으로 나가므로 줄바꿈을 허용한다
          <span className="badge ok" style={{ whiteSpace: 'normal' }}>
            {pick(lang, {
              ko: '단순 산술 계산기 (금융상품 중개·추천 아님) · 브라우저 로컬 연산',
              en: 'Deterministic calculator · Calculated locally in browser',
              ja: '入力値はブラウザ内でのみ計算され保存されません',
              zh: '输入值仅在浏览器本地计算，不会保存',
              tr: 'Girdiler yalnızca tarayıcıda hesaplanır ve kaydedilmez',
              id: 'Kalkulator aritmetika sederhana (bukan perantara/rekomendasi produk keuangan) · Dihitung lokal di browser',
              vi: 'Công cụ tính số học đơn giản (không môi giới hay khuyến nghị sản phẩm tài chính) · Tính toán cục bộ trên trình duyệt',
            })}
          </span>
        }
      />
      {basis && <BasisCard basis={basis} probOf={(id) => scenarios.find((s) => s.id === id)?.prob ?? null} />}
      <div className="grid grid-wide">
        <div className="card">
          <h3>{pick(lang, { ko: '내 조건', en: 'Your Conditions', ja: '試算条件', zh: '我的条件', tr: 'Koşullarınız', id: 'Kondisi Saya', vi: 'Điều kiện của tôi' })}</h3>
          <div className="stack-col" style={{ gap: 16 }}>
            <NumberField
              label={pick(lang, {
                ko: `대출 잔액 (${currency})`,
                en: `Loan Balance (${currency})`,
                ja: `借入残高 (${currency})`,
                zh: `贷款余额 (${currency})`,
                tr: `Kredi Bakiyesi (${currency})`,
                id: `Saldo Pinjaman (${currency})`,
                vi: `Dư nợ vay (${currency})`,
              })}
              value={principal}
              min={amountStep}
              max={amountStep * 400}
              step={amountStep}
              display={money(principal)}
              onChange={setPrincipal}
            />
            <NumberField
              label={pick(lang, {
                ko: '잔여 기간 (년)',
                en: 'Remaining Term (years)',
                ja: '残存期間（年）',
                zh: '剩余期限（年）',
                tr: 'Kalan Vade (yıl)',
                id: 'Sisa Jangka Waktu (tahun)',
                vi: 'Thời hạn còn lại (năm)',
              })}
              value={years}
              min={1}
              max={40}
              step={1}
              display={pick(lang, { ko: `${years}년`, en: `${years} yrs`, ja: `${years}年`, zh: `${years}年`, tr: `${years} yıl`, id: `${years} tahun`, vi: `${years} năm` })}
              onChange={setYears}
            />
            <NumberField
              label={pick(lang, {
                ko: '현재 변동금리 (연 %)',
                en: 'Current Variable Rate (% p.a.)',
                ja: '現在の変動金利（年 %）',
                zh: '当前浮动利率（年化 %）',
                tr: 'Mevcut Değişken Faiz (yıllık %)',
                id: 'Suku Bunga Mengambang Saat Ini (% per tahun)',
                vi: 'Lãi suất thả nổi hiện tại (%/năm)',
              })}
              value={variableRate}
              min={0}
              max={rateMax}
              step={rateStep}
              display={`${variableRate.toFixed(2)}%`}
              onChange={setVariableRate}
            />
            <NumberField
              label={pick(lang, {
                ko: '고정금리로 바꿀 때 금리 (연 %)',
                en: 'Refinance Fixed Rate (% p.a.)',
                ja: '固定金利へ切替時の金利（年 %）',
                zh: '转为固定利率时的利率（年化 %）',
                tr: 'Sabit Faize Geçiş Oranı (yıllık %)',
                id: 'Suku Bunga Jika Beralih ke Bunga Tetap (% per tahun)',
                vi: 'Lãi suất khi chuyển sang cố định (%/năm)',
              })}
              value={fixedRate}
              min={0}
              max={rateMax}
              step={rateStep}
              display={`${fixedRate.toFixed(2)}%`}
              onChange={setFixedRate}
            />
            <NumberField
              label={pick(lang, {
                ko: `예금 잔액 (${currency})`,
                en: `Deposit Balance (${currency})`,
                ja: `預金残高 (${currency})`,
                zh: `存款余额 (${currency})`,
                tr: `Mevduat Bakiyesi (${currency})`,
                id: `Saldo Simpanan (${currency})`,
                vi: `Số dư tiền gửi (${currency})`,
              })}
              value={deposit}
              min={0}
              max={amountStep * 200}
              step={Math.max(1, Math.round(amountStep / 5))}
              display={money(deposit)}
              onChange={setDeposit}
            />
          </div>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>{pick(lang, { ko: '12개월 비교 요약', en: '12-Month Comparison Summary', ja: '12か月比較サマリー', zh: '12个月对比摘要', tr: '12 Aylık Karşılaştırma Özeti', id: 'Ringkasan Perbandingan 12 Bulan', vi: 'Tóm tắt so sánh 12 tháng' })}</h3>
            <div className="grid grid-2">
              <div className="kpi">
                <span className="label">
                  {pick(lang, {
                    ko: '변동금리 유지 · 기대 이자',
                    en: 'Keep Variable · Expected Interest',
                    ja: '変動金利維持・期待利息',
                    zh: '维持浮动利率 · 预期利息',
                    tr: 'Değişken Faiz · Beklenen Faiz',
                    id: 'Tetap Bunga Mengambang · Bunga Ekspektasi',
                    vi: 'Giữ lãi suất thả nổi · Tiền lãi kỳ vọng',
                  })}
                </span>
                <span className="value">{money(result.expectedVariableInterest)}</span>
              </div>
              <div className="kpi">
                <span className="label">
                  {pick(lang, {
                    ko: '고정금리 전환 · 이자',
                    en: 'Switch to Fixed · Total Interest',
                    ja: '固定金利切替・利息',
                    zh: '转为固定利率 · 利息',
                    tr: 'Sabit Faize Geçiş · Faiz',
                    id: 'Beralih ke Bunga Tetap · Bunga',
                    vi: 'Chuyển sang lãi suất cố định · Tiền lãi',
                  })}
                </span>
                <span className="value">{money(result.fixed.totalInterest)}</span>
              </div>
              <div className="kpi">
                <span className="label">
                  {pick(lang, {
                    ko: '변동금리가 유리한 시나리오 확률',
                    en: 'Probability Variable Rate Wins',
                    ja: '変動金利が有利なシナリオ確率',
                    zh: '浮动利率更有利的情景概率',
                    tr: 'Değişken Faizin Avantajlı Olma Olasılığı',
                    id: 'Probabilitas Skenario Bunga Mengambang Lebih Menguntungkan',
                    vi: 'Xác suất kịch bản lãi suất thả nổi có lợi hơn',
                  })}
                </span>
                <span className="value">{formatPct(result.variableFavoredProb)}</span>
              </div>
              <div className="kpi">
                <span className="label">
                  {pick(lang, {
                    ko: '예금 이자 기대 변화 (세전)',
                    en: 'Expected Deposit Interest Change (Pre-tax)',
                    ja: '預金利息の期待変化（税引前）',
                    zh: '存款利息预期变化（税前）',
                    tr: 'Beklenen Mevduat Faizi Değişimi (Vergi Öncesi)',
                    id: 'Perubahan Ekspektasi Bunga Simpanan (Sebelum Pajak)',
                    vi: 'Thay đổi kỳ vọng của lãi tiền gửi (trước thuế)',
                  })}
                </span>
                <span className="value">{signedMoney(result.expectedDepositChange)}</span>
              </div>
            </div>
            <hr className="divider" />
            <p className="small">
              {pick(lang, {
                ko: `${
                  diff < 0
                    ? `기대값 기준으로는 변동금리 유지가 고정금리 전환보다 12개월 이자가 약 ${money(-diff)} 적습니다.`
                    : `기대값 기준으로는 고정금리 전환이 변동금리 유지보다 12개월 이자가 약 ${money(diff)} 적습니다.`
                } 가장 불리한 ${nameOf(worst.id)} 시나리오에서는 변동금리 12개월 이자가 ${money(worst.variable.totalInterest)}이고, 12개월 후 월 상환액은 ${money(worst.variable.lastPayment)}입니다.`,
                en: `${
                  diff < 0
                    ? `On an expected-value basis, keeping a variable rate saves about ${money(-diff)} in 12-month interest compared with switching to fixed.`
                    : `On an expected-value basis, switching to a fixed rate saves about ${money(diff)} in 12-month interest compared with keeping a variable rate.`
                } In the most adverse scenario (${nameOf(worst.id)}), 12-month variable interest reaches ${money(worst.variable.totalInterest)} and the month-12 payment is ${money(worst.variable.lastPayment)}.`,
                ja: `${
                  diff < 0
                    ? `期待値ベースでは、変動金利の維持が固定金利への切り替えより12か月利息が約${money(-diff)}少なくなります。`
                    : `期待値ベースでは、固定金利への切り替えが変動金利の維持より12か月利息が約${money(diff)}少なくなります。`
                }最も不利な${nameOf(worst.id)}シナリオでは、変動金利の12か月利息が${money(worst.variable.totalInterest)}、12か月後の月返済額は${money(worst.variable.lastPayment)}です。`,
                zh: `${
                  diff < 0
                    ? `按期望值计算，维持浮动利率比转为固定利率在12个月内少付约${money(-diff)}利息。`
                    : `按期望值计算，转为固定利率比维持浮动利率在12个月内少付约${money(diff)}利息。`
                }在最不利的${nameOf(worst.id)}情景下，浮动利率12个月利息为${money(worst.variable.totalInterest)}，12个月后的月供为${money(worst.variable.lastPayment)}。`,
                tr: `${
                  diff < 0
                    ? `Beklenen değer bazında değişken faizde kalmak, sabit faize geçmeye kıyasla 12 aylık faizde yaklaşık ${money(-diff)} tasarruf sağlar.`
                    : `Beklenen değer bazında sabit faize geçmek, değişken faizde kalmaya kıyasla 12 aylık faizde yaklaşık ${money(diff)} tasarruf sağlar.`
                } En olumsuz ${nameOf(worst.id)} senaryosunda 12 aylık değişken faiz ${money(worst.variable.totalInterest)} olur ve 12. ay taksiti ${money(worst.variable.lastPayment)} düzeyine çıkar.`,
                id: `${
                  diff < 0
                    ? `Berdasarkan nilai ekspektasi, tetap memakai bunga mengambang menghasilkan bunga 12 bulan sekitar ${money(-diff)} lebih rendah dibanding beralih ke bunga tetap.`
                    : `Berdasarkan nilai ekspektasi, beralih ke bunga tetap menghasilkan bunga 12 bulan sekitar ${money(diff)} lebih rendah dibanding tetap memakai bunga mengambang.`
                } Pada skenario paling merugikan (${nameOf(worst.id)}), bunga mengambang 12 bulan mencapai ${money(worst.variable.totalInterest)} dan angsuran bulanan setelah 12 bulan sebesar ${money(worst.variable.lastPayment)}.`,
                vi: `${
                  diff < 0
                    ? `Tính theo giá trị kỳ vọng, giữ lãi suất thả nổi giúp tiền lãi 12 tháng thấp hơn khoảng ${money(-diff)} so với chuyển sang lãi suất cố định.`
                    : `Tính theo giá trị kỳ vọng, chuyển sang lãi suất cố định giúp tiền lãi 12 tháng thấp hơn khoảng ${money(diff)} so với giữ lãi suất thả nổi.`
                } Trong kịch bản bất lợi nhất (${nameOf(worst.id)}), tiền lãi thả nổi 12 tháng là ${money(worst.variable.totalInterest)} và khoản trả hàng tháng sau 12 tháng là ${money(worst.variable.lastPayment)}.`,
              })}
            </p>
          </div>

          <div className="card">
            <h3>{pick(lang, { ko: '시나리오별 결과', en: 'Results by Scenario', ja: 'シナリオ別の結果', zh: '各情景结果', tr: 'Senaryolara Göre Sonuçlar', id: 'Hasil per Skenario', vi: 'Kết quả theo kịch bản' })}</h3>
            <div className="table-wrap">
              {/* 금액 칸 다섯 개가 좁은 오른쪽 단에 들어가도록 칸 여백을 줄인다(1280px 에서 마지막 칸이 가로 스크롤 뒤로 숨던 것) */}
              <table className="compact" data-testid="sim-results">
                <thead>
                  <tr>
                    <th>{pick(lang, { ko: '시나리오', en: 'Scenario', ja: 'シナリオ', zh: '情景', tr: 'Senaryo', id: 'Skenario', vi: 'Kịch bản' })}</th>
                    <th className="num">{pick(lang, { ko: '변동 12M 이자', en: 'Variable 12M Interest', ja: '変動 12M利息', zh: '浮动12个月利息', tr: 'Değişken 12A Faiz', id: 'Bunga Mengambang 12M', vi: 'Lãi thả nổi 12M' })}</th>
                    <th className="num">{pick(lang, { ko: '차이 (변동−고정)', en: 'Diff (Var − Fixed)', ja: '差（変動−固定）', zh: '差额（浮动−固定）', tr: 'Fark (Değ. − Sabit)', id: 'Selisih (Mengambang − Tetap)', vi: 'Chênh lệch (thả nổi − cố định)' })}</th>
                    <th className="num">{pick(lang, { ko: '12개월 후 월 상환액', en: 'Month-12 Payment', ja: '12か月後の月返済額', zh: '12个月后月供', tr: '12 Ay Sonra Taksit', id: 'Angsuran Bulanan Setelah 12 Bulan', vi: 'Khoản trả hàng tháng sau 12 tháng' })}</th>
                    <th className="num">{pick(lang, { ko: '예금 이자 변화', en: 'Deposit Interest Δ', ja: '預金利息変化', zh: '存款利息变化', tr: 'Mevduat Faizi Δ', id: 'Perubahan Bunga Simpanan', vi: 'Thay đổi lãi tiền gửi' })}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {nameOf(r.id)} <span className="muted small">{r.prob}%</span>
                      </td>
                      <td className="num">{money(r.variable.totalInterest)}</td>
                      <td className="num">{signedMoney(r.variable.totalInterest - result.fixed.totalInterest)}</td>
                      <td className="num">{money(r.variable.lastPayment)}</td>
                      <td className="num">{signedMoney(r.depositChange)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul>
              <li>
                {pick(lang, {
                  ko: '원리금균등상환이며, 변동금리는 매달 그 달 금리로 다시 계산한다고 단순화했습니다.',
                  en: 'Assumes equal principal-and-interest amortization, with variable rates repriced monthly along the scenario path.',
                  ja: '元利均等返済とし、変動金利は毎月その月の金利で再計算すると単純化しています。',
                  zh: '假设等额本息还款，且浮动利率按当月情景利率逐月重定价。',
                  tr: 'Eşit anapara-faiz ödemesi varsayılmış ve değişken faizin her ay ilgili ayın oranıyla yeniden hesaplandığı basitleştirilmiştir.',
                  id: 'Diasumsikan angsuran anuitas, dan secara sederhana bunga mengambang dihitung ulang setiap bulan dengan suku bunga bulan tersebut.',
                  vi: 'Áp dụng phương thức trả góp gốc và lãi đều, và đơn giản hóa rằng lãi suất thả nổi được tính lại hằng tháng theo lãi suất của tháng đó.',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '기준금리 변동폭이 대출·예금 금리에 1:1로 반영된다고 가정했습니다(가산금리 고정).',
                  en: 'Assumes 1:1 pass-through from policy rate changes to loan and deposit rates (constant credit spread).',
                  ja: '政策金利の変動幅が借入・預金金利に1対1で反映されると仮定しています（スプレッド固定）。',
                  zh: '假设政策利率变动1:1传导至贷款与存款利率（加点幅度固定）。',
                  tr: 'Politika faizi değişiminin kredi ve mevduat faizlerine 1:1 yansıdığı varsayılmıştır (sabit marj).',
                  id: 'Diasumsikan besaran perubahan suku bunga acuan diteruskan 1:1 ke suku bunga pinjaman dan simpanan (spread tetap).',
                  vi: 'Giả định mức thay đổi của lãi suất điều hành được phản ánh 1:1 vào lãi suất cho vay và tiền gửi (biên độ cộng thêm cố định).',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '중도상환수수료, 세금, 우대금리는 반영하지 않았습니다. 정보 제공용이며 상품 가입을 권하지 않습니다.',
                  en: 'Excludes prepayment penalties, taxes, and preferential rate discounts. For informational purposes only; not product advice.',
                  ja: '繰上返済手数料、税金、優遇金利は反映していません。情報提供用であり商品の勧誘ではありません。',
                  zh: '未计入提前还款违约金、税费与优惠利率。仅供参考，不构成金融产品推荐。',
                  tr: 'Erken kapama komisyonu, vergi ve özel faiz indirimleri dahil değildir. Yalnızca bilgilendirme amaçlıdır.',
                  id: 'Biaya pelunasan dipercepat, pajak, dan suku bunga preferensial tidak diperhitungkan. Hanya untuk informasi dan bukan ajakan membeli produk.',
                  vi: 'Chưa tính phí trả nợ trước hạn, thuế và lãi suất ưu đãi. Chỉ nhằm cung cấp thông tin, không khuyến nghị tham gia sản phẩm.',
                })}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </>
  )
}
