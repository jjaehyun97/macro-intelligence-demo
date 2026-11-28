/**
 * 탭별 데이터 출처 표시: 실데이터(live) · 일부 실데이터(mixed) · 예시(mock).
 *
 * 실데이터는 한국(KR)을 진단 국가로 골랐고 실데이터 스냅샷이 로드됐을 때만 적용된다(liveData.ts).
 * 그 밖의 국가·상태에서는 모든 탭이 예시다. 아키텍처 탭은 데이터가 아니라 설명이라 표시하지 않는다(null).
 */
import type { TabId } from '../components/ui'
import type { Lang } from '../data/i18n'
import type { LiveReal } from './liveReal'

export type SourceKind = 'live' | 'mixed' | 'mock'

/** 실데이터가 켜졌을 때 탭별 출처. 여기에 없는 탭은 예시다 */
const WHEN_LIVE: Partial<Record<TabId, SourceKind>> = {
  agents: 'live',
  backtest: 'live',
  news: 'live',
  dashboard: 'mixed',
  scenarios: 'mixed',
  simulator: 'mixed',
  ask: 'mixed',
  advisory: 'mixed', // 실제 정책 발표 목록(실데이터) + 진단·처방(예시). 검증된 모형 진단이 오면 실데이터
  occupations: 'mixed', // 기대 영향은 실시간 시나리오 확률로 계산, 직업별 민감도 점수와 문구는 가정
}

/** real 묶음의 해당 부분이 왔을 때만 실데이터가 되는 탭 */
function fromReal(tab: TabId, real: LiveReal): boolean {
  if (tab === 'global') return real.world !== null
  if (tab === 'markets') return real.markets !== null
  if (tab === 'household') return real.household !== null
  if (tab === 'advisory') return real.diagnosis !== null
  return false
}

export function tabSource(tab: TabId, liveOn: boolean, real?: LiveReal | null): SourceKind | null {
  if (tab === 'architecture') return null
  if (!liveOn) return 'mock'
  if (real && fromReal(tab, real)) return 'live'
  return WHEN_LIVE[tab] ?? 'mock'
}

const LABEL: Record<SourceKind, Record<Lang, string>> = {
  live: { ko: '실데이터', en: 'Live data', ja: '実データ', zh: '真实数据', tr: 'Gerçek veri', id: 'Data riil', vi: 'Dữ liệu thực' },
  mixed: { ko: '일부 실데이터', en: 'Partly live', ja: '一部実データ', zh: '部分真实数据', tr: 'Kısmen gerçek', id: 'Sebagian riil', vi: 'Một phần dữ liệu thực' },
  mock: { ko: '예시 데이터', en: 'Sample data', ja: 'サンプルデータ', zh: '示例数据', tr: 'Örnek veri', id: 'Data contoh', vi: 'Dữ liệu mẫu' },
}

export function sourceLabel(kind: SourceKind, lang: Lang): string {
  return LABEL[kind][lang] ?? LABEL[kind].ko
}

const GENERIC: Record<'live' | 'mock', Record<Lang, string>> = {
  live: {
    ko: '이 탭의 수치는 실제 수집 데이터와 모형 결과입니다.',
    en: 'Figures on this tab come from collected data and model output.',
    ja: 'このタブの数値は実際の収集データとモデル結果です。',
    zh: '本页数值来自实际采集的数据与模型结果。',
    tr: 'Bu sekmedeki rakamlar toplanan gerçek verilerden ve model çıktısından gelir.',
    id: 'Angka pada tab ini berasal dari data yang dikumpulkan dan hasil model.',
    vi: 'Số liệu ở tab này lấy từ dữ liệu thu thập thực tế và kết quả mô hình.',
  },
  mock: {
    ko: '이 탭의 수치와 서술은 화면 시안용 예시입니다. 실제 전망이 아닙니다.',
    en: 'Figures and text on this tab are illustrative samples, not real forecasts.',
    ja: 'このタブの数値と記述は画面試作用のサンプルであり、実際の見通しではありません。',
    zh: '本页的数值与文字为界面演示用示例，并非真实预测。',
    tr: 'Bu sekmedeki rakamlar ve metinler örnektir; gerçek tahmin değildir.',
    id: 'Angka dan uraian pada tab ini hanyalah contoh, bukan proyeksi nyata.',
    vi: 'Số liệu và nội dung ở tab này chỉ là ví dụ minh họa, không phải dự báo thực.',
  },
}

/** 일부 실데이터 탭: 무엇이 실제이고 무엇이 예시인지 */
const MIXED: Partial<Record<TabId, Record<Lang, string>>> = {
  dashboard: {
    ko: '실데이터: 한국은행 기준금리 확률, 요약, 에이전트 신호, 조기경보. 예시: 환율·미국 금리 등 다른 전망 대상.',
    en: 'Live: Bank of Korea rate probabilities, briefing, agent signals, alerts. Sample: other targets such as FX and the US rate.',
    ja: '実データ: 韓国銀行の政策金利確率、要約、エージェント信号、早期警報。サンプル: 為替・米金利など他の見通し対象。',
    zh: '真实数据：韩国银行基准利率概率、摘要、智能体信号、预警。示例：汇率、美国利率等其他预测对象。',
    tr: 'Gerçek: Kore Merkez Bankası faiz olasılıkları, özet, ajan sinyalleri, uyarılar. Örnek: kur ve ABD faizi gibi diğer hedefler.',
    id: 'Riil: probabilitas suku bunga Bank of Korea, ringkasan, sinyal agen, peringatan dini. Contoh: target lain seperti nilai tukar dan suku bunga AS.',
    vi: 'Thực: xác suất lãi suất của Ngân hàng Trung ương Hàn Quốc, tóm tắt, tín hiệu agent, cảnh báo sớm. Mẫu: các mục tiêu khác như tỷ giá và lãi suất Mỹ.',
  },
  scenarios: {
    ko: '실데이터: 시나리오 확률. 예시: 금리 경로(시나리오 정의에 따른 가정), 전파 경로, 환율·자산 영향.',
    en: 'Live: scenario probabilities. Sample: rate paths (assumed by scenario definition), transmission chain, FX and asset effects.',
    ja: '実データ: シナリオ確率。サンプル: 金利経路(シナリオ定義による仮定)、波及経路、為替・資産への影響。',
    zh: '真实数据：情景概率。示例：利率路径（按情景定义假设）、传导路径、汇率与资产影响。',
    tr: 'Gerçek: senaryo olasılıkları. Örnek: faiz patikaları (senaryo tanımına göre varsayım), aktarım zinciri, kur ve varlık etkileri.',
    id: 'Riil: probabilitas skenario. Contoh: jalur suku bunga (asumsi sesuai definisi skenario), jalur transmisi, dampak nilai tukar dan aset.',
    vi: 'Thực: xác suất kịch bản. Mẫu: lộ trình lãi suất (giả định theo định nghĩa kịch bản), kênh lan truyền, tác động tỷ giá và tài sản.',
  },
  simulator: {
    ko: '실데이터: 시나리오 확률. 예시·입력값: 대출 조건, 금리 경로 가정. 계산은 입력값으로 하는 단순 계산입니다.',
    en: 'Live: scenario probabilities. Sample or user input: loan terms and assumed rate paths. Results are simple calculations from your inputs.',
    ja: '実データ: シナリオ確率。サンプル・入力値: 借入条件、金利経路の仮定。結果は入力値による単純計算です。',
    zh: '真实数据：情景概率。示例或输入值：贷款条件、利率路径假设。结果为基于输入值的简单计算。',
    tr: 'Gerçek: senaryo olasılıkları. Örnek veya kullanıcı girdisi: kredi koşulları ve varsayılan faiz patikaları. Sonuçlar girdilerinizden yapılan basit hesaplardır.',
    id: 'Riil: probabilitas skenario. Contoh atau masukan pengguna: syarat pinjaman dan asumsi jalur suku bunga. Hasilnya perhitungan sederhana dari masukan Anda.',
    vi: 'Thực: xác suất kịch bản. Mẫu hoặc do người dùng nhập: điều kiện khoản vay và giả định lộ trình lãi suất. Kết quả là phép tính đơn giản từ dữ liệu bạn nhập.',
  },
  advisory: {
    ko: '실데이터: 정부·중앙은행의 실제 발표 목록, 경기 스트레스 점수. 예시: 그 아래의 진단·점검표·연설·처방.',
    en: 'Live: actual government and central bank announcements, stress scores. Sample: the diagnosis, review, speech and prescriptions below them.',
    ja: '実データ: 政府・中央銀行の実際の発表一覧、景気ストレススコア。サンプル: その下の診断・点検表・演説・処方。',
    zh: '真实数据：政府与央行的实际公告列表、经济压力评分。示例：其下方的诊断、检视表、演讲与对策。',
    tr: 'Gerçek: hükümet ve merkez bankasının gerçek duyuruları, stres puanları. Örnek: altındaki teşhis, inceleme, konuşma ve öneriler.',
    id: 'Riil: daftar pengumuman nyata pemerintah dan bank sentral, skor tekanan. Contoh: diagnosis, tinjauan, pidato, dan resep di bawahnya.',
    vi: 'Thực: danh sách công bố thực tế của chính phủ và ngân hàng trung ương, điểm căng thẳng. Mẫu: phần chẩn đoán, rà soát, bài phát biểu và khuyến nghị bên dưới.',
  },
  occupations: {
    ko: '실데이터: 기대 영향은 실시간 시나리오 확률로 계산합니다. 가정: 직업별 민감도 점수와 설명 문구는 이 서비스가 정한 값입니다.',
    en: 'Live: expected impact is computed from live scenario probabilities. Assumed: per-occupation sensitivity scores and text are set by this service.',
    ja: '実データ: 期待影響はリアルタイムのシナリオ確率で計算。仮定: 職業別の感応度スコアと説明文は本サービスが定めた値です。',
    zh: '真实数据：预期影响按实时情景概率计算。假设：各职业的敏感度评分与说明文字由本服务设定。',
    tr: 'Gerçek: beklenen etki canlı senaryo olasılıklarıyla hesaplanır. Varsayım: meslek bazlı duyarlılık puanları ve metinler bu hizmetçe belirlenmiştir.',
    id: 'Riil: dampak yang diharapkan dihitung dari probabilitas skenario terkini. Asumsi: skor sensitivitas per pekerjaan dan teksnya ditetapkan layanan ini.',
    vi: 'Thực: tác động kỳ vọng tính từ xác suất kịch bản trực tiếp. Giả định: điểm độ nhạy theo nghề và phần mô tả do dịch vụ này đặt ra.',
  },
  ask: {
    ko: '실데이터: 근거 카드가 붙은 답변(한국어, 서버 연결 시). 예시: 근거 카드가 없는 답변은 미리 준비한 예시 답변입니다.',
    en: 'Live: answers shown with evidence cards (Korean only, when the server is connected). Sample: answers without evidence cards are prepared samples.',
    ja: '実データ: 根拠カード付きの回答(韓国語のみ、サーバー接続時)。サンプル: 根拠カードのない回答は事前準備のサンプルです。',
    zh: '真实数据：带依据卡片的回答（仅韩语，且已连接服务器时）。示例：没有依据卡片的回答为预设示例。',
    tr: 'Gerçek: kanıt kartlarıyla gösterilen yanıtlar (yalnızca Korece, sunucu bağlıyken). Örnek: kanıt kartı olmayan yanıtlar hazır örneklerdir.',
    id: 'Riil: jawaban yang disertai kartu bukti (hanya bahasa Korea, saat server terhubung). Contoh: jawaban tanpa kartu bukti adalah contoh yang disiapkan.',
    vi: 'Thực: câu trả lời kèm thẻ căn cứ (chỉ tiếng Hàn, khi có kết nối máy chủ). Mẫu: câu trả lời không có thẻ căn cứ là câu mẫu chuẩn bị sẵn.',
  },
}

/** 실데이터 탭 가운데 무엇이 실제 값이고 무엇이 계산·의견인지 따로 밝힐 탭 */
const LIVE_NOTE: Partial<Record<TabId, [string, string]>> = {
  global: ['각국 중앙은행·통계 기관의 발표값입니다. 다른 나라의 금리 전망은 싣지 않습니다.', 'Published values from central banks and statistical agencies. No forecasts for other countries.'],
  markets: ['실제 시세와 그 값으로 계산한 변화율, 과거 금통위 결정 뒤의 실제 움직임입니다. 전망이 아닙니다.', 'Actual prices, changes computed from them, and actual moves after past BOK decisions. Not a forecast.'],
  household: ['지표는 한국은행 발표값이고 단계는 규칙 판정입니다. 아래 계산기는 직접 넣은 값으로 계산합니다.', 'Indicators are Bank of Korea releases; levels are rule-based. The calculator below uses your own inputs.'],
  advisory: ['정책 발표와 지표는 실제 값입니다. 진단 문장은 그 값을 근거로 모형이 쓴 의견이며 수치를 원자료와 대조했습니다.', 'Announcements and indicators are actual. The diagnosis text is a model opinion grounded in them, with figures checked against the data.'],
}

export function sourceNote(tab: TabId, kind: SourceKind, lang: Lang): string {
  const liveNote = kind === 'live' ? LIVE_NOTE[tab] : undefined
  if (liveNote) return lang === 'ko' ? liveNote[0] : liveNote[1]
  if (kind === 'mixed') {
    const note = MIXED[tab]
    if (note) return note[lang] ?? note.ko
    return GENERIC.mock[lang] ?? GENERIC.mock.ko
  }
  return GENERIC[kind][lang] ?? GENERIC[kind].ko
}
