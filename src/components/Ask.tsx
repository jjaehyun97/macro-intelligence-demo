import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Dataset } from '../data/dataset'
import { answerQuestion, MAX_QUESTION_LENGTH } from '../lib/qa'
import { useData } from './Settings'
import { SectionTitle } from './ui'

interface Message {
  id: number
  role: 'user' | 'bot'
  text: string
  refs: string[]
}

function presets(ds: Dataset): string[] {
  const L = ds.labels
  return [
    ds.isBase ? '앞으로 3개월 한국 기준금리 어떻게 될까?' : `앞으로 3개월 ${L.countryKo} ${L.rateName} 어떻게 될까?`,
    '변동금리 대출, 고정으로 바꾸는 게 나을까?',
    '유가가 오르면 환율은 어떻게 돼?',
    '뉴스는 경기침체라는데 지표는 괜찮아?',
    ds.isBase ? '미국 연준은 금리를 더 올릴까?' : `${L.refKo} ${L.refCbShort}는 금리를 어떻게 할까?`,
    '지금 어떤 종목을 사야 해?',
  ]
}

const GREETING: Message = {
  id: 0,
  role: 'bot',
  text: '안녕하세요. 매크로 인텔리전스 데모입니다.\n오른쪽 예시 질문을 누르거나 직접 입력해 보세요. 데모는 미리 준비한 근거 데이터로만 답합니다.',
  refs: [],
}

export function Ask() {
  const ds = useData()
  const [messages, setMessages] = useState<Message[]>([GREETING])
  const [input, setInput] = useState('')
  const nextId = useRef(1)
  const chatRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = chatRef.current
    if (el && messages.length > 1) el.scrollTop = el.scrollHeight
  }, [messages])

  const ask = (question: string) => {
    const q = question.trim().slice(0, MAX_QUESTION_LENGTH)
    if (!q) return
    const answer = answerQuestion(q, ds)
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
      <SectionTitle title="AI 질의응답" desc="질문을 분류한 뒤 그날의 예측·에이전트 판단·교차검증 결과를 근거로 답합니다." />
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
                        근거 · {r}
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
              placeholder="예: 앞으로 3개월 기준금리 어떻게 될까?"
              aria-label="질문 입력"
            />
            <button className="btn primary" type="submit" disabled={!input.trim()}>
              보내기
            </button>
          </form>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>예시 질문</h3>
            <div className="presets">
              {presets(ds).map((p) => (
                <button key={p} type="button" className="preset" onClick={() => ask(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="card">
            <h3>정식 버전의 답변 순서</h3>
            <ol className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Input Guard: 개인정보 마스킹, 프롬프트 인젝션 검사</li>
              <li>질문 분류: 전망 / 근거 / 시뮬레이션 / 일반</li>
              <li>당일 캐시된 예측·에이전트 결과 조회 (에이전트 재실행 최소화)</li>
              <li>LLM이 근거 범위 안에서 답변 작성</li>
              <li>Output Validator: 근거에 없는 수치·투자 권유 문구 차단, 면책 고지 삽입</li>
            </ol>
          </div>
        </div>
      </div>
    </>
  )
}
