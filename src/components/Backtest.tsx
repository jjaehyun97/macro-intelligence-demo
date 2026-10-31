import { backtest, type HistoryRecord, type ModelScore } from '../data/mock'
import { useData } from './Settings'
import { brierScore, type ProbabilisticRecord } from '../lib/finance'
import { formatPct } from '../lib/format'
import { CalibrationChart } from './charts'
import { SectionTitle } from './ui'

const ORDER = ['down', 'hold', 'up'] as const
const OUTCOME_TEXT: Record<(typeof ORDER)[number], string> = { up: '인상', hold: '동결', down: '인하' }
const NAIVE_PROBS = [0, 1, 0] // 항상 "동결 100%"

function toRecord(r: HistoryRecord): ProbabilisticRecord {
  return { probs: ORDER.map((k) => r.probs[k] / 100), outcome: ORDER.indexOf(r.actual) }
}

function barColor(kind: ModelScore['kind']): string {
  if (kind === 'ours') return 'var(--brand)'
  if (kind === 'goal') return 'var(--ok)'
  return 'var(--base)'
}

export function Backtest() {
  const ds = useData()
  const records = backtest.history.map(toRecord)
  const modelBrier = brierScore(records)
  const naiveBrier = brierScore(records.map((r) => ({ probs: NAIVE_PROBS, outcome: r.outcome })))
  const maxBrier = Math.max(...backtest.models.map((m) => m.brier))
  const ours = backtest.models.find((m) => m.kind === 'ours')

  return (
    <>
      <SectionTitle
        title="신뢰도 검증"
        desc={
          ds.isBase
            ? '모든 예측을 저장하고 실제 결과와 비교해 성적을 공개합니다.'
            : `아래 성적은 한국은행 모델 예시입니다. ${ds.labels.countryKo}·${ds.labels.refKo} 조합의 국가별 백테스트는 데이터 확보 후 따로 계산해 공개합니다(성적 미달 국가는 "베타" 표시).`
        }
        right={<span className="badge watch">예시 수치 · 실제 백테스트 전</span>}
      />
      <div className="grid grid-4">
        <div className="card kpi">
          <span className="label">백테스트 기간 (목표)</span>
          <span className="value">{backtest.period}</span>
        </div>
        <div className="card kpi">
          <span className="label">평가 회차 (금통위 기준)</span>
          <span className="value">약 {backtest.evaluations}회</span>
        </div>
        <div className="card kpi">
          <span className="label">Brier Score (예시)</span>
          <span className="value">{ours ? ours.brier.toFixed(2) : '-'}</span>
        </div>
        <div className="card kpi">
          <span className="label">정확도 (예시)</span>
          <span className="value">{ours ? formatPct(ours.accuracy) : '-'}</span>
        </div>
      </div>

      <div className="grid grid-wide">
        <div className="card">
          <h3>모델별 Brier Score (낮을수록 좋음)</h3>
          <div className="stack-col" style={{ gap: 12 }}>
            {backtest.models.map((m) => (
              <div key={m.name} className="hbar">
                <span>
                  {m.name}{' '}
                  {m.kind === 'ours' && <span className="badge brand">우리 모델</span>}
                  {m.kind === 'goal' && <span className="badge ok">목표</span>}
                  <span className="tiny faint"> · 정확도 {formatPct(m.accuracy)}</span>
                </span>
                <span className="num" style={{ textAlign: 'right' }}>
                  {m.brier.toFixed(2)}
                </span>
                <span className="hbar-track">
                  <span style={{ width: `${(m.brier / maxBrier) * 100}%`, background: barColor(m.kind) }} />
                </span>
              </div>
            ))}
          </div>
          <p className="note">
            처음부터 "ChatGPT보다 정확하다"고 주장하지 않고, 같은 과거 시점·같은 데이터로 기준선과 비교한 결과만 공개합니다.
          </p>
        </div>
        <div className="card">
          <h3>확률 보정 도표 (Calibration)</h3>
          <CalibrationChart points={backtest.calibration} />
          <p className="note">
            점이 점선(대각선)에 가까울수록 "70%라고 말한 일이 실제로 70% 일어났다"는 뜻입니다. 점 크기는 표본 수입니다.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>예측 이력과 사후 채점 (샘플 4회, 브라우저에서 계산)</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>회차</th>
                <th className="num">인하</th>
                <th className="num">동결</th>
                <th className="num">인상</th>
                <th>실제 결과 (가정)</th>
                <th className="num">Brier</th>
                <th className="num">무변화 기준선</th>
              </tr>
            </thead>
            <tbody>
              {backtest.history.map((h, i) => (
                <tr key={h.label}>
                  <td>{h.label}</td>
                  <td className="num">{h.probs.down}%</td>
                  <td className="num">{h.probs.hold}%</td>
                  <td className="num">{h.probs.up}%</td>
                  <td>{OUTCOME_TEXT[h.actual]}</td>
                  <td className="num">{brierScore([records[i]]).toFixed(3)}</td>
                  <td className="num">{brierScore([{ probs: NAIVE_PROBS, outcome: records[i].outcome }]).toFixed(3)}</td>
                </tr>
              ))}
              <tr className="highlight">
                <td>평균</td>
                <td colSpan={4} />
                <td className="num">
                  <strong>{modelBrier.toFixed(3)}</strong>
                </td>
                <td className="num">{naiveBrier.toFixed(3)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="note">
          무변화 기준선은 항상 "동결 100%"라고 예측하는 단순 모델입니다. 정식 서비스는 시장 내재 기대, 범용 LLM 단독 질의와도 비교합니다.
        </p>
      </div>

      <div className="card">
        <h3>검증 원칙</h3>
        <ul>
          <li>Walk-forward: 평가 시점마다 그 시점에 공개돼 있던 데이터(vintage)만 사용합니다.</li>
          <li>미국 지표는 ALFRED로 과거 vintage를 재현하고, 한국 지표는 스냅샷을 쌓으면서 수정치 사용 여부를 표시합니다.</li>
          <li>LLM이 과거 결과를 이미 학습했을 수 있어, 공개 성적은 결정론 경로 기준으로 내고 실시간 예측 기록을 함께 공개합니다.</li>
          <li>금통위 표본(약 40회)이 적어 월말 시점 평가와 부트스트랩 신뢰구간을 함께 씁니다.</li>
        </ul>
      </div>
    </>
  )
}
