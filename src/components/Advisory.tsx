import { useState } from 'react'
import { adverseZ, stressIndex, stressLevel } from '../lib/policy'
import type { PolicyVerdict, StressRow } from '../data/policy'
import { countryName, type CountryCode } from '../data/countries'
import { useData, useSettings } from './Settings'
import { LevelBadge, Meter, SectionTitle, Segmented } from './ui'

const VERDICT: Record<PolicyVerdict, { text: string; cls: string }> = {
  effective: { text: '효과 있음', cls: 'ok' },
  'needs-fix': { text: '보완 필요', cls: 'watch' },
  backfire: { text: '역효과 우려', cls: 'warning' },
}

const LEVEL_COLOR = { stable: 'var(--down)', watch: 'var(--hold)', warning: 'var(--up)' } as const

function StressCard({ title, rows }: { title: string; rows: StressRow[] }) {
  const score = stressIndex(rows)
  const level = stressLevel(score)
  return (
    <div className="card">
      <div className="card-head">
        <h3>{title}</h3>
        <LevelBadge level={level} />
      </div>
      <div className="row">
        <span className="big num">{score}</span>
        <span className="muted small">/ 100 · 경기 스트레스 점수</span>
      </div>
      <Meter value={score / 100} color={LEVEL_COLOR[level]} />
      <hr className="divider" />
      <div className="stack-col">
        {rows.map((r) => {
          const adverse = adverseZ(r)
          return (
            <div key={r.label} className="stress-row">
              <span className="small">{r.label}</span>
              <span className="small num muted">{r.value}</span>
              <Meter value={adverse / 2} color={adverse > 0 ? LEVEL_COLOR.warning : 'var(--line)'} />
            </div>
          )
        })}
      </div>
      <p className="note">막대는 각 지표가 경기에 나쁜 방향으로 벗어난 정도(Z-score, 최대 2σ)입니다.</p>
    </div>
  )
}

export function Advisory() {
  const ds = useData()
  const { causes, critiques, diagnosis, domesticStress, globalStress, govPolicies, policyTriggers, prescriptions, statements, scenarios, labels, isBase } = ds
  const { htmlLang } = useSettings()
  const [speakerSel, setSpeaker] = useState<string>(statements[0].id)
  const policyCountries = [...new Set(govPolicies.map((p) => p.country))] as CountryCode[]
  const [countrySel, setCountry] = useState<CountryCode>(policyCountries[0])
  const speaker = statements.some((s) => s.id === speakerSel) ? speakerSel : statements[0].id
  const country = policyCountries.includes(countrySel) ? countrySel : policyCountries[0]
  const statement = statements.find((s) => s.id === speaker) ?? statements[0]
  const scenarioName = (id: string) => scenarios.find((s) => s.id === id)?.ko ?? id

  return (
    <>
      <SectionTitle
        title="정책 진단·제언"
        desc={`수집한 지표와 예상 ${isBase ? '기준금리' : `${labels.rateName}`}를 바탕으로 ${isBase ? '' : `${labels.countryKo} `}경제의 문제와 원인을 짚고, 중앙은행 총재 관점의 해법을 제시합니다.`}
      />

      <div className="card callout">
        <div className="row">
          <span className="badge brand">현재 국면</span>
          <strong>{diagnosis.regime}</strong>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>{diagnosis.headline}</p>
      </div>

      <div className="grid grid-2 section-gap">
        <StressCard title={isBase ? '국내 경기' : `${labels.countryKo} 경기`} rows={domesticStress} />
        <StressCard title={isBase ? '대외 여건' : `대외 여건 (기준: ${labels.refKo})`} rows={globalStress} />
      </div>

      <SectionTitle title="원인 분석" desc="왜 이런 상황이 됐는지, 지표 근거와 함께 정리했습니다." />
      <div className="grid grid-2">
        {causes.map((c) => (
          <div key={c.title} className="card">
            <div className="card-head">
              <h3>{c.title}</h3>
              <div className="row">
                <span className="badge plain">{c.scope}</span>
                <LevelBadge level={c.level} />
              </div>
            </div>
            <p className="small">{c.mechanism}</p>
            <ul className="evidence">
              {c.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <SectionTitle title="비판적 평가" desc="지금의 정책 대응에서 부족한 점입니다." />
      <div className="grid grid-2">
        {critiques.map((c) => (
          <div key={c.title} className="card">
            <h3>{c.title}</h3>
            <p className="small muted">{c.body}</p>
          </div>
        ))}
      </div>

      <SectionTitle
        title="정부 정책 점검"
        desc="지금 진행 중인 정부 정책을 평가하고, 어떻게 고쳐야 어떤 지표가 좋아져 경기가 회복되는지 정리했습니다."
        right={
          <Segmented
            label="국가 선택"
            value={country}
            onChange={setCountry}
            options={policyCountries.map((code) => ({ value: code, label: countryName(code, htmlLang) }))}
          />
        }
      />
      <div className="grid grid-2 section-gap">
        {govPolicies
          .filter((p) => p.country === country)
          .map((p) => (
            <div key={p.current} className="card">
              <div className="card-head">
                <div>
                  <span className="tiny faint">{p.area}</span>
                  <h3>{p.current}</h3>
                </div>
                <span className={`badge ${VERDICT[p.verdict].cls}`}>{VERDICT[p.verdict].text}</span>
              </div>
              <p className="small muted">{p.assessment}</p>
              <div className="policy-flow small">
                <div>
                  <span className="tiny faint">개선 방향</span>
                  <p>{p.improvement}</p>
                </div>
                <div className="policy-arrow" aria-hidden="true">↓</div>
                <div>
                  <span className="tiny faint">좋아질 지표</span>
                  <p>
                    <strong>{p.targetIndicator}</strong>
                  </p>
                </div>
                <div className="policy-arrow" aria-hidden="true">↓</div>
                <div>
                  <span className="tiny faint">경기로 이어지는 경로</span>
                  <p>{p.pathway}</p>
                </div>
              </div>
            </div>
          ))}
      </div>
      <p className="note" style={{ marginTop: -12, marginBottom: 22 }}>
        정책 목록은 예시입니다. 실제 서비스에서는 정부·중앙은행 발표를 매일 수집해 갱신하고, 정책 효과는 지표 추이로 평가합니다.
      </p>

      <SectionTitle
        title="총재급 정책 메시지"
        desc="중앙은행 수장이 연설에서 말하는 형식으로 정리한 AI 제언입니다."
        right={
          <Segmented
            label="관점 선택"
            value={speaker}
            onChange={setSpeaker}
            options={statements.map((s) => ({ value: s.id, label: s.speaker.split(' 관점')[0] }))}
          />
        }
      />
      <div className="card speech">
        <span className="badge plain">{statement.speaker}</span>
        <h3 className="speech-title">{statement.title}</h3>
        {statement.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="note">
          {isBase
            ? '실제 한국은행 총재나 연준 의장의 발언이 아닙니다. 수집한 지표를 근거로 AI가 작성한 가상의 정책 제언입니다.'
            : `실제 ${statements.map((s) => s.speaker.split(' 관점')[0]).join('나 ')}의 발언이 아닙니다. 수집한 지표를 근거로 AI가 작성한 가상의 정책 제언입니다.`}
        </p>
      </div>

      <SectionTitle title="해결 방안" desc="우선순위 순서입니다. 기대 효과와 부작용, 확인할 지표를 함께 적었습니다." />
      <div className="stack-col">
        {prescriptions.map((p) => (
          <div key={p.priority} className="card">
            <div className="card-head">
              <h3>
                {`${p.priority}. `}
                {p.action}
              </h3>
              <div className="row">
                <span className="badge brand">{p.area}</span>
                <span className="badge plain">{p.horizon}</span>
              </div>
            </div>
            <div className="kv-grid small">
              <span className="muted">주체</span>
              <span>{p.owner}</span>
              <span className="muted">기대 효과</span>
              <span>{p.effect}</span>
              <span className="muted">부작용</span>
              <span>{p.tradeoff}</span>
              <span className="muted">확인 지표</span>
              <span>{p.kpi}</span>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle title="조건부 정책 경로" desc="이 조건이 관측되면 제언을 이렇게 바꿉니다. 매일 데이터 갱신 시 자동 점검합니다." />
      <div className="card table-wrap">
        <table className="wrap-cells">
          <thead>
            <tr>
              <th>관측 조건</th>
              <th>제언 변경</th>
              <th>연결 시나리오</th>
            </tr>
          </thead>
          <tbody>
            {policyTriggers.map((t) => (
              <tr key={t.condition}>
                <td>{t.condition}</td>
                <td>{t.response}</td>
                <td>
                  <span className="badge plain">{scenarioName(t.scenario)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
