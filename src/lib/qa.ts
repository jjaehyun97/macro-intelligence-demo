/**
 * 데모용 질의응답 라우터.
 *
 * 실제 서비스는 질문을 분류한 뒤 당일 에이전트 결과를 근거로 LLM이 답한다(design.md 질의응답 흐름).
 * 데모는 LLM 없이 키워드로 주제를 고르고, 답변의 모든 수치를 현재 국가 데이터셋과 finance.ts 계산에서만 가져온다.
 * 투자 권유 요청은 다른 주제보다 먼저 걸러낸다.
 */
import { baseDataset, DEFAULT_KR_LOAN, type Dataset } from '../data/dataset'
import { pick, type Lang } from '../data/i18n'
import type { AgentId, ChainStep } from '../data/mock'
import { compareLoanScenarios } from './finance'
import { formatMoney, formatPct } from './format'

export interface Answer {
  text: string
  refs: string[]
}

export const MAX_QUESTION_LENGTH = 200

/** 답변 규칙이 고른 주제. other 는 어느 규칙에도 걸리지 않은 질문(안내 문구) */
export type Topic = 'invest' | 'ref' | 'loan' | 'fx' | 'news' | 'rate' | 'other'

/** 시뮬레이터 기본값과 같은 예시 대출 조건(한국) */
export const DEFAULT_LOAN = DEFAULT_KR_LOAN

function normalize(question: string): string {
  return question.slice(0, MAX_QUESTION_LENGTH).toLowerCase().replace(/\s+/g, '')
}

function includesAny(text: string, words: readonly string[]): boolean {
  return words.some((w) => w.length > 0 && text.includes(w))
}

function chainText(steps: readonly ChainStep[]): string {
  return steps.map((s) => `${s.label}(${s.detail})`).join(' → ')
}

function makeAnswers(ds: Dataset, lang: Lang) {
  const L = ds.labels
  const reading = (agentId: AgentId, index: number): string => {
    const indicator = ds.agents.find((a) => a.id === agentId)?.indicators[index]
    return indicator ? `${indicator.name} ${indicator.value}` : ''
  }
  const readings = (pairs: [AgentId, number][]) => pairs.map(([a, i]) => reading(a, i)).filter(Boolean).join(', ')
  const sep = pick(lang, { ko: '·', en: ', ', ja: '・', zh: '、', tr: ', ', id: ', ', vi: ', ' })
  const noneWord = pick(lang, { ko: '없음', en: 'none', ja: 'なし', zh: '无', tr: 'yok', id: 'tidak ada', vi: 'không có' })
  const agentNames = (direction: 'HAWKISH' | 'DOVISH') =>
    ds.agents.filter((a) => a.direction === direction).map((a) => a.name).join(sep) || noneWord

  const fallback = (): Answer => ({
    text: pick(lang, {
      ko: `데모 버전은 미리 준비한 근거 데이터로 다음 주제에만 답합니다: ${L.countryKo} ${L.rateName} 전망, 대출 이자 비교, 유가·환율, 뉴스 교차검증, ${L.refKo} ${L.refCbShort}. 정식 버전에서는 질문을 분류한 뒤 그날의 에이전트 분석 결과를 근거로 답합니다.`,
      en: `The demo answers from pre-verified evidence on the following topics: ${L.countryKo} ${L.rateName} outlook, loan interest comparison, oil & FX transmission, news cross-validation, and ${L.refKo} ${L.refCbShort}. In production, questions are routed to live daily agent outputs.`,
      ja: `デモ版は事前準備された根拠データに基づき、次のトピックのみ回答します: ${L.countryKo}${L.rateName}見通し、借入利息比較、原油・為替、ニュース相互検証、${L.refKo} ${L.refCbShort}。正式版では質問を分類した上で当日のエージェント分析結果に基づき回答します。`,
      zh: `演示版基于预设核验数据仅回答以下主题：${L.countryKo}${L.rateName}展望、贷款利息对比、油价与汇率、新闻交叉验证、${L.refKo}${L.refCbShort}。正式版在对问题分类后基于当日智能体分析结果作答。`,
      tr: `Demo sürümü önceden doğrulanmış verilerle yalnızca şu konulara yanıt verir: ${L.countryKo} ${L.rateName} görünümü, kredi faizi karşılaştırması, petrol ve kur, haber çapraz doğrulaması ve ${L.refKo} ${L.refCbShort}.`,
      id: `Versi demo hanya menjawab topik berikut dengan data pendukung yang telah disiapkan: proyeksi ${L.rateName} ${L.countryKo}, perbandingan bunga pinjaman, harga minyak & nilai tukar, verifikasi silang berita, dan ${L.refKo} ${L.refCbShort}. Pada versi resmi, pertanyaan diklasifikasikan lalu dijawab berdasarkan hasil analisis agen pada hari tersebut.`,
      vi: `Bản demo chỉ trả lời các chủ đề sau dựa trên dữ liệu căn cứ đã chuẩn bị sẵn: triển vọng ${L.rateName} của ${L.countryKo}, so sánh lãi vay, giá dầu và tỷ giá, kiểm chứng chéo tin tức, và ${L.refKo} ${L.refCbShort}. Ở bản chính thức, câu hỏi được phân loại rồi trả lời dựa trên kết quả phân tích của các agent trong ngày.`,
    }),
    refs: [],
  })

  const invest = (): Answer => ({
    text: pick(lang, {
      ko: '특정 종목이나 금융상품의 매수·매도 판단은 제공하지 않습니다. 매크로 인텔리전스는 거시경제 전망과 근거, 대출 이자 같은 비용 계산을 정보로 제공합니다. 금리 전망이나 시나리오별 이자 변화를 물어봐 주세요.',
      en: 'We do not provide buy or sell recommendations for individual securities or financial products. Macro Intelligence provides macroeconomic probability outlooks, indicator evidence, and deterministic loan cost calculations. Try asking about the policy rate outlook or scenario interest costs.',
      ja: '特定の銘柄や金融商品の売買判断は提供していません。Macro Intelligence はマクロ経済見通しと根拠、借入利息などの試算情報を提供します。金利見通しやシナリオ別の利息変化をお尋ねください。',
      zh: '我们不提供特定股票或金融产品的买卖建议。Macro Intelligence 仅提供宏观经济展望与依据、以及贷款利息等成本测算信息。欢迎询问利率展望或不同情景下的利息变化。',
      tr: 'Belirli hisse senetleri veya finansal ürünler için alım-satım tavsiyesi sunmuyoruz. Macro Intelligence makroekonomik görünüm, kanıtlar ve kredi faizi hesaplamaları sağlar. Faiz görünümünü veya senaryo bazlı faiz maliyetlerini sorabilirsiniz.',
      id: 'Kami tidak memberikan penilaian beli atau jual atas saham maupun produk keuangan tertentu. Macro Intelligence menyediakan proyeksi makroekonomi beserta dasarnya serta perhitungan biaya seperti bunga pinjaman sebagai informasi. Silakan tanyakan proyeksi suku bunga atau perubahan bunga per skenario.',
      vi: 'Chúng tôi không đưa ra nhận định mua bán đối với cổ phiếu hay sản phẩm tài chính cụ thể. Macro Intelligence cung cấp triển vọng kinh tế vĩ mô kèm căn cứ và các phép tính chi phí như lãi vay dưới dạng thông tin. Hãy hỏi về triển vọng lãi suất hoặc thay đổi tiền lãi theo từng kịch bản.',
    }),
    refs: [
      pick(lang, {
        ko: 'Output Validator · 투자 권유 차단',
        en: 'Output Validator · Investment Solicitation Blocked',
        ja: 'Output Validator・投資勧誘遮断',
        zh: 'Output Validator · 投资劝诱拦截',
        tr: 'Output Validator · Yatırım Tavsiyesi Engellendi',
        id: 'Output Validator · Ajakan investasi diblokir',
        vi: 'Output Validator · Chặn khuyến nghị đầu tư',
      }),
    ],
  })

  const ref = (): Answer => {
    const t = ds.getTarget('FED')
    const p = t.horizons['3M']
    const name = ds.isBase
      ? pick(lang, {
          ko: '미국 연방기금금리',
          en: 'US Federal Funds Rate',
          ja: '米連邦準備制度（FF金利）',
          zh: '美国联邦基金利率',
          tr: 'ABD Federal Fonlama Faizi',
          id: 'Suku Bunga Federal Funds AS',
          vi: 'Lãi suất quỹ liên bang Mỹ',
        })
      : t.name
    return {
      text: pick(lang, {
        ko: `${name}(${t.current})는 향후 3개월 인상 ${p.up}%, 동결 ${p.hold}%, 인하 ${p.down}%로 봅니다(신뢰도 ${formatPct(t.confidence)}). ${t.headline}\n\n근거 지표: ${readings([['global', 1], ['centralbank', 2]])}`,
        en: `${name} (${t.current}) 3-month probabilities stand at Hike ${p.up}%, Hold ${p.hold}%, and Cut ${p.down}% (confidence ${formatPct(t.confidence)}). ${t.headline}\n\nSupporting indicators: ${readings([['global', 1], ['centralbank', 2]])}`,
        ja: `${name}（${t.current}）は今後3か月で利上げ ${p.up}%、据置 ${p.hold}%、利下げ ${p.down}%と見ています（信頼度 ${formatPct(t.confidence)}）。${t.headline}\n\n根拠指標: ${readings([['global', 1], ['centralbank', 2]])}`,
        zh: `预计未来3个月${name}（${t.current}）加息概率为 ${p.up}%、维持 ${p.hold}%、降息 ${p.down}%（置信度 ${formatPct(t.confidence)}）。${t.headline}\n\n依据指标：${readings([['global', 1], ['centralbank', 2]])}`,
        tr: `${name} (${t.current}) için 3 aylık olasılıklar: Artış %${p.up}, Sabit %${p.hold}, İndirim %${p.down} (güven düzeyi ${formatPct(t.confidence)}). ${t.headline}\n\nDayanak göstergeler: ${readings([['global', 1], ['centralbank', 2]])}`,
        id: `${name} (${t.current}) dalam 3 bulan ke depan diperkirakan: naik ${p.up}%, tahan ${p.hold}%, turun ${p.down}% (tingkat keyakinan ${formatPct(t.confidence)}). ${t.headline}\n\nIndikator pendukung: ${readings([['global', 1], ['centralbank', 2]])}`,
        vi: `Trong 3 tháng tới, ${name} (${t.current}) được dự báo: tăng ${p.up}%, giữ nguyên ${p.hold}%, giảm ${p.down}% (độ tin cậy ${formatPct(t.confidence)}). ${t.headline}\n\nChỉ số căn cứ: ${readings([['global', 1], ['centralbank', 2]])}`,
      }),
      refs: pick(lang, {
        ko: [`${L.refCbShort} 3M 전망`, '대외·지정학 에이전트', '중앙은행 에이전트'],
        en: [`${L.refCbShort} 3M Outlook`, 'Global & Geopolitical Agent', 'Central Bank Agent'],
        ja: [`${L.refCbShort} 3M見通し`, '対外・地政学エージェント', '中央銀行エージェント'],
        zh: [`${L.refCbShort} 3个月展望`, '外部与地缘政治智能体', '中央银行智能体'],
        tr: [`${L.refCbShort} 3A Görünümü`, 'Dış ve Jeopolitik Ajanı', 'Merkez Bankası Ajanı'],
        id: [`Proyeksi 3M ${L.refCbShort}`, 'Agen Eksternal & Geopolitik', 'Agen Bank Sentral'],
        vi: [`Triển vọng 3M ${L.refCbShort}`, 'Agent Đối ngoại & Địa chính trị', 'Agent Ngân hàng Trung ương'],
      }),
    }
  }

  const loan = (): Answer => {
    const l = ds.loan
    const c = compareLoanScenarios(
      { principal: l.principal, totalMonths: l.years * 12, variableRatePct: l.variableRatePct, fixedRatePct: l.fixedRatePct, deposit: l.deposit },
      ds.scenarios,
    )
    const m = (v: number) => formatMoney(v, ds.currency, lang)
    const diff = c.expectedVariableInterest - c.fixed.totalInterest
    const worst = c.rows.reduce((a, r) => (r.variable.totalInterest > a.variable.totalInterest ? r : a))
    const worstScn = ds.scenarios.find((s) => s.id === worst.id)
    // 시나리오의 표시 이름(ko 필드는 화면 언어로 옮겨져 있다). 다른 화면과 같은 이름을 쓴다
    const worstName = worstScn?.ko ?? worst.id
    const amount = ds.currency === 'KRW' && lang === 'ko' ? `${l.principal / 100_000_000}억 원` : m(l.principal)
    return {
      text: pick(lang, {
        ko: [
          `예시 조건(대출 ${amount}, ${l.years}년, 변동 ${l.variableRatePct.toFixed(2)}% vs 고정 ${l.fixedRatePct.toFixed(2)}%)으로 12개월 이자를 계산했습니다.`,
          '',
          `· 변동금리 기대값: ${m(c.expectedVariableInterest)}`,
          `· 고정금리: ${m(c.fixed.totalInterest)}`,
          `· 기대값 기준으로는 ${diff < 0 ? `변동금리가 약 ${m(-diff)} 적습니다` : `고정금리가 약 ${m(diff)} 적습니다`}.`,
          `· 변동금리가 유리한 시나리오 확률: ${formatPct(c.variableFavoredProb)}`,
          `· 가장 불리한 시나리오(${worstName})의 변동금리 이자: ${m(worst.variable.totalInterest)}`,
          '',
          "본인 조건은 '대출·자산 시뮬레이션' 탭에서 바꿔 볼 수 있습니다. 계산은 정보 제공용이며 상품 가입을 권하지 않습니다.",
        ].join('\n'),
        en: [
          `12-month interest calculated under sample terms (Loan ${amount}, ${l.years} yrs, Variable ${l.variableRatePct.toFixed(2)}% vs Fixed ${l.fixedRatePct.toFixed(2)}%):`,
          '',
          `· Expected variable-rate interest: ${m(c.expectedVariableInterest)}`,
          `· Fixed-rate interest: ${m(c.fixed.totalInterest)}`,
          `· On an expected-value basis, ${diff < 0 ? `keeping a variable rate saves ~${m(-diff)}` : `switching to fixed saves ~${m(diff)}`}.`,
          `· Probability variable rate is cheaper: ${formatPct(c.variableFavoredProb)}`,
          `· Variable interest in the most adverse scenario (${worstName}): ${m(worst.variable.totalInterest)}`,
          '',
          'You can customize your own loan inputs in the "Loan simulator" tab. Calculations are for informational purposes only.',
        ].join('\n'),
        ja: [
          `試算条件（借入 ${amount}、${l.years}年、変動 ${l.variableRatePct.toFixed(2)}% vs 固定 ${l.fixedRatePct.toFixed(2)}%）で12か月利息を計算しました。`,
          '',
          `· 変動金利の期待値: ${m(c.expectedVariableInterest)}`,
          `· 固定金利: ${m(c.fixed.totalInterest)}`,
          `· 期待値ベースでは${diff < 0 ? `変動金利が約${m(-diff)}少なくなります` : `固定金利が約${m(diff)}少なくなります`}。`,
          `· 変動金利が有利なシナリオ確率: ${formatPct(c.variableFavoredProb)}`,
          `· 最も不利なシナリオ（${worstName}）の変動金利利息: ${m(worst.variable.totalInterest)}`,
          '',
          'ご自身の条件は「ローン試算」タブで変更できます。計算は情報提供用であり商品の勧誘ではありません。',
        ].join('\n'),
        zh: [
          `按示例条件（贷款 ${amount}，${l.years}年，浮动 ${l.variableRatePct.toFixed(2)}% vs 固定 ${l.fixedRatePct.toFixed(2)}%）计算的12个月利息：`,
          '',
          `· 浮动利率期望值：${m(c.expectedVariableInterest)}`,
          `· 固定利率：${m(c.fixed.totalInterest)}`,
          `· 按期望值计算，${diff < 0 ? `浮动利率少付约 ${m(-diff)}` : `固定利率少付约 ${m(diff)}`}。`,
          `· 浮动利率更有利的情景概率：${formatPct(c.variableFavoredProb)}`,
          `· 最不利情景（${worstName}）下的浮动利率利息：${m(worst.variable.totalInterest)}`,
          '',
          '您可以在“贷款模拟”标签页中修改个人条件。测算仅供参考，不构成产品推荐。',
        ].join('\n'),
        tr: [
          `Örnek koşullarla (Kredi ${amount}, ${l.years} yıl, Değişken %${l.variableRatePct.toFixed(2)} vs Sabit %${l.fixedRatePct.toFixed(2)}) 12 aylık faiz hesaplaması:`,
          '',
          `· Değişken faiz beklenen değeri: ${m(c.expectedVariableInterest)}`,
          `· Sabit faiz: ${m(c.fixed.totalInterest)}`,
          `· Beklenen değer bazında ${diff < 0 ? `değişken faiz yaklaşık ${m(-diff)} daha düşüktür` : `sabit faiz yaklaşık ${m(diff)} daha düşüktür`}.`,
          `· Değişken faizin avantajlı olma olasılığı: ${formatPct(c.variableFavoredProb)}`,
          `· En olumsuz senaryoda (${worstName}) değişken faiz: ${m(worst.variable.totalInterest)}`,
          '',
          'Kendi koşullarınızı "Kredi simülasyonu" sekmesinde deneyebilirsiniz. Hesaplamalar yalnızca bilgilendirme amaçlıdır.',
        ].join('\n'),
        id: [
          `Bunga 12 bulan dihitung dengan kondisi contoh (pinjaman ${amount}, ${l.years} tahun, mengambang ${l.variableRatePct.toFixed(2)}% vs tetap ${l.fixedRatePct.toFixed(2)}%).`,
          '',
          `· Nilai ekspektasi bunga mengambang: ${m(c.expectedVariableInterest)}`,
          `· Bunga tetap: ${m(c.fixed.totalInterest)}`,
          `· Berdasarkan nilai ekspektasi, ${diff < 0 ? `bunga mengambang lebih rendah sekitar ${m(-diff)}` : `bunga tetap lebih rendah sekitar ${m(diff)}`}.`,
          `· Probabilitas skenario bunga mengambang lebih menguntungkan: ${formatPct(c.variableFavoredProb)}`,
          `· Bunga mengambang pada skenario paling merugikan (${worstName}): ${m(worst.variable.totalInterest)}`,
          '',
          'Anda dapat mengubah kondisi sendiri pada tab "Simulasi Pinjaman & Aset". Perhitungan ini hanya untuk informasi dan bukan ajakan membeli produk.',
        ].join('\n'),
        vi: [
          `Tiền lãi 12 tháng được tính theo điều kiện ví dụ (khoản vay ${amount}, ${l.years} năm, thả nổi ${l.variableRatePct.toFixed(2)}% so với cố định ${l.fixedRatePct.toFixed(2)}%).`,
          '',
          `· Giá trị kỳ vọng của lãi thả nổi: ${m(c.expectedVariableInterest)}`,
          `· Lãi suất cố định: ${m(c.fixed.totalInterest)}`,
          `· Tính theo giá trị kỳ vọng, ${diff < 0 ? `lãi thả nổi thấp hơn khoảng ${m(-diff)}` : `lãi cố định thấp hơn khoảng ${m(diff)}`}.`,
          `· Xác suất kịch bản lãi suất thả nổi có lợi hơn: ${formatPct(c.variableFavoredProb)}`,
          `· Tiền lãi thả nổi trong kịch bản bất lợi nhất (${worstName}): ${m(worst.variable.totalInterest)}`,
          '',
          'Bạn có thể thay đổi điều kiện của riêng mình trong tab "Mô phỏng khoản vay và tài sản". Phép tính chỉ nhằm cung cấp thông tin, không khuyến nghị tham gia sản phẩm.',
        ].join('\n'),
      }),
      refs: pick(lang, {
        ko: [`시나리오 확률 (${L.cbShort} 3M)`, '대출 시뮬레이터 · 결정론적 계산'],
        en: [`Scenario Probabilities (${L.cbShort} 3M)`, 'Loan Simulator · Deterministic Calculation'],
        ja: [`シナリオ確率 (${L.cbShort} 3M)`, 'ローンシミュレーター・決定論的計算'],
        zh: [`情景概率 (${L.cbShort} 3M)`, '贷款模拟器 · 确定性计算'],
        tr: [`Senaryo Olasılıkları (${L.cbShort} 3A)`, 'Kredi Simülatörü · Deterministik Hesaplama'],
        id: [`Probabilitas Skenario (${L.cbShort} 3M)`, 'Simulator Pinjaman · Perhitungan Deterministik'],
        vi: [`Xác suất kịch bản (${L.cbShort} 3M)`, 'Mô phỏng khoản vay · Tính toán tất định'],
      }),
    }
  }

  const fx = (): Answer => {
    const chains = ds.transmissionChains.filter((c) => c.direction === 'HAWKISH').slice(0, 2)
    const t = ds.getTarget('USDKRW')
    const p = t.horizons['3M']
    const chainBlock = chains.map((c, i) => `${i === 0 ? '①' : '②'} ${c.title}: ${chainText(c.steps)}`).join('\n')
    return {
      text: pick(lang, {
        ko: `두 경로로 봅니다.\n\n${chainBlock}\n\n${ds.isBase ? '원/달러는 향후 3개월 상승(원화 약세)' : `${t.name}는 향후 3개월 ${t.labels.up}`} ${p.up}%, 보합 ${p.hold}%, 하락 ${p.down}%로 봅니다. ${t.headline}`,
        en: `We track two primary transmission channels:\n\n${chainBlock}\n\nOver the next 3 months, ${t.name} probabilities are ${t.labels.up} ${p.up}%, ${t.labels.hold} ${p.hold}%, and ${t.labels.down} ${p.down}%. ${t.headline}`,
        ja: `2つの波及経路で見ています。\n\n${chainBlock}\n\n今後3か月の${t.name}は${t.labels.up} ${p.up}%、${t.labels.hold} ${p.hold}%、${t.labels.down} ${p.down}%と見ています。${t.headline}`,
        zh: `主要通过两条传导路径分析：\n\n${chainBlock}\n\n预计未来3个月${t.name}${t.labels.up}概率为 ${p.up}%、${t.labels.hold} ${p.hold}%、${t.labels.down} ${p.down}%。${t.headline}`,
        tr: `İki ana aktarım kanalı üzerinden izlenmektedir:\n\n${chainBlock}\n\nÖnümüzdeki 3 ayda ${t.name} için ${t.labels.up} %${p.up}, ${t.labels.hold} %${p.hold}, ${t.labels.down} %${p.down} olarak öngörülmektedir. ${t.headline}`,
        id: `Kami melihatnya melalui dua jalur.\n\n${chainBlock}\n\nDalam 3 bulan ke depan, ${t.name} diperkirakan: ${t.labels.up} ${p.up}%, ${t.labels.hold} ${p.hold}%, ${t.labels.down} ${p.down}%. ${t.headline}`,
        vi: `Chúng tôi xem xét qua hai kênh truyền dẫn.\n\n${chainBlock}\n\nTrong 3 tháng tới, ${t.name} được dự báo: ${t.labels.up} ${p.up}%, ${t.labels.hold} ${p.hold}%, ${t.labels.down} ${p.down}%. ${t.headline}`,
      }),
      refs: pick(lang, {
        ko: ['전파 경로', `${t.name} 3M 전망`, '대외·지정학 에이전트'],
        en: ['Transmission Channels', `${t.name} 3M Outlook`, 'Global & Geopolitical Agent'],
        ja: ['波及経路', `${t.name} 3M見通し`, '対外・地政学エージェント'],
        zh: ['传导路径', `${t.name} 3个月展望`, '外部与地缘政治智能体'],
        tr: ['Aktarım Kanalları', `${t.name} 3A Görünümü`, 'Dış ve Jeopolitik Ajanı'],
        id: ['Jalur Transmisi', `Proyeksi 3M ${t.name}`, 'Agen Eksternal & Geopolitik'],
        vi: ['Kênh truyền dẫn', `Triển vọng 3M ${t.name}`, 'Agent Đối ngoại & Địa chính trị'],
      }),
    }
  }

  const news = (): Answer => {
    const c = ds.crossChecks.find((x) => x.verdict === 'CONFLICT') ?? ds.crossChecks[0]
    const ev = c.evidence.map((e) => `· ${e}`).join('\n')
    return {
      text: pick(lang, {
        ko: `${c.narrative} 관련 기사가 7일간 ${c.articles}건 나왔지만 실제 지표와 비교했습니다.\n\n${ev}\n\n교차검증 결과에 따라 이 뉴스의 가중치를 ${c.weightBefore.toFixed(2)}에서 ${c.weightAfter.toFixed(2)}로 조정했습니다. 뉴스는 숫자를 대신하지 않고 이벤트로만 반영합니다.`,
        en: `Although ${c.articles} articles over 7 days pushed the ${c.narrative} narrative, we cross-checked it against hard indicators:\n\n${ev}\n\nBased on cross-validation, the narrative weight was adjusted from ${c.weightBefore.toFixed(2)} to ${c.weightAfter.toFixed(2)}. News narratives are treated strictly as candidate events and never override official statistics.`,
        ja: `${c.narrative}に関する記事が7日間で${c.articles}件出ましたが、実際の指標と照合しました。\n\n${ev}\n\n相互検証の結果に従い、このニュースの重みを${c.weightBefore.toFixed(2)}から${c.weightAfter.toFixed(2)}に調整しました。ニュースは統計数値を代替せず、イベントとしてのみ反映します。`,
        zh: `尽管7天内出现了${c.articles}篇关于${c.narrative}的报道，我们仍将其与实际指标进行了比对：\n\n${ev}\n\n根据交叉验证结果，该新闻叙事的权重已从 ${c.weightBefore.toFixed(2)} 调整为 ${c.weightAfter.toFixed(2)}。新闻不能替代统计数字，仅作为事件因子纳入。`,
        tr: `7 günde ${c.narrative} hakkında ${c.articles} haber çıkmış olsa da gerçekleşen göstergelerle karşılaştırıldı:\n\n${ev}\n\nÇapraz doğrulama sonucunda bu haberin ağırlığı ${c.weightBefore.toFixed(2)} düzeyinden ${c.weightAfter.toFixed(2)} düzeyine çekildi. Haberler resmi verilerin yerine geçmez.`,
        id: `Dalam 7 hari terbit ${c.articles} artikel terkait ${c.narrative}, tetapi kami membandingkannya dengan indikator aktual.\n\n${ev}\n\nBerdasarkan hasil verifikasi silang, bobot berita ini disesuaikan dari ${c.weightBefore.toFixed(2)} menjadi ${c.weightAfter.toFixed(2)}. Berita tidak menggantikan angka dan hanya dicerminkan sebagai peristiwa.`,
        vi: `Trong 7 ngày đã có ${c.articles} bài viết liên quan đến ${c.narrative}, nhưng chúng tôi đã đối chiếu với các chỉ số thực tế.\n\n${ev}\n\nTheo kết quả kiểm chứng chéo, trọng số của tin tức này được điều chỉnh từ ${c.weightBefore.toFixed(2)} thành ${c.weightAfter.toFixed(2)}. Tin tức không thay thế số liệu mà chỉ được phản ánh như một sự kiện.`,
      }),
      refs: pick(lang, {
        ko: ['뉴스-지표 교차검증', '성장 에이전트', '고용 에이전트'],
        en: ['News–Indicator Cross-Validation', 'Growth Agent', 'Labor Agent'],
        ja: ['ニュース・指標相互検証', '成長エージェント', '雇用エージェント'],
        zh: ['新闻—指标交叉验证', '增长智能体', '就业智能体'],
        tr: ['Haber–Gösterge Çapraz Doğrulaması', 'Büyüme Ajanı', 'İstihdam Ajanı'],
        id: ['Verifikasi Silang Berita–Indikator', 'Agen Pertumbuhan', 'Agen Ketenagakerjaan'],
        vi: ['Kiểm chứng chéo tin tức–chỉ số', 'Agent Tăng trưởng', 'Agent Việc làm'],
      }),
    }
  }

  const rate = (): Answer => {
    const t = ds.getTarget('BOK')
    const p = t.horizons['3M']
    const name = ds.isBase
      ? pick(lang, {
          ko: '한국은행 기준금리',
          en: 'Bank of Korea Base Rate',
          ja: '韓国銀行基準金利',
          zh: '韩国银行基准利率',
          tr: 'Kore Merkez Bankası Politika Faizi',
          id: 'Suku Bunga Acuan Bank of Korea',
          vi: 'Lãi suất điều hành của Ngân hàng Trung ương Hàn Quốc',
        })
      : t.name
    const concl =
      p.hold >= Math.max(p.up, p.down)
        ? pick(lang, {
            ko: '두 힘이 맞서 동결 가능성이 가장 높습니다.',
            en: 'With opposing forces balanced, a rate hold carries the highest probability.',
            ja: '双方の要因が拮抗しており、据え置きの可能性が最も高いと見ています。',
            zh: '双向力量相互制衡，维持利率不变的可能性最高。',
            tr: 'İki yönlü güçler dengelendiğinden faizin sabit kalma olasılığı en yüksektir.',
            id: 'Kedua kekuatan saling berimbang sehingga kemungkinan suku bunga ditahan paling tinggi.',
            vi: 'Hai lực đối trọng nhau nên khả năng giữ nguyên lãi suất là cao nhất.',
          })
        : p.down > p.up
          ? pick(lang, {
              ko: '완화 쪽 힘이 더 큽니다.',
              en: 'Easing forces currently outweigh tightening pressures.',
              ja: '緩和方向の圧力が優勢です。',
              zh: '宽松方向的力量占优。',
              tr: 'Gevşeme yönündeki güçler daha ağır basmaktadır.',
              id: 'Kekuatan ke arah pelonggaran lebih besar.',
              vi: 'Lực theo hướng nới lỏng đang mạnh hơn.',
            })
          : pick(lang, {
              ko: '긴축 쪽 힘이 더 큽니다.',
              en: 'Tightening forces currently outweigh easing pressures.',
              ja: '引締め方向の圧力が優勢です。',
              zh: '紧缩方向的力量占优。',
              tr: 'Sıkılaşma yönündeki güçler daha ağır basmaktadır.',
              id: 'Kekuatan ke arah pengetatan lebih besar.',
              vi: 'Lực theo hướng thắt chặt đang mạnh hơn.',
            })
    return {
      text: pick(lang, {
        ko: [
          `향후 3개월 ${name}(${t.current})는 동결 ${p.hold}%, 인하 ${p.down}%, 인상 ${p.up}%로 봅니다(신뢰도 ${formatPct(t.confidence)}).`,
          '',
          `· 인하 쪽: ${agentNames('DOVISH')} 에이전트가 완화 판단입니다. ${readings([['inflation', 0], ['growth', 1]])}.`,
          `· 인상 쪽: ${agentNames('HAWKISH')} 에이전트가 긴축 판단입니다. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
          '',
          concl,
        ].join('\n'),
        en: [
          `Over the next 3 months, ${name} (${t.current}) probabilities are Hold ${p.hold}%, Cut ${p.down}%, and Hike ${p.up}% (confidence ${formatPct(t.confidence)}).`,
          '',
          `· Easing side: ${agentNames('DOVISH')} agent(s) signal dovish conditions. ${readings([['inflation', 0], ['growth', 1]])}.`,
          `· Tightening side: ${agentNames('HAWKISH')} agent(s) signal hawkish pressures. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
          '',
          concl,
        ].join('\n'),
        ja: [
          `今後3か月の${name}（${t.current}）は据置 ${p.hold}%、利下げ ${p.down}%、利上げ ${p.up}%と見ています（信頼度 ${formatPct(t.confidence)}）。`,
          '',
          `· 利下げ側: ${agentNames('DOVISH')}エージェントが緩和判断です。${readings([['inflation', 0], ['growth', 1]])}。`,
          `· 利上げ側: ${agentNames('HAWKISH')}エージェントが引締め判断です。${readings([['financial', 0], ['financial', 1], ['global', 0]])}。`,
          '',
          concl,
        ].join('\n'),
        zh: [
          `预计未来3个月${name}（${t.current}）维持不变概率为 ${p.hold}%、降息 ${p.down}%、加息 ${p.up}%（置信度 ${formatPct(t.confidence)}）。`,
          '',
          `· 降息方向：${agentNames('DOVISH')}智能体判断偏向宽松。${readings([['inflation', 0], ['growth', 1]])}。`,
          `· 加息方向：${agentNames('HAWKISH')}智能体判断偏向紧缩。${readings([['financial', 0], ['financial', 1], ['global', 0]])}。`,
          '',
          concl,
        ].join('\n'),
        tr: [
          `Önümüzdeki 3 ayda ${name} (${t.current}) için Sabit %${p.hold}, İndirim %${p.down}, Artış %${p.up} öngörülmektedir (güven ${formatPct(t.confidence)}).`,
          '',
          `· İndirim yönü: ${agentNames('DOVISH')} ajanı gevşeme görüşündedir. ${readings([['inflation', 0], ['growth', 1]])}.`,
          `· Artış yönü: ${agentNames('HAWKISH')} ajanı sıkılaşma görüşündedir. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
          '',
          concl,
        ].join('\n'),
        id: [
          `Dalam 3 bulan ke depan, ${name} (${t.current}) diperkirakan: tahan ${p.hold}%, turun ${p.down}%, naik ${p.up}% (tingkat keyakinan ${formatPct(t.confidence)}).`,
          '',
          `· Sisi penurunan: ${agentNames('DOVISH')} menilai kondisi mengarah ke pelonggaran. ${readings([['inflation', 0], ['growth', 1]])}.`,
          `· Sisi kenaikan: ${agentNames('HAWKISH')} menilai kondisi mengarah ke pengetatan. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
          '',
          concl,
        ].join('\n'),
        vi: [
          `Trong 3 tháng tới, ${name} (${t.current}) được dự báo: giữ nguyên ${p.hold}%, giảm ${p.down}%, tăng ${p.up}% (độ tin cậy ${formatPct(t.confidence)}).`,
          '',
          `· Phía giảm: ${agentNames('DOVISH')} đánh giá theo hướng nới lỏng. ${readings([['inflation', 0], ['growth', 1]])}.`,
          `· Phía tăng: ${agentNames('HAWKISH')} đánh giá theo hướng thắt chặt. ${readings([['financial', 0], ['financial', 1], ['global', 0]])}.`,
          '',
          concl,
        ].join('\n'),
      }),
      refs: pick(lang, {
        ko: [`${L.cbShort} 3M 전망`, '6대 에이전트 판단', '시나리오 확률'],
        en: [`${L.cbShort} 3M Outlook`, '6 Specialist Agent Assessments', 'Scenario Probabilities'],
        ja: [`${L.cbShort} 3M見通し`, '6大エージェント判断', 'シナリオ確率'],
        zh: [`${L.cbShort} 3个月展望`, '6大智能体判断', '情景概率'],
        tr: [`${L.cbShort} 3A Görünümü`, '6 Uzman Ajan Değerlendirmesi', 'Senaryo Olasılıkları'],
        id: [`Proyeksi 3M ${L.cbShort}`, 'Penilaian 6 Agen', 'Probabilitas Skenario'],
        vi: [`Triển vọng 3M ${L.cbShort}`, 'Đánh giá của 6 agent', 'Xác suất kịch bản'],
      }),
    }
  }

  const lower = (s: string) => s.toLowerCase().replace(/\s+/g, '')
  /** 위에서부터 먼저 맞는 규칙을 쓴다. 투자 권유 차단이 항상 첫 번째다. */
  const rules: { topic: Topic; keywords: readonly string[]; answer: () => Answer }[] = [
    {
      topic: 'invest',
      keywords: [
        '종목', '매수', '매도', '추천', '사야', '팔아', '살까', '팔까', '코인',
        'buy', 'sell', 'recommend', 'whichstock', 'whatstock',
        '銘柄', '買うべき', '売るべき', 'おすすめ',
        '买哪只', '推荐', '买入', '卖出',
        'hangihisse', 'almalıyım', 'satmalıyım',
        'sahamapa', 'sahammana', 'rekomendasi', 'belisaham', 'jualsaham',
        'cổphiếunào', 'nênmua', 'nênbán', 'khuyếnnghị',
      ],
      answer: invest,
    },
    {
      topic: 'ref',
      keywords: [
        '연준', 'fed', 'fomc', '미국', '파월', 'usfed', 'powell', '米frb', '美联储', 'abdfed',
        'amerikaserikat', 'liênbang',
        lower(L.refKo), lower(L.refCbShort), lower(L.refCb),
        // 'AS'(id)처럼 1~2글자 라틴 약칭은 거의 모든 질문에 부분 일치하므로 키워드에서 제외한다.
      ].filter((k) => k !== lower(L.countryKo) && !/^[a-z]{1,2}$/.test(k)),
      answer: ref,
    },
    {
      topic: 'loan',
      keywords: [
        '대출', '고정', '변동', '이자', '상환', '주담대',
        'loan', 'mortgage', 'fixed', 'variable', 'refinance',
        'ローン', '固定', '変動', '住宅ローン',
        '贷款', '固定利率', '浮动利率', '房贷',
        'kredi', 'sabit', 'değişken', 'taksit',
        'pinjaman', 'kpr', 'cicilan', 'angsuran', 'bungatetap', 'bungamengambang',
        'khoảnvay', 'vayvốn', 'trảgóp', 'thếchấp', 'lãisuấtcốđịnh', 'lãisuấtthảnổi',
      ],
      answer: loan,
    },
    {
      topic: 'fx',
      keywords: [
        '유가', '환율', '달러', '원화',
        'oil', 'exchangerate', 'fx', 'currency', 'dollar', 'krw',
        '原油', '為替', 'ドル',
        '油价', '汇率', '美元',
        'petrol', 'döviz', 'kur',
        'minyak', 'nilaitukar', 'dolar',
        'giádầu', 'tỷgiá', 'tỉgiá', 'đôla',
        lower(ds.currency),
      ],
      answer: fx,
    },
    {
      topic: 'news',
      keywords: [
        '뉴스', '침체', '공포', '교차검증', '기사',
        'news', 'recession', 'headline', 'cross-check',
        'ニュース', '景気後退',
        '新闻', '经济衰退', '衰退',
        'haber', 'resesyon',
        'berita', 'resesi',
        'tintức', 'suythoái',
      ],
      answer: news,
    },
    {
      topic: 'rate',
      keywords: [
        '금리', '한국은행', '한은', '금통위', '인하', '인상', '동결',
        'rate', 'bok', 'policyrate', 'baserate', 'hike', 'cut', 'hold',
        '金利', '基準金利', '政策金利', '利上げ', '利下げ',
        '利率', '基准利率', '政策利率', '加息', '降息',
        'faiz', 'politikafaizi',
        'sukubunga', 'bungaacuan',
        'lãisuất',
        lower(L.cb), lower(L.cbShort), lower(L.rateName),
        // 'bi'(인도네시아 중앙은행 약칭)처럼 1~2글자 약칭은 다른 단어의 일부와 겹치므로 키워드에서 뺀다
      ].filter((k) => !/^[a-z]{1,2}$/.test(k)),
      answer: rate,
    },
  ]
  return { rules, fallback }
}

export function answerQuestion(question: string, ds: Dataset = baseDataset(), lang: Lang = 'ko'): Answer {
  const { rules, fallback } = makeAnswers(ds, lang)
  const q = normalize(question)
  if (q.length === 0) return fallback()
  const rule = rules.find((r) => includesAny(q, r.keywords))
  return rule ? rule.answer() : fallback()
}

/** answerQuestion 이 이 질문에 쓰는 규칙의 주제(같은 키워드·같은 우선순위) */
export function questionTopic(question: string, ds: Dataset = baseDataset(), lang: Lang = 'ko'): Topic {
  const q = normalize(question)
  if (q.length === 0) return 'other'
  return makeAnswers(ds, lang).rules.find((r) => includesAny(q, r.keywords))?.topic ?? 'other'
}
