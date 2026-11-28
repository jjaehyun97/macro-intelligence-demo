import { useState } from 'react'
import { levelLabel, pick } from '../data/i18n'
import { monthlyPayment } from '../lib/finance'
import { formatMoney, formatSignedMoney } from '../lib/format'
import { dsrLevel, dsrPct } from '../lib/policy'
import { useData, useSettings } from './Settings'
import { NumberField } from './Simulator'
import { RealHousehold, useReal } from './RealTabs'
import { LevelBadge, SectionTitle } from './ui'

const RATE_SHOCKS = [0, 0.5, 1, 2]

/** 영끌 스트레스 테스트: 금리가 오를 때 월 상환액과 DSR이 어떻게 변하는지 보여준다. 입력은 브라우저 메모리에서만 계산한다. */
function StressTest() {
  const { loan, currency, isBase, country } = useData()
  const { lang } = useSettings()
  
  const money = (v: number) => formatMoney(v, currency, lang)
  const krw = country.code === 'KR'
  const startPrincipal = krw ? 500_000_000 : loan.principal
  const step = Math.max(1, Math.round(startPrincipal / 50))
  const [principal, setPrincipal] = useState(startPrincipal)
  const [income, setIncome] = useState(loan.income)
  const [rate, setRate] = useState(loan.variableRatePct)
  const [years, setYears] = useState(loan.years)
  const rateMax = Math.max(10, Math.ceil(loan.variableRatePct * 1.6))

  const rows = RATE_SHOCKS.map((shock) => {
    const payment = monthlyPayment(principal, rate + shock, years * 12)
    const dsr = dsrPct(payment, income)
    return { shock, payment, dsr, level: dsrLevel(dsr) }
  })
  const base = rows[0].payment

  return (
    <div className="grid grid-wide">
      <div className="card stack-col">
        <h3>{pick(lang, { ko: '내 조건 입력', en: 'Your Loan Inputs', ja: '条件入力', zh: '输入您的条件', tr: 'Kredi Koşullarınız', id: 'Masukkan Kondisi Anda', vi: 'Nhập điều kiện của bạn' })}</h3>
        <NumberField
          label={pick(lang, { ko: '주택담보대출', en: 'Mortgage Principal', ja: '住宅ローン残高', zh: '房贷本金', tr: 'Konut Kredisi Anaparası', id: 'Pokok KPR', vi: 'Dư nợ vay mua nhà' })}
          value={principal}
          min={step}
          max={step * 150}
          step={step}
          display={krw && lang === 'ko' ? `${principal / 100_000_000}억 원` : money(principal)}
          onChange={setPrincipal}
        />
        <NumberField
          label={pick(lang, { ko: '연소득 (세전)', en: 'Annual Pre-Tax Income', ja: '年収（税込）', zh: '税前年收入', tr: 'Yıllık Brüt Gelir', id: 'Penghasilan Tahunan (Sebelum Pajak)', vi: 'Thu nhập năm (trước thuế)' })}
          value={income}
          min={Math.round(loan.income / 10)}
          max={loan.income * 5}
          step={Math.max(1, Math.round(loan.income / 70))}
          display={krw && lang === 'ko' ? `${(income / 10_000).toLocaleString('ko-KR')}만 원` : money(income)}
          onChange={setIncome}
        />
        <NumberField
          label={pick(lang, { ko: '현재 대출 금리 (변동)', en: 'Current Variable Rate', ja: '現在の借入金利（変動）', zh: '当前贷款利率（浮动）', tr: 'Mevcut Kredi Faizi (Değişken)', id: 'Suku Bunga Pinjaman Saat Ini (Mengambang)', vi: 'Lãi suất vay hiện tại (thả nổi)' })}
          value={rate}
          min={0.5}
          max={rateMax}
          step={0.05}
          display={`${rate.toFixed(2)}%`}
          onChange={setRate}
        />
        <NumberField
          label={pick(lang, { ko: '상환 기간', en: 'Repayment Term', ja: '返済期間', zh: '还款期限', tr: 'Vade Süresi', id: 'Jangka Waktu Pelunasan', vi: 'Thời hạn trả nợ' })}
          value={years}
          min={5}
          max={50}
          step={1}
          display={pick(lang, { ko: `${years}년`, en: `${years} yrs`, ja: `${years}年`, zh: `${years}年`, tr: `${years} yıl`, id: `${years} tahun`, vi: `${years} năm` })}
          onChange={setYears}
        />
        <p className="note">
          {pick(lang, {
            ko: `입력값은 서버로 보내지 않고 이 화면에서만 계산합니다. 다른 대출 원리금은 포함하지 않았습니다.${isBase ? '' : ` 금액 단위: ${currency}`}`,
            en: `Inputs are calculated locally in your browser and never sent to a server. Other loan payments are not included.${isBase ? '' : ` Currency: ${currency}`}`,
            ja: `入力値はサーバーに送信されず、この画面内でのみ計算されます。他の借入元利金は含まれていません。${isBase ? '' : ` 通貨単位: ${currency}`}`,
            zh: `输入值不会发送至服务器，仅在当前浏览器中计算。未包含其他贷款本息。${isBase ? '' : ` 货币单位：${currency}`}`,
            tr: `Girdiler sunucuya gönderilmez, yalnızca tarayıcınızda hesaplanır. Diğer kredi ödemeleri dahil değildir.${isBase ? '' : ` Para birimi: ${currency}`}`,
            id: `Nilai yang dimasukkan tidak dikirim ke server dan hanya dihitung di layar ini. Angsuran pokok dan bunga pinjaman lain tidak termasuk.${isBase ? '' : ` Satuan mata uang: ${currency}`}`,
            vi: `Dữ liệu nhập không được gửi lên máy chủ mà chỉ được tính toán ngay trên màn hình này. Chưa bao gồm gốc và lãi của các khoản vay khác.${isBase ? '' : ` Đơn vị tiền tệ: ${currency}`}`,
          })}
        </p>
      </div>
      <div className="card">
        <h3>{pick(lang, { ko: '금리가 오르면', en: 'If Interest Rates Rise', ja: '金利が上昇した場合', zh: '如果利率上升', tr: 'Faizler Yükselirse', id: 'Jika Suku Bunga Naik', vi: 'Nếu lãi suất tăng' })}</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{pick(lang, { ko: '금리 변화', en: 'Rate Shock', ja: '金利変化', zh: '利率变化', tr: 'Faiz Değişimi', id: 'Perubahan Suku Bunga', vi: 'Thay đổi lãi suất' })}</th>
                <th>{pick(lang, { ko: '월 상환액', en: 'Monthly Payment', ja: '月返済額', zh: '月供', tr: 'Aylık Taksit', id: 'Angsuran Bulanan', vi: 'Khoản trả hàng tháng' })}</th>
                <th>{pick(lang, { ko: '증가분', en: 'Increase', ja: '増加分', zh: '增加额', tr: 'Artış', id: 'Kenaikan', vi: 'Mức tăng' })}</th>
                <th>DSR</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.shock}>
                  <td>
                    {r.shock === 0
                      ? pick(lang, {
                          ko: `현재 ${rate.toFixed(2)}%`,
                          en: `Current ${rate.toFixed(2)}%`,
                          ja: `現在 ${rate.toFixed(2)}%`,
                          zh: `当前 ${rate.toFixed(2)}%`,
                          tr: `Mevcut %${rate.toFixed(2)}`,
                          id: `Saat ini ${rate.toFixed(2)}%`,
                          vi: `Hiện tại ${rate.toFixed(2)}%`,
                        })
                      : `+${r.shock.toFixed(1)}%p`}
                  </td>
                  <td className="num">{money(r.payment)}</td>
                  <td className="num">{r.shock === 0 ? '-' : formatSignedMoney(r.payment - base, currency, lang)}</td>
                  <td>
                    <span className={`badge ${r.level}`}>
                      {`${r.dsr.toFixed(1)}% ${levelLabel(r.level, lang)}`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          {pick(lang, {
            ko: '원리금균등상환, 기준금리 변화가 대출 금리에 1:1로 반영된다고 가정했습니다. DSR 40% 이상은 은행권 규제 기준을 넘는 수준입니다.',
            en: 'Assumes equal principal-and-interest amortization and 1:1 pass-through from policy rate changes to loan rates. A DSR of 40%+ exceeds standard commercial bank regulatory thresholds.',
            ja: '元利均等返済、政策金利の変化が借入金利に1対1で反映されると仮定しています。DSR 40%以上は銀行規制基準を超える水準です。',
            zh: '假设等额本息还款且政策利率变动1:1传导至贷款利率。DSR达到40%以上即超过银行监管警戒线。',
            tr: 'Eşit anapara-faiz ödemesi ve politika faizi değişiminin kredi faizine 1:1 yansıdığı varsayılmıştır. %40 üzeri DSR bankacılık sınırını aşar.',
            id: 'Diasumsikan angsuran anuitas (pokok dan bunga dibayar merata) serta perubahan suku bunga acuan diteruskan 1:1 ke suku bunga pinjaman. DSR 40% ke atas melampaui batas ketentuan perbankan.',
            vi: 'Giả định trả góp gốc và lãi đều hằng kỳ, và thay đổi lãi suất điều hành được phản ánh 1:1 vào lãi suất vay. DSR từ 40% trở lên là mức vượt ngưỡng quy định của ngành ngân hàng.',
          })}
        </p>
      </div>
    </div>
  )
}

/** 대출 스트레스 테스트와 자가 점검. 사용자가 넣은 값으로 계산하는 도구라 실데이터·예시 화면이 함께 쓴다 */
function BorrowerTools() {
  const { selfCheck } = useData()
  const { lang } = useSettings()
  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '영끌 스트레스 테스트', en: 'Mortgage Rate Shock Stress Test', ja: '借入ストレステスト', zh: '房贷加息压力测试', tr: 'Kredi Faiz Şoku Stres Testi', id: 'Uji Stres Pinjaman Maksimal', vi: 'Kiểm tra sức chịu đựng khi vay tối đa' })}
        desc={pick(lang, {
          ko: '대출을 받기 전에, 금리가 오르면 매달 얼마를 더 내야 하는지 확인해 보세요.',
          en: 'Before taking on debt, check how much your monthly payment and DSR rise if interest rates increase.',
          ja: '借入前に、金利が上がった場合毎月の返済額がいくら増えるか確認してください。',
          zh: '在申请贷款前，先测算若利率上升每月需多还多少本息及DSR变化。',
          tr: 'Kredi almadan önce faizler yükselirse aylık taksitinizin ne kadar artacağını kontrol edin.',
          id: 'Sebelum mengambil pinjaman, periksa berapa tambahan angsuran bulanan Anda jika suku bunga naik.',
          vi: 'Trước khi vay, hãy kiểm tra xem mỗi tháng bạn phải trả thêm bao nhiêu nếu lãi suất tăng.',
        })}
      />
      <StressTest />

      <SectionTitle
        title={pick(lang, { ko: '대출 전 자가 점검', en: 'Pre-Borrowing Self-Checklist', ja: '借入前のセルフチェック', zh: '贷款前自我核查清单', tr: 'Borçlanma Öncesi Öz Kontrol', id: 'Pemeriksaan Mandiri Sebelum Meminjam', vi: 'Tự kiểm tra trước khi vay' })}
        desc={pick(lang, {
          ko: "하나라도 '아니오'라면 대출 규모나 시점을 다시 생각해 보세요.",
          en: 'If you answer "No" to any item below, reconsider the loan size or timing.',
          ja: '一つでも「いいえ」があれば、借入規模や時期を再検討してください。',
          zh: '若以下任一问题回答为“否”，建议重新考虑贷款规模或时机。',
          tr: 'Aşağıdakilerden herhangi birine yanıtınız "Hayır" ise kredi tutarını veya zamanlamasını yeniden düşünün.',
          id: 'Jika ada satu saja jawaban "Tidak", pertimbangkan kembali besaran atau waktu pinjaman Anda.',
          vi: 'Nếu có dù chỉ một câu trả lời là "Không", hãy cân nhắc lại quy mô hoặc thời điểm vay.',
        })}
      />
      <div className="card">
        <ol className="checklist">
          {selfCheck.map((c) => (
            <li key={c.question}>
              <strong>{c.question}</strong>
              <span className="small muted">{c.why}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="note">
        {pick(lang, {
          ko: '가계 전반의 일반적인 경향을 정리한 정보이며 특정 금융상품 가입이나 부동산·자산의 매수·매도 권유가 아닙니다. 실제 대출은 금융회사 상담으로 조건을 확인하세요.',
          en: 'This summarizes general household financial trends and is not advice to purchase any financial product or real estate. Consult a licensed financial institution for actual loan terms.',
          ja: '家計全般の一般的な傾向を整理した情報であり、特定の金融商品や不動産・資産の売買勧誘ではありません。実際の借入条件は金融機関でご確認ください。',
          zh: '以上信息仅总结家庭部门的一般财务趋势，不构成任何金融产品或房产买卖建议。实际贷款条件请咨询金融机构。',
          tr: 'Bu bilgiler hanehalkı genel eğilimlerini özetler; belirli bir finansal ürün veya gayrimenkul alım-satım tavsiyesi değildir. Gerçek kredi koşulları için finans kuruluşuna danışın.',
          id: 'Informasi ini merangkum kecenderungan umum rumah tangga dan bukan ajakan untuk membeli produk keuangan tertentu atau membeli maupun menjual properti dan aset. Untuk pinjaman yang sebenarnya, pastikan persyaratannya melalui konsultasi dengan lembaga keuangan.',
          vi: 'Đây là thông tin tổng hợp về xu hướng chung của hộ gia đình, không phải lời khuyến nghị tham gia sản phẩm tài chính cụ thể hay mua bán bất động sản, tài sản. Với khoản vay thực tế, hãy xác nhận điều kiện qua tư vấn của tổ chức tài chính.',
        })}
      </p>
    </>
  )
}

/** 실데이터(한국은행 통계)가 있으면 지표·패턴을 그것으로, 없으면 예시 화면을 보여 준다 */
export function Household() {
  if (!useReal()?.household) return <HouseholdSample />
  return (
    <>
      <RealHousehold />
      <BorrowerTools />
    </>
  )
}

function HouseholdSample() {
  const { getTarget, behaviorPatterns, householdIndicators, selfCheck, isBase, labels } = useData()
  const { lang } = useSettings()
  
  const cut12m = getTarget('BOK').horizons['12M'].down

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '가계·개인 행동 진단', en: 'Household & Retail Behavior Diagnosis', ja: '家計・個人行動診断', zh: '家庭与个人行为诊断', tr: 'Hane ve Bireysel Davranış Teşhisi', id: 'Diagnosis Perilaku Rumah Tangga & Individu', vi: 'Chẩn đoán hành vi hộ gia đình và cá nhân' })}
        desc={pick(lang, {
          ko: '정부·중앙은행이 아닌 가계와 개인의 관점입니다. 지금 어떤 행동 패턴이 나타나고 있고, 금리 경로에 비춰 무엇을 피해야 하는지 정리했습니다.',
          en: 'From the perspective of households and individuals rather than policymakers: what behavioral patterns are emerging right now and what pitfalls to avoid given the rate path.',
          ja: '政府・中央銀行ではなく家計と個人の視点です。現在どのような行動パターンが現れており、金利経路に照らして何を避けるべきかを整理しました。',
          zh: '从家庭与个人（而非政府或央行）的视角出发，梳理当前出现的行为模式，并结合利率路径指出应避免的风险行为。',
          tr: 'Hükümet veya merkez bankası değil, hanehalkı ve birey perspektifinden: şu anda hangi davranış kalıplarının ortaya çıktığı ve faiz patikasına göre nelerden kaçınılması gerektiği.',
          id: 'Ini adalah sudut pandang rumah tangga dan individu, bukan pemerintah atau bank sentral. Kami merangkum pola perilaku yang sedang muncul dan apa yang perlu dihindari dengan mempertimbangkan jalur suku bunga.',
          vi: 'Đây là góc nhìn của hộ gia đình và cá nhân, không phải của chính phủ hay ngân hàng trung ương. Phần này tổng hợp các mô thức hành vi đang xuất hiện và những điều cần tránh khi xét theo lộ trình lãi suất.',
        })}
      />

      <div className="card callout">
        <div className="row">
          <span className="badge warning">
            {pick(lang, { ko: '현재 경향', en: 'Current Tendency', ja: '現在の傾向', zh: '当前趋势', tr: 'Mevcut Eğilim', id: 'Kecenderungan Saat Ini', vi: 'Xu hướng hiện tại' })}
          </span>
          <strong>
            {pick(lang, {
              ko: '인하 기대를 먼저 반영한 빚 늘리기',
              en: 'Taking on leverage ahead of expected rate cuts',
              ja: '利下げ期待を先取りした借入拡大',
              zh: '提前透支降息预期的加杠杆行为',
              tr: 'Faiz indirimi beklentisini önden fiyatlayarak borçlanma',
              id: 'Menambah utang dengan mendahului ekspektasi penurunan suku bunga',
              vi: 'Tăng vay nợ do kỳ vọng sớm vào việc giảm lãi suất',
            })}
          </strong>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          {cut12m < 50
            ? pick(lang, {
                ko: `"곧 금리가 내린다"는 기대와 집값 상승 불안이 겹쳐 대출이 다시 늘고 있습니다. 그러나 12개월 안에 금리가 내릴 확률은 ${cut12m}%로 절반에 못 미칩니다. 금리가 그대로이거나 오르는 경우를 기준으로 계획해야 합니다.`,
                en: `Expectations that "rates will fall soon" combined with fear of missing out on housing have driven borrowing back up. Yet the probability of a rate cut within 12 months is only ${cut12m}%—less than half. Household budgets should be planned assuming rates stay on hold or rise.`,
                ja: `「もうすぐ金利が下がる」という期待と住宅価格上昇への不安が重なり、借入が再び増えています。しかし12か月以内に利下げとなる確率は${cut12m}%と半分未満です。金利据え置きまたは上昇を前提に計画すべきです。`,
                zh: `“利率很快会下降”的预期与房价上涨焦虑叠加，推动贷款再次增加。但12个月内降息的概率仅为${cut12m}%，不足一半。应以利率维持不变或上升为基准制定财务计划。`,
                tr: `"Faizler yakında düşecek" beklentisi ve konut fiyatlarındaki artış kaygısıyla borçlanma yeniden artıyor. Ancak 12 ay içinde faiz indirimi olasılığı %${cut12m} ile yarıdan azdır. Planlar faizlerin sabit kalacağı veya yükseleceği varsayımıyla yapılmalıdır.`,
                id: `Ekspektasi bahwa "suku bunga akan segera turun" berpadu dengan kekhawatiran kenaikan harga rumah sehingga pinjaman kembali meningkat. Namun, probabilitas suku bunga turun dalam 12 bulan hanya ${cut12m}%, kurang dari separuh. Rencana keuangan sebaiknya disusun dengan asumsi suku bunga tetap atau naik.`,
                vi: `Kỳ vọng "lãi suất sắp giảm" cộng với nỗi lo giá nhà tăng đang khiến dư nợ vay tăng trở lại. Tuy nhiên, xác suất lãi suất giảm trong vòng 12 tháng chỉ là ${cut12m}%, chưa tới một nửa. Cần lập kế hoạch dựa trên trường hợp lãi suất giữ nguyên hoặc tăng.`,
              })
            : pick(lang, {
                ko: `12개월 안에 금리가 내릴 확률은 ${cut12m}%로 높지만, 인하가 늦어지거나 멈추는 경우(${100 - cut12m}%)도 함께 대비해야 합니다. 인하 기대만으로 빚을 늘리는 것은 피해야 합니다.`,
                en: `While the 12-month rate-cut probability is ${cut12m}%, households must still prepare for the ${100 - cut12m}% chance that cuts are delayed or paused. Avoid expanding debt solely on rate-cut expectations.`,
                ja: `12か月以内に利下げとなる確率は${cut12m}%と高いものの、利下げが遅れる・止まるケース（${100 - cut12m}%）にも備える必要があります。利下げ期待だけで借入を増やすことは避けるべきです。`,
                zh: `虽然12个月内降息的概率高达${cut12m}%，但仍需防范降息推迟或暂停的情况（${100 - cut12m}%）。切勿仅凭降息预期扩大负债。`,
                tr: `12 ay içinde faiz indirimi olasılığı %${cut12m} ile yüksek olsa da, indirimlerin gecikmesi veya durması olasılığına (%${100 - cut12m}) karşı da hazırlıklı olunmalıdır. Yalnızca indirim beklentisiyle borç artırılmamalıdır.`,
                id: `Probabilitas suku bunga turun dalam 12 bulan memang tinggi, yaitu ${cut12m}%, tetapi kemungkinan penurunan tertunda atau terhenti (${100 - cut12m}%) juga perlu diantisipasi. Hindari menambah utang hanya karena ekspektasi penurunan suku bunga.`,
                vi: `Xác suất lãi suất giảm trong vòng 12 tháng ở mức cao (${cut12m}%), nhưng vẫn cần chuẩn bị cho trường hợp việc giảm lãi suất bị trì hoãn hoặc dừng lại (${100 - cut12m}%). Không nên tăng vay nợ chỉ vì kỳ vọng lãi suất giảm.`,
              })}
        </p>
        {!isBase && (
          <p className="note">
            {pick(lang, {
              ko: `${labels.countryKo} 가계 지표는 예시입니다. 행동 패턴 문장은 ${labels.countryKo} 시나리오 확률을 반영한 것입니다.`,
              en: `${labels.countryKo} household indicators are illustrative. Behavioral pattern risk notes reflect ${labels.countryKo} scenario probabilities.`,
              ja: `${labels.countryKo}の家計指標は例示です。行動パターンは${labels.countryKo}のシナリオ確率を反映しています。`,
              zh: `${labels.countryKo}家庭指标为示例，行为模式分析已代入${labels.countryKo}的情景概率。`,
              tr: `${labels.countryKo} hane göstergeleri örnektir; davranış kalıpları ${labels.countryKo} senaryo olasılıklarını yansıtır.`,
              id: `Indikator rumah tangga ${labels.countryKo} bersifat contoh. Kalimat pola perilaku mencerminkan probabilitas skenario ${labels.countryKo}.`,
              vi: `Các chỉ số hộ gia đình của ${labels.countryKo} là số liệu ví dụ. Nội dung về mô thức hành vi phản ánh xác suất kịch bản của ${labels.countryKo}.`,
            })}
          </p>
        )}
      </div>

      <div className="grid grid-3 section-gap">
        {householdIndicators.map((i) => (
          <div key={i.name} className="card">
            <div className="card-head">
              <span className="small muted">{i.name}</span>
              <LevelBadge level={i.level} />
            </div>
            <div className="big num">{i.value}</div>
            <p className="tiny faint">{i.note}</p>
          </div>
        ))}
      </div>

      <SectionTitle
        title={pick(lang, { ko: '지금 나타나는 행동 패턴', en: 'Observed Behavioral Patterns', ja: '現在見られる行動パターン', zh: '当前出现的行为模式', tr: 'Gözlenen Davranış Kalıpları', id: 'Pola Perilaku yang Sedang Muncul', vi: 'Các mô thức hành vi đang xuất hiện' })}
        desc={pick(lang, {
          ko: '각 패턴의 원인과 금리 경로별 위험, 피해야 할 행동과 대안입니다.',
          en: 'Underlying psychology, scenario-specific risks, actions to avoid, and safer alternatives.',
          ja: '各パターンの原因と金利経路別のリスク、避けるべき行動と代替案です。',
          zh: '各行为模式的心理成因、不同利率路径下的风险、应避免的做法及替代方案。',
          tr: 'Her kalıbın nedeni, faiz patikasına göre riskleri, kaçınılması gerekenler ve alternatifler.',
          id: 'Penyebab tiap pola, risikonya menurut jalur suku bunga, tindakan yang perlu dihindari, dan alternatifnya.',
          vi: 'Nguyên nhân của từng mô thức, rủi ro theo từng lộ trình lãi suất, hành động cần tránh và phương án thay thế.',
        })}
      />
      <div className="stack-col section-gap">
        {behaviorPatterns.map((p) => (
          <div key={p.id} className="card">
            <div className="card-head">
              <div>
                <h3>{p.title}</h3>
                <p className="tiny faint">
                  {pick(lang, {
                    ko: `주로: ${p.who}`,
                    en: `Primarily: ${p.who}`,
                    ja: `主な対象: ${p.who}`,
                    zh: `主要群体：${p.who}`,
                    tr: `Başlıca grup: ${p.who}`,
                    id: `Terutama: ${p.who}`,
                    vi: `Chủ yếu: ${p.who}`,
                  })}
                </p>
              </div>
              <LevelBadge level={p.level} />
            </div>
            <p className="small">
              <strong>{pick(lang, { ko: '관측 신호: ', en: 'Observed signals: ', ja: '観測シグナル: ', zh: '观测信号：', tr: 'Gözlenen sinyaller: ', id: 'Sinyal yang teramati: ', vi: 'Tín hiệu quan sát: ' })}</strong>
              {p.signal.join(' · ')}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>{pick(lang, { ko: '왜 이렇게 행동하나: ', en: 'Behavioral driver: ', ja: '行動の背景: ', zh: '行为动因：', tr: 'Davranış nedeni: ', id: 'Mengapa berperilaku demikian: ', vi: 'Vì sao hành xử như vậy: ' })}</strong>
              {p.psychology}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>{pick(lang, { ko: '경계할 점: ', en: 'Key risk: ', ja: '警戒すべき点: ', zh: '需警惕之处：', tr: 'Dikkat edilmesi gereken: ', id: 'Yang perlu diwaspadai: ', vi: 'Điểm cần cảnh giác: ' })}</strong>
              {p.risk}
            </p>
            <div className="grid grid-2" style={{ marginTop: 10 }}>
              <div className="do-dont dont">
                <span className="tiny">{pick(lang, { ko: '지양할 행동', en: 'What to Avoid', ja: '避けるべき行動', zh: '应避免的行为', tr: 'Kaçınılması Gerekenler', id: 'Tindakan yang Perlu Dihindari', vi: 'Hành động nên tránh' })}</span>
                <ul>
                  {p.avoid.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="do-dont do">
                <span className="tiny">{pick(lang, { ko: '대신 이렇게', en: 'Safer Alternative', ja: '代わりの対策', zh: '建议替代做法', tr: 'Bunun Yerine', id: 'Sebagai Gantinya', vi: 'Thay vào đó' })}</span>
                <ul>
                  {p.instead.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>

      <BorrowerTools />
    </>
  )
}
