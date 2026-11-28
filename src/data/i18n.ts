/**
 * 화면 공통 문구 및 탭별 UI 라벨·설명·표 머리글·상태 배지의 5개 언어 사전.
 */
import type { TabId } from '../components/ui'
import type { Direction } from '../lib/finance'
import type { Bias } from '../lib/global'
import type { ImpactLabel } from '../lib/policy'
import type { AssetClass } from './markets'
import type { AlertLevel, Move, SignalLevel, SourceStatus, Trend, Verdict } from './mock'
import type { PolicyVerdict } from './policy'

export type Lang = 'ko' | 'en' | 'ja' | 'zh' | 'tr' | 'id' | 'vi'

export const LANGS: { id: Lang; label: string; htmlLang: string }[] = [
  { id: 'ko', label: '한국어', htmlLang: 'ko' },
  { id: 'en', label: 'English', htmlLang: 'en' },
  { id: 'ja', label: '日本語', htmlLang: 'ja' },
  { id: 'zh', label: '简体中文', htmlLang: 'zh-Hans' },
  { id: 'tr', label: 'Türkçe', htmlLang: 'tr' },
  { id: 'id', label: 'Bahasa Indonesia', htmlLang: 'id' },
  { id: 'vi', label: 'Tiếng Việt', htmlLang: 'vi' },
]

const ko = {
  'brand.sub': '매크로 인텔리전스',
  tagline: '경제지표와 뉴스를 6개 전문 AI가 교차검증해 기준금리·환율을 확률 시나리오로 보여줍니다.',
  'banner.title': '데모 버전',
  'banner.body': '화면의 모든 수치는 예시(Mock) 데이터이며 실제 경제 전망이나 투자 권유가 아닙니다.',
  'footer.demo': 'Macro Intelligence 데모 · 모두의 AI 실험실 프로젝트 최종 결과물의 화면 시안입니다. 실제 데이터 연동 전 단계입니다.',
  'footer.disclaimer': '이 화면의 정보는 투자 권유가 아니며, 투자 판단과 그 책임은 이용자에게 있습니다.',
  'asof.base': '기준',
  'asof.vintage': 'vintage',
  'tab.prev': '이전 탭 보기',
  'tab.next': '다음 탭 보기',
  'tab.nav': '탭 메뉴',
  'tab.dashboard': '대시보드',
  'tab.global': '전세계 전망·리포트',
  'rep.print': 'PDF로 저장',
  'rep.printHint': '버튼을 누르면 인쇄 창이 열립니다. 대상(프린터)을 "PDF로 저장"으로 고르세요. 화면 메뉴는 빼고 리포트만 A4로 저장되며, 데이터는 서버로 보내지 않습니다.',
  'tab.agents': '근거 탐색',
  'tab.scenarios': '시나리오·전망',
  'tab.markets': '자산시장 영향',
  'tab.advisory': '정책 진단·제언',
  'tab.occupations': '직업군별 영향',
  'tab.household': '가계·개인 행동 진단',
  'tab.simulator': '대출·자산 시뮬레이션',
  'tab.ask': 'AI 질의응답',
  'tab.backtest': '신뢰도 검증',
  'tab.news': '뉴스 근거',
  'tab.architecture': '아키텍처',
  'set.country': '진단 국가',
  'set.reference': '글로벌 기준',
  'set.language': '언어',
  'set.theme': '화면 모드',
  'set.light': '라이트',
  'set.dark': '다크',
  'cs.title': '국가 진단 요약',
  'cs.vs': '기준',
  'cs.policyRate': '정책금리',
  'cs.cpi': '물가 상승률',
  'cs.gdp': '성장률',
  'cs.unemployment': '실업률',
  'cs.stress': '경기 스트레스',
  'cs.rateGap': '기준 국가 대비 금리차',
  'cs.fx': '기준 통화 대비 1개월',
  'cs.detailNote': '아래 모든 탭이 이 국가 조합의 예시(Mock) 데이터로 바뀝니다.',
  'cs.bodyNote': '선택한 언어로 모든 탭과 분석 본문이 번역되어 표시됩니다.',
  'level.stable': '안정',
  'level.watch': '주의',
  'level.warning': '경보',
  'level.info': '참고',
  'level.danger': '위험',
  'wl.toggle': '관심 자산 추가',
  'wl.close': '닫기',
  'wl.title': '내 관심 자산',
  'wl.search': '종목·코인·원자재 이름 또는 티커 검색',
  'wl.add': '추가',
  'wl.added': '추가됨',
  'wl.remove': '삭제',
  'wl.empty': '추가한 자산이 없습니다. "관심 자산 추가"로 검색해 보세요.',
  'wl.noResult': '데모 목록에 없습니다. 실제 서비스에서는 시세 API의 티커 검색으로 바로 연동합니다.',
  'wl.limit': '최대 개수에 도달했습니다',
  'wl.estimated': '추정',
  'wl.method': '기준 자산 범위 × 민감도(β) ± 개별 변동 폭으로 추정한 값입니다. 실제 서비스에서는 개별 시세로 β와 변동 폭을 계산합니다.',
} as const

export type I18nKey = keyof typeof ko
type Dict = Record<I18nKey, string>

const en: Dict = {
  'brand.sub': 'AI Macro & Rate Outlook',
  tagline: 'Six specialist AI agents cross-check indicators and news to show policy rates and FX as probability scenarios.',
  'banner.title': 'Demo',
  'banner.body': 'All figures are sample (mock) data. This is not an economic forecast or investment advice.',
  'footer.demo': 'Macro Intelligence demo · a UI preview of the final deliverable, before live data integration.',
  'footer.disclaimer': 'Nothing here is investment advice. Investment decisions and their consequences are your own.',
  'asof.base': 'As of',
  'asof.vintage': 'vintage',
  'tab.prev': 'Previous tabs',
  'tab.next': 'Next tabs',
  'tab.nav': 'Tabs',
  'tab.dashboard': 'Dashboard',
  'tab.global': 'Global outlook',
  'rep.print': 'Save as PDF',
  'rep.printHint': 'This opens the print dialog. Choose "Save as PDF" as the destination. Only the report is saved (A4), without menus, and nothing is sent to a server.',
  'tab.agents': 'Evidence',
  'tab.scenarios': 'Scenarios',
  'tab.markets': 'Markets',
  'tab.advisory': 'Policy diagnosis',
  'tab.occupations': 'By occupation',
  'tab.household': 'Household behavior',
  'tab.simulator': 'Loan simulator',
  'tab.ask': 'Ask AI',
  'tab.backtest': 'Track record',
  'tab.news': 'News evidence',
  'tab.architecture': 'Architecture',
  'set.country': 'Country',
  'set.reference': 'Global benchmark',
  'set.language': 'Language',
  'set.theme': 'Theme',
  'set.light': 'Light',
  'set.dark': 'Dark',
  'cs.title': 'Country snapshot',
  'cs.vs': 'vs',
  'cs.policyRate': 'Policy rate',
  'cs.cpi': 'Inflation',
  'cs.gdp': 'GDP growth',
  'cs.unemployment': 'Unemployment',
  'cs.stress': 'Economic stress',
  'cs.rateGap': 'Rate gap vs benchmark',
  'cs.fx': '1M vs benchmark currency',
  'cs.detailNote': 'Every tab below now uses sample (mock) data for this country pair.',
  'cs.bodyNote': 'All tabs and analysis texts are displayed in English.',
  'level.stable': 'Stable',
  'level.watch': 'Watch',
  'level.warning': 'Warning',
  'level.info': 'Info',
  'level.danger': 'High Risk',
  'wl.toggle': 'Add to watchlist',
  'wl.close': 'Close',
  'wl.title': 'My watchlist',
  'wl.search': 'Search a stock, coin or commodity by name or ticker',
  'wl.add': 'Add',
  'wl.added': 'Added',
  'wl.remove': 'Remove',
  'wl.empty': 'Nothing added yet. Use “Add to watchlist” to search.',
  'wl.noResult': 'Not in the demo list. In production, this connects directly through the market data API’s ticker search.',
  'wl.limit': 'Watchlist is full',
  'wl.estimated': 'Estimate',
  'wl.method': 'Estimated as benchmark range × sensitivity (β) ± idiosyncratic band. In production, β and the band come from the asset’s own prices.',
}

const ja: Dict = {
  'brand.sub': 'AIマクロ経済・金利予測',
  tagline: '6つの専門AIが経済指標とニュースを相互検証し、政策金利・為替を確率シナリオで示します。',
  'banner.title': 'デモ版',
  'banner.body': '表示される数値はすべてサンプル(Mock)データであり、実際の経済見通しや投資勧誘ではありません。',
  'footer.demo': 'Macro Intelligence デモ・実データ連携前の最終成果物の画面イメージです。',
  'footer.disclaimer': '本画面の情報は投資勧誘ではありません。投資判断と責任は利用者にあります。',
  'asof.base': '基準',
  'asof.vintage': 'vintage',
  'tab.prev': '前のタブ',
  'tab.next': '次のタブ',
  'tab.nav': 'タブ',
  'tab.dashboard': 'ダッシュボード',
  'tab.global': '世界経済見通し',
  'rep.print': 'PDFで保存',
  'rep.printHint': '印刷画面が開きます。送信先で「PDFに保存」を選んでください。メニューを除いたレポートのみA4で保存され、データはサーバーに送信されません。',
  'tab.agents': '根拠',
  'tab.scenarios': 'シナリオ',
  'tab.markets': '資産市場',
  'tab.advisory': '政策診断',
  'tab.occupations': '職業別影響',
  'tab.household': '家計行動',
  'tab.simulator': 'ローン試算',
  'tab.ask': 'AIに質問',
  'tab.backtest': '信頼性検証',
  'tab.news': 'ニュース根拠',
  'tab.architecture': 'アーキテクチャ',
  'set.country': '診断国',
  'set.reference': 'グローバル基準',
  'set.language': '言語',
  'set.theme': '表示モード',
  'set.light': 'ライト',
  'set.dark': 'ダーク',
  'cs.title': '国別サマリー',
  'cs.vs': '基準',
  'cs.policyRate': '政策金利',
  'cs.cpi': '物価上昇率',
  'cs.gdp': '成長率',
  'cs.unemployment': '失業率',
  'cs.stress': '景気ストレス',
  'cs.rateGap': '基準国との金利差',
  'cs.fx': '基準通貨比 1か月',
  'cs.detailNote': '以下のすべてのタブがこの国の組み合わせのサンプル(Mock)データに切り替わります。',
  'cs.bodyNote': 'すべてのタブと分析本文が日本語で表示されます。',
  'level.stable': '安定',
  'level.watch': '注意',
  'level.warning': '警報',
  'level.info': '参考',
  'level.danger': '危険',
  'wl.toggle': 'ウォッチリストに追加',
  'wl.close': '閉じる',
  'wl.title': 'マイ・ウォッチリスト',
  'wl.search': '銘柄・暗号資産・コモディティを名前またはティッカーで検索',
  'wl.add': '追加',
  'wl.added': '追加済み',
  'wl.remove': '削除',
  'wl.empty': 'まだ追加された資産はありません。「ウォッチリストに追加」から検索してください。',
  'wl.noResult': 'デモのリストにありません。実サービスでは相場APIのティッカー検索で直接連携します。',
  'wl.limit': '上限に達しました',
  'wl.estimated': '推定',
  'wl.method': '基準資産のレンジ × 感応度(β) ± 個別変動幅で推定した値です。実サービスでは個別の価格からβと変動幅を計算します。',
}

const zh: Dict = {
  'brand.sub': 'AI宏观经济与利率展望',
  tagline: '6个专业AI交叉验证经济指标与新闻，以概率情景呈现政策利率与汇率。',
  'banner.title': '演示版',
  'banner.body': '页面中的所有数字均为示例(Mock)数据，并非真实经济预测或投资建议。',
  'footer.demo': 'Macro Intelligence 演示 · 接入真实数据前的最终成果界面预览。',
  'footer.disclaimer': '本页面信息不构成投资建议，投资决策及其后果由用户自行承担。',
  'asof.base': '基准',
  'asof.vintage': 'vintage',
  'tab.prev': '上一个标签',
  'tab.next': '下一个标签',
  'tab.nav': '标签页',
  'tab.dashboard': '仪表板',
  'tab.global': '全球展望',
  'rep.print': '保存为PDF',
  'rep.printHint': '将打开打印窗口，请将目标选择为“另存为PDF”。只保存报告（A4），不含菜单，数据不会发送到服务器。',
  'tab.agents': '依据',
  'tab.scenarios': '情景展望',
  'tab.markets': '资产市场',
  'tab.advisory': '政策诊断',
  'tab.occupations': '职业影响',
  'tab.household': '家庭行为',
  'tab.simulator': '贷款模拟',
  'tab.ask': 'AI问答',
  'tab.backtest': '可信度验证',
  'tab.news': '新闻依据',
  'tab.architecture': '架构',
  'set.country': '诊断国家',
  'set.reference': '全球基准',
  'set.language': '语言',
  'set.theme': '显示模式',
  'set.light': '浅色',
  'set.dark': '深色',
  'cs.title': '国家概况',
  'cs.vs': '基准',
  'cs.policyRate': '政策利率',
  'cs.cpi': '通胀率',
  'cs.gdp': '增长率',
  'cs.unemployment': '失业率',
  'cs.stress': '经济压力',
  'cs.rateGap': '与基准国利差',
  'cs.fx': '相对基准货币 1个月',
  'cs.detailNote': '以下所有标签页都会切换为该国家组合的示例(Mock)数据。',
  'cs.bodyNote': '所有标签页和分析正文均以简体中文显示。',
  'level.stable': '稳定',
  'level.watch': '关注',
  'level.warning': '警报',
  'level.info': '参考',
  'level.danger': '高危',
  'wl.toggle': '添加关注资产',
  'wl.close': '关闭',
  'wl.title': '我的关注资产',
  'wl.search': '按名称或代码搜索股票、加密货币、大宗商品',
  'wl.add': '添加',
  'wl.added': '已添加',
  'wl.remove': '删除',
  'wl.empty': '尚未添加资产。请通过“添加关注资产”搜索。',
  'wl.noResult': '不在演示列表中。正式服务将通过行情API的代码搜索直接接入。',
  'wl.limit': '已达上限',
  'wl.estimated': '估算',
  'wl.method': '按基准资产区间 × 敏感度(β) ± 个别波动幅度估算。正式服务将用该资产自身价格计算β与波动幅度。',
}

const tr: Dict = {
  'brand.sub': 'YZ Makroekonomi ve Faiz Görünümü',
  tagline: 'Altı uzman yapay zekâ göstergeleri ve haberleri çapraz kontrol ederek politika faizi ve kuru olasılık senaryolarıyla gösterir.',
  'banner.title': 'Demo',
  'banner.body': 'Tüm rakamlar örnek (mock) veridir; ekonomik tahmin veya yatırım tavsiyesi değildir.',
  'footer.demo': 'Macro Intelligence demosu · canlı veri bağlantısından önceki nihai ürünün ekran önizlemesi.',
  'footer.disclaimer': 'Buradaki bilgiler yatırım tavsiyesi değildir. Yatırım kararları ve sorumluluğu kullanıcıya aittir.',
  'asof.base': 'Tarih',
  'asof.vintage': 'vintage',
  'tab.prev': 'Önceki sekmeler',
  'tab.next': 'Sonraki sekmeler',
  'tab.nav': 'Sekmeler',
  'tab.dashboard': 'Panel',
  'tab.global': 'Küresel görünüm',
  'rep.print': 'PDF olarak kaydet',
  'rep.printHint': 'Yazdırma penceresi açılır. Hedef olarak "PDF olarak kaydet"i seçin. Menüler olmadan yalnızca rapor (A4) kaydedilir; veriler sunucuya gönderilmez.',
  'tab.agents': 'Kanıtlar',
  'tab.scenarios': 'Senaryolar',
  'tab.markets': 'Piyasalar',
  'tab.advisory': 'Politika teşhisi',
  'tab.occupations': 'Mesleklere göre',
  'tab.household': 'Hane davranışı',
  'tab.simulator': 'Kredi simülasyonu',
  'tab.ask': 'Yapay zekâya sor',
  'tab.backtest': 'Güvenilirlik',
  'tab.news': 'Haber kanıtları',
  'tab.architecture': 'Mimari',
  'set.country': 'Ülke',
  'set.reference': 'Küresel referans',
  'set.language': 'Dil',
  'set.theme': 'Tema',
  'set.light': 'Açık',
  'set.dark': 'Koyu',
  'cs.title': 'Ülke özeti',
  'cs.vs': 'referans',
  'cs.policyRate': 'Politika faizi',
  'cs.cpi': 'Enflasyon',
  'cs.gdp': 'Büyüme',
  'cs.unemployment': 'İşsizlik',
  'cs.stress': 'Ekonomik stres',
  'cs.rateGap': 'Referansa göre faiz farkı',
  'cs.fx': 'Referans paraya göre 1 ay',
  'cs.detailNote': 'Aşağıdaki tüm sekmeler bu ülke çifti için örnek (mock) veriye geçer.',
  'cs.bodyNote': 'Tüm sekmeler ve analiz metinleri Türkçe olarak gösterilir.',
  'level.stable': 'İstikrarlı',
  'level.watch': 'Dikkat',
  'level.warning': 'Uyarı',
  'level.info': 'Bilgi',
  'level.danger': 'Yüksek Risk',
  'wl.toggle': 'İzleme listesine ekle',
  'wl.close': 'Kapat',
  'wl.title': 'İzleme listem',
  'wl.search': 'Hisse, kripto veya emtiayı ad ya da sembolle arayın',
  'wl.add': 'Ekle',
  'wl.added': 'Eklendi',
  'wl.remove': 'Kaldır',
  'wl.empty': 'Henüz varlık eklenmedi. “İzleme listesine ekle” ile arayın.',
  'wl.noResult': 'Demo listesinde yok. Gerçek hizmette piyasa verisi API’sinin sembol aramasıyla doğrudan bağlanır.',
  'wl.limit': 'Liste dolu',
  'wl.estimated': 'Tahmin',
  'wl.method': 'Referans varlık aralığı × duyarlılık (β) ± özgün oynaklık ile tahmin edilmiştir. Gerçek hizmette β ve oynaklık varlığın kendi fiyatlarından hesaplanır.',
}

const id: Dict = {
  'brand.sub': 'Prospek Makro & Suku Bunga AI',
  tagline: 'Enam AI spesialis memeriksa silang indikator ekonomi dan berita untuk menampilkan suku bunga acuan dan nilai tukar sebagai skenario probabilitas.',
  'banner.title': 'Versi Demo',
  'banner.body': 'Semua angka di layar adalah data contoh (Mock), bukan proyeksi ekonomi nyata maupun ajakan berinvestasi.',
  'footer.demo': 'Demo Macro Intelligence · pratinjau tampilan hasil akhir proyek, sebelum integrasi data nyata.',
  'footer.disclaimer': 'Informasi di layar ini bukan ajakan berinvestasi. Keputusan investasi dan tanggung jawabnya berada pada pengguna.',
  'asof.base': 'Per',
  'asof.vintage': 'vintage',
  'tab.prev': 'Tab sebelumnya',
  'tab.next': 'Tab berikutnya',
  'tab.nav': 'Menu tab',
  'tab.dashboard': 'Dasbor',
  'tab.global': 'Prospek global',
  'rep.print': 'Simpan sebagai PDF',
  'rep.printHint': 'Tombol ini membuka jendela cetak. Pilih "Simpan sebagai PDF" sebagai tujuan. Hanya laporan yang disimpan dalam format A4 tanpa menu, dan data tidak dikirim ke server.',
  'tab.agents': 'Bukti',
  'tab.scenarios': 'Skenario',
  'tab.markets': 'Pasar aset',
  'tab.advisory': 'Diagnosis kebijakan',
  'tab.occupations': 'Dampak per profesi',
  'tab.household': 'Perilaku rumah tangga',
  'tab.simulator': 'Simulasi pinjaman',
  'tab.ask': 'Tanya AI',
  'tab.backtest': 'Uji keandalan',
  'tab.news': 'Bukti berita',
  'tab.architecture': 'Arsitektur',
  'set.country': 'Negara',
  'set.reference': 'Acuan global',
  'set.language': 'Bahasa',
  'set.theme': 'Tema',
  'set.light': 'Terang',
  'set.dark': 'Gelap',
  'cs.title': 'Ringkasan negara',
  'cs.vs': 'acuan',
  'cs.policyRate': 'Suku bunga acuan',
  'cs.cpi': 'Inflasi',
  'cs.gdp': 'Pertumbuhan',
  'cs.unemployment': 'Pengangguran',
  'cs.stress': 'Tekanan ekonomi',
  'cs.rateGap': 'Selisih suku bunga vs negara acuan',
  'cs.fx': '1 bulan vs mata uang acuan',
  'cs.detailNote': 'Semua tab di bawah beralih ke data contoh (Mock) untuk pasangan negara ini.',
  'cs.bodyNote': 'Semua tab dan teks analisis ditampilkan dalam bahasa Indonesia.',
  'level.stable': 'Stabil',
  'level.watch': 'Waspada',
  'level.warning': 'Peringatan',
  'level.info': 'Info',
  'level.danger': 'Risiko Tinggi',
  'wl.toggle': 'Tambah ke daftar pantau',
  'wl.close': 'Tutup',
  'wl.title': 'Daftar pantau saya',
  'wl.search': 'Cari saham, kripto, atau komoditas berdasarkan nama atau ticker',
  'wl.add': 'Tambah',
  'wl.added': 'Ditambahkan',
  'wl.remove': 'Hapus',
  'wl.empty': 'Belum ada aset yang ditambahkan. Cari melalui “Tambah ke daftar pantau”.',
  'wl.noResult': 'Tidak ada dalam daftar demo. Pada layanan sebenarnya, aset terhubung langsung melalui pencarian ticker API data pasar.',
  'wl.limit': 'Jumlah maksimum tercapai',
  'wl.estimated': 'Estimasi',
  'wl.method': 'Nilai diestimasi dari rentang aset acuan × sensitivitas (β) ± rentang fluktuasi individual. Pada layanan sebenarnya, β dan rentang fluktuasi dihitung dari harga aset itu sendiri.',
}

const vi: Dict = {
  'brand.sub': 'Triển vọng vĩ mô & lãi suất bằng AI',
  tagline: 'Sáu AI chuyên biệt kiểm chứng chéo các chỉ số kinh tế và tin tức để trình bày lãi suất điều hành và tỷ giá dưới dạng kịch bản xác suất.',
  'banner.title': 'Bản demo',
  'banner.body': 'Mọi số liệu trên màn hình đều là dữ liệu ví dụ (Mock), không phải dự báo kinh tế thực tế hay khuyến nghị đầu tư.',
  'footer.demo': 'Bản demo Macro Intelligence · bản xem trước giao diện của sản phẩm cuối cùng, trước khi kết nối dữ liệu thực.',
  'footer.disclaimer': 'Thông tin trên màn hình này không phải là khuyến nghị đầu tư. Quyết định đầu tư và trách nhiệm thuộc về người dùng.',
  'asof.base': 'Tính đến',
  'asof.vintage': 'vintage',
  'tab.prev': 'Các tab trước',
  'tab.next': 'Các tab sau',
  'tab.nav': 'Menu tab',
  'tab.dashboard': 'Bảng điều khiển',
  'tab.global': 'Triển vọng toàn cầu',
  'rep.print': 'Lưu dưới dạng PDF',
  'rep.printHint': 'Nút này mở cửa sổ in. Hãy chọn "Lưu dưới dạng PDF" làm máy in đích. Chỉ báo cáo được lưu ở khổ A4, không kèm menu, và dữ liệu không được gửi lên máy chủ.',
  'tab.agents': 'Căn cứ',
  'tab.scenarios': 'Kịch bản',
  'tab.markets': 'Thị trường tài sản',
  'tab.advisory': 'Chẩn đoán chính sách',
  'tab.occupations': 'Theo nghề nghiệp',
  'tab.household': 'Hành vi hộ gia đình',
  'tab.simulator': 'Mô phỏng khoản vay',
  'tab.ask': 'Hỏi AI',
  'tab.backtest': 'Kiểm chứng độ tin cậy',
  'tab.news': 'Căn cứ tin tức',
  'tab.architecture': 'Kiến trúc',
  'set.country': 'Quốc gia',
  'set.reference': 'Tham chiếu toàn cầu',
  'set.language': 'Ngôn ngữ',
  'set.theme': 'Giao diện',
  'set.light': 'Sáng',
  'set.dark': 'Tối',
  'cs.title': 'Tóm tắt quốc gia',
  'cs.vs': 'tham chiếu',
  'cs.policyRate': 'Lãi suất điều hành',
  'cs.cpi': 'Lạm phát',
  'cs.gdp': 'Tăng trưởng',
  'cs.unemployment': 'Thất nghiệp',
  'cs.stress': 'Áp lực kinh tế',
  'cs.rateGap': 'Chênh lệch lãi suất so với nước tham chiếu',
  'cs.fx': '1 tháng so với đồng tiền tham chiếu',
  'cs.detailNote': 'Tất cả các tab bên dưới chuyển sang dữ liệu ví dụ (Mock) của cặp quốc gia này.',
  'cs.bodyNote': 'Tất cả các tab và nội dung phân tích được hiển thị bằng tiếng Việt.',
  'level.stable': 'Ổn định',
  'level.watch': 'Lưu ý',
  'level.warning': 'Cảnh báo',
  'level.info': 'Tham khảo',
  'level.danger': 'Rủi ro cao',
  'wl.toggle': 'Thêm vào danh mục theo dõi',
  'wl.close': 'Đóng',
  'wl.title': 'Danh mục theo dõi của tôi',
  'wl.search': 'Tìm cổ phiếu, tiền mã hóa hoặc hàng hóa theo tên hoặc mã',
  'wl.add': 'Thêm',
  'wl.added': 'Đã thêm',
  'wl.remove': 'Xóa',
  'wl.empty': 'Chưa có tài sản nào được thêm. Hãy tìm qua “Thêm vào danh mục theo dõi”.',
  'wl.noResult': 'Không có trong danh sách demo. Ở dịch vụ thực tế, tài sản được kết nối trực tiếp qua tính năng tìm mã của API dữ liệu thị trường.',
  'wl.limit': 'Đã đạt số lượng tối đa',
  'wl.estimated': 'Ước tính',
  'wl.method': 'Giá trị được ước tính bằng biên độ của tài sản tham chiếu × độ nhạy (β) ± biên độ biến động riêng. Ở dịch vụ thực tế, β và biên độ biến động được tính từ giá của chính tài sản đó.',
}

export const DICTS: Record<Lang, Dict> = { ko, en, ja, zh, tr, id, vi }

export function translate(lang: Lang, key: I18nKey): string {
  return DICTS[lang][key] ?? ko[key]
}

export function tabKey(id: TabId): I18nKey {
  return `tab.${id}` as I18nKey
}

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && LANGS.some((l) => l.id === value)
}

export function pick<T>(lang: Lang, map: Record<Lang, T>): T {
  return map[lang] ?? map.ko
}

export function directionLabel(dir: Direction, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<Direction, string>> = {
    ko: { HAWKISH: '긴축', NEUTRAL: '중립', DOVISH: '완화' },
    en: { HAWKISH: 'Hawkish', NEUTRAL: 'Neutral', DOVISH: 'Dovish' },
    ja: { HAWKISH: 'タカ派', NEUTRAL: '中立', DOVISH: 'ハト派' },
    zh: { HAWKISH: '鹰派', NEUTRAL: '中性', DOVISH: '鸽派' },
    tr: { HAWKISH: 'Şahin', NEUTRAL: 'Nötr', DOVISH: 'Güvercin' },
    id: { HAWKISH: 'Hawkish', NEUTRAL: 'Netral', DOVISH: 'Dovish' },
    vi: { HAWKISH: 'Diều hâu', NEUTRAL: 'Trung lập', DOVISH: 'Bồ câu' },
  }
  return map[lang][dir]
}

export function levelLabel(level: AlertLevel | SignalLevel, lang: Lang = 'ko'): string {
  return translate(lang, `level.${level}`)
}

export function trendLabel(trend: Trend, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<Trend, string>> = {
    ko: { ACCELERATING: '가속', STABLE: '횡보', DECELERATING: '둔화' },
    en: { ACCELERATING: 'Accelerating', STABLE: 'Stable', DECELERATING: 'Decelerating' },
    ja: { ACCELERATING: '加速', STABLE: '横ばい', DECELERATING: '減速' },
    zh: { ACCELERATING: '加速', STABLE: '持平', DECELERATING: '放缓' },
    tr: { ACCELERATING: 'Hızlanan', STABLE: 'Yatay', DECELERATING: 'Yavaşlayan' },
    id: { ACCELERATING: 'Berakselerasi', STABLE: 'Mendatar', DECELERATING: 'Melambat' },
    vi: { ACCELERATING: 'Tăng tốc', STABLE: 'Đi ngang', DECELERATING: 'Chậm lại' },
  }
  return map[lang][trend]
}

export function verdictLabel(verdict: Verdict, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<Verdict, string>> = {
    ko: { CONSISTENT: '일치', PARTIAL: '부분 일치', CONFLICT: '불일치' },
    en: { CONSISTENT: 'Consistent', PARTIAL: 'Partial', CONFLICT: 'Conflict' },
    ja: { CONSISTENT: '一致', PARTIAL: '一部一致', CONFLICT: '不一致' },
    zh: { CONSISTENT: '一致', PARTIAL: '部分一致', CONFLICT: '冲突' },
    tr: { CONSISTENT: 'Tutarlı', PARTIAL: 'Kısmen Tutarlı', CONFLICT: 'Çelişkili' },
    id: { CONSISTENT: 'Konsisten', PARTIAL: 'Sebagian Konsisten', CONFLICT: 'Bertentangan' },
    vi: { CONSISTENT: 'Nhất quán', PARTIAL: 'Nhất quán một phần', CONFLICT: 'Mâu thuẫn' },
  }
  return map[lang][verdict]
}

export function policyVerdictLabel(v: PolicyVerdict, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<PolicyVerdict, string>> = {
    ko: { effective: '효과 있음', 'needs-fix': '보완 필요', backfire: '역효과 우려' },
    en: { effective: 'Effective', 'needs-fix': 'Needs Adjustment', backfire: 'Backfire Risk' },
    ja: { effective: '効果あり', 'needs-fix': '改善必要', backfire: '逆効果懸念' },
    zh: { effective: '有效', 'needs-fix': '需完善', backfire: '反作用风险' },
    tr: { effective: 'Etkili', 'needs-fix': 'Revizyon Gerekli', backfire: 'Ters Etki Riski' },
    id: { effective: 'Efektif', 'needs-fix': 'Perlu Penyesuaian', backfire: 'Risiko Efek Balik' },
    vi: { effective: 'Hiệu quả', 'needs-fix': 'Cần điều chỉnh', backfire: 'Rủi ro phản tác dụng' },
  }
  return map[lang][v]
}

export function impactLabelText(l: ImpactLabel, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<ImpactLabel, string>> = {
    ko: { favorable: '유리', neutral: '중립', unfavorable: '불리' },
    en: { favorable: 'Favorable', neutral: 'Neutral', unfavorable: 'Unfavorable' },
    ja: { favorable: '有利', neutral: '中立', unfavorable: '不利' },
    zh: { favorable: '有利', neutral: '中性', unfavorable: '不利' },
    tr: { favorable: 'Olumlu', neutral: 'Nötr', unfavorable: 'Olumsuz' },
    id: { favorable: 'Menguntungkan', neutral: 'Netral', unfavorable: 'Merugikan' },
    vi: { favorable: 'Thuận lợi', neutral: 'Trung lập', unfavorable: 'Bất lợi' },
  }
  return map[lang][l]
}

export function biasLabel(b: Bias, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<Bias, string>> = {
    ko: { tightening: '긴축 쪽', neutral: '중립', easing: '완화 쪽' },
    en: { tightening: 'Tightening bias', neutral: 'Neutral', easing: 'Easing bias' },
    ja: { tightening: '引締め寄り', neutral: '中立', easing: '緩和寄り' },
    zh: { tightening: '偏紧缩', neutral: '中性', easing: '偏宽松' },
    tr: { tightening: 'Sıkılaşma eğilimi', neutral: 'Nötr', easing: 'Gevşeme eğilimi' },
    id: { tightening: 'Cenderung ketat', neutral: 'Netral', easing: 'Cenderung longgar' },
    vi: { tightening: 'Thiên về thắt chặt', neutral: 'Trung lập', easing: 'Thiên về nới lỏng' },
  }
  return map[lang][b]
}

export function assetClassLabel(c: AssetClass, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<AssetClass, string>> = {
    ko: { equity: '주식', crypto: '코인', commodity: '원자재' },
    en: { equity: 'Equities', crypto: 'Crypto', commodity: 'Commodities' },
    ja: { equity: '株式', crypto: '暗号資産', commodity: 'コモディティ' },
    zh: { equity: '股票', crypto: '加密货币', commodity: '大宗商品' },
    tr: { equity: 'Hisse', crypto: 'Kripto', commodity: 'Emtia' },
    id: { equity: 'Saham', crypto: 'Kripto', commodity: 'Komoditas' },
    vi: { equity: 'Cổ phiếu', crypto: 'Tiền mã hóa', commodity: 'Hàng hóa' },
  }
  return map[lang][c]
}

export function sensitivityLabel(m: Move, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<Move, string>> = {
    ko: { up: '같은 방향', down: '반대 방향', flat: '영향 작음' },
    en: { up: 'Same direction', down: 'Inverse', flat: 'Low sensitivity' },
    ja: { up: '同方向', down: '逆方向', flat: '影響小' },
    zh: { up: '同向', down: '反向', flat: '影响较小' },
    tr: { up: 'Aynı yön', down: 'Ters yön', flat: 'Düşük etki' },
    id: { up: 'Searah', down: 'Berlawanan arah', flat: 'Dampak kecil' },
    vi: { up: 'Cùng chiều', down: 'Ngược chiều', flat: 'Ảnh hưởng nhỏ' },
  }
  return map[lang][m]
}

export function sourceStatusLabel(s: SourceStatus, lang: Lang = 'ko'): string {
  const map: Record<Lang, Record<SourceStatus, string>> = {
    ko: { ok: '정상', delayed: '지연', planned: '예정' },
    en: { ok: 'OK', delayed: 'Delayed', planned: 'Planned' },
    ja: { ok: '正常', delayed: '遅延', planned: '予定' },
    zh: { ok: '正常', delayed: '延迟', planned: '计划中' },
    tr: { ok: 'Normal', delayed: 'Gecikmeli', planned: 'Planlanan' },
    id: { ok: 'Normal', delayed: 'Tertunda', planned: 'Direncanakan' },
    vi: { ok: 'Bình thường', delayed: 'Chậm trễ', planned: 'Dự kiến' },
  }
  return map[lang][s]
}

export function pressureLabelText(p: number, lang: Lang = 'ko'): string {
  const idx = p <= -0.3 ? 0 : p <= -0.1 ? 1 : p < -0.02 ? 2 : p <= 0.02 ? 3 : p < 0.1 ? 4 : p < 0.3 ? 5 : 6
  const map: Record<Lang, readonly string[]> = {
    ko: ['완화 압력 강함', '완화 우위', '약한 완화 우위', '중립', '약한 긴축 우위', '긴축 우위', '긴축 압력 강함'],
    en: ['Strong Easing Pressure', 'Easing Tilt', 'Mild Easing Tilt', 'Neutral', 'Mild Tightening Tilt', 'Tightening Tilt', 'Strong Tightening Pressure'],
    ja: ['強い緩和圧力', '緩和優位', 'やや緩和優位', '中立', 'やや引締め優位', '引締め優位', '強い引締め圧力'],
    zh: ['强宽松压力', '宽松占优', '轻微宽松占优', '中性', '轻微紧缩占优', '紧缩占优', '强紧缩压力'],
    tr: ['Güçlü Gevşeme Baskısı', 'Gevşeme Eğilimi', 'Hafif Gevşeme Eğilimi', 'Nötr', 'Hafif Sıkılaşma Eğilimi', 'Sıkılaşma Eğilimi', 'Güçlü Sıkılaşma Baskısı'],
    id: ['Tekanan Pelonggaran Kuat', 'Condong Pelonggaran', 'Sedikit Condong Pelonggaran', 'Netral', 'Sedikit Condong Pengetatan', 'Condong Pengetatan', 'Tekanan Pengetatan Kuat'],
    vi: ['Áp lực nới lỏng mạnh', 'Nghiêng về nới lỏng', 'Hơi nghiêng về nới lỏng', 'Trung lập', 'Hơi nghiêng về thắt chặt', 'Nghiêng về thắt chặt', 'Áp lực thắt chặt mạnh'],
  }
  return map[lang][idx]
}

export function stanceLabelText(index: number, lang: Lang = 'ko'): string {
  const k = index >= 0.1 ? 'easing' : index <= -0.1 ? 'tightening' : 'mixed'
  const map: Record<Lang, Record<typeof k, string>> = {
    ko: { easing: '전세계 완화 쪽', tightening: '전세계 긴축 쪽', mixed: '방향 탐색 (국가별 엇갈림)' },
    en: { easing: 'Global Easing Tilt', tightening: 'Global Tightening Tilt', mixed: 'Mixed / Divergent Across Economies' },
    ja: { easing: '世界的に緩和寄り', tightening: '世界的に引締め寄り', mixed: '方向感模索（国ごとに交錯）' },
    zh: { easing: '全球偏向宽松', tightening: '全球偏向紧缩', mixed: '方向探索（各国分化）' },
    tr: { easing: 'Küresel Gevşeme Eğilimi', tightening: 'Küresel Sıkılaşma Eğilimi', mixed: 'Yön Arayışı (Ülkeler Arası Ayrışma)' },
    id: { easing: 'Global Cenderung Longgar', tightening: 'Global Cenderung Ketat', mixed: 'Mencari Arah (Berbeda Antarnegara)' },
    vi: { easing: 'Toàn cầu thiên về nới lỏng', tightening: 'Toàn cầu thiên về thắt chặt', mixed: 'Dò tìm hướng đi (phân hóa giữa các nước)' },
  }
  return map[lang][k]
}
