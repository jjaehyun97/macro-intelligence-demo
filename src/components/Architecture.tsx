import { Fragment } from 'react'
import { pipelineSources, roadmap, type SourceStatus } from '../data/mock'
import { SectionTitle } from './ui'

type Tone = 'accent' | 'local'

const LAYERS: { name: string; boxes: { label: string; tone?: Tone }[] }[] = [
  { name: '사용자', boxes: [{ label: '반응형 웹 대시보드' }, { label: 'Electron 데스크톱' }, { label: 'B2B REST API' }] },
  { name: '게이트웨이', boxes: [{ label: 'API Gateway · FastAPI' }, { label: 'Input Guard · PII 마스킹' }] },
  { name: '오케스트레이션', boxes: [{ label: 'Macro Orchestrator (Strands Agents · Step Functions)', tone: 'accent' }] },
  { name: '수집 (매일 05:00)', boxes: [{ label: 'Data Engine' }, { label: 'News Engine' }, { label: 'Market Engine' }, { label: 'Research Ingest (Deep Research 보고서)' }, { label: 'Lambda + EventBridge' }] },
  { name: '저장', boxes: [{ label: 'DynamoDB · 관측값 / vintage / 예측 이력' }, { label: 'S3 · 원문' }, { label: '검색 색인' }] },
  { name: '결정론적 연산', boxes: [{ label: 'YoY · MoM · 추세 · Z-score · Surprise (Python)' }] },
  { name: '판단 (LLM)', boxes: [{ label: '6 Analyst Agents (Bedrock)', tone: 'accent' }, { label: 'Cross Validation' }] },
  { name: '예측', boxes: [{ label: 'Scenario Engine' }, { label: 'Forecast Engine · 확률 보정' }] },
  { name: '출력', boxes: [{ label: 'Report Generator' }, { label: 'Output Validator · 면책 고지' }] },
]

const LOCAL_BOXES = ['로컬 LLM 워커 (뉴스 1차 분류·요약)', 'RSI 루프 · 오차 분석', '평가 게이트 통과 시에만 반영']

const STATUS_TEXT: Record<SourceStatus, string> = { ok: '정상', delayed: '지연', planned: '예정' }

/** design.md "인프라 경우의 수" 표와 같은 내용. 어느 구성에서도 화면 기능은 같다. */
export const INFRA_MODES = [
  {
    name: 'A. AWS 단독 + Mac mini',
    collect: 'Lambda · EventBridge',
    triage: '로컬 LLM (Mac mini)',
    reasoning: 'Bedrock',
    research: 'Deep Research 보고서 업로드(S3)',
    tradeoff: '기본안. 토큰 비용이 가장 낮습니다.',
  },
  {
    name: 'B. AWS 단독, Mac mini 없음',
    collect: 'Lambda · EventBridge',
    triage: 'Bedrock 경량 모델 (배치)',
    reasoning: 'Bedrock',
    research: 'Deep Research 보고서 업로드(S3)',
    tradeoff: '로컬 분담이 없어 비용이 늘어납니다. 하루 1회 배치·캐시·건수 상한으로 억제합니다.',
  },
  {
    name: 'C. 멀티 클라우드 체리피킹',
    collect: 'AWS (Lambda) 유지',
    triage: '로컬 또는 Gemini Flash 계열',
    reasoning: 'Bedrock + Vertex AI Gemini (Google 검색 그라운딩)',
    research: 'Deep Research API 자동 실행',
    tradeoff: '최신 웹 정보 확보가 쉬워지지만 키·과금·로그가 두 곳으로 나뉩니다.',
  },
  {
    name: 'D. Google Cloud 중심',
    collect: 'Cloud Run Jobs · Cloud Scheduler',
    triage: 'Gemini Flash 계열',
    reasoning: 'Vertex AI Gemini + 그라운딩',
    research: 'Deep Research API 자동 실행',
    tradeoff: 'Google 생태계로 단순해지지만 기존 AWS 기반 프로토타입 이전 비용이 듭니다.',
  },
  {
    name: 'E. 최소 비용 폴백',
    collect: '로컬 PC 스케줄러 또는 GitHub Actions',
    triage: '규칙 기반 분류 (LLM 없음)',
    reasoning: '결정론 경로만 + 템플릿 문장',
    research: '수동 업로드',
    tradeoff: '해석 문장 품질이 낮아지지만 확률·시뮬레이션·점수는 그대로 계산됩니다.',
  },
]

const HYBRID = [
  { task: '수집 · 연산 · 확률 집계 · 시뮬레이션 · 백테스트 지표', who: '코드', why: '재현성, 비용 없음' },
  { task: '뉴스 1차 분류 · 요약 · 이벤트 후보 추출 · 오차 분석 초안', who: '로컬 LLM (Mac mini 등)', why: '호출량이 많고 난도가 낮음' },
  { task: '6개 에이전트 해석 · 시나리오 서술 · 리포트 · 질의응답', who: '클라우드 LLM (Bedrock)', why: '추론 품질이 중요함' },
]

const SECURITY = [
  'API 키는 Secrets Manager(로컬은 .env)에만 저장',
  '수집기·에이전트별 IAM 최소 권한',
  '수집한 뉴스·문서는 데이터로만 처리 (프롬프트 인젝션 방어)',
  'PII 마스킹 · Input Guard',
  '근거 없는 수치·투자 권유 문구 차단 (Output Validator)',
  '예측 생성·모델 버전 감사 로그',
]

const OBSERVATION_SAMPLE = JSON.stringify(
  {
    indicator: 'KR_CPI',
    country: 'KR',
    value: 2.1,
    unit: 'pct_yoy',
    period: '2026-09',
    release_date: '2026-10-02',
    retrieved_at: '2026-10-02T06:01:12+09:00',
    vintage: '2026-10-02',
    previous: 2.3,
    consensus: 2.3,
    revision_of: null,
    source: 'KOSIS',
    quality: 'official',
  },
  null,
  2,
)

export function Architecture() {
  return (
    <>
      <SectionTitle title="시스템 구조" desc="데이터와 판단을 분리해 재현 가능한 예측을 만드는 구조입니다." />
      <div className="grid grid-wide">
        <div className="card">
          <h3>레이어별 구성 (AWS 기준)</h3>
          <div className="layers">
            {LAYERS.map((layer, i) => (
              <Fragment key={layer.name}>
                {i > 0 && <div className="layer-arrow">↓</div>}
                <div className="layer">
                  <span className="layer-name">{layer.name}</span>
                  <div className="layer-boxes">
                    {layer.boxes.map((b) => (
                      <span key={b.label} className={`box${b.tone ? ` ${b.tone}` : ''}`}>
                        {b.label}
                      </span>
                    ))}
                  </div>
                </div>
              </Fragment>
            ))}
          </div>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>클라우드-로컬 하이브리드</h3>
            <div className="layer-boxes" style={{ marginBottom: 12 }}>
              {LOCAL_BOXES.map((b) => (
                <span key={b} className="box local">
                  {b}
                </span>
              ))}
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>작업</th>
                    <th>담당</th>
                    <th>이유</th>
                  </tr>
                </thead>
                <tbody>
                  {HYBRID.map((h) => (
                    <tr key={h.who}>
                      <td style={{ whiteSpace: 'normal' }}>{h.task}</td>
                      <td>{h.who}</td>
                      <td className="muted">{h.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">목표: 반복 작업을 로컬로 옮겨 클라우드 LLM 운영 비용을 70% 이상 줄입니다.</p>
          </div>
          <div className="card">
            <h3>보안·운영</h3>
            <ul>
              {SECURITY.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="card section-gap">
        <h3>인프라 경우의 수와 기능 보장</h3>
        <p className="small muted">
          LLM·클라우드는 공통 인터페이스(LLM Provider) 뒤에 두고 설정으로 바꿉니다. 화면은 REST API와 직전 정상 결과(스냅샷)에만 의존하므로, 어느 구성이든 모든 탭이 동작합니다.
        </p>
        <div className="table-wrap">
          <table className="wrap-cells">
            <thead>
              <tr>
                <th>구성</th>
                <th>수집·연산</th>
                <th>뉴스 1차 분류</th>
                <th>에이전트 해석·리포트</th>
                <th>외부 리서치 보강</th>
                <th>달라지는 점</th>
              </tr>
            </thead>
            <tbody>
              {INFRA_MODES.map((m) => (
                <tr key={m.name}>
                  <td>
                    <strong>{m.name}</strong>
                  </td>
                  <td>{m.collect}</td>
                  <td>{m.triage}</td>
                  <td>{m.reasoning}</td>
                  <td>{m.research}</td>
                  <td className="muted">{m.tradeoff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          어떤 경로가 실패해도 화면은 직전 정상 결과를 "갱신 지연" 표시와 함께 보여줍니다. Gemini Deep Research 보고서는 보조 근거로만 쓰고, 공식 통계 수치를 덮어쓰지 않습니다.
        </p>
      </div>

      <div className="card">
        <h3>데이터 수집 현황 (예시)</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>엔진</th>
                <th>소스</th>
                <th>수집 항목</th>
                <th>주기</th>
                <th>상태</th>
                <th>마지막 실행</th>
              </tr>
            </thead>
            <tbody>
              {pipelineSources.map((s) => (
                <tr key={s.name}>
                  <td>
                    <span className="badge plain">{s.engine}</span>
                  </td>
                  <td>{s.name}</td>
                  <td className="muted" style={{ whiteSpace: 'normal', minWidth: 220 }}>
                    {s.items}
                  </td>
                  <td>{s.schedule}</td>
                  <td>
                    <span className={`badge ${s.status}`}>{STATUS_TEXT[s.status]}</span>
                  </td>
                  <td className="muted">{s.lastRun}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">신뢰도 순서는 공식 통계 → 시장 가격 → 뉴스입니다. 이용조건을 확인한 소스만 수집합니다.</p>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>구축 로드맵</h3>
          <div className="stack-col">
            {roadmap.map((r) => (
              <div key={r.phase} className="row between">
                <span>
                  <strong>
                    {r.phase}. {r.name}
                  </strong>{' '}
                  <span className="small muted">{r.desc}</span>
                </span>
                <span className={`badge ${r.scope === 'MVP' ? 'brand' : 'plain'}`}>{r.scope}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>Vintage 관측값 스키마 예시</h3>
          <p className="small muted">발표 시점 데이터를 덮어쓰지 않고 버전으로 쌓아야 미래 정보 누출 없이 백테스트할 수 있습니다.</p>
          <pre className="code">{OBSERVATION_SAMPLE}</pre>
        </div>
      </div>
    </>
  )
}
