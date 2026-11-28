import { useState } from 'react'
import { countryName, type CountryCode } from '../data/countries'
import { pick, policyVerdictLabel } from '../data/i18n'
import type { PolicyVerdict, StressRow } from '../data/policy'
import { adverseZ, stressIndex, stressLevel } from '../lib/policy'
import { useData, useSettings } from './Settings'
import { RealPolicies } from './RealPolicies'
import { RealAdvisory, useReal } from './RealTabs'
import { LevelBadge, Meter, SectionTitle, Segmented } from './ui'

const VERDICT_CLS: Record<PolicyVerdict, string> = {
  effective: 'ok',
  'needs-fix': 'watch',
  backfire: 'warning',
}

const LEVEL_COLOR = { stable: 'var(--down)', watch: 'var(--hold)', warning: 'var(--up)' } as const

function speakerShort(speaker: string): string {
  return speaker.replace(/^(?:Sudut pandang|Perspektif|Góc nhìn(?: của)?)\s+/, '').split(/\s*(?:관점|Perspective|の視点|视角|Perspektifi|·)/)[0].trim()
}

function StressCard({ title, rows }: { title: string; rows: StressRow[] }) {
  const { lang } = useSettings()
  
  const score = stressIndex(rows)
  const level = stressLevel(score)
  return (
    <div className="card">
      <div className="card-head">
        <h3>{title}</h3>
        <LevelBadge level={level} />
      </div>
      <div className="row">
        <span className="big num">{score}</span>
        <span className="muted small">
          {pick(lang, {
            ko: '/ 100 · 경기 스트레스 점수',
            en: '/ 100 · Economic Stress Score',
            ja: '/ 100・景気ストレススコア',
            zh: '/ 100 · 经济压力评分',
            tr: '/ 100 · Ekonomik Stres Puanı',
            id: '/ 100 · Skor Tekanan Ekonomi',
            vi: '/ 100 · Điểm căng thẳng kinh tế',
          })}
        </span>
      </div>
      <Meter value={score / 100} color={LEVEL_COLOR[level]} />
      <hr className="divider" />
      <div className="stack-col">
        {rows.map((r) => {
          const adverse = adverseZ(r)
          return (
            <div key={r.label} className="stress-row">
              <span className="small">{r.label}</span>
              <span className="small num muted">{r.value}</span>
              <Meter value={adverse / 2} color={adverse > 0 ? LEVEL_COLOR.warning : 'var(--line)'} />
            </div>
          )
        })}
      </div>
      <p className="note">
        {pick(lang, {
          ko: '막대는 각 지표가 경기에 나쁜 방향으로 벗어난 정도(Z-score, 최대 2σ)입니다.',
          en: 'Bars indicate how far each indicator deviates in an adverse direction (Z-score, capped at 2σ).',
          ja: 'バーは各指標が景気にとって悪化する方向に乖離した度合い（Zスコア、最大2σ）です。',
          zh: '柱状条显示各指标向不利于经济方向偏离的程度（Z-score，上限2σ）。',
          tr: 'Çubuklar her göstergenin ekonomi için olumsuz yönde ne kadar saptığını gösterir (Z-skoru, en fazla 2σ).',
          id: 'Batang menunjukkan seberapa jauh tiap indikator menyimpang ke arah yang merugikan perekonomian (Z-score, maksimal 2σ).',
          vi: 'Thanh biểu thị mức độ mỗi chỉ số lệch theo hướng bất lợi cho nền kinh tế (Z-score, tối đa 2σ).',
        })}
      </p>
    </div>
  )
}

export function Advisory() {
  const ds = useData()
  const { causes, critiques, diagnosis, domesticStress, globalStress, govPolicies, policyTriggers, prescriptions, statements, scenarios, labels, isBase } = ds
  const { lang, htmlLang } = useSettings()
  
  const [speakerSel, setSpeaker] = useState<string>(statements[0].id)
  const policyCountries = [...new Set(govPolicies.map((p) => p.country))] as CountryCode[]
  const [countrySel, setCountry] = useState<CountryCode>(policyCountries[0])
  const speaker = statements.some((s) => s.id === speakerSel) ? speakerSel : statements[0].id
  const country = policyCountries.includes(countrySel) ? countrySel : policyCountries[0]
  const statement = statements.find((s) => s.id === speaker) ?? statements[0]
  const scenarioName = (id: string) => scenarios.find((s) => s.id === id)?.ko ?? id
  const speakerNames = statements.map((s) => speakerShort(s.speaker))
  const real = useReal()

  // 실데이터가 있으면 손으로 쓴 예시 진단·점검표·가상 연설은 보여 주지 않는다
  if (real && (real.stress || real.diagnosis)) {
    return (
      <>
        <RealPolicies />
        <RealAdvisory stress={real.stress} diagnosis={real.diagnosis} />
      </>
    )
  }

  return (
    <>
      <RealPolicies />
      <SectionTitle
        title={pick(lang, { ko: '정책 진단·제언', en: 'Policy Diagnosis & Prescriptions', ja: '政策診断・提言', zh: '政策诊断与建议', tr: 'Politika Teşhisi ve Öneriler', id: 'Diagnosis & Rekomendasi Kebijakan', vi: 'Chẩn đoán & khuyến nghị chính sách' })}
        desc={pick(lang, {
          ko: `수집한 지표와 예상 ${isBase ? '기준금리' : `${labels.rateName}`}를 바탕으로 ${isBase ? '' : `${labels.countryKo} `}경제의 문제와 원인을 짚고, 중앙은행 총재 관점의 해법을 제시합니다.`,
          en: `Based on collected indicators and the projected ${isBase ? 'Base Rate' : labels.rateName}, this section diagnoses key vulnerabilities in ${isBase ? 'the economy' : `${labels.countryKo}'s economy`} and presents central-bank-governor-level policy prescriptions.`,
          ja: `収集した指標と予想${isBase ? '基準金利' : labels.rateName}に基づき、${isBase ? '' : `${labels.countryKo}`}経済の課題と原因を診断し、中央銀行総裁視点の解決策を提示します。`,
          zh: `基于采集指标与预期${isBase ? '基准利率' : labels.rateName}，诊断${isBase ? '' : `${labels.countryKo}`}经济面临的问题与成因，并从央行行长视角提出应对方案。`,
          tr: `Toplanan göstergeler ve beklenen ${isBase ? 'politika faizi' : labels.rateName} temelinde ${isBase ? 'ekonominin' : `${labels.countryKo} ekonomisinin`} sorunlarını ve nedenlerini teşhis eder, merkez bankası başkanı perspektifinden çözüm önerileri sunar.`,
          id: `Berdasarkan indikator yang dihimpun dan proyeksi ${isBase ? 'suku bunga acuan' : labels.rateName}, bagian ini menelaah masalah dan penyebab dalam perekonomian${isBase ? '' : ` ${labels.countryKo}`} serta menawarkan solusi dari sudut pandang gubernur bank sentral.`,
          vi: `Dựa trên các chỉ số đã thu thập và mức ${isBase ? 'lãi suất điều hành' : labels.rateName} dự kiến, phần này chỉ ra các vấn đề và nguyên nhân của nền kinh tế${isBase ? '' : ` ${labels.countryKo}`}, đồng thời đề xuất giải pháp từ góc nhìn thống đốc ngân hàng trung ương.`,
        })}
      />

      <div className="card callout">
        <div className="row">
          <span className="badge brand">
            {pick(lang, { ko: '현재 국면', en: 'Current Regime', ja: '現在の局面', zh: '当前阶段', tr: 'Mevcut Rejim', id: 'Fase Saat Ini', vi: 'Giai đoạn hiện tại' })}
          </span>
          <strong>{diagnosis.regime}</strong>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>{diagnosis.headline}</p>
      </div>

      <div className="grid grid-2 section-gap">
        <StressCard
          title={
            isBase
              ? pick(lang, { ko: '국내 경기', en: 'Domestic Economy', ja: '国内景気', zh: '国内经济', tr: 'Yurt İçi Ekonomi', id: 'Ekonomi Domestik', vi: 'Kinh tế trong nước' })
              : pick(lang, {
                  ko: `${labels.countryKo} 경기`,
                  en: `${labels.countryKo} Economy`,
                  ja: `${labels.countryKo}の景気`,
                  zh: `${labels.countryKo}经济`,
                  tr: `${labels.countryKo} Ekonomisi`,
                  id: `Ekonomi ${labels.countryKo}`,
                  vi: `Kinh tế ${labels.countryKo}`,
                })
          }
          rows={domesticStress}
        />
        <StressCard
          title={
            isBase
              ? pick(lang, { ko: '대외 여건', en: 'External Conditions', ja: '対外環境', zh: '外部环境', tr: 'Dış Koşullar', id: 'Kondisi Eksternal', vi: 'Điều kiện bên ngoài' })
              : pick(lang, {
                  ko: `대외 여건 (기준: ${labels.refKo})`,
                  en: `External Conditions (Benchmark: ${labels.refKo})`,
                  ja: `対外環境（基準: ${labels.refKo}）`,
                  zh: `外部环境（基准：${labels.refKo}）`,
                  tr: `Dış Koşullar (Referans: ${labels.refKo})`,
                  id: `Kondisi Eksternal (Acuan: ${labels.refKo})`,
                  vi: `Điều kiện bên ngoài (Tham chiếu: ${labels.refKo})`,
                })
          }
          rows={globalStress}
        />
      </div>

      <SectionTitle
        title={pick(lang, { ko: '원인 분석', en: 'Root Cause Analysis', ja: '原因分析', zh: '原因分析', tr: 'Kök Neden Analizi', id: 'Analisis Penyebab', vi: 'Phân tích nguyên nhân' })}
        desc={pick(lang, {
          ko: '왜 이런 상황이 됐는지, 지표 근거와 함께 정리했습니다.',
          en: 'Why these pressures emerged, backed by indicator evidence.',
          ja: 'なぜこのような状況になったのか、指標の根拠とともに整理しました。',
          zh: '结合指标依据梳理当前局面的形成原因。',
          tr: 'Bu durumun neden oluştuğu gösterge kanıtlarıyla birlikte özetlenmiştir.',
          id: 'Mengapa kondisi ini terjadi, dirangkum beserta bukti indikatornya.',
          vi: 'Tổng hợp lý do dẫn đến tình hình này, kèm căn cứ từ các chỉ số.',
        })}
      />
      <div className="grid grid-2">
        {causes.map((c) => (
          <div key={c.title} className="card">
            <div className="card-head">
              <h3>{c.title}</h3>
              <div className="row">
                <span className="badge plain">{c.scope}</span>
                <LevelBadge level={c.level} />
              </div>
            </div>
            <p className="small">{c.mechanism}</p>
            <ul className="evidence">
              {c.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <SectionTitle
        title={pick(lang, { ko: '비판적 평가', en: 'Critical Assessment', ja: '批判的評価', zh: '批判性评估', tr: 'Eleştirel Değerlendirme', id: 'Penilaian Kritis', vi: 'Đánh giá phản biện' })}
        desc={pick(lang, {
          ko: '지금의 정책 대응에서 부족한 점입니다.',
          en: 'Gaps and blind spots in the current policy response.',
          ja: '現在の政策対応において不足している点です。',
          zh: '当前政策应对中存在的不足之处。',
          tr: 'Mevcut politika tepkisindeki eksiklikler.',
          id: 'Kekurangan dalam respons kebijakan saat ini.',
          vi: 'Những điểm còn thiếu trong phản ứng chính sách hiện nay.',
        })}
      />
      <div className="grid grid-2">
        {critiques.map((c) => (
          <div key={c.title} className="card">
            <h3>{c.title}</h3>
            <p className="small muted">{c.body}</p>
          </div>
        ))}
      </div>

      <SectionTitle
        title={pick(lang, { ko: '정부 정책 점검', en: 'Government Policy Review', ja: '政府政策の点検', zh: '政府政策检视', tr: 'Hükümet Politikası İncelemesi', id: 'Tinjauan Kebijakan Pemerintah', vi: 'Rà soát chính sách của chính phủ' })}
        desc={pick(lang, {
          ko: '지금 진행 중인 정부 정책을 평가하고, 어떻게 고쳐야 어떤 지표가 좋아져 경기가 회복되는지 정리했습니다.',
          en: 'Evaluates active government policies and maps how targeted adjustments improve specific indicators and macro recovery.',
          ja: '現在進行中の政府政策を評価し、どう修正すればどの指標が改善し景気回復につながるかを整理しました。',
          zh: '评估现行政府政策，并梳理如何调整才能改善特定指标并推动经济复苏。',
          tr: 'Mevcut hükümet politikalarını değerlendirir ve nasıl revize edilirse hangi göstergelerin iyileşip büyümeyi destekleyeceğini özetler.',
          id: 'Menilai kebijakan pemerintah yang sedang berjalan dan merangkum bagaimana perbaikannya dapat memperbaiki indikator tertentu sehingga ekonomi pulih.',
          vi: 'Đánh giá các chính sách chính phủ đang triển khai và tổng hợp cách điều chỉnh để chỉ số nào được cải thiện, giúp kinh tế phục hồi.',
        })}
        right={
          <Segmented
            label={pick(lang, { ko: '국가 선택', en: 'Select Country', ja: '国選択', zh: '选择国家', tr: 'Ülke Seçimi', id: 'Pilih Negara', vi: 'Chọn quốc gia' })}
            value={country}
            onChange={setCountry}
            options={policyCountries.map((code) => ({ value: code, label: countryName(code, htmlLang) }))}
          />
        }
      />
      <div className="grid grid-2 section-gap">
        {govPolicies
          .filter((p) => p.country === country)
          .map((p) => (
            <div key={p.current} className="card">
              <div className="card-head">
                <div>
                  <span className="tiny faint">{p.area}</span>
                  <h3>{p.current}</h3>
                </div>
                <span className={`badge ${VERDICT_CLS[p.verdict]}`}>{policyVerdictLabel(p.verdict, lang)}</span>
              </div>
              <p className="small muted">{p.assessment}</p>
              <div className="policy-flow small">
                <div>
                  <span className="tiny faint">
                    {pick(lang, { ko: '개선 방향', en: 'Recommended Adjustment', ja: '改善の方向', zh: '改进方向', tr: 'İyileştirme Yönü', id: 'Arah Perbaikan', vi: 'Hướng cải thiện' })}
                  </span>
                  <p>{p.improvement}</p>
                </div>
                <div className="policy-arrow" aria-hidden="true">↓</div>
                <div>
                  <span className="tiny faint">
                    {pick(lang, { ko: '좋아질 지표', en: 'Target Indicator', ja: '改善する指標', zh: '改善指标', tr: 'İyileşecek Gösterge', id: 'Indikator yang Membaik', vi: 'Chỉ số được cải thiện' })}
                  </span>
                  <p>
                    <strong>{p.targetIndicator}</strong>
                  </p>
                </div>
                <div className="policy-arrow" aria-hidden="true">↓</div>
                <div>
                  <span className="tiny faint">
                    {pick(lang, { ko: '경기로 이어지는 경로', en: 'Transmission to Economy', ja: '景気への波及経路', zh: '传导至经济的路径', tr: 'Ekonomiye Aktarım Kanalı', id: 'Jalur Transmisi ke Perekonomian', vi: 'Kênh truyền dẫn tới nền kinh tế' })}
                  </span>
                  <p>{p.pathway}</p>
                </div>
              </div>
            </div>
          ))}
      </div>
      <p className="note" style={{ marginTop: -12, marginBottom: 22 }}>
        {pick(lang, {
          ko: '정책 목록은 예시입니다. 실제 서비스에서는 정부·중앙은행 발표를 매일 수집해 갱신하고, 정책 효과는 지표 추이로 평가합니다.',
          en: 'The policy list above is illustrative. In production, official government and central bank announcements are ingested daily and policy effectiveness is tracked via subsequent indicator trends.',
          ja: '政策リストは例示です。実サービスでは政府・中央銀行の発表を毎日収集して更新し、政策効果は指標の推移で評価します。',
          zh: '政策列表为示例。在正式服务中，每日采集政府与央行公告并更新，通过指标走势评估政策效果。',
          tr: 'Politika listesi örnektir. Gerçek hizmette hükümet ve merkez bankası duyuruları günlük toplanır ve politika etkisi gösterge eğilimleriyle değerlendirilir.',
          id: 'Daftar kebijakan ini hanyalah contoh. Pada layanan sebenarnya, pengumuman pemerintah dan bank sentral dihimpun serta diperbarui setiap hari, dan efek kebijakan dinilai dari tren indikator.',
          vi: 'Danh sách chính sách chỉ là ví dụ. Trong dịch vụ thực tế, các thông báo của chính phủ và ngân hàng trung ương được thu thập, cập nhật hằng ngày, và hiệu quả chính sách được đánh giá qua diễn biến chỉ số.',
        })}
      </p>

      <SectionTitle
        title={pick(lang, { ko: '총재급 정책 메시지', en: "Governor's Policy Address", ja: '総裁級の政策メッセージ', zh: '行长级政策致辞', tr: 'Başkan Düzeyinde Politika Mesajı', id: 'Pesan Kebijakan Setingkat Gubernur', vi: 'Thông điệp chính sách cấp thống đốc' })}
        desc={pick(lang, {
          ko: '중앙은행 수장이 연설에서 말하는 형식으로 정리한 AI 제언입니다.',
          en: 'AI-generated policy recommendations framed in the style of a central bank governor’s remarks.',
          ja: '中央銀行総裁が講演で語る形式で整理したAI提言です。',
          zh: '以中央银行行长演讲形式整理的AI政策建议。',
          tr: 'Bir merkez bankası başkanının konuşma üslubuyla hazırlanmış YZ politika önerisi.',
          id: 'Rekomendasi AI yang disusun dalam gaya pidato pimpinan bank sentral.',
          vi: 'Khuyến nghị do AI soạn theo hình thức bài phát biểu của người đứng đầu ngân hàng trung ương.',
        })}
        right={
          <Segmented
            label={pick(lang, { ko: '관점 선택', en: 'Perspective', ja: '視点選択', zh: '选择视角', tr: 'Perspektif Seçimi', id: 'Pilih Perspektif', vi: 'Chọn góc nhìn' })}
            value={speaker}
            onChange={setSpeaker}
            options={statements.map((s) => ({ value: s.id, label: speakerShort(s.speaker) }))}
          />
        }
      />
      <div className="card speech">
        <span className="badge plain">{statement.speaker}</span>
        <h3 className="speech-title">{statement.title}</h3>
        {statement.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="note">
          {pick(lang, {
            ko: isBase
              ? '실제 한국은행 총재나 연준 의장의 발언이 아닙니다. 수집한 지표를 근거로 AI가 작성한 가상의 정책 제언입니다.'
              : `실제 ${speakerNames.join('나 ')}의 발언이 아닙니다. 수집한 지표를 근거로 AI가 작성한 가상의 정책 제언입니다.`,
            en: `This is not an actual statement by the ${speakerNames.join(' or ')}. It is a simulated policy address generated by AI from collected macro indicators.`,
            ja: `実際の${speakerNames.join('や')}の発言ではありません。収集した指標を根拠にAIが作成した仮想の政策提言です。`,
            zh: `并非${speakerNames.join('或')}的真实发言，而是AI基于采集指标撰写的模拟政策建议。`,
            tr: `Gerçek ${speakerNames.join(' veya ')} açıklaması değildir. Toplanan göstergelere dayanarak YZ tarafından oluşturulmuş kurgusal bir politika önerisidir.`,
            id: `Ini bukan pernyataan nyata dari ${speakerNames.join(' atau ')}. Ini adalah rekomendasi kebijakan fiktif yang disusun AI berdasarkan indikator yang dihimpun.`,
            vi: `Đây không phải phát biểu thực tế của ${speakerNames.join(' hay ')}. Đây là khuyến nghị chính sách giả định do AI soạn dựa trên các chỉ số đã thu thập.`,
          })}
        </p>
      </div>

      <SectionTitle
        title={pick(lang, { ko: '해결 방안', en: 'Actionable Prescriptions', ja: '解決策', zh: '解决方案', tr: 'Çözüm Önerileri', id: 'Solusi', vi: 'Giải pháp' })}
        desc={pick(lang, {
          ko: '우선순위 순서입니다. 기대 효과와 부작용, 확인할 지표를 함께 적었습니다.',
          en: 'Ordered by priority, alongside expected effects, side effects, and verification KPIs.',
          ja: '優先順位順です。期待効果と副作用、確認すべき指標を併記しています。',
          zh: '按优先级排列，并列出预期效果、潜在副作用与核验指标。',
          tr: 'Öncelik sırasına göre beklenen etkiler, yan etkiler ve izlenecek göstergelerle birlikte sıralanmıştır.',
          id: 'Diurutkan menurut prioritas, disertai efek yang diharapkan, efek samping, dan indikator pemantauan.',
          vi: 'Sắp xếp theo thứ tự ưu tiên, kèm hiệu quả kỳ vọng, tác dụng phụ và chỉ số cần theo dõi.',
        })}
      />
      <div className="stack-col">
        {prescriptions.map((p) => (
          <div key={p.priority} className="card">
            <div className="card-head">
              <h3>
                {`${p.priority}. `}
                {p.action}
              </h3>
              <div className="row">
                <span className="badge brand">{p.area}</span>
                <span className="badge plain">{p.horizon}</span>
              </div>
            </div>
            <div className="kv-grid small">
              <span className="muted">{pick(lang, { ko: '주체', en: 'Owner', ja: '主体', zh: '责任主体', tr: 'Kurum', id: 'Pelaksana', vi: 'Chủ thể' })}</span>
              <span>{p.owner}</span>
              <span className="muted">{pick(lang, { ko: '기대 효과', en: 'Expected Effect', ja: '期待効果', zh: '预期效果', tr: 'Beklenen Etki', id: 'Efek yang Diharapkan', vi: 'Hiệu quả kỳ vọng' })}</span>
              <span>{p.effect}</span>
              <span className="muted">{pick(lang, { ko: '부작용', en: 'Trade-off', ja: '副作用', zh: '副作用', tr: 'Yan Etki', id: 'Efek Samping', vi: 'Tác dụng phụ' })}</span>
              <span>{p.tradeoff}</span>
              <span className="muted">{pick(lang, { ko: '확인 지표', en: 'Key KPI', ja: '確認指標', zh: '核验指标', tr: 'İzlenecek Gösterge', id: 'Indikator Pemantauan', vi: 'Chỉ số theo dõi' })}</span>
              <span>{p.kpi}</span>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle
        title={pick(lang, { ko: '조건부 정책 경로', en: 'Conditional Policy Triggers', ja: '条件付き政策パス', zh: '条件性政策路径', tr: 'Koşullu Politika Patikası', id: 'Jalur Kebijakan Bersyarat', vi: 'Lộ trình chính sách có điều kiện' })}
        desc={pick(lang, {
          ko: '이 조건이 관측되면 제언을 이렇게 바꿉니다. 매일 데이터 갱신 시 자동 점검합니다.',
          en: 'How policy recommendations shift if specific indicator thresholds are breached (checked automatically on daily data refresh).',
          ja: 'この条件が観測されれば提言をこのように変更します。毎日のデータ更新時に自動点検します。',
          zh: '一旦观测到以下条件，政策建议将作相应调整（每日数据更新时自动检查）。',
          tr: 'Bu koşullar gözlendiğinde öneriler aşağıdaki şekilde güncellenir (günlük veri yenilemesinde otomatik kontrol edilir).',
          id: 'Jika kondisi berikut teramati, rekomendasi diubah seperti ini. Diperiksa otomatis setiap pembaruan data harian.',
          vi: 'Khi quan sát thấy các điều kiện này, khuyến nghị sẽ thay đổi như sau. Được kiểm tra tự động mỗi lần cập nhật dữ liệu hằng ngày.',
        })}
      />
      <div className="card table-wrap">
        <table className="wrap-cells">
          <thead>
            <tr>
              <th>{pick(lang, { ko: '관측 조건', en: 'Observed Trigger Condition', ja: '観測条件', zh: '观测条件', tr: 'Gözlenen Koşul', id: 'Kondisi Teramati', vi: 'Điều kiện quan sát' })}</th>
              <th>{pick(lang, { ko: '제언 변경', en: 'Policy Shift', ja: '提言の変更', zh: '建议调整', tr: 'Öneri Değişikliği', id: 'Perubahan Rekomendasi', vi: 'Thay đổi khuyến nghị' })}</th>
              <th>{pick(lang, { ko: '연결 시나리오', en: 'Linked Scenario', ja: '関連シナリオ', zh: '关联情景', tr: 'İlgili Senaryo', id: 'Skenario Terkait', vi: 'Kịch bản liên quan' })}</th>
            </tr>
          </thead>
          <tbody>
            {policyTriggers.map((t) => (
              <tr key={t.condition}>
                <td>{t.condition}</td>
                <td>{t.response}</td>
                <td>
                  <span className="badge plain">{scenarioName(t.scenario)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
