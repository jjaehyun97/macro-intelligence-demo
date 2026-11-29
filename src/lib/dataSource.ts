/**
 * 탭별 데이터 출처 표시: 실데이터(live) · 일부 실데이터(mixed) · 예시(mock).
 *
 * 실데이터는 한국(KR)을 진단 국가로 골랐고 실데이터 스냅샷이 로드됐을 때만 적용된다(liveData.ts).
 * 그 밖의 국가·상태에서는 모든 탭이 예시다. 아키텍처 탭은 데이터가 아니라 설명이라 표시하지 않는다(null).
 */
import type { TabId } from '../components/ui'
import type { Lang } from '../data/i18n'
import type { LiveReal } from './liveReal'
import { moreOf, realLoanRate } from './liveTargets'
import { localAnswersAreReal } from './realAnswers'

export type SourceKind = 'live' | 'mixed' | 'mock'

/**
 * 실데이터가 켜졌을 때 탭별 출처. 여기에 없는 탭은 예시다.
 * mixed 로 적힌 탭은 real 묶음의 해당 부분이 오면 fromReal 에서 실데이터가 되고, 그 부분이 없는 날에는 여기 값(일부 실데이터)으로 남는다.
 */
const WHEN_LIVE: Partial<Record<TabId, SourceKind>> = {
  agents: 'live',
  backtest: 'live',
  news: 'live',
  dashboard: 'mixed', // 기준선(real.targets)이 없으면 한국은행 외 대상은 예시
  scenarios: 'mixed', // 가정 경로·과거 집계(real.scenarios)가 없으면 경로·전파 경로·자산 영향은 예시
  simulator: 'mixed', // 가정 경로나 대출 금리 통계가 없으면 그 부분은 예시
  ask: 'mixed', // 화면 내 답변에 쓸 블록이 하나라도 없으면 그 주제는 예시 답변
  advisory: 'mixed', // 실제 정책 발표 목록(실데이터) + 진단·처방(예시). 검증된 모형 진단이 오면 실데이터
  occupations: 'mixed', // 통계 묶음(real.sectors)이 없으면 손으로 정한 민감도 점수와 문구(가정)
}

/**
 * real 묶음의 해당 부분이 왔을 때만 실데이터가 되는 탭.
 * 화면이 예시를 섞지 않고 그릴 수 있는 조건과 같아야 한다(각 탭 래퍼의 분기와 맞춘다).
 */
function fromReal(tab: TabId, real: LiveReal): boolean {
  if (tab === 'global') return real.world !== null
  if (tab === 'markets') return real.markets !== null
  if (tab === 'household') return real.household !== null
  if (tab === 'advisory') return real.diagnosis !== null
  // 한국은행은 전망 모형, 그 밖의 대상은 통계적 기준선으로 그린다(예시 대상 없음)
  if (tab === 'dashboard') return real.targets !== null
  // 가정 경로 + 기준금리 변경 전후 발표값 + 과거 같은 결정 뒤 실제 움직임
  if (tab === 'scenarios') return real.scenarios !== null
  // 금리 경로는 가정 경로, 금리 칸의 시작값은 실제 대출 금리 통계일 때만. 통계가 없으면 금리 칸이 입력 예시값이라 일부 실데이터로 남는다
  if (tab === 'simulator') return real.scenarios !== null && realLoanRate(real, real.transmission) !== null
  if (tab === 'occupations') return real.sectors !== null
  // 서버 답변을 못 쓸 때의 화면 내 답변까지 모두 실데이터 근거일 때만
  if (tab === 'ask') return localAnswersAreReal(real, moreOf(real))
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
    ko: '실데이터: 근거 카드가 붙은 답변, 한국은행 기준금리 답변. 예시: 그 밖에 근거 카드가 없는 답변은 미리 준비한 예시 답변입니다.',
    en: 'Live: answers shown with evidence cards, and Bank of Korea rate answers. Sample: other answers without evidence cards are prepared samples.',
    ja: '実データ: 根拠カード付きの回答、韓国銀行の政策金利に関する回答。サンプル: それ以外で根拠カードのない回答は事前準備のサンプルです。',
    zh: '真实数据：带依据卡片的回答，以及关于韩国银行基准利率的回答。示例：其余没有依据卡片的回答为预设示例。',
    tr: 'Gerçek: kanıt kartlarıyla gösterilen yanıtlar ve Kore Merkez Bankası faiz yanıtları. Örnek: kanıt kartı olmayan diğer yanıtlar hazır örneklerdir.',
    id: 'Riil: jawaban yang disertai kartu bukti, serta jawaban tentang suku bunga Bank of Korea. Contoh: jawaban lain tanpa kartu bukti adalah contoh yang disiapkan.',
    vi: 'Thực: câu trả lời kèm thẻ căn cứ và câu trả lời về lãi suất của Ngân hàng Trung ương Hàn Quốc. Mẫu: các câu trả lời khác không có thẻ căn cứ là câu mẫu chuẩn bị sẵn.',
  },
}

/**
 * 실데이터 탭 가운데 무엇이 실제 값이고 무엇이 모형 결과·기준선·가정·단순 계산인지 따로 밝힐 탭.
 * 초록 점은 "예시 수치가 없다"는 뜻이지 "전부 발표 통계"라는 뜻이 아니므로, 가정과 기준선이 섞인 탭은 여기서 그렇게 적는다.
 */
const LIVE_NOTE: Partial<Record<TabId, Record<Lang, string>>> = {
  global: {
    ko: '각국 중앙은행·통계 기관의 발표값입니다. 다른 나라의 금리 전망은 싣지 않습니다.',
    en: 'Published values from central banks and statistical agencies. No forecasts for other countries.',
    ja: '各国の中央銀行・統計機関の公表値です。他国の金利見通しは掲載しません。',
    zh: '各国央行与统计机构的公布值。不提供其他国家的利率预测。',
    tr: 'Merkez bankalarının ve istatistik kurumlarının açıkladığı değerlerdir. Diğer ülkeler için faiz tahmini verilmez.',
    id: 'Nilai yang dipublikasikan bank sentral dan lembaga statistik tiap negara. Tidak ada proyeksi suku bunga untuk negara lain.',
    vi: 'Số liệu do ngân hàng trung ương và cơ quan thống kê các nước công bố. Không đưa ra dự báo lãi suất cho các nước khác.',
  },
  markets: {
    ko: '실제 시세와 그 값으로 계산한 변화율, 과거 금통위 결정 뒤의 실제 움직임입니다. 전망이 아닙니다.',
    en: 'Actual prices, changes computed from them, and actual moves after past BOK decisions. Not a forecast.',
    ja: '実際の相場とその値から計算した変化率、過去の金融通貨委員会の決定後の実際の動きです。見通しではありません。',
    zh: '实际行情、据此计算的变化率，以及过去韩国银行决议后的实际走势。并非预测。',
    tr: 'Gerçek fiyatlar, bunlardan hesaplanan değişimler ve geçmiş Kore Merkez Bankası kararlarından sonraki gerçek hareketlerdir. Tahmin değildir.',
    id: 'Harga aktual, perubahan yang dihitung darinya, dan pergerakan aktual setelah keputusan Bank of Korea di masa lalu. Bukan proyeksi.',
    vi: 'Giá thực tế, mức thay đổi tính từ đó và diễn biến thực tế sau các quyết định trước đây của Ngân hàng Trung ương Hàn Quốc. Không phải dự báo.',
  },
  household: {
    ko: '지표는 한국은행 발표값이고 단계는 규칙 판정입니다. 아래 계산기는 직접 넣은 값으로 계산합니다.',
    en: 'Indicators are Bank of Korea releases; levels are rule-based. The calculator below uses your own inputs.',
    ja: '指標は韓国銀行の公表値で、段階はルールによる判定です。下の計算機は入力した値で計算します。',
    zh: '指标为韩国银行公布值，等级按规则判定。下方计算器使用您自行输入的数值。',
    tr: 'Göstergeler Kore Merkez Bankası verileridir; seviyeler kurala göre belirlenir. Aşağıdaki hesaplayıcı sizin girdiğiniz değerleri kullanır.',
    id: 'Indikator adalah rilis Bank of Korea; tingkatnya ditentukan dengan aturan. Kalkulator di bawah memakai nilai yang Anda masukkan.',
    vi: 'Chỉ số là số liệu công bố của Ngân hàng Trung ương Hàn Quốc; mức độ được xác định theo quy tắc. Công cụ tính bên dưới dùng giá trị bạn tự nhập.',
  },
  advisory: {
    ko: '정책 발표와 지표는 실제 값입니다. 진단 문장은 그 값을 근거로 모형이 쓴 의견이며 수치를 원자료와 대조했습니다.',
    en: 'Announcements and indicators are actual. The diagnosis text is a model opinion grounded in them, with figures checked against the data.',
    ja: '政策発表と指標は実際の値です。診断文はその値を根拠にモデルが書いた意見で、数値は元データと照合しています。',
    zh: '政策公告与指标均为实际数据。诊断文字是模型据此给出的意见，其中的数值已与原始数据核对。',
    tr: 'Duyurular ve göstergeler gerçektir. Teşhis metni bunlara dayanan bir model görüşüdür; rakamlar verilerle karşılaştırılmıştır.',
    id: 'Pengumuman dan indikator adalah data aktual. Teks diagnosis adalah opini model yang berdasar padanya, dengan angka yang dicocokkan dengan data sumber.',
    vi: 'Các công bố và chỉ số là số liệu thực. Phần chẩn đoán là ý kiến của mô hình dựa trên các số liệu đó, với con số đã được đối chiếu với dữ liệu gốc.',
  },
  dashboard: {
    ko: '한국은행 기준금리는 전망 모형의 확률입니다(모형이 예측하는 것은 다음 회의이고, 3M 이상은 가정 누적값). 화면에 \'기준선\'으로 표시된 대상은 통계적 기준선(과거에 실제로 나타난 빈도로 만든 값)이며 전망이 아니고, 과거 채점 결과를 함께 싣습니다. 시나리오 확률은 다음 회의 확률 × (1 − 금융 불안 확률)이고 금융 불안 확률은 규칙값입니다. 요약·에이전트 신호·조기경보·자기개선 현황은 실제 실행 결과입니다.',
    en: 'The Bank of Korea rate shows forecast-model probabilities (only the next meeting is a model forecast; 3M and longer are assumed cumulative values). Targets labelled “Baseline” show statistical baselines built from frequencies actually observed in the past; they are not forecasts and are shown with their past scores. Scenario probabilities are next-meeting probabilities × (1 − financial-stress probability), where the latter is a rule value. The briefing, agent signals, alerts and self-improvement status are actual run results.',
    ja: '韓国銀行の政策金利は予測モデルの確率です(モデルが予測するのは次回会合のみで、3M以上は仮定による累積値)。画面で「Baseline」と表示された対象は統計的ベースライン(過去に実際に現れた頻度から作った値)で、見通しではなく、過去の採点結果を併せて掲載します。シナリオ確率は次回会合の確率×(1−金融不安確率)で、金融不安確率はルールで定めた値です。要約・エージェント信号・早期警報・自己改善の状況は実際の実行結果です。',
    zh: '韩国银行基准利率为预测模型给出的概率（模型只预测下次会议，3M及以上为假设下的累计值）。页面上标为“Baseline”的对象是统计基准线（由过去实际出现的频率得出），并非预测，并附有过去的评分结果。情景概率为下次会议概率×（1−金融不安概率），其中金融不安概率为规则设定值。摘要、智能体信号、预警与自我改进状况均为实际运行结果。',
    tr: 'Kore Merkez Bankası faizi tahmin modelinin olasılıklarını gösterir (model yalnızca bir sonraki toplantıyı tahmin eder; 3M ve üzeri varsayıma dayalı kümülatif değerlerdir). Ekranda “Baseline” olarak işaretlenen hedefler, geçmişte fiilen gözlenen sıklıklardan oluşturulan istatistiksel baz çizgilerdir; tahmin değildir ve geçmiş puanlarıyla birlikte verilir. Senaryo olasılıkları, bir sonraki toplantı olasılığı × (1 − finansal stres olasılığı) şeklindedir; finansal stres olasılığı bir kural değeridir. Özet, ajan sinyalleri, uyarılar ve kendini geliştirme durumu gerçek çalıştırma sonuçlarıdır.',
    id: 'Suku bunga Bank of Korea menampilkan probabilitas dari model prakiraan (model hanya memprakirakan rapat berikutnya; 3M ke atas adalah nilai kumulatif berdasarkan asumsi). Target berlabel “Baseline” adalah garis dasar statistik yang dibuat dari frekuensi yang benar-benar terjadi di masa lalu; bukan proyeksi dan disertai hasil penilaian masa lalu. Probabilitas skenario adalah probabilitas rapat berikutnya × (1 − probabilitas tekanan keuangan), dan yang terakhir adalah nilai aturan. Ringkasan, sinyal agen, peringatan dini, dan status perbaikan mandiri adalah hasil eksekusi aktual.',
    vi: 'Lãi suất của Ngân hàng Trung ương Hàn Quốc là xác suất từ mô hình dự báo (mô hình chỉ dự báo cuộc họp kế tiếp; 3M trở lên là giá trị cộng dồn theo giả định). Các mục tiêu gắn nhãn “Baseline” là đường cơ sở thống kê được tạo từ tần suất đã thực sự xảy ra trong quá khứ; không phải dự báo và được kèm kết quả chấm điểm trong quá khứ. Xác suất kịch bản bằng xác suất cuộc họp kế tiếp × (1 − xác suất bất ổn tài chính), trong đó xác suất bất ổn tài chính là giá trị theo quy tắc. Tóm tắt, tín hiệu agent, cảnh báo sớm và tình trạng tự cải thiện là kết quả chạy thực tế.',
  },
  scenarios: {
    ko: '확률은 한국은행 금리 모형의 다음 회의 확률에 (1 − 금융 불안 확률)을 곱한 값이며 3개월 확률이 아닙니다. 금융 불안 확률은 조건 충족 개수로 정한 규칙값입니다. 금리 경로는 시나리오 정의에 따른 가정(예측 아님)이며 실제 현재 금리에서 출발합니다. 전파 경로와 자산 움직임은 값을 받은 경우에만 싣습니다: 전파 경로는 기준금리 변경 전후 발표값의 차이, 자산 움직임은 과거 같은 결정 뒤 실제 움직임의 중앙값입니다.',
    en: 'Probabilities are the Bank of Korea rate model’s next-meeting probabilities × (1 − financial-stress probability); they are not 3-month probabilities, and the financial-stress probability is a rule value set by the number of conditions met. Rate paths are assumptions defined by each scenario (not forecasts) and start from the actual current rate. The transmission table and asset moves appear only when received: differences in published values before and after the rate change, and medians of actual moves after the same past decision.',
    ja: '確率は韓国銀行の金利モデルの次回会合確率に(1−金融不安確率)を掛けた値で、3か月確率ではありません。金融不安確率は条件の充足数で決めたルール値です。金利経路はシナリオ定義による仮定(予測ではない)で、実際の現在の金利から出発します。波及経路と資産の動きは値を受け取った場合のみ掲載します: 波及経路は政策金利変更前後の公表値の差、資産の動きは過去の同じ決定後の実際の動きの中央値です。',
    zh: '概率为韩国银行利率模型的下次会议概率乘以（1−金融不安概率），并非3个月概率；金融不安概率是按满足条件的个数设定的规则值。利率路径是按情景定义设定的假设（并非预测），从实际的当前利率出发。传导路径与资产走势仅在收到数据时显示：传导路径为基准利率变动前后公布值的差异，资产走势为过去相同决议后实际走势的中位数。',
    tr: 'Olasılıklar, Kore Merkez Bankası faiz modelinin bir sonraki toplantı olasılıklarının (1 − finansal stres olasılığı) ile çarpımıdır; 3 aylık olasılık değildir ve finansal stres olasılığı karşılanan koşul sayısına göre belirlenen bir kural değeridir. Faiz patikaları her senaryonun tanımladığı varsayımlardır (tahmin değildir) ve gerçek güncel faizden başlar. Aktarım tablosu ve varlık hareketleri yalnızca veri alındığında gösterilir: faiz değişikliğinden önceki ve sonraki açıklanan değerlerin farkı ile geçmişteki aynı karardan sonraki gerçek hareketlerin medyanı.',
    id: 'Probabilitas adalah probabilitas rapat berikutnya dari model suku bunga Bank of Korea × (1 − probabilitas tekanan keuangan); bukan probabilitas 3 bulan, dan probabilitas tekanan keuangan adalah nilai aturan berdasarkan jumlah kondisi yang terpenuhi. Jalur suku bunga adalah asumsi yang ditetapkan tiap skenario (bukan proyeksi) dan berangkat dari suku bunga aktual saat ini. Tabel transmisi dan pergerakan aset hanya ditampilkan bila datanya diterima: selisih nilai yang dipublikasikan sebelum dan sesudah perubahan suku bunga, serta median pergerakan aktual setelah keputusan yang sama di masa lalu.',
    vi: 'Xác suất bằng xác suất cuộc họp kế tiếp của mô hình lãi suất Ngân hàng Trung ương Hàn Quốc × (1 − xác suất bất ổn tài chính); không phải xác suất 3 tháng, và xác suất bất ổn tài chính là giá trị theo quy tắc dựa trên số điều kiện được đáp ứng. Lộ trình lãi suất là giả định theo định nghĩa của từng kịch bản (không phải dự báo) và xuất phát từ mức lãi suất thực tế hiện tại. Bảng lan truyền và biến động tài sản chỉ hiển thị khi nhận được dữ liệu: chênh lệch số liệu công bố trước và sau khi đổi lãi suất, và trung vị của diễn biến thực tế sau cùng loại quyết định trong quá khứ.',
  },
  simulator: {
    ko: '시나리오 확률은 한국은행 금리 모형의 다음 회의 확률 × (1 − 금융 불안 확률)이고(금융 불안 확률은 규칙값), 금리 경로는 정의된 가정, 금리 칸의 시작값은 발표된 주택담보대출 금리입니다. 기대 이자는 그 확률을 12개월 가정 경로에 곱한 단순 계산이며 12개월 금리 전망이 아닙니다. 대출 잔액·기간·예금 잔액은 입력 예시값입니다.',
    en: 'Scenario probabilities are the Bank of Korea rate model’s next-meeting probabilities × (1 − financial-stress probability, a rule value); rate paths are defined assumptions, and the rate fields start from the published mortgage lending rate. Expected interest simply weights the 12-month assumed paths by those probabilities; it is not a 12-month rate forecast. Loan balance, term and deposit balance are sample inputs.',
    ja: 'シナリオ確率は韓国銀行金利モデルの次回会合確率×(1−金融不安確率)で(金融不安確率はルール値)、金利経路は定義された仮定、金利欄の初期値は公表された住宅ローン金利です。期待利息はその確率を12か月の仮定経路に掛けた単純計算であり、12か月の金利見通しではありません。借入残高・期間・預金残高は入力例です。',
    zh: '情景概率为韩国银行利率模型的下次会议概率×（1−金融不安概率，属规则值）；利率路径为既定假设，利率栏的初始值为公布的住房抵押贷款利率。预期利息只是将这些概率乘以12个月假设路径的简单计算，并非12个月利率预测。贷款余额、期限与存款余额为示例输入值。',
    tr: 'Senaryo olasılıkları, Kore Merkez Bankası faiz modelinin bir sonraki toplantı olasılıkları × (1 − finansal stres olasılığı, bir kural değeri) şeklindedir; faiz patikaları tanımlı varsayımlardır ve faiz alanları açıklanan konut kredisi faizinden başlar. Beklenen faiz, bu olasılıkların 12 aylık varsayılan patikalarla ağırlıklandırıldığı basit bir hesaptır; 12 aylık faiz tahmini değildir. Kredi bakiyesi, vade ve mevduat bakiyesi örnek girdilerdir.',
    id: 'Probabilitas skenario adalah probabilitas rapat berikutnya dari model suku bunga Bank of Korea × (1 − probabilitas tekanan keuangan, sebuah nilai aturan); jalur suku bunga adalah asumsi yang ditetapkan, dan kolom suku bunga berawal dari suku bunga KPR yang dipublikasikan. Bunga ekspektasi hanyalah perhitungan sederhana yang membobot jalur asumsi 12 bulan dengan probabilitas tersebut; bukan proyeksi suku bunga 12 bulan. Saldo pinjaman, jangka waktu, dan saldo simpanan adalah masukan contoh.',
    vi: 'Xác suất kịch bản bằng xác suất cuộc họp kế tiếp của mô hình lãi suất Ngân hàng Trung ương Hàn Quốc × (1 − xác suất bất ổn tài chính, là giá trị theo quy tắc); lộ trình lãi suất là giả định đã định sẵn, và ô lãi suất bắt đầu từ lãi suất cho vay thế chấp nhà ở đã công bố. Tiền lãi kỳ vọng chỉ là phép tính đơn giản lấy các xác suất đó nhân với lộ trình giả định 12 tháng; không phải dự báo lãi suất 12 tháng. Dư nợ, kỳ hạn và số dư tiền gửi là giá trị nhập mẫu.',
  },
  occupations: {
    ko: '직업군에 대응하는 산업·가구 분류의 발표 통계와, 기준금리 인하·인상을 가정해 공식 그대로 계산한 값입니다. 가정별 확률은 한국은행 금리 모형의 다음 회의 확률입니다. 유리·불리 점수나 전망이 아닙니다.',
    en: 'Published statistics for the industry and household classes matching each group, and simple calculations from stated formulas assuming a policy rate cut or hike. Probabilities are the Bank of Korea rate model’s next-meeting probabilities. Not a score or a forecast.',
    ja: '職業群に対応する産業・世帯分類の公表統計と、政策金利の引き下げ・引き上げを仮定して数式どおりに計算した値です。仮定ごとの確率は韓国銀行金利モデルの次回会合の確率です。有利・不利のスコアや見通しではありません。',
    zh: '与各职业群对应的行业、家庭分类的公布统计，以及假设基准利率下调或上调后按公式直接计算的数值。各假设的概率为韩国银行利率模型对下次会议的概率。并非利弊评分或预测。',
    tr: 'Her meslek grubuna karşılık gelen sektör ve hanehalkı sınıflarının açıklanan istatistikleri ile politika faizinde indirim veya artış varsayımıyla belirtilen formüllerden yapılan basit hesaplardır. Olasılıklar Kore Merkez Bankası faiz modelinin bir sonraki toplantı olasılıklarıdır. Puan veya tahmin değildir.',
    id: 'Statistik yang dipublikasikan untuk kelas industri dan rumah tangga yang sepadan dengan tiap kelompok pekerjaan, serta perhitungan sederhana dari rumus yang dinyatakan dengan asumsi suku bunga acuan turun atau naik. Probabilitasnya adalah probabilitas rapat berikutnya dari model suku bunga Bank of Korea. Bukan skor maupun proyeksi.',
    vi: 'Số liệu thống kê đã công bố của các nhóm ngành và hộ gia đình tương ứng với từng nhóm nghề, cùng phép tính đơn giản theo công thức nêu rõ với giả định lãi suất điều hành giảm hoặc tăng. Xác suất là xác suất cuộc họp kế tiếp của mô hình lãi suất Ngân hàng Trung ương Hàn Quốc. Không phải điểm số hay dự báo.',
  },
  ask: {
    ko: '서버 답변과 화면 내 답변 모두 실제 수집 데이터와 모형 결과를 근거로 합니다. 수치가 든 답변에는 근거 카드가 붙고 카드에 출처와 기준 시점을 적습니다(투자 권유 거절과 주제 안내에는 수치가 없어 카드가 없습니다). 한국은행 금리 답변은 모형의 다음 회의 확률이고, 미국 금리·환율·국고채·코스피 답변은 전망이 아니라 통계적 기준선이며, 대출 비교의 대출 잔액·기간은 입력 예시값입니다.',
    en: 'Both server answers and on-page answers are grounded in collected data and model output. Answers that contain figures come with evidence cards showing sources and reference dates (the refusal of investment advice and the topic guide contain no figures and have no cards). Bank of Korea rate answers use the model’s next-meeting probabilities; US rate, FX, government bond and KOSPI answers are statistical baselines, not forecasts; the loan comparison uses a sample loan balance and term.',
    ja: 'サーバーの回答も画面内の回答も実際の収集データとモデル結果を根拠とします。数値を含む回答には根拠カードが付き、カードに出所と基準時点を記します(投資勧誘の拒否と案内文には数値がなくカードもありません)。韓国銀行の金利に関する回答はモデルの次回会合確率で、米金利・為替・国債・KOSPIの回答は見通しではなく統計的ベースライン、ローン比較の借入残高・期間は入力例です。',
    zh: '服务器回答与页面内回答均以实际采集的数据和模型结果为依据。含有数值的回答附有依据卡片，卡片上注明来源与基准时点（拒绝投资建议的回答和主题说明不含数值，因此没有卡片）。关于韩国银行利率的回答采用模型的下次会议概率；美国利率、汇率、国债与KOSPI的回答是统计基准线而非预测；贷款对比中的贷款余额与期限为示例输入值。',
    tr: 'Hem sunucu yanıtları hem de sayfa içi yanıtlar toplanan verilere ve model çıktısına dayanır. Rakam içeren yanıtlar, kaynak ve referans tarihini gösteren kanıt kartlarıyla gelir (yatırım tavsiyesi reddi ve konu rehberi rakam içermez, kartı yoktur). Kore Merkez Bankası faiz yanıtları modelin bir sonraki toplantı olasılıklarını kullanır; ABD faizi, kur, devlet tahvili ve KOSPI yanıtları tahmin değil, istatistiksel baz çizgidir; kredi karşılaştırmasında kredi bakiyesi ve vade örnek girdilerdir.',
    id: 'Jawaban server maupun jawaban di halaman berdasar pada data yang dikumpulkan dan hasil model. Jawaban yang memuat angka disertai kartu bukti yang mencantumkan sumber dan tanggal acuan (penolakan ajakan investasi dan panduan topik tidak memuat angka sehingga tanpa kartu). Jawaban suku bunga Bank of Korea memakai probabilitas rapat berikutnya dari model; jawaban suku bunga AS, nilai tukar, obligasi pemerintah, dan KOSPI adalah garis dasar statistik, bukan proyeksi; perbandingan pinjaman memakai saldo dan jangka waktu pinjaman contoh.',
    vi: 'Cả câu trả lời từ máy chủ lẫn câu trả lời trên trang đều dựa trên dữ liệu thu thập thực tế và kết quả mô hình. Câu trả lời có số liệu đi kèm thẻ căn cứ ghi nguồn và thời điểm tham chiếu (lời từ chối khuyến nghị đầu tư và phần hướng dẫn chủ đề không có số liệu nên không có thẻ). Câu trả lời về lãi suất Ngân hàng Trung ương Hàn Quốc dùng xác suất cuộc họp kế tiếp của mô hình; câu trả lời về lãi suất Mỹ, tỷ giá, trái phiếu chính phủ và KOSPI là đường cơ sở thống kê, không phải dự báo; phần so sánh khoản vay dùng dư nợ và kỳ hạn mẫu.',
  },
}

export function sourceNote(tab: TabId, kind: SourceKind, lang: Lang): string {
  const liveNote = kind === 'live' ? LIVE_NOTE[tab] : undefined
  if (liveNote) return liveNote[lang] ?? liveNote.ko
  if (kind === 'mixed') {
    const note = MIXED[tab]
    if (note) return note[lang] ?? note.ko
    return GENERIC.mock[lang] ?? GENERIC.mock.ko
  }
  return GENERIC[kind][lang] ?? GENERIC[kind].ko
}
