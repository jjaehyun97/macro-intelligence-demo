import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Dataset } from '../data/dataset'
import { pick, type Lang } from '../data/i18n'
import { askRemote, askSessionId, askUrl, type EvidenceCard, type WebGrounding } from '../lib/askApi'
import { useLive } from '../lib/liveData'
import { answerQuestion, MAX_QUESTION_LENGTH } from '../lib/qa'
import { localAnswersAreReal, realLocalAnswer } from '../lib/realAnswers'
import { two } from './LiveBrief'
import { useRealMore } from './RealDashboardParts'
import { useReal } from './RealTabs'
import { useData, useSettings } from './Settings'
import { SectionTitle } from './ui'

interface Message {
  id: number
  role: 'user' | 'bot'
  text: string
  refs: string[]
  /** 백엔드(`/v1/ask`)가 준 근거 카드. 화면 내 답변에는 없다 */
  cards?: EvidenceCard[]
  /** 실데이터 답변의 기준일 */
  asOf?: string
  /** 웹 검색 보조 근거(요청했고 성공했을 때만) */
  web?: WebGrounding | null
  /** 웹 검색 보조를 요청했지만 결과가 없을 때의 안내 */
  webNote?: string
  pending?: boolean
}

const WEB_NOTES: Record<string, string> = {
  off: '웹 검색 보조가 설정돼 있지 않습니다.',
  limit: '오늘 웹 검색 보조 한도에 도달했습니다.',
  paused: '웹 검색 보조가 일시 중지돼 있습니다.',
  blocked: '이 질문은 웹 검색 보조로 보내지 않습니다.',
  unavailable: '웹 검색 결과를 가져오지 못했습니다.',
}

/**
 * 웹 검색 보조 근거. 모형 확률의 근거가 아니라 참고용이라 따로 묶어 표시한다.
 * Google 검색 제안 HTML 은 이용 조건상 그대로 보여 줘야 하므로, 스크립트가 꺼진 sandbox iframe 에 넣는다.
 */
export function WebEvidence({ web }: { web: WebGrounding }) {
  return (
    <div className="web-evidence" data-testid="web-evidence">
      <strong>보조 웹 검색 (Google 검색 기반 · AI 생성)</strong>
      <span>{web.text}</span>
      {web.sources.length > 0 && (
        <small>
          출처:{' '}
          {web.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 ? ' · ' : ''}
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.domain || s.title || '링크'}
              </a>
            </span>
          ))}
        </small>
      )}
      {web.searchEntryHtml && (
        <iframe
          className="search-entry"
          title="Google 검색 제안"
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          srcDoc={web.searchEntryHtml}
        />
      )}
      <small className="muted">외부 웹 검색으로 만든 참고 정보입니다. 모형 확률의 근거가 아니며 공식 통계와 다를 수 있습니다.</small>
    </div>
  )
}

const API_BASE = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE

function presets(ds: Dataset, lang: Lang): string[] {
  const L = ds.labels
  return pick(lang, {
    ko: [
      ds.isBase ? '앞으로 3개월 한국 기준금리 어떻게 될까?' : `앞으로 3개월 ${L.countryKo} ${L.rateName} 어떻게 될까?`,
      '변동금리 대출, 고정으로 바꾸는 게 나을까?',
      '유가가 오르면 환율은 어떻게 돼?',
      '뉴스는 경기침체라는데 지표는 괜찮아?',
      ds.isBase ? '미국 연준은 금리를 더 올릴까?' : `${L.refKo} ${L.refCbShort}는 금리를 어떻게 할까?`,
      '지금 어떤 종목을 사야 해?',
    ],
    en: [
      ds.isBase ? 'Where is the BOK Base Rate headed over the next 3 months?' : `Where is ${L.countryKo}'s ${L.rateName} headed over the next 3 months?`,
      'Should I switch my variable-rate mortgage to a fixed rate?',
      'How do higher oil prices affect the exchange rate?',
      'News headlines warn of recession—what do the hard indicators say?',
      ds.isBase ? 'Will the US Fed hike or cut rates next?' : `What will ${L.refKo}'s ${L.refCbShort} do with policy rates?`,
      'Which stocks should I buy right now?',
    ],
    ja: [
      ds.isBase ? '今後3か月の韓国基準金利はどうなる？' : `今後3か月の${L.countryKo}${L.rateName}はどうなる？`,
      '変動金利ローン、固定に切り替えた方がいい？',
      '原油価格が上がると為替はどうなる？',
      'ニュースは景気後退と言うけれど指標は大丈夫？',
      ds.isBase ? '米FRBはさらに利上げする？' : `${L.refKo}の${L.refCbShort}は金利をどうする？`,
      '今どの銘柄を買うべき？',
    ],
    zh: [
      ds.isBase ? '未来3个月韩国基准利率会怎么走？' : `未来3个月${L.countryKo}${L.rateName}会怎么走？`,
      '浮动利率贷款换成固定利率更划算吗？',
      '油价上涨会对汇率产生什么影响？',
      '新闻都在说经济衰退，实际指标还好吗？',
      ds.isBase ? '美联储还会继续加息吗？' : `${L.refKo}${L.refCbShort}接下来会如何调整利率？`,
      '现在应该买哪只股票？',
    ],
    tr: [
      ds.isBase ? 'Önümüzdeki 3 ayda Kore politika faizi ne olur?' : `Önümüzdeki 3 ayda ${L.countryKo} ${L.rateName} ne olur?`,
      'Değişken faizli krediyi sabite çevirmek mantıklı mı?',
      'Petrol fiyatları artarsa döviz kuru nasıl etkilenir?',
      'Haberler resesyon diyor ama göstergeler ne söylüyor?',
      ds.isBase ? 'ABD Fed faizleri daha da artıracak mı?' : `${L.refKo} ${L.refCbShort} faizleri ne yapacak?`,
      'Şimdi hangi hisseyi almalıyım?',
    ],
    id: [
      ds.isBase ? 'Bagaimana arah suku bunga acuan Korea dalam 3 bulan ke depan?' : `Bagaimana arah ${L.rateName} ${L.countryKo} dalam 3 bulan ke depan?`,
      'Pinjaman bunga mengambang, lebih baik pindah ke bunga tetap?',
      'Kalau harga minyak naik, bagaimana nilai tukar?',
      'Berita bilang resesi, tapi apakah indikatornya baik-baik saja?',
      ds.isBase ? 'Apakah The Fed AS akan menaikkan suku bunga lagi?' : `Apa yang akan dilakukan ${L.refCbShort} ${L.refKo} terhadap suku bunga?`,
      'Saham apa yang sebaiknya dibeli sekarang?',
    ],
    vi: [
      ds.isBase ? 'Lãi suất điều hành của Hàn Quốc 3 tháng tới sẽ ra sao?' : `${L.rateName} của ${L.countryKo} 3 tháng tới sẽ ra sao?`,
      'Khoản vay lãi suất thả nổi, có nên chuyển sang cố định không?',
      'Giá dầu tăng thì tỷ giá sẽ thế nào?',
      'Tin tức nói suy thoái, nhưng các chỉ số có ổn không?',
      ds.isBase ? 'Fed Mỹ có tăng lãi suất thêm không?' : `${L.refCbShort} của ${L.refKo} sẽ làm gì với lãi suất?`,
      'Bây giờ nên mua cổ phiếu nào?',
    ],
  })
}

/**
 * 첫 인사말. grounded: 한국·실데이터에서 화면 내 답변까지 모두 실데이터 근거일 때(탭 출처가 실데이터일 때와 같은 조건).
 * 이때는 "미리 준비한 근거 데이터"라고 적지 않는다.
 */
function greeting(lang: Lang, grounded = false): Message {
  if (grounded) {
    return {
      id: 0,
      role: 'bot',
      text: two(
        lang,
        '안녕하세요. 매크로 인텔리전스입니다.\n오른쪽 예시 질문을 누르거나 직접 입력해 보세요. 한국 화면의 답변은 실제 수집 데이터와 모형 결과를 근거로 합니다. 전망 모형이 없는 대상(미국 금리, 환율, 국고채, 코스피)은 통계적 기준선이라고 밝히고 답합니다.',
        'Welcome to Macro Intelligence.\nClick a sample question on the right or type your own. Answers on the Korea screen are grounded in collected data and model output. Targets without a forecast model (US rate, FX, government bond yield, KOSPI) are answered with a statistical baseline, stated as such.',
      ),
      refs: [],
    }
  }
  return {
    id: 0,
    role: 'bot',
    text: pick(lang, {
      ko: '안녕하세요. 매크로 인텔리전스 데모입니다.\n오른쪽 예시 질문을 누르거나 직접 입력해 보세요. 데모는 미리 준비한 근거 데이터로만 답합니다.',
      en: 'Welcome to the Macro Intelligence demo.\nClick one of the sample questions on the right or type your own. This demo answers strictly from pre-verified evidence and deterministic calculations.',
      ja: 'こんにちは。Macro Intelligence デモです。\n右側の質問例をクリックするか、直接入力してください。デモ版は事前検証された根拠データのみに基づいて回答します。',
      zh: '您好，欢迎体验 Macro Intelligence 演示版。\n请点击右侧的示例问题或直接输入。演示版仅基于预设的核验数据作答。',
      tr: 'Merhaba, Macro Intelligence demosuna hoş geldiniz.\nSağdaki örnek sorulardan birine tıklayın veya kendiniz yazın. Demo yalnızca önceden doğrulanmış kanıt verileriyle yanıt verir.',
      id: 'Halo. Ini adalah demo Macro Intelligence.\nKlik contoh pertanyaan di sebelah kanan atau ketik sendiri. Demo ini hanya menjawab berdasarkan data pendukung yang telah disiapkan.',
      vi: 'Xin chào. Đây là bản demo Macro Intelligence.\nHãy bấm vào câu hỏi mẫu bên phải hoặc tự nhập câu hỏi. Bản demo chỉ trả lời dựa trên dữ liệu căn cứ đã chuẩn bị sẵn.',
    }),
    refs: [],
  }
}

export function Ask() {
  const ds = useData()
  const { lang, country } = useSettings()
  const live = useLive()
  // 백엔드 답변은 한국 실데이터·한국어만 지원한다. 그 밖에는 화면 내 답변(예시 데이터)을 쓴다.
  const remoteOn = live !== null && country === 'KR' && lang === 'ko' && askUrl(API_BASE) !== null
  // 화면 내 답변 가운데 예시 수치를 쓰던 주제(미국 금리·환율·대출 비교·뉴스 교차검증)는 실데이터가 있으면 그것으로 답한다
  const real = useReal()
  const more = useRealMore()
  const grounded = localAnswersAreReal(real, more)

  const [messages, setMessages] = useState<Message[]>(() => [greeting(lang, grounded)])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [useWeb, setUseWeb] = useState(false)
  const nextId = useRef(1)
  const chatRef = useRef<HTMLDivElement>(null)

  // 언어가 바뀌거나 실데이터가 뒤늦게 도착하면, 아직 대화가 없을 때만 인사말을 바꾼다
  useEffect(() => {
    setMessages((prev) => (prev.length === 1 && prev[0].id === 0 ? [greeting(lang, grounded)] : prev))
  }, [lang, grounded])

  useEffect(() => {
    const el = chatRef.current
    if (el && messages.length > 1) el.scrollTop = el.scrollHeight
  }, [messages])

  const ask = (question: string) => {
    const q = question.trim().slice(0, MAX_QUESTION_LENGTH)
    if (!q || busy) return // busy: 응답을 기다리는 동안 중복 제출을 막는다
    const local = answerQuestion(q, ds, lang)
    const realLocal = realLocalAnswer(q, ds, lang, real, more, live)
    const userMsg: Message = { id: nextId.current++, role: 'user', text: q, refs: [] }
    const botId = nextId.current++
    /** 화면 내 답변: 실데이터로 답할 수 있으면 근거 카드를 붙이고, 아니면 기존 답변 */
    const localMsg: Message = realLocal
      ? { id: botId, role: 'bot', text: realLocal.text, refs: [], cards: realLocal.cards, asOf: realLocal.asOf }
      : { id: botId, role: 'bot', text: local.text, refs: local.refs }
    setInput('')
    if (!remoteOn) {
      setMessages((prev) => [...prev, userMsg, localMsg])
      return
    }
    setBusy(true)
    setMessages((prev) => [...prev, userMsg, { id: botId, role: 'bot', text: '…', refs: [], pending: true }])
    void askRemote(API_BASE, q, (url, init) => fetch(url, init), undefined, { sessionId: askSessionId(), web: useWeb })
      .then((remote) => {
        // 백엔드가 실패하면 화면 내 답변으로 대체한다
        const bot: Message = remote
          ? { id: botId, role: 'bot', text: remote.text, refs: [], cards: remote.cards, asOf: remote.asOf, web: remote.web, webNote: remote.web ? undefined : WEB_NOTES[remote.webStatus] }
          : localMsg
        setMessages((prev) => prev.map((m) => (m.id === botId ? bot : m)))
      })
      .finally(() => setBusy(false))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    ask(input)
  }

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: 'AI 질의응답', en: 'Ask Macro Intelligence AI', ja: 'AI 質疑応答', zh: 'AI 问答', tr: 'YZ Soru-Cevap', id: 'Tanya Jawab AI', vi: 'Hỏi đáp AI' })}
        desc={grounded
          // 실데이터 답변은 뉴스 교차검증 판정을 쓰지 않는다. 실제로 쓰는 근거만 적는다
          ? two(
              lang,
              '질문을 분류한 뒤 그날의 모형 확률, 에이전트 판단, 통계적 기준선, 실제 지표를 근거로 답합니다.',
              'Classifies your question and answers from the day’s model probabilities, agent assessments, statistical baselines and actual indicators.',
            )
          : pick(lang, {
          ko: '질문을 분류한 뒤 그날의 예측·에이전트 판단·교차검증 결과를 근거로 답합니다.',
          en: 'Classifies your question and answers strictly from daily probability forecasts, agent assessments, and cross-validation evidence.',
          ja: '質問を分類した上で、当日の予測・エージェント判断・クロス検証結果を根拠に回答します。',
          zh: '对问题进行分类后，基于当日预测、智能体判断与交叉验证结果提供有据可查的回答。',
          tr: 'Sorunuzu sınıflandırır ve günlük tahminler, ajan değerlendirmeleri ve çapraz doğrulama kanıtlarına dayanarak yanıtlar.',
          id: 'Mengklasifikasikan pertanyaan, lalu menjawab berdasarkan prakiraan hari itu, penilaian agen, dan hasil validasi silang.',
          vi: 'Phân loại câu hỏi rồi trả lời dựa trên dự báo trong ngày, nhận định của các agent và kết quả kiểm chứng chéo.',
        })}
        right={
          <span className="badge watch">
            {pick(lang, {
              ko: '정보 제공용 · 1:1 투자 자문 아님 (자본시장법 준수)',
              en: 'Information Only · Not 1:1 Investment Advice',
              ja: '情報提供用 · 1対1投資助言ではありません',
              zh: '仅供信息参考 · 非1对1投资咨询',
              tr: 'Bilgi Amaçlıdır · Yatırım Tavsiyesi Değildir',
              id: 'Hanya untuk informasi · Bukan nasihat investasi 1:1',
              vi: 'Chỉ nhằm cung cấp thông tin · Không phải tư vấn đầu tư 1:1',
            })}
          </span>
        }
      />
      <div className="grid grid-wide">
        <div className="card">
          <div className="chat" ref={chatRef} aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role}`}>
                {m.text}
                {m.refs.length > 0 && (
                  <div className="refs">
                    {m.refs.map((r) => (
                      <span key={r} className="badge brand">
                        {pick(lang, { ko: '근거', en: 'Source', ja: '根拠', zh: '依据', tr: 'Kaynak', id: 'Sumber', vi: 'Căn cứ' })} · {r}
                      </span>
                    ))}
                  </div>
                )}
                {m.cards && m.cards.length > 0 && (
                  <div className="evidence-cards">
                    {m.cards.map((c, i) => (
                      <div key={`${i}-${c.title}`} className="evidence-card">
                        <strong>{c.title}</strong>
                        {c.detail && <span>{c.detail}</span>}
                        {(c.source || c.url) && (
                          <small>
                            {c.source}
                            {c.url && (
                              <>
                                {c.source ? ' · ' : ''}
                                <a href={c.url} target="_blank" rel="noopener noreferrer">
                                  {two(lang, '원문', 'Source')}
                                </a>
                              </>
                            )}
                          </small>
                        )}
                      </div>
                    ))}
                    <small className="muted">
                      {two(lang, `실데이터 근거 기반 자동 응답${m.asOf ? ` · ${m.asOf} 기준` : ''} · 투자 권유가 아닙니다.`, `Automatic answer grounded in live data${m.asOf ? ` · as of ${m.asOf}` : ''} · not investment advice.`)}
                    </small>
                  </div>
                )}
                {m.web && <WebEvidence web={m.web} />}
                {m.webNote && <small className="muted web-note">{m.webNote}</small>}
              </div>
            ))}
          </div>
          {remoteOn && (
            <label className="web-toggle small muted">
              <input type="checkbox" checked={useWeb} onChange={(e) => setUseWeb(e.target.checked)} /> 웹 검색으로 보강 (보조 근거, 하루 사용량 제한)
            </label>
          )}
          <form className="composer" onSubmit={onSubmit}>
            <input
              className="input"
              value={input}
              maxLength={MAX_QUESTION_LENGTH}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pick(lang, {
                ko: '예: 앞으로 3개월 기준금리 어떻게 될까?',
                en: 'e.g., Where is the policy rate headed over the next 3 months?',
                ja: '例: 今後3か月の政策金利はどうなる？',
                zh: '例如：未来3个月政策利率会怎么走？',
                tr: 'Örn: Önümüzdeki 3 ayda politika faizi ne olur?',
                id: 'Mis.: Bagaimana arah suku bunga acuan dalam 3 bulan ke depan?',
                vi: 'VD: Lãi suất điều hành 3 tháng tới sẽ ra sao?',
              })}
              aria-label={pick(lang, { ko: '질문 입력', en: 'Enter question', ja: '質問入力', zh: '输入问题', tr: 'Soru girin', id: 'Masukkan pertanyaan', vi: 'Nhập câu hỏi' })}
            />
            <button className="btn primary" type="submit" disabled={!input.trim() || busy}>
              {pick(lang, { ko: '보내기', en: 'Send', ja: '送信', zh: '发送', tr: 'Gönder', id: 'Kirim', vi: 'Gửi' })}
            </button>
          </form>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>{pick(lang, { ko: '예시 질문', en: 'Sample Questions', ja: '質問例', zh: '示例问题', tr: 'Örnek Sorular', id: 'Contoh Pertanyaan', vi: 'Câu hỏi mẫu' })}</h3>
            <div className="presets">
              {presets(ds, lang).map((p) => (
                <button key={p} type="button" className="preset" onClick={() => ask(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          {grounded ? (
          <div className="card" data-testid="ask-how">
            <h3>{two(lang, '이 화면의 답변 순서', 'How answers are produced here')}</h3>
            <ol className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
              <li>{two(lang, `질문을 ${MAX_QUESTION_LENGTH}자로 자르고 키워드 규칙으로 주제를 고릅니다. 투자 권유 요청은 다른 주제보다 먼저 걸러 거절합니다.`, `The question is cut to ${MAX_QUESTION_LENGTH} characters and matched to a topic by keyword rules. Requests for investment advice are filtered first and declined.`)}</li>
              <li>{two(lang, '서버에 연결된 한국어 화면에서는 서버가 저장된 최신 예측과 근거 문서로 답합니다. 답변 본문에 LLM 을 쓰지 않습니다.', 'On the Korean screen with a server connection, the server answers from the latest stored forecast and source documents. No LLM writes the answer text.')}</li>
              <li>{two(lang, '서버를 쓸 수 없으면 화면 안에서 답합니다: 한국은행 금리는 모형의 다음 회의 확률과 에이전트의 실제 판단, 미국 금리·환율·국고채·코스피는 통계적 기준선, 대출 비교는 가정 경로로 하는 단순 계산, 뉴스·경기 질문은 실제 지표의 스트레스 점수.', 'Without the server, answers are produced on the page: the BOK rate from the model’s next-meeting probabilities and the agents’ actual assessments; the US rate, FX, government bond yield and KOSPI from statistical baselines; loan comparisons as a simple calculation on assumed paths; news and economy questions from stress scores of actual indicators.')}</li>
              <li>{two(lang, '수치가 든 답변에는 근거 카드를 붙이고 카드에 출처와 기준 시점을 적습니다. 주제에 없는 질문에는 답할 수 있는 주제만 안내합니다.', 'Answers with figures carry evidence cards showing sources and reference dates. Questions outside the topics get a list of what can be answered.')}</li>
            </ol>
          </div>
          ) : (
          <div className="card">
            <h3>{pick(lang, { ko: '정식 버전의 답변 순서', en: 'Production Answer Pipeline', ja: '正式版の回答プロセス', zh: '正式版回答流程', tr: 'Tam Sürüm Yanıt Süreci', id: 'Alur Jawaban Versi Penuh', vi: 'Quy trình trả lời của bản chính thức' })}</h3>
            <ol className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                {pick(lang, {
                  ko: 'Input Guard: 개인정보 마스킹, 프롬프트 인젝션 검사',
                  en: 'Input Guard: PII masking and prompt-injection screening',
                  ja: 'Input Guard: 個人情報マスキング、プロンプトインジェクション検査',
                  zh: 'Input Guard：个人信息脱敏与提示词注入检测',
                  tr: 'Input Guard: Kişisel veri maskeleme ve komut enjeksiyonu kontrolü',
                  id: 'Input Guard: penyamaran data pribadi, pemeriksaan prompt injection',
                  vi: 'Input Guard: che thông tin cá nhân, kiểm tra prompt injection',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '질문 분류: 전망 / 근거 / 시뮬레이션 / 일반',
                  en: 'Intent Routing: Outlook / Evidence / Simulation / General',
                  ja: '質問分類: 見通し / 根拠 / シミュレーション / 一般',
                  zh: '问题分类：展望 / 依据 / 模拟 / 一般',
                  tr: 'Soru Sınıflandırma: Görünüm / Kanıt / Simülasyon / Genel',
                  id: 'Klasifikasi pertanyaan: prospek / dasar analisis / simulasi / umum',
                  vi: 'Phân loại câu hỏi: triển vọng / căn cứ / mô phỏng / chung',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '당일 캐시된 예측·에이전트 결과 조회 (에이전트 재실행 최소화)',
                  en: 'Retrieve cached daily forecasts & agent outputs (minimizing live agent re-runs)',
                  ja: '当日キャッシュされた予測・エージェント結果の照会（再実行の最小化）',
                  zh: '查询当日缓存的预测与智能体结果（最小化重复调用）',
                  tr: 'Günlük önbelleğe alınmış tahmin ve ajan sonuçlarını sorgulama',
                  id: 'Mengambil hasil prakiraan dan agen yang di-cache hari itu (meminimalkan eksekusi ulang agen)',
                  vi: 'Truy xuất kết quả dự báo và agent đã lưu cache trong ngày (hạn chế chạy lại agent)',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: 'LLM이 근거 범위 안에서 답변 작성',
                  en: 'LLM drafts answer strictly grounded in retrieved evidence',
                  ja: 'LLMが根拠の範囲内で回答を作成',
                  zh: 'LLM在核验依据范围内生成回答',
                  tr: 'LLM kanıt kapsamı içinde yanıtı oluşturur',
                  id: 'LLM menyusun jawaban dalam batas bukti yang tersedia',
                  vi: 'LLM soạn câu trả lời trong phạm vi căn cứ',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: 'Output Validator: 근거에 없는 수치·투자 권유 문구 차단, 면책 고지 삽입',
                  en: 'Output Validator: Blocks ungrounded figures & investment solicitation, appends disclaimer',
                  ja: 'Output Validator: 根拠のない数値・投資勧誘表現を遮断、免責事項を挿入',
                  zh: 'Output Validator：拦截无依据数值与投资劝诱表述，自动附加免责声明',
                  tr: 'Output Validator: Kanıtsız rakamları ve yatırım tavsiyesini engeller, yasal uyarı ekler',
                  id: 'Output Validator: memblokir angka tanpa dasar dan kalimat ajakan investasi, menyisipkan penafian',
                  vi: 'Output Validator: chặn số liệu không có căn cứ và câu chữ khuyến nghị đầu tư, chèn tuyên bố miễn trừ trách nhiệm',
                })}
              </li>
            </ol>
          </div>
          )}
        </div>
      </div>
    </>
  )
}
