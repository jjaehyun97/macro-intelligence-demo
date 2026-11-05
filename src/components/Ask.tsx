import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Dataset } from '../data/dataset'
import { pick, type Lang } from '../data/i18n'
import { answerQuestion, MAX_QUESTION_LENGTH } from '../lib/qa'
import { useData, useSettings } from './Settings'
import { SectionTitle } from './ui'

interface Message {
  id: number
  role: 'user' | 'bot'
  text: string
  refs: string[]
}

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
  })
}

function greeting(lang: Lang): Message {
  return {
    id: 0,
    role: 'bot',
    text: pick(lang, {
      ko: '안녕하세요. 매크로 인텔리전스 데모입니다.\n오른쪽 예시 질문을 누르거나 직접 입력해 보세요. 데모는 미리 준비한 근거 데이터로만 답합니다.',
      en: 'Welcome to the Macro Intelligence demo.\nClick one of the sample questions on the right or type your own. This demo answers strictly from pre-verified evidence and deterministic calculations.',
      ja: 'こんにちは。Macro Intelligence デモです。\n右側の質問例をクリックするか、直接入力してください。デモ版は事前検証された根拠データのみに基づいて回答します。',
      zh: '您好，欢迎体验 Macro Intelligence 演示版。\n请点击右侧的示例问题或直接输入。演示版仅基于预设的核验数据作答。',
      tr: 'Merhaba, Macro Intelligence demosuna hoş geldiniz.\nSağdaki örnek sorulardan birine tıklayın veya kendiniz yazın. Demo yalnızca önceden doğrulanmış kanıt verileriyle yanıt verir.',
    }),
    refs: [],
  }
}

export function Ask() {
  const ds = useData()
  const { lang } = useSettings()
  
  const [messages, setMessages] = useState<Message[]>(() => [greeting(lang)])
  const [input, setInput] = useState('')
  const nextId = useRef(1)
  const chatRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMessages((prev) => (prev.length === 1 && prev[0].id === 0 ? [greeting(lang)] : prev))
  }, [lang])

  useEffect(() => {
    const el = chatRef.current
    if (el && messages.length > 1) el.scrollTop = el.scrollHeight
  }, [messages])

  const ask = (question: string) => {
    const q = question.trim().slice(0, MAX_QUESTION_LENGTH)
    if (!q) return
    const answer = answerQuestion(q, ds, lang)
    const userMsg: Message = { id: nextId.current++, role: 'user', text: q, refs: [] }
    const botMsg: Message = { id: nextId.current++, role: 'bot', text: answer.text, refs: answer.refs }
    setMessages((prev) => [...prev, userMsg, botMsg])
    setInput('')
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    ask(input)
  }

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: 'AI 질의응답', en: 'Ask Macro Intelligence AI', ja: 'AI 質疑応答', zh: 'AI 问答', tr: 'YZ Soru-Cevap' })}
        desc={pick(lang, {
          ko: '질문을 분류한 뒤 그날의 예측·에이전트 판단·교차검증 결과를 근거로 답합니다.',
          en: 'Classifies your question and answers strictly from daily probability forecasts, agent assessments, and cross-validation evidence.',
          ja: '質問を分類した上で、当日の予測・エージェント判断・クロス検証結果を根拠に回答します。',
          zh: '对问题进行分类后，基于当日预测、智能体判断与交叉验证结果提供有据可查的回答。',
          tr: 'Sorunuzu sınıflandırır ve günlük tahminler, ajan değerlendirmeleri ve çapraz doğrulama kanıtlarına dayanarak yanıtlar.',
        })}
        right={
          <span className="badge watch">
            {pick(lang, {
              ko: '정보 제공용 · 1:1 투자 자문 아님 (자본시장법 준수)',
              en: 'Information Only · Not 1:1 Investment Advice',
              ja: '情報提供用 · 1対1投資助言ではありません',
              zh: '仅供信息参考 · 非1对1投资咨询',
              tr: 'Bilgi Amaçlıdır · Yatırım Tavsiyesi Değildir',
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
                        {pick(lang, { ko: '근거', en: 'Source', ja: '根拠', zh: '依据', tr: 'Kaynak' })} · {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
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
              })}
              aria-label={pick(lang, { ko: '질문 입력', en: 'Enter question', ja: '質問入力', zh: '输入问题', tr: 'Soru girin' })}
            />
            <button className="btn primary" type="submit" disabled={!input.trim()}>
              {pick(lang, { ko: '보내기', en: 'Send', ja: '送信', zh: '发送', tr: 'Gönder' })}
            </button>
          </form>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>{pick(lang, { ko: '예시 질문', en: 'Sample Questions', ja: '質問例', zh: '示例问题', tr: 'Örnek Sorular' })}</h3>
            <div className="presets">
              {presets(ds, lang).map((p) => (
                <button key={p} type="button" className="preset" onClick={() => ask(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>{pick(lang, { ko: '정식 버전의 답변 순서', en: 'Production Answer Pipeline', ja: '正式版の回答プロセス', zh: '正式版回答流程', tr: 'Tam Sürüm Yanıt Süreci' })}</h3>
            <ol className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                {pick(lang, {
                  ko: 'Input Guard: 개인정보 마스킹, 프롬프트 인젝션 검사',
                  en: 'Input Guard: PII masking and prompt-injection screening',
                  ja: 'Input Guard: 個人情報マスキング、プロンプトインジェクション検査',
                  zh: 'Input Guard：个人信息脱敏与提示词注入检测',
                  tr: 'Input Guard: Kişisel veri maskeleme ve komut enjeksiyonu kontrolü',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '질문 분류: 전망 / 근거 / 시뮬레이션 / 일반',
                  en: 'Intent Routing: Outlook / Evidence / Simulation / General',
                  ja: '質問分類: 見通し / 根拠 / シミュレーション / 一般',
                  zh: '问题分类：展望 / 依据 / 模拟 / 一般',
                  tr: 'Soru Sınıflandırma: Görünüm / Kanıt / Simülasyon / Genel',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: '당일 캐시된 예측·에이전트 결과 조회 (에이전트 재실행 최소화)',
                  en: 'Retrieve cached daily forecasts & agent outputs (minimizing live agent re-runs)',
                  ja: '当日キャッシュされた予測・エージェント結果の照会（再実行の最小化）',
                  zh: '查询当日缓存的预测与智能体结果（最小化重复调用）',
                  tr: 'Günlük önbelleğe alınmış tahmin ve ajan sonuçlarını sorgulama',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: 'LLM이 근거 범위 안에서 답변 작성',
                  en: 'LLM drafts answer strictly grounded in retrieved evidence',
                  ja: 'LLMが根拠の範囲内で回答を作成',
                  zh: 'LLM在核验依据范围内生成回答',
                  tr: 'LLM kanıt kapsamı içinde yanıtı oluşturur',
                })}
              </li>
              <li>
                {pick(lang, {
                  ko: 'Output Validator: 근거에 없는 수치·투자 권유 문구 차단, 면책 고지 삽입',
                  en: 'Output Validator: Blocks ungrounded figures & investment solicitation, appends disclaimer',
                  ja: 'Output Validator: 根拠のない数値・投資勧誘表現を遮断、免責事項を挿入',
                  zh: 'Output Validator：拦截无依据数值与投资劝诱表述，自动附加免责声明',
                  tr: 'Output Validator: Kanıtsız rakamları ve yatırım tavsiyesini engeller, yasal uyarı ekler',
                })}
              </li>
            </ol>
          </div>
        </div>
      </div>
    </>
  )
}
