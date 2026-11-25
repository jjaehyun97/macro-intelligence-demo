/**
 * 데이터셋(Dataset)과 예시(Mock) 문자열을 선택한 언어(en, ja, zh, tr, id, vi)로 100% 변환한다.
 * 한국어(ko)일 때는 원본 객체를 그대로 유지해 기존 단위 테스트 계약을 보존한다.
 */
import { countryStress } from '../lib/country'
import { getPack } from './countryPacks'
import type { Dataset, DatasetLabels } from './dataset'
import * as baseHousehold from './household'
import { pick, type Lang } from './i18n'
import { CORE_EN } from './localeCoreEn'
import { CORE_TR } from './localeCoreTr'
import { DATA_ID } from './localeDataId'
import { DATA_JA } from './localeDataJa'
import { DATA_VI } from './localeDataVi'
import { DATA_ZH } from './localeDataZh'
import { PACKS_EN } from './localePacksEn'
import { PACKS_TR } from './localePacksTr'
import type { Linkage, MarketAsset, SectorImpact } from './markets'
import type {
  AgentCard,
  AlertCard,
  AssetImpact,
  CrossCheck,
  ForecastTarget,
  IndicatorReading,
  Scenario,
  ScenarioId,
  TargetId,
  TransmissionChain,
} from './mock'
import * as basePolicy from './policy'
import type { Cause, Critique, GovPolicy, Occupation, PolicyTrigger, Prescription, Statement, StressRow } from './policy'

const DATA_EN: Record<string, string> = { ...CORE_EN, ...PACKS_EN }
const DATA_TR: Record<string, string> = { ...CORE_TR, ...PACKS_TR }

const DATA_DICTS: Record<Exclude<Lang, 'ko'>, Record<string, string>> = {
  en: DATA_EN,
  ja: DATA_JA,
  zh: DATA_ZH,
  tr: DATA_TR,
  id: DATA_ID,
  vi: DATA_VI,
}

const EXTRA_TERMS: Record<string, Record<Exclude<Lang, 'ko'>, string>> = {
  '반응형 웹 대시보드 (MVP)': { en: 'Responsive Web Dashboard (MVP)', ja: 'レスポンシブWebダッシュボード (MVP)', zh: '响应式Web仪表盘 (MVP)', tr: 'Duyarlı Web Kontrol Paneli (MVP)', id: 'Dasbor Web Responsif (MVP)', vi: 'Bảng điều khiển web đáp ứng (MVP)' },
  'Electron 데스크톱 (Post-MVP)': { en: 'Electron Desktop App (Post-MVP)', ja: 'Electronデスクトップアプリ (Post-MVP)', zh: 'Electron桌面客户端 (Post-MVP)', tr: 'Electron Masaüstü Uygulaması (Post-MVP)', id: 'Aplikasi Desktop Electron (Post-MVP)', vi: 'Ứng dụng máy tính Electron (Post-MVP)' },
  'B2B REST API (Post-MVP)': { en: 'B2B REST API (Post-MVP)', ja: 'B2B REST API (Post-MVP)', zh: 'B2B REST API (Post-MVP)', tr: 'B2B REST API (Post-MVP)', id: 'B2B REST API (Post-MVP)', vi: 'B2B REST API (Post-MVP)' },
  '수집 (이벤트 드리븐 · 금통위 캘린더 트리거)': { en: 'Ingestion (Event-Driven · MPC Calendar Trigger)', ja: '収集 (イベント駆動 · 金通委カレンダートリガー)', zh: '数据采集 (事件驱动 · 央行决议日历触发)', tr: 'Toplama (Olay Güdümlü · PPK Takvim Tetikleyicisi)', id: 'Pengumpulan (Berbasis Peristiwa · Pemicu Kalender Rapat Kebijakan Moneter)', vi: 'Thu thập (hướng sự kiện · kích hoạt theo lịch họp chính sách tiền tệ)' },
  '예측 (확률 엔진)': { en: 'Prediction (Probability Engine)', ja: '予測 (確率エンジン)', zh: '预测 (概率引擎)', tr: 'Tahmin (Olasılık Motoru)', id: 'Prediksi (Mesin Probabilitas)', vi: 'Dự báo (bộ máy xác suất)' },
  '6 Analyst Agents (Bedrock / AITESTBED)': { en: '6 Analyst Agents (Bedrock / AITESTBED)', ja: '6大アナリストエージェント (Bedrock / AITESTBED)', zh: '6大分析智能体 (Bedrock / AITESTBED)', tr: '6 Analizci Ajan (Bedrock / AITESTBED)', id: '6 Agen Analis (Bedrock / AITESTBED)', vi: '6 agent phân tích (Bedrock / AITESTBED)' },
  'Python 통계 모형 (정규화 로지스틱 회귀 + Temperature Scaling)': { en: 'Python Statistical Model (Regularized Logistic + Temperature Scaling)', ja: 'Python統計モデル (正規化ロジスティック回帰 + Temperature Scaling)', zh: 'Python统计模型 (正则化逻辑回归 + Temperature Scaling)', tr: 'Python İstatistiksel Model (Düzenlileştirilmiş Lojistik + Temperature Scaling)', id: 'Model Statistik Python (Regresi Logistik Teregularisasi + Temperature Scaling)', vi: 'Mô hình thống kê Python (hồi quy logistic có điều chuẩn + Temperature Scaling)' },
  'Output Validator · 4대 면책 고지': { en: 'Output Validator · 4 Core Disclaimers', ja: 'Output Validator · 4大免責告知', zh: '输出验证器 · 4大合规免责声明', tr: 'Çıktı Doğrulayıcı · 4 Temel Sorumluluk Reddi', id: 'Output Validator · 4 Pernyataan Penafian Utama', vi: 'Output Validator · 4 tuyên bố miễn trừ trách nhiệm chính' },
  'M1: Data Foundation & Vintage': { en: 'M1: Data Foundation & Vintage', ja: 'M1: データ基盤 & Vintage', zh: 'M1: 数据基石与时点数据', tr: 'M1: Veri Temeli ve Vintage', id: 'M1: Fondasi Data & Vintage', vi: 'M1: Nền tảng dữ liệu & Vintage' },
  '금통위 스냅샷 단위 vintage 수집 및 append-only 저장 검증 (W1~W2)': { en: 'Snapshot vintage collection per MPC meeting & append-only storage verification (W1-W2)', ja: '金通委スナップショット単位のvintage収集および追記専用保存検証 (W1〜W2)', zh: '按央行决议时点收集历史切片数据并验证只增存储 (W1~W2)', tr: 'PPK toplantısı bazında vintage toplama ve salt-ekleme depolama doğrulaması (W1-W2)', id: 'Pengumpulan vintage per snapshot rapat kebijakan moneter dan verifikasi penyimpanan append-only (W1~W2)', vi: 'Thu thập vintage theo từng snapshot cuộc họp chính sách tiền tệ và kiểm chứng lưu trữ append-only (W1~W2)' },
  'M2: 6 Analyst Agents & Logistic Engine': { en: 'M2: 6 Analyst Agents & Logistic Engine', ja: 'M2: 6大エージェント & ロジスティックエンジン', zh: 'M2: 6大分析智能体与逻辑回归引擎', tr: 'M2: 6 Analizci Ajan ve Lojistik Motor', id: 'M2: 6 Agen Analis & Mesin Logistik', vi: 'M2: 6 agent phân tích & bộ máy logistic' },
  '6대 에이전트 피처 추출 + Python 정규화 로지스틱 확률 산출 (W3~W4)': { en: '6 agent feature extraction + Python regularized logistic probability computation (W3-W4)', ja: '6大エージェント特徴抽出 + Python正規化ロジスティック確率算出 (W3〜W4)', zh: '6大智能体特征提取 + Python正则化逻辑回归概率测算 (W3~W4)', tr: '6 ajan özellik çıkarımı + Python düzenlileştirilmiş lojistik olasılık hesabı (W3-W4)', id: 'Ekstraksi fitur 6 agen + perhitungan probabilitas logistik teregularisasi Python (W3~W4)', vi: 'Trích xuất đặc trưng từ 6 agent + tính xác suất logistic có điều chuẩn bằng Python (W3~W4)' },
  'M3: Snapshot Backtest & 4-Tier Metrics': { en: 'M3: Snapshot Backtest & 4-Tier Metrics', ja: 'M3: スナップショットバックテスト & 4層指標', zh: 'M3: 时点回测与4层指标体系', tr: 'M3: Geriye Dönük Test ve 4 Katmanlı Metrikler', id: 'M3: Backtest Snapshot & Metrik 4 Lapis', vi: 'M3: Backtest theo snapshot & chỉ số 4 tầng' },
  '40회 스냅샷 백테스트, RPS 주지표 및 BSS > 0 상대 우위 검증 (W5)': { en: '40 meeting snapshot backtest, RPS primary metric & BSS > 0 skill validation (W5)', ja: '40回スナップショットバックテスト、RPS主指標およびBSS > 0相対優位検証 (W5)', zh: '40期时点切片回测，验证RPS主指标及BSS > 0相对基准超额表现 (W5)', tr: '40 toplantılık geriye dönük test, RPS ana metriği ve BSS > 0 göreceli beceri doğrulaması (W5)', id: 'Backtest 40 snapshot, verifikasi metrik utama RPS dan keunggulan relatif BSS > 0 (W5)', vi: 'Backtest 40 snapshot, kiểm chứng chỉ số chính RPS và ưu thế tương đối BSS > 0 (W5)' },
  'M4: Reactive Web MVP & Compliance': { en: 'M4: Reactive Web MVP & Compliance', ja: 'M4: レスポンシブWeb MVP & コンプライアンス', zh: 'M4: 响应式Web MVP与合规建设', tr: 'M4: Duyarlı Web MVP ve Uyumluluk', id: 'M4: MVP Web Responsif & Kepatuhan', vi: 'M4: MVP web đáp ứng & tuân thủ' },
  '반응형 웹 대시보드 + 대출 계산기 + 4대 면책 고지 체계화 (W6)': { en: 'Responsive web dashboard + loan calculator + 4 core disclaimers (W6)', ja: 'レスポンシブWebダッシュボード + ローン計算機 + 4大免責告知体系化 (W6)', zh: '响应式Web仪表盘 + 贷款计算器 + 4大免责声明体系化 (W6)', tr: 'Duyarlı web kontrol paneli + kredi hesaplayıcı + 4 temel sorumluluk reddi (W6)', id: 'Dasbor web responsif + kalkulator pinjaman + sistematisasi 4 pernyataan penafian utama (W6)', vi: 'Bảng điều khiển web đáp ứng + công cụ tính khoản vay + hệ thống hóa 4 tuyên bố miễn trừ trách nhiệm chính (W6)' },
  'M5: Live Track Record & Recalibration': { en: 'M5: Live Track Record & Recalibration', ja: 'M5: ライブ実績記録 & 再キャリブレーション', zh: 'M5: 前瞻性预测实时冻结记录与二次校准', tr: 'M5: Canlı Tahmin Kaydı ve Yeniden Kalibrasyon', id: 'M5: Rekam Jejak Live & Rekalibrasi', vi: 'M5: Thành tích dự báo trực tiếp & tái hiệu chỉnh' },
  '오늘부터 실제 예측 동결 기록(Live) 및 소규모 CBT 검증 (W7~W8)': { en: 'Forward-looking live prediction logging from today & small-scale CBT validation (W7-W8)', ja: '本日から実際の予測凍結記録（Live）および小規模CBT検証 (W7〜W8)', zh: '即日起实盘预测时间戳冻结记录与小规模用户封闭内测 (W7~W8)', tr: 'Bugünden itibaren ileriye dönük canlı tahmin kaydı ve küçük ölçekli CBT doğrulaması (W7-W8)', id: 'Pencatatan pembekuan prediksi aktual (Live) mulai hari ini dan verifikasi CBT skala kecil (W7~W8)', vi: 'Ghi nhận cố định dự báo thực tế (Live) từ hôm nay và kiểm chứng CBT quy mô nhỏ (W7~W8)' },
  'Post-MVP: Enterprise & Multi-Platform': { en: 'Post-MVP: Enterprise & Multi-Platform', ja: 'Post-MVP: エンタープライズ & マルチプラットフォーム', zh: 'Post-MVP: 企业级服务与多端拓展', tr: 'Post-MVP: Kurumsal ve Çoklu Platform', id: 'Post-MVP: Enterprise & Multiplatform', vi: 'Post-MVP: Doanh nghiệp & đa nền tảng' },
  'Electron 데스크톱 패키징, B2B REST API 상품화, 전세계 확장': { en: 'Electron desktop packaging, B2B REST API commercialization, global expansion', ja: 'Electronデスクトップパッケージング、B2B REST API製品化、全世界展開', zh: 'Electron桌面客户端打包、B2B REST API产品化与全球覆盖拓展', tr: 'Electron masaüstü paketleme, B2B REST API ticarileştirme, küresel genişleme', id: 'Pengemasan desktop Electron, komersialisasi B2B REST API, ekspansi global', vi: 'Đóng gói ứng dụng máy tính Electron, thương mại hóa B2B REST API, mở rộng toàn cầu' },
  '인하 확률': { en: 'Cut probability', ja: '利下げ確率', zh: '降息概率', tr: 'İndirim olasılığı', id: 'Probabilitas penurunan', vi: 'Xác suất giảm lãi suất' },
  '동결 확률': { en: 'Hold probability', ja: '据置確率', zh: '维持概率', tr: 'Sabit kalma olasılığı', id: 'Probabilitas ditahan', vi: 'Xác suất giữ nguyên' },
  '예시': { en: 'Sample', ja: '例示', zh: '示例', tr: 'Örnek', id: 'Contoh', vi: 'Ví dụ' },
  '(예시)': { en: '(sample)', ja: '（例示）', zh: '（示例）', tr: '(örnek)', id: '(contoh)', vi: '(ví dụ)' },
  '대미 달러': { en: 'vs USD', ja: '対米ドル', zh: '兑美元', tr: 'ABD dolarına karşı', id: 'terhadap dolar AS', vi: 'so với đô la Mỹ' },
  '소비자물가 YoY': { en: 'CPI YoY', ja: '消費者物価 YoY', zh: '消费者物价 YoY', tr: 'TÜFE YoY', id: 'IHK YoY', vi: 'CPI YoY' },
  'GDP 성장률 YoY': { en: 'GDP Growth YoY', ja: 'GDP成長率 YoY', zh: 'GDP增长率 YoY', tr: 'GSYH Büyümesi YoY', id: 'Pertumbuhan PDB YoY', vi: 'Tăng trưởng GDP YoY' },
  '의결문 매파 점수 (0~1)': { en: 'Statement Hawkishness Score (0–1)', ja: '声明文タカ派スコア (0〜1)', zh: '决议声明鹰派评分 (0~1)', tr: 'Karar Metni Şahinlik Puanı (0–1)', id: 'Skor Hawkish Pernyataan Kebijakan (0–1)', vi: 'Điểm diều hâu của tuyên bố chính sách (0–1)' },
  '가계·민간 신용': { en: 'Household & Private Credit', ja: '家計・民間信用', zh: '家庭与私人信贷', tr: 'Hane ve Özel Sektör Kredisi', id: 'Kredit Rumah Tangga & Swasta', vi: 'Tín dụng hộ gia đình và tư nhân' },
  '통화가치': { en: 'Currency Value', ja: '通貨価値', zh: '货币价值', tr: 'Para Birimi Değeri', id: 'Nilai Mata Uang', vi: 'Giá trị đồng tiền' },
  '외국인 자금 흐름': { en: 'Foreign Capital Flows', ja: '外国人資金フロー', zh: '外资流动', tr: 'Yabancı Sermaye Akımları', id: 'Arus Dana Asing', vi: 'Dòng vốn ngoại' },
  '주력 산업 실적': { en: 'Key Export Sector Earnings', ja: '主力産業の業績', zh: '主力产业业绩', tr: 'Ana Sanayi Bilançoları', id: 'Kinerja Industri Utama', vi: 'Kết quả kinh doanh ngành chủ lực' },
  '외국인 순매수': { en: 'Foreign Net Buying', ja: '外国人純買越', zh: '外资净买入', tr: 'Yabancı Net Alımları', id: 'Beli Bersih Asing', vi: 'Mua ròng của khối ngoại' },
  '금리 방향 전환기에는 성장주 비중이 큰 지수일수록 변동 폭이 컸습니다(예시).': {
    en: 'During policy rate inflection points, growth-heavy indices historically showed wider swings (sample).',
    ja: '金利の方向転換期にはグロース株比率の高い指数ほど変動幅が大きくなりました（例示）。',
    zh: '在利率转向期，成长股权重越高的指数历史波动幅度越大（示例）。',
    tr: 'Faiz dönüş dönemlerinde büyüme hissesi ağırlığı yüksek endekslerde oynaklık daha yüksek olmuştur (örnek).',
    id: 'Pada masa pembalikan arah suku bunga, indeks dengan porsi saham pertumbuhan lebih besar mencatat pergerakan yang lebih lebar (contoh).',
    vi: 'Trong giai đoạn lãi suất đảo chiều, chỉ số có tỷ trọng cổ phiếu tăng trưởng càng lớn thì biên độ biến động càng rộng (ví dụ).',
  },
  '내수 둔화 → 완화': { en: 'Domestic Slowdown → Easing', ja: '内需減速 → 緩和', zh: '内需放缓 → 宽松', tr: 'İç Talep Yavaşlaması → Gevşeme', id: 'Perlambatan Permintaan Domestik → Pelonggaran', vi: 'Cầu nội địa suy yếu → Nới lỏng' },
  'Dovish 시나리오의 핵심 경로입니다.': {
    en: 'Core transmission channel for the Dovish scenario.',
    ja: 'ハト派（利下げ）シナリオの主要経路です。',
    zh: '鸽派（降息）情景的核心传导路径。',
    tr: 'Güvercin (faiz indirimi) senaryosunun ana aktarım kanalıdır.',
    id: 'Ini adalah jalur inti skenario Dovish.',
    vi: 'Đây là kênh truyền dẫn cốt lõi của kịch bản Dovish.',
  },
  '▲ = 자국 통화 약세': {
    en: '▲ = Domestic currency depreciation',
    ja: '▲ = 自国通貨安',
    zh: '▲ = 本币贬值',
    tr: '▲ = Yerel para birimi değer kaybı',
    id: '▲ = Pelemahan mata uang domestik',
    vi: '▲ = Đồng nội tệ mất giá',
  },
  '주력 수출 제조업': { en: 'Core Export Manufacturing', ja: '主力輸出製造業', zh: '主力出口制造业', tr: 'Ana İhracat İmalatı', id: 'Manufaktur Ekspor Utama', vi: 'Công nghiệp chế tạo xuất khẩu chủ lực' },
  '성장주(기술·바이오)': { en: 'Growth (Tech & Biotech)', ja: 'グロース株（ハイテク・バイオ）', zh: '成长股（科技与生物）', tr: 'Büyüme (Teknoloji ve Biyoteknoloji)', id: 'Saham Pertumbuhan (Teknologi & Bio)', vi: 'Cổ phiếu tăng trưởng (công nghệ & sinh học)' },
  '통화 변동': { en: 'Currency Volatility', ja: '通貨変動', zh: '汇率波动', tr: 'Kur Oynaklığı', id: 'Fluktuasi Mata Uang', vi: 'Biến động tiền tệ' },
  '"경기침체 공포 확산"': { en: '"Recession Fear Spreading"', ja: '「景気後退への恐怖拡散」', zh: '“经济衰退恐慌蔓延”', tr: '"Resesyon Korkusu Yayılıyor"', id: '"Ketakutan Resesi Meluas"', vi: '"Nỗi sợ suy thoái lan rộng"' },
  '경기침체 우려': { en: 'Recession Concerns', ja: '景気後退懸念', zh: '经济衰退担忧', tr: 'Resesyon Endişesi', id: 'Kekhawatiran Resesi', vi: 'Lo ngại suy thoái' },
  '단기': { en: 'Short-term', ja: '短期', zh: '短期', tr: 'Kısa vadeli', id: 'Jangka pendek', vi: 'Ngắn hạn' },
  'WTI 1개월 +9.0%': { en: 'WTI 1M +9.0%', ja: 'WTI 1か月 +9.0%', zh: 'WTI 1个月 +9.0%', tr: 'WTI 1A +%9.0', id: 'WTI 1 bulan +9.0%', vi: 'WTI 1 tháng +9.0%' },
  '성장률': { en: 'GDP Growth', ja: '成長率', zh: '增长率', tr: 'Büyüme Oranı', id: 'Laju Pertumbuhan', vi: 'Tốc độ tăng trưởng' },
  '예측 기간 말 정책금리와 현재 정책금리의 차이로 인상·동결·인하를 판정합니다.': {
    en: 'Outcomes (Hike, Hold, Cut) are evaluated by the difference between the policy rate at the end of the horizon and the current policy rate.',
    ja: '予測期間末の政策金利と現在の政策金利の差で利上げ・据置・利下げを判定します。',
    zh: '以预测期末政策利率与当前政策利率的差额判定加息、维持不变或降息。',
    tr: 'Vade sonundaki politika faizi ile mevcut politika faizi arasındaki farka göre artış, sabit veya indirim kararı verilir.',
    id: 'Kenaikan, penahanan, atau penurunan ditentukan berdasarkan selisih antara suku bunga kebijakan pada akhir periode prediksi dan suku bunga kebijakan saat ini.',
    vi: 'Việc tăng, giữ nguyên hay giảm được xác định theo chênh lệch giữa lãi suất chính sách cuối kỳ dự báo và lãi suất chính sách hiện tại.',
  },
}

export function trText(text: string, lang: Lang): string {
  if (lang === 'ko' || !text) return text
  const dict = DATA_DICTS[lang]
  const exact = dict[text]
  if (exact !== undefined) return exact
  const extra = EXTRA_TERMS[text]?.[lang]
  if (extra !== undefined) return extra

  // Pattern fallbacks for composite or dynamic strings
  const sampleSuffix = pick(lang, { ko: '(예시)', en: '(sample)', ja: '（例示）', zh: '（示例）', tr: '(örnek)', id: '(contoh)', vi: '(ví dụ)' })
  if (text.includes('(예시)')) {
    const replaced = text.replace(/\s*\(예시\)/g, ` ${sampleSuffix}`).trim()
    if (!/[가-힣]/.test(replaced)) return replaced
  }

  let m = text.match(/^현재\s+(.+)$/)
  if (m) {
    const inner = trText(m[1], lang)
    return pick(lang, { ko: text, en: `Current ${inner}`, ja: `現在の${inner}`, zh: `当前${inner}`, tr: `Mevcut ${inner}`, id: `${inner} saat ini`, vi: `${inner} hiện tại` })
  }

  m = text.match(/^실업률\s+([\d.]+%)$/)
  if (m) {
    return pick(lang, { ko: text, en: `Unemployment ${m[1]}`, ja: `失業率 ${m[1]}`, zh: `失业率 ${m[1]}`, tr: `İşsizlik %${m[1].replace('%', '')}`, id: `Tingkat pengangguran ${m[1]}`, vi: `Tỷ lệ thất nghiệp ${m[1]}` })
  }

  m = text.match(/^([A-Z]{3})\s+가치\s+\(1개월\)$/)
  if (m) {
    return pick(lang, { ko: text, en: `${m[1]} Value (1M)`, ja: `${m[1]} 価値（1か月）`, zh: `${m[1]} 价值（1个月）`, tr: `${m[1]} Değeri (1A)`, id: `Nilai ${m[1]} (1 bulan)`, vi: `Giá trị ${m[1]} (1 tháng)` })
  }

  m = text.match(/^([A-Z]{3})\s+강세$/)
  if (m) {
    return pick(lang, { ko: text, en: `${m[1]} Strength`, ja: `${m[1]}高`, zh: `${m[1]}走强`, tr: `${m[1]} Güçlenmesi`, id: `Penguatan ${m[1]}`, vi: `${m[1]} mạnh lên` })
  }

  m = text.match(/^(.+)\s+물가\s+YoY$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cName} CPI YoY`, ja: `${cName} 物価 YoY`, zh: `${cName} 通胀 YoY`, tr: `${cName} Enflasyon YoY`, id: `Inflasi ${cName} YoY`, vi: `Lạm phát ${cName} YoY` })
  }

  m = text.match(/^(.+)\s+물가$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cName} Inflation`, ja: `${cName}の物価`, zh: `${cName}通胀`, tr: `${cName} Enflasyonu`, id: `Inflasi ${cName}`, vi: `Lạm phát ${cName}` })
  }

  m = text.match(/^(.+)\s+정책금리$/)
  if (m) {
    const cb = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cb} Policy Rate`, ja: `${cb} 政策金利`, zh: `${cb} 政策利率`, tr: `${cb} Politika Faizi`, id: `Suku Bunga Kebijakan ${cb}`, vi: `Lãi suất chính sách ${cb}` })
  }

  m = text.match(/^(.+)\s+회의 결과$/)
  if (m) {
    const cb = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cb} Meeting Outcome`, ja: `${cb} 会合結果`, zh: `${cb} 会议结果`, tr: `${cb} Toplantı Kararı`, id: `Hasil Rapat ${cb}`, vi: `Kết quả cuộc họp ${cb}` })
  }

  m = text.match(/^(.+)\s+인하 여력$/)
  if (m) {
    const cb = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cb} Room to Cut`, ja: `${cb} 利下げ余地`, zh: `${cb} 降息空间`, tr: `${cb} İndirim Alanı`, id: `Ruang Penurunan Suku Bunga ${cb}`, vi: `Dư địa giảm lãi suất của ${cb}` })
  }

  m = text.match(/^(.+)\s+인하 압력$/)
  if (m) {
    const cb = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cb} Rate-Cut Pressure`, ja: `${cb} 利下げ圧力`, zh: `${cb} 降息压力`, tr: `${cb} Faiz İndirimi Baskısı`, id: `Tekanan Penurunan Suku Bunga ${cb}`, vi: `Áp lực giảm lãi suất đối với ${cb}` })
  }

  m = text.match(/^유가\s*→\s*(.+)\s+물가$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `Crude Oil → ${cName} Inflation`, ja: `原油高 → ${cName}の物価`, zh: `油价 → ${cName}通胀`, tr: `Petrol → ${cName} Enflasyonu`, id: `Harga Minyak → Inflasi ${cName}`, vi: `Giá dầu → Lạm phát ${cName}` })
  }

  m = text.match(/^(.+)\s+10년 국채 금리$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cName} 10Y Govt Bond Yield`, ja: `${cName} 10年国債利回り`, zh: `${cName} 10年期国债收益率`, tr: `${cName} 10Y Tahvil Faizi`, id: `Imbal Hasil Obligasi Pemerintah 10 Tahun ${cName}`, vi: `Lợi suất trái phiếu chính phủ 10 năm ${cName}` })
  }

  m = text.match(/^(.+)\s+주택가격$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cName} Housing Prices`, ja: `${cName} 住宅価格`, zh: `${cName} 房价`, tr: `${cName} Konut Fiyatları`, id: `Harga Rumah ${cName}`, vi: `Giá nhà ở ${cName}` })
  }

  m = text.match(/^(.+)\s+주식\s+\((.+)\)$/)
  if (m) {
    const cName = trText(m[1], lang)
    const idx = trText(m[2], lang)
    return pick(lang, { ko: text, en: `${cName} Equities (${idx})`, ja: `${cName}株式 (${idx})`, zh: `${cName}股票 (${idx})`, tr: `${cName} Hisse Senetleri (${idx})`, id: `Saham ${cName} (${idx})`, vi: `Cổ phiếu ${cName} (${idx})` })
  }

  m = text.match(/^성장률\s+([\d.-]+%)\s+\(Z\s+([\d.-]+)\)$/)
  if (m) {
    return pick(lang, { ko: text, en: `GDP growth ${m[1]} (Z ${m[2]})`, ja: `成長率 ${m[1]} (Z ${m[2]})`, zh: `增长率 ${m[1]} (Z ${m[2]})`, tr: `Büyüme %${m[1].replace('%', '')} (Z ${m[2]})`, id: `Pertumbuhan ${m[1]} (Z ${m[2]})`, vi: `Tăng trưởng ${m[1]} (Z ${m[2]})` })
  }

  m = text.match(/^(.+)\s+물가\s+([\d.-]+%)$/)
  if (m) {
    const cName = trText(m[1], lang)
    return pick(lang, { ko: text, en: `${cName} CPI ${m[2]}`, ja: `${cName} 物価 ${m[2]}`, zh: `${cName} 通胀 ${m[2]}`, tr: `${cName} TÜFE %${m[2].replace('%', '')}`, id: `Inflasi ${cName} ${m[2]}`, vi: `Lạm phát ${cName} ${m[2]}` })
  }

  return text
}

const pct = (v: number) => `${v.toFixed(2)}%`
const signedPct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
const r2 = (v: number) => Math.round(v * 100) / 100

export function localizeMarketAsset(a: MarketAsset, lang: Lang): MarketAsset {
  if (lang === 'ko') return a
  return {
    ...a,
    name: trText(a.name, lang),
    current: trText(a.current, lang),
    channel: trText(a.channel, lang),
    drivers: a.drivers.map((d) => trText(d, lang)),
    history: trText(a.history, lang),
    watch: a.watch.map((w) => trText(w, lang)),
    risk: trText(a.risk, lang),
  }
}

function replaceScenarioProbs(
  translated: string,
  origKo: string,
  probs: Record<ScenarioId, number>,
  down12: number,
): string {
  let out = translated
  if (origKo.includes('동결 장기화(50%)') || origKo.includes('동결 시나리오 50%')) {
    out = out.replace(/50%/g, `${probs.BASE}%`)
  }
  if (origKo.includes('인상 시나리오(20%)') || origKo.includes('인상 20%')) {
    out = out.replace(/20%/g, `${probs.HAWKISH}%`)
  }
  if (origKo.includes('위기 시나리오(10%)')) {
    out = out.replace(/10%/g, `${probs.CRISIS}%`)
  }
  if (origKo.includes('12개월 35%') || origKo.includes('확률(35%)')) {
    out = out.replace(/35%/g, `${down12}%`)
  }
  return out
}

export function localizeDataset(ds: Dataset, lang: Lang): Dataset {
  if (lang === 'ko') return ds
  const tr = (s: string) => trText(s, lang)
  const c = ds.country
  const r = ds.reference
  const cp = getPack(c.code)
  const rp = getPack(r.code)
  const same = c.code === r.code
  const domesticBase = c.code === 'KR'

  const labels: DatasetLabels = {
    countryKo: tr(cp.ko),
    refKo: tr(rp.ko),
    cb: tr(cp.cb),
    cbShort: tr(cp.cbShort),
    governor: tr(cp.governor),
    rateName: tr(cp.rateName),
    refCb: tr(rp.cb),
    refCbShort: tr(rp.cbShort),
    refGovernor: tr(rp.governor),
    refRateName: tr(rp.rateName),
    fxName: '',
  }

  const localizeRateTarget = (t: ForecastTarget, code: string): ForecastTarget => {
    const pack = getPack(code as typeof c.code)
    const isKrOrUs = code === 'KR' || code === 'US'
    return {
      ...t,
      name: isKrOrUs ? tr(t.name) : `${tr(pack.cb)} ${tr(pack.rateName)}`,
      current: tr(t.current),
      currentNote: isKrOrUs ? tr(t.currentNote) : tr(`현재 ${pack.rateName}`),
      labels: { up: tr(t.labels.up), hold: tr(t.labels.hold), down: tr(t.labels.down) },
      shortLabels: { up: tr(t.shortLabels.up), hold: tr(t.shortLabels.hold), down: tr(t.shortLabels.down) },
      weeklyChange: { ...t.weeklyChange, label: tr(t.weeklyChange.label) },
      headline: tr(t.headline),
      outcomeRule: tr(t.outcomeRule),
    }
  }

  const rawDom = ds.getTarget('BOK')
  const rawRef = ds.getTarget('FED')
  const rawFx = ds.getTarget('USDKRW')

  const tDom = localizeRateTarget(rawDom, c.code)
  const tRef = same ? { ...tDom, id: 'FED' as TargetId } : localizeRateTarget(rawRef, r.code)

  const gap = r2(c.policyRate - r.policyRate)
  const tFx: ForecastTarget = ds.isBase
    ? {
        ...rawFx,
        name: tr(rawFx.name),
        current: tr(rawFx.current),
        currentNote: tr(rawFx.currentNote),
        labels: { up: tr(rawFx.labels.up), hold: tr(rawFx.labels.hold), down: tr(rawFx.labels.down) },
        shortLabels: { up: tr(rawFx.shortLabels.up), hold: tr(rawFx.shortLabels.hold), down: tr(rawFx.shortLabels.down) },
        weeklyChange: { ...rawFx.weeklyChange, label: tr(rawFx.weeklyChange.label) },
        headline: tr(rawFx.headline),
        outcomeRule: tr(rawFx.outcomeRule),
      }
    : {
        ...rawFx,
        name: same
          ? pick(lang, {
              ko: rawFx.name,
              en: `${c.currency} Value vs USD`,
              ja: `${c.currency} 対ドル価値`,
              zh: `${c.currency}兑美元价值`,
              tr: `USD Karşısında ${c.currency} Değeri`,
              id: `Nilai ${c.currency} terhadap USD`,
              vi: `Giá trị ${c.currency} so với USD`,
            })
          : pick(lang, {
              ko: rawFx.name,
              en: `${c.currency}/${r.currency} Exchange Rate`,
              ja: `${c.currency}/${r.currency} 為替レート`,
              zh: `${c.currency}/${r.currency} 汇率`,
              tr: `${c.currency}/${r.currency} Döviz Kuru`,
              id: `Nilai Tukar ${c.currency}/${r.currency}`,
              vi: `Tỷ giá ${c.currency}/${r.currency}`,
            }),
        current: tr(rawFx.current),
        currentNote: same
          ? pick(lang, {
              ko: rawFx.currentNote,
              en: '1M change vs USD',
              ja: '1か月対米ドル変化',
              zh: '1个月兑美元变化',
              tr: 'ABD dolarına karşı 1A değişim',
              id: 'Perubahan 1 bulan terhadap dolar AS',
              vi: 'Thay đổi 1 tháng so với đô la Mỹ',
            })
          : pick(lang, {
              ko: rawFx.currentNote,
              en: `Per 1 ${r.currency}`,
              ja: `1 ${r.currency}あたり`,
              zh: `每1单位 ${r.currency}`,
              tr: `1 ${r.currency} başına`,
              id: `Per 1 ${r.currency}`,
              vi: `Trên mỗi 1 ${r.currency}`,
            }),
        labels: {
          up: pick(lang, {
            ko: rawFx.labels.up,
            en: `Rise (${c.currency} weaker)`,
            ja: `上昇（${c.currency}安）`,
            zh: `上升（${c.currency}走弱）`,
            tr: `Yükseliş (${c.currency} zayıflaması)`,
            id: `Naik (${c.currency} melemah)`,
            vi: `Tăng (${c.currency} yếu đi)`,
          }),
          hold: tr(rawFx.labels.hold),
          down: pick(lang, {
            ko: rawFx.labels.down,
            en: `Fall (${c.currency} stronger)`,
            ja: `下落（${c.currency}高）`,
            zh: `下降（${c.currency}走强）`,
            tr: `Düşüş (${c.currency} güçlenmesi)`,
            id: `Turun (${c.currency} menguat)`,
            vi: `Giảm (${c.currency} mạnh lên)`,
          }),
        },
        shortLabels: { up: tr(rawFx.shortLabels.up), hold: tr(rawFx.shortLabels.hold), down: tr(rawFx.shortLabels.down) },
        weeklyChange: { ...rawFx.weeklyChange, label: tr(rawFx.weeklyChange.label) },
        headline: pick(lang, {
          ko: rawFx.headline,
          en: `${labels.countryKo}'s currency is ${c.fxVsUsd1m < 0 ? 'weaker vs. USD' : 'stronger vs. USD'}, and the policy rate gap against ${labels.refKo} is ${gap}%p.`,
          ja: `${labels.countryKo}通貨は${c.fxVsUsd1m < 0 ? '対ドルで下落（通貨安）' : '対ドルで上昇（通貨高）'}しており、${labels.refKo}政策金利との差は${gap}%pです。`,
          zh: `${labels.countryKo}货币${c.fxVsUsd1m < 0 ? '兑美元走弱' : '兑美元走强'}，与${labels.refKo}政策利率的利差为${gap}%p。`,
          tr: `${labels.countryKo} para birimi ${c.fxVsUsd1m < 0 ? 'dolara karşı zayıflamaktadır' : 'dolara karşı güçlenmektedir'} ve ${labels.refKo} politika faiziyle farkı ${gap}%p düzeyindedir.`,
          id: `Mata uang ${labels.countryKo} ${c.fxVsUsd1m < 0 ? 'melemah terhadap dolar' : 'menguat terhadap dolar'}, dan selisih suku bunga kebijakan dengan ${labels.refKo} adalah ${gap}%p.`,
          vi: `Đồng tiền của ${labels.countryKo} đang ${c.fxVsUsd1m < 0 ? 'yếu đi so với đô la' : 'mạnh lên so với đô la'}, và chênh lệch lãi suất chính sách với ${labels.refKo} là ${gap}%p.`,
        }),
        outcomeRule: tr(rawFx.outcomeRule),
      }

  labels.fxName = tFx.name
  const targets = [tDom, tRef, tFx]
  const getTarget = (id: TargetId) => {
    const found = targets.find((x) => x.id === id)
    if (!found) throw new Error(`unknown target: ${id}`)
    return found
  }

  const localizeIndicator = (ind: IndicatorReading): IndicatorReading => ({
    ...ind,
    name: tr(ind.name),
    value: tr(ind.value),
    change: tr(ind.change),
    surprise: ind.surprise ? tr(ind.surprise) : undefined,
  })

  const d = cp.domestic
  const agents: AgentCard[] = ds.agents.map((a) => {
    const baseAgent: AgentCard = {
      ...a,
      name: tr(a.name),
      summary: tr(a.summary),
      indicators: a.indicators.map(localizeIndicator),
    }
    if (a.id === 'global' && r.code !== 'US') {
      return {
        ...baseAgent,
        summary: pick(lang, {
          ko: a.summary,
          en: `External benchmark ${labels.refKo} shows inflation at ${r.cpiPct}%, ${labels.refCbShort} policy rate at ${pct(r.policyRate)}, and 1M currency move of ${signedPct(r.fxVsUsd1m)}. Higher oil prices add global inflation pressure.`,
          ja: `基準国${labels.refKo}の物価${r.cpiPct}%、${labels.refCbShort}政策金利${pct(r.policyRate)}、通貨1か月${signedPct(r.fxVsUsd1m)}が対外環境です。原油高は共通の物価圧力です。`,
          zh: `基准国${labels.refKo}通胀率为${r.cpiPct}%，${labels.refCbShort}政策利率为${pct(r.policyRate)}，货币1个月变动${signedPct(r.fxVsUsd1m)}。油价上涨构成共同通胀压力。`,
          tr: `Referans ülke ${labels.refKo} enflasyonu %${r.cpiPct}, ${labels.refCbShort} politika faizi %${r.policyRate.toFixed(2)} ve 1 aylık kur değişimi ${signedPct(r.fxVsUsd1m)} düzeyindedir. Petrol artışı ortak enflasyon baskısıdır.`,
          id: `Lingkungan eksternal dari negara acuan ${labels.refKo}: inflasi ${r.cpiPct}%, suku bunga kebijakan ${labels.refCbShort} ${pct(r.policyRate)}, dan perubahan mata uang 1 bulan ${signedPct(r.fxVsUsd1m)}. Kenaikan harga minyak menjadi tekanan inflasi bersama.`,
          vi: `Môi trường đối ngoại từ nước tham chiếu ${labels.refKo}: lạm phát ${r.cpiPct}%, lãi suất chính sách của ${labels.refCbShort} ${pct(r.policyRate)}, biến động tỷ giá 1 tháng ${signedPct(r.fxVsUsd1m)}. Giá dầu tăng là áp lực lạm phát chung.`,
        }),
      }
    }
    if (!domesticBase && d) {
      if (a.id === 'inflation') {
        return {
          ...baseAgent,
          summary: pick(lang, {
            ko: a.summary,
            en: `Consumer price inflation stands at ${c.cpiPct}%, ${c.z.inflation >= 0 ? 'above' : 'below'} its historical average (Z ${c.z.inflation}).`,
            ja: `消費者物価上昇率は${c.cpiPct}%で、過去平均比${c.z.inflation >= 0 ? '高い' : '低い'}水準です（Z ${c.z.inflation}）。`,
            zh: `消费者物价涨幅为${c.cpiPct}%，${c.z.inflation >= 0 ? '高于' : '低于'}历史平均水平（Z ${c.z.inflation}）。`,
            tr: `Tüketici fiyat enflasyonu %${c.cpiPct} ile geçmiş ortalamanın ${c.z.inflation >= 0 ? 'üzerindedir' : 'altındadır'} (Z ${c.z.inflation}).`,
            id: `Inflasi harga konsumen sebesar ${c.cpiPct}%, ${c.z.inflation >= 0 ? 'lebih tinggi' : 'lebih rendah'} dari rata-rata historis (Z ${c.z.inflation}).`,
            vi: `Lạm phát giá tiêu dùng ở mức ${c.cpiPct}%, ${c.z.inflation >= 0 ? 'cao hơn' : 'thấp hơn'} mức trung bình lịch sử (Z ${c.z.inflation}).`,
          }),
        }
      }
      if (a.id === 'growth') {
        const reg = tr(d.diagnosis.regime)
        return {
          ...baseAgent,
          summary: pick(lang, {
            ko: a.summary,
            en: `GDP growth is ${c.gdpPct}%, ${c.z.growth >= 0 ? 'above trend' : 'below trend'}. Current regime: ${reg}.`,
            ja: `成長率は${c.gdpPct}%で${c.z.growth >= 0 ? 'トレンドを上回っています' : 'トレンドを下回っています'}。${reg}局面です。`,
            zh: `经济增长率为${c.gdpPct}%，${c.z.growth >= 0 ? '高于趋势' : '低于趋势'}，处于${reg}阶段。`,
            tr: `GSYH büyümesi %${c.gdpPct} ile ${c.z.growth >= 0 ? 'eğilimin üzerindedir' : 'eğilimin altındadır'}. Mevcut rejim: ${reg}.`,
            id: `Pertumbuhan PDB sebesar ${c.gdpPct}%, ${c.z.growth >= 0 ? 'di atas tren' : 'di bawah tren'}. Rezim saat ini: ${reg}.`,
            vi: `Tăng trưởng GDP đạt ${c.gdpPct}%, ${c.z.growth >= 0 ? 'cao hơn xu hướng' : 'thấp hơn xu hướng'}. Trạng thái hiện tại: ${reg}.`,
          }),
        }
      }
      if (a.id === 'labor') {
        return {
          ...baseAgent,
          summary: pick(lang, {
            ko: a.summary,
            en: `Unemployment is at ${c.unemploymentPct}%. Labor market conditions are ${c.z.labor >= 0 ? 'resilient' : 'softening'}.`,
            ja: `失業率は${c.unemploymentPct}%です。雇用環境は${c.z.labor >= 0 ? '堅調です' : '弱含んでいます'}。`,
            zh: `失业率为${c.unemploymentPct}%。就业状况${c.z.labor >= 0 ? '保持稳健' : '正在走弱'}。`,
            tr: `İşsizlik oranı %${c.unemploymentPct} düzeyindedir. İstihdam koşulları ${c.z.labor >= 0 ? 'direngendir' : 'zayıflamaktadır'}.`,
            id: `Tingkat pengangguran sebesar ${c.unemploymentPct}%. Kondisi ketenagakerjaan ${c.z.labor >= 0 ? 'tetap solid' : 'melemah'}.`,
            vi: `Tỷ lệ thất nghiệp ở mức ${c.unemploymentPct}%. Tình hình việc làm ${c.z.labor >= 0 ? 'vẫn vững' : 'đang suy yếu'}.`,
          }),
        }
      }
      if (a.id === 'financial') {
        const tight = c.z.credit - c.z.fx * 0.5 > 0.3
        const cName = tr(d.credit.name)
        const cVal = tr(d.credit.value)
        return {
          ...baseAgent,
          summary: pick(lang, {
            ko: a.summary,
            en: `${cName} is ${cVal}, and 1M currency change is ${signedPct(c.fxVsUsd1m)}. ${tight ? 'Financial stability considerations add tightening pressure.' : 'Financial conditions lean accommodative.'}`,
            ja: `${cName}は${cVal}、通貨価値（1か月）は${signedPct(c.fxVsUsd1m)}です。${tight ? '金融安定面の引締め圧力があります。' : '金融環境は緩和寄りです。'}`,
            zh: `${cName}为${cVal}，货币价值1个月变动${signedPct(c.fxVsUsd1m)}。${tight ? '存在金融稳定层面的紧缩压力。' : '金融条件偏向宽松。'}`,
            tr: `${cName} ${cVal}, 1 aylık kur değişimi ${signedPct(c.fxVsUsd1m)} düzeyindedir. ${tight ? 'Finansal istikrar kaynaklı sıkılaşma baskısı vardır.' : 'Finansal koşullar gevşeme yönündedir.'}`,
            id: `${cName} sebesar ${cVal}, dan perubahan nilai mata uang 1 bulan ${signedPct(c.fxVsUsd1m)}. ${tight ? 'Terdapat tekanan pengetatan dari sisi stabilitas keuangan.' : 'Kondisi keuangan cenderung longgar.'}`,
            vi: `${cName} ở mức ${cVal}, giá trị đồng tiền thay đổi ${signedPct(c.fxVsUsd1m)} trong 1 tháng. ${tight ? 'Có áp lực thắt chặt từ góc độ ổn định tài chính.' : 'Điều kiện tài chính nghiêng về nới lỏng.'}`,
          }),
        }
      }
      if (a.id === 'centralbank') {
        return {
          ...baseAgent,
          summary: pick(lang, {
            ko: a.summary,
            en: `Reflects recent policy communication from the ${labels.cb}. ${tr(d.speech.title)}`,
            ja: `${labels.cb}の直近のメッセージトーンを反映しています。${tr(d.speech.title)}`,
            zh: `反映了${labels.cb}近期的政策表态基调。${tr(d.speech.title)}`,
            tr: `${labels.cb} son iletişim tonunu yansıtmaktadır. ${tr(d.speech.title)}`,
            id: `Mencerminkan nada komunikasi terbaru ${labels.cb}. ${tr(d.speech.title)}`,
            vi: `Phản ánh giọng điệu thông điệp gần đây của ${labels.cb}. ${tr(d.speech.title)}`,
          }),
        }
      }
    }
    return baseAgent
  })

  const scenarios: Scenario[] = ds.scenarios.map((s) => ({
    ...s,
    ko: tr(s.ko),
    summary: tr(s.summary),
    triggers: s.triggers.map(tr),
  }))

  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const down12 = tDom.horizons['12M'].down

  const crossChecks: CrossCheck[] = ds.crossChecks.map((cc) => ({
    ...cc,
    narrative: tr(cc.narrative),
    evidence: cc.evidence.map(tr),
    event: {
      ...cc.event,
      name: tr(cc.event.name),
      channels: cc.event.channels.map(tr),
      duration: tr(cc.event.duration),
    },
  }))

  const transmissionChains: TransmissionChain[] = ds.transmissionChains.map((ch, idx) => {
    let title = tr(ch.title)
    if (!domesticBase && idx === 0) {
      title = pick(lang, {
        ko: ch.title,
        en: `Crude Oil → ${labels.countryKo} Inflation`,
        ja: `原油高 → ${labels.countryKo}の物価`,
        zh: `油价 → ${labels.countryKo}通胀`,
        tr: `Petrol → ${labels.countryKo} Enflasyonu`,
        id: `Harga Minyak → Inflasi ${labels.countryKo}`,
        vi: `Giá dầu → Lạm phát ${labels.countryKo}`,
      })
    } else if (!same && idx === 1 && rp.reference?.chain) {
      title = pick(lang, {
        ko: ch.title,
        en: `${labels.refKo} Inflation → Exchange Rate`,
        ja: `${labels.refKo}物価 → 為替`,
        zh: `${labels.refKo}通胀 → 汇率`,
        tr: `${labels.refKo} Enflasyonu → Döviz Kuru`,
        id: `Inflasi ${labels.refKo} → Nilai Tukar`,
        vi: `Lạm phát ${labels.refKo} → Tỷ giá`,
      })
    }
    return {
      ...ch,
      title,
      steps: ch.steps.map((st) => ({
        ...st,
        label: st.label === ds.labels.fxName ? tFx.name : tr(st.label),
        detail: st.label === ds.labels.fxName ? tFx.current : tr(st.detail),
      })),
      effect: tr(ch.effect),
    }
  })

  const domesticStress: StressRow[] = ds.domesticStress.map((r) => ({
    ...r,
    label: tr(r.label),
    value: tr(r.value),
  }))

  const globalStress: StressRow[] = ds.globalStress.map((r) => ({
    ...r,
    label: tr(r.label),
    value: tr(r.value),
  }))

  const diagnosis = {
    regime: tr(ds.diagnosis.regime),
    headline: tr(ds.diagnosis.headline),
  }

  const causes: Cause[] = ds.causes.map((ca) => ({
    ...ca,
    title: tr(ca.title),
    scope: tr(ca.scope),
    mechanism: tr(ca.mechanism),
    evidence: ca.evidence.map(tr),
  }))

  const critiques: Critique[] = ds.critiques.map((cr) => ({
    ...cr,
    title: tr(cr.title),
    body: tr(cr.body),
  }))

  const statements: Statement[] = ds.statements.map((st) => {
    if (ds.isBase) {
      return {
        ...st,
        speaker: tr(st.speaker),
        title: tr(st.title),
        paragraphs: st.paragraphs.map(tr),
      }
    }
    const isDom = st.id === c.code || st.id === 'BOK'
    const gov = isDom ? labels.governor : labels.refGovernor
    const speaker = isDom && domesticBase
      ? tr(st.speaker)
      : pick(lang, {
          ko: st.speaker,
          en: `${gov} Perspective · AI-Drafted Policy Speech`,
          ja: `${gov}の視点・AIによる仮想講演`,
          zh: `${gov}视角 · AI撰写的模拟演讲`,
          tr: `${gov} Perspektifi · YZ Tarafından Yazılan Kurgusal Konuşma`,
          id: `Perspektif ${gov} · Pidato Fiktif yang Disusun AI`,
          vi: `Góc nhìn của ${gov} · Bài phát biểu giả định do AI soạn`,
        })
    const paragraphs = st.paragraphs.map((p, idx) => {
      if (!isDom && idx === st.paragraphs.length - 1 && rp.reference) {
        const impl = tr(rp.reference.implication)
        return pick(lang, {
          ko: p,
          en: `For ${labels.countryKo}, this message implies preparing under the assumption: "${impl}"`,
          ja: `このメッセージは${labels.countryKo}に対し、「${impl}」という前提で備えるべきだという意味です。`,
          zh: `这一信息意味着${labels.countryKo}应以“${impl}”为前提做好应对准备。`,
          tr: `Bu mesaj, ${labels.countryKo} için "${impl}" varsayımıyla hazırlıklı olunması gerektiği anlamına gelir.`,
          id: `Bagi ${labels.countryKo}, pesan ini berarti perlu bersiap dengan asumsi "${impl}".`,
          vi: `Đối với ${labels.countryKo}, thông điệp này có nghĩa là cần chuẩn bị với giả định "${impl}".`,
        })
      }
      return tr(p)
    })
    return {
      ...st,
      speaker,
      title: tr(st.title),
      paragraphs,
    }
  })

  const prescriptions: Prescription[] = ds.prescriptions.map((p) => ({
    ...p,
    area: tr(p.area),
    horizon: tr(p.horizon),
    owner: tr(p.owner),
    action: tr(p.action),
    effect: tr(p.effect),
    tradeoff: tr(p.tradeoff),
    kpi: tr(p.kpi),
  }))

  const policyTriggers: PolicyTrigger[] = ds.policyTriggers.map((pt) => ({
    ...pt,
    condition: tr(pt.condition),
    response: tr(pt.response),
  }))

  const govPolicies: GovPolicy[] = ds.govPolicies.map((gp) => ({
    ...gp,
    area: tr(gp.area),
    current: tr(gp.current),
    assessment: tr(gp.assessment),
    improvement: tr(gp.improvement),
    targetIndicator: tr(gp.targetIndicator),
    pathway: tr(gp.pathway),
  }))

  const occupations: Occupation[] = ds.occupations.map((o, idx) => {
    const baseOcc = basePolicy.occupations[idx]
    return {
      ...o,
      name: tr(o.name),
      examples: tr(o.examples),
      whyNow: tr(o.whyNow),
      whyFuture: tr(o.whyFuture),
      advice: baseOcc.advice.map((origAdv) =>
        replaceScenarioProbs(tr(origAdv), origAdv, probs, down12),
      ),
      watch: tr(o.watch),
    }
  })

  const householdIndicators = ds.householdIndicators.map((hi) => ({
    ...hi,
    name: tr(hi.name),
    value: tr(hi.value),
    note: tr(hi.note),
  }))

  const behaviorPatterns = ds.behaviorPatterns.map((bp, idx) => {
    const baseBp = baseHousehold.behaviorPatterns[idx]
    return {
      ...bp,
      title: tr(bp.title),
      who: tr(bp.who),
      signal: bp.signal.map(tr),
      psychology: tr(bp.psychology),
      risk: replaceScenarioProbs(tr(baseBp.risk), baseBp.risk, probs, down12),
      avoid: bp.avoid.map(tr),
      instead: bp.instead.map(tr),
    }
  })

  const selfCheck = ds.selfCheck.map((sc) => ({
    question: tr(sc.question),
    why: tr(sc.why),
  }))

  const marketAssets: MarketAsset[] = ds.marketAssets.map((ma) => {
    if (ma.id.startsWith('index-') && d?.index) {
      const idxName = tr(d.index.name)
      return {
        ...ma,
        name: idxName,
        current: tr(d.index.current),
        channel: pick(lang, {
          ko: ma.channel,
          en: `${labels.cb} rate cuts → lower discount rate & capital inflows → index gains. Sharp currency depreciation triggers foreign outflows and weighs on the index.`,
          ja: `${labels.cb}の利下げ → 割引率低下・資金流入 → 指数上昇。急速な通貨安は外国人投資家の資金流出を招き指数を押し下げます。`,
          zh: `${labels.cb}降息 → 贴现率下降与资金流入 → 指数上涨。若本币急剧贬值，外资流出将拖累指数表现。`,
          tr: `${labels.cb} faiz indirimi → iskonto oranı düşüşü ve sermaye girişi → endeks yükselişi. Hızlı kur değer kaybı yabancı çıkışıyla endeksi baskılar.`,
          id: `Penurunan suku bunga ${labels.cb} → tingkat diskonto turun dan dana masuk → indeks naik. Pelemahan mata uang yang tajam memicu arus keluar dana asing dan menekan indeks.`,
          vi: `${labels.cb} giảm lãi suất → lãi suất chiết khấu giảm và dòng vốn chảy vào → chỉ số tăng. Nếu đồng nội tệ mất giá nhanh, vốn ngoại rút ra sẽ gây áp lực lên chỉ số.`,
        }),
        drivers: ma.drivers.map(tr),
        history: tr(ma.history),
        watch: ma.watch.map(tr),
        risk: pick(lang, {
          ko: ma.risk,
          en: `Illustrative range scaled from KOSPI using sensitivity β ${d.index.beta}. Production recalculates directly from historical index prices.`,
          ja: `感応度 β ${d.index.beta}でKOSPIレンジを換算した例示です。実サービスでは指数価格から直接計算します。`,
          zh: `按敏感度 β ${d.index.beta} 由 KOSPI 区间换算的示例。正式服务将直接根据指数历史行情计算。`,
          tr: `Duyarlılık β ${d.index.beta} ile KOSPI aralığından uyarlanmış örnektir. Gerçek hizmette endeks fiyatlarından hesaplanır.`,
          id: `Contoh hasil konversi kisaran KOSPI dengan sensitivitas β ${d.index.beta}. Pada layanan sebenarnya dihitung langsung dari harga indeks.`,
          vi: `Đây là ví dụ quy đổi từ biên độ của KOSPI với độ nhạy β ${d.index.beta}. Trong dịch vụ thực tế, biên độ được tính trực tiếp từ giá chỉ số.`,
        }),
      }
    }
    return localizeMarketAsset(ma, lang)
  })

  const assetImpacts: AssetImpact[] = ds.assetImpacts.map((ai, idx) => ({
    ...ai,
    asset: idx === 0 && !ds.isBase ? tFx.name : tr(ai.asset),
    note: tr(ai.note),
  }))

  const sectorImpacts: SectorImpact[] = ds.sectorImpacts.map((si) => ({
    ...si,
    region: tr(si.region),
    sector: tr(si.sector),
    why: tr(si.why),
  }))

  const indexAssetName = marketAssets[0]?.name ?? 'S&P 500'
  const linkages: Linkage[] = ds.linkages.map((l, idx) => {
    if (!domesticBase && idx === 2) {
      return {
        pair: `${tFx.name} ↔ ${indexAssetName}`,
        relation: tr(l.relation),
        meaning: pick(lang, {
          ko: l.meaning,
          en: `Prolonged domestic currency weakness can trigger foreign selling and weigh on ${indexAssetName}.`,
          ja: `自国通貨安が長期化すると、外国人投資家の売りで${indexAssetName}が弱含む可能性があります。`,
          zh: `若本币贬值持续时间较长，外资抛售可能导致${indexAssetName}走弱。`,
          tr: `Yerel para birimindeki zayıflık uzarsa yabancı satışlarıyla ${indexAssetName} baskılanabilir.`,
          id: `Jika pelemahan mata uang domestik berkepanjangan, penjualan oleh investor asing dapat membuat ${indexAssetName} melemah.`,
          vi: `Nếu đồng nội tệ mất giá kéo dài, lực bán của khối ngoại có thể khiến ${indexAssetName} suy yếu.`,
        }),
      }
    }
    if (!domesticBase && idx === 3) {
      return {
        pair: pick(lang, {
          ko: l.pair,
          en: `Crude Oil ↔ ${labels.countryKo} Rate Path`,
          ja: `原油 ↔ ${labels.countryKo}金利パス`,
          zh: `油价 ↔ ${labels.countryKo}利率路径`,
          tr: `Petrol ↔ ${labels.countryKo} Faiz Patikası`,
          id: `Harga Minyak ↔ Jalur Suku Bunga ${labels.countryKo}`,
          vi: `Giá dầu ↔ Lộ trình lãi suất ${labels.countryKo}`,
        }),
        relation: tr(l.relation),
        meaning: pick(lang, {
          ko: l.meaning,
          en: `If crude oil stays above $90, the probability of a rate-hike scenario in ${labels.countryKo} rises.`,
          ja: `原油が$90を超えて推移すれば、${labels.countryKo}の利上げシナリオ確率が高まります。`,
          zh: `若油价持续高于90美元，${labels.countryKo}加息情景的概率将上升。`,
          tr: `Petrol 90 doların üzerinde kalırsa ${labels.countryKo} için faiz artışı senaryosu olasılığı yükselir.`,
          id: `Jika harga minyak bertahan di atas $90, probabilitas skenario kenaikan suku bunga ${labels.countryKo} meningkat.`,
          vi: `Nếu giá dầu duy trì trên $90, xác suất kịch bản tăng lãi suất của ${labels.countryKo} sẽ tăng lên.`,
        }),
      }
    }
    return {
      pair: tr(l.pair),
      relation: tr(l.relation),
      meaning: tr(l.meaning),
    }
  })

  const stress = countryStress(c.z)
  const up3 = tDom.horizons['3M'].up
  const down3 = tDom.horizons['3M'].down
  const alerts: AlertCard[] = ds.isBase
    ? ds.alerts.map((al) => ({
        ...al,
        title: tr(al.title),
        detail: tr(al.detail),
        delta: tr(al.delta),
      }))
    : [
        {
          ...ds.alerts[0],
          title: pick(lang, {
            ko: ds.alerts[0].title,
            en: `${labels.refKo} Policy Watch`,
            ja: `${labels.refKo} 政策警戒`,
            zh: `${labels.refKo}政策警戒`,
            tr: `${labels.refKo} Politika Uyarısı`,
            id: `Kewaspadaan Kebijakan ${labels.refKo}`,
            vi: `Cảnh báo chính sách ${labels.refKo}`,
          }),
          detail: tRef.headline,
          delta: pick(lang, {
            ko: ds.alerts[0].delta,
            en: `${labels.refCbShort} 3M Hike ${tRef.horizons['3M'].up}% · Cut ${tRef.horizons['3M'].down}%`,
            ja: `${labels.refCbShort} 3M 利上げ ${tRef.horizons['3M'].up}%・利下げ ${tRef.horizons['3M'].down}%`,
            zh: `${labels.refCbShort} 3M 加息 ${tRef.horizons['3M'].up}% · 降息 ${tRef.horizons['3M'].down}%`,
            tr: `${labels.refCbShort} 3A Artış %${tRef.horizons['3M'].up} · İndirim %${tRef.horizons['3M'].down}`,
            id: `${labels.refCbShort} 3M Naik ${tRef.horizons['3M'].up}% · Turun ${tRef.horizons['3M'].down}%`,
            vi: `${labels.refCbShort} 3M Tăng ${tRef.horizons['3M'].up}% · Giảm ${tRef.horizons['3M'].down}%`,
          }),
        },
        {
          ...ds.alerts[1],
          title: pick(lang, {
            ko: ds.alerts[1].title,
            en: `${labels.countryKo} Economic Stress ${stress.score}`,
            ja: `${labels.countryKo} 景気ストレス ${stress.score}点`,
            zh: `${labels.countryKo}经济压力 ${stress.score}分`,
            tr: `${labels.countryKo} Ekonomik Stres ${stress.score} puan`,
            id: `Tekanan Ekonomi ${labels.countryKo} ${stress.score} poin`,
            vi: `Căng thẳng kinh tế ${labels.countryKo} ${stress.score} điểm`,
          }),
          detail: diagnosis.headline,
          delta: pick(lang, {
            ko: ds.alerts[1].delta,
            en: `Hike ${up3}% · Cut ${down3}%`,
            ja: `利上げ ${up3}%・利下げ ${down3}%`,
            zh: `加息 ${up3}% · 降息 ${down3}%`,
            tr: `Artış %${up3} · İndirim %${down3}`,
            id: `Naik ${up3}% · Turun ${down3}%`,
            vi: `Tăng ${up3}% · Giảm ${down3}%`,
          }),
        },
        {
          ...ds.alerts[2],
          title: tr(ds.alerts[2].title),
          detail: tFx.headline,
          delta: pick(lang, {
            ko: ds.alerts[2].delta,
            en: `Upside prob ${tFx.horizons['3M'].up}%`,
            ja: `上昇確率 ${tFx.horizons['3M'].up}%`,
            zh: `上升概率 ${tFx.horizons['3M'].up}%`,
            tr: `Yükseliş olasılığı %${tFx.horizons['3M'].up}`,
            id: `Probabilitas naik ${tFx.horizons['3M'].up}%`,
            vi: `Xác suất tăng ${tFx.horizons['3M'].up}%`,
          }),
        },
      ]

  const briefing = ds.isBase
    ? {
        paragraphs: ds.briefing.paragraphs.map(tr),
        risks: ds.briefing.risks.map(tr),
      }
    : {
        paragraphs: [
          pick(lang, {
            ko: ds.briefing.paragraphs[0],
            en: `Over the next 3 months, ${tDom.name} probabilities are Hold ${tDom.horizons['3M'].hold}%, Hike ${up3}%, and Cut ${down3}%. ${tDom.headline}`,
            ja: `${tDom.name}は今後3か月で据置 ${tDom.horizons['3M'].hold}%、利上げ ${up3}%、利下げ ${down3}%と見ています。${tDom.headline}`,
            zh: `预计未来3个月${tDom.name}维持不变 ${tDom.horizons['3M'].hold}%、加息 ${up3}%、降息 ${down3}%。${tDom.headline}`,
            tr: `Önümüzdeki 3 ayda ${tDom.name} için Sabit %${tDom.horizons['3M'].hold}, Artış %${up3}, İndirim %${down3} öngörülmektedir. ${tDom.headline}`,
            id: `Dalam 3 bulan ke depan, ${tDom.name} diperkirakan: tahan ${tDom.horizons['3M'].hold}%, naik ${up3}%, turun ${down3}%. ${tDom.headline}`,
            vi: `Trong 3 tháng tới, ${tDom.name} được dự báo: giữ nguyên ${tDom.horizons['3M'].hold}%, tăng ${up3}%, giảm ${down3}%. ${tDom.headline}`,
          }),
          same
            ? pick(lang, {
                ko: ds.briefing.paragraphs[1],
                en: `${labels.refKo} is also selected as the global benchmark.`,
                ja: `${labels.refKo}をグローバル基準として併せて参照しています。`,
                zh: `同时将${labels.refKo}作为全球基准进行对照。`,
                tr: `${labels.refKo} aynı zamanda küresel referans olarak izlenmektedir.`,
                id: `${labels.refKo} juga dijadikan acuan global.`,
                vi: `${labels.refKo} cũng được dùng làm tham chiếu toàn cầu.`,
              })
            : pick(lang, {
                ko: ds.briefing.paragraphs[1],
                en: `Global benchmark ${labels.refKo}: ${tRef.name} (${tRef.current}) 3M Hike ${tRef.horizons['3M'].up}%, Cut ${tRef.horizons['3M'].down}%. ${tRef.headline}`,
                ja: `グローバル基準${labels.refKo}: ${tRef.name}（${tRef.current}）3か月利上げ ${tRef.horizons['3M'].up}%、利下げ ${tRef.horizons['3M'].down}%。${tRef.headline}`,
                zh: `全球基准${labels.refKo}：${tRef.name}（${tRef.current}）3个月加息 ${tRef.horizons['3M'].up}%，降息 ${tRef.horizons['3M'].down}%。${tRef.headline}`,
                tr: `Küresel referans ${labels.refKo}: ${tRef.name} (${tRef.current}) 3A Artış %${tRef.horizons['3M'].up}, İndirim %${tRef.horizons['3M'].down}. ${tRef.headline}`,
                id: `Acuan global ${labels.refKo}: ${tRef.name} (${tRef.current}) 3 bulan naik ${tRef.horizons['3M'].up}%, turun ${tRef.horizons['3M'].down}%. ${tRef.headline}`,
                vi: `Tham chiếu toàn cầu ${labels.refKo}: ${tRef.name} (${tRef.current}) 3 tháng tăng ${tRef.horizons['3M'].up}%, giảm ${tRef.horizons['3M'].down}%. ${tRef.headline}`,
              }),
          `${tFx.name}: ${tFx.headline}`,
        ],
        risks: policyTriggers.map((t) => t.condition).slice(0, 4),
      }

  return {
    ...ds,
    labels,
    targets,
    getTarget,
    agents,
    crossChecks,
    scenarios,
    assetImpacts,
    transmissionChains,
    alerts,
    briefing,
    domesticStress,
    globalStress,
    diagnosis,
    causes,
    critiques,
    statements,
    prescriptions,
    policyTriggers,
    govPolicies,
    occupations,
    householdIndicators,
    behaviorPatterns,
    selfCheck,
    marketAssets,
    sectorImpacts,
    linkages,
  }
}
