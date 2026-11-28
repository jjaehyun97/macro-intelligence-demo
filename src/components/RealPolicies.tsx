/**
 * 실제 정책 발표: 정부·중앙은행 공식 보도자료의 제목·링크를 분야별로 보여 준다(정책 진단·제언 탭 맨 위).
 * 서버가 수집한 사실만 싣는다. 평가·해석은 없다. 실데이터가 없거나 한국이 아니면 그리지 않는다.
 */
import { useLive } from '../lib/liveData'
import { two } from './LiveBrief'
import { useReal } from './RealTabs'
import { useSettings } from './Settings'
import { SectionTitle } from './ui'

export function RealPolicies() {
  const { lang, country } = useSettings()
  const live = useLive()
  const real = useReal()
  const realBelow = Boolean(real && (real.stress || real.diagnosis))
  if (!live || country !== 'KR') return null
  const { policies, decision } = live.extras
  if (!policies && !decision) return null
  return (
    <section data-testid="real-policies" className="section-gap">
      <SectionTitle
        title={two(lang, '실제 정책 발표 (공식 보도자료)', 'Actual policy announcements (official releases)')}
        desc={two(
          lang,
          '정부와 중앙은행이 실제로 발표한 내용의 제목과 원문 링크입니다. 분야는 제목의 낱말로 나눴고, 평가나 해석은 덧붙이지 않았습니다.',
          'Titles and links to what the government and central banks actually announced. Grouped by words in the title; no assessment is added.',
        )}
        right={policies ? <span className="chip">{two(lang, `최근 ${policies.windowDays}일 · ${policies.count}건`, `Last ${policies.windowDays} days · ${policies.count} items`)}</span> : undefined}
      />
      <div className="grid grid-2">
        {decision && (
          <div className="card news-day">
            <h3>{two(lang, '한국은행 통화정책', 'Bank of Korea monetary policy')}</h3>
            <ul>
              <li>
                {decision.statementUrl ? (
                  <a href={decision.statementUrl} target="_blank" rel="noopener noreferrer">
                    {two(lang, `기준금리 ${decision.rateBefore.toFixed(2)}% → ${decision.rateAfter.toFixed(2)}% (통화정책방향 의결문)`,
                      `Base rate ${decision.rateBefore.toFixed(2)}% → ${decision.rateAfter.toFixed(2)}% (policy statement)`)}
                  </a>
                ) : (
                  <span>{two(lang, `기준금리 ${decision.rateBefore.toFixed(2)}% → ${decision.rateAfter.toFixed(2)}%`,
                    `Base rate ${decision.rateBefore.toFixed(2)}% → ${decision.rateAfter.toFixed(2)}%`)}</span>
                )}
                <span className="tiny muted num">{decision.meetingDate} · {two(lang, '한국은행', 'Bank of Korea')}</span>
              </li>
            </ul>
          </div>
        )}
        {(policies?.areas ?? []).map((a) => (
          <div key={a.area} className="card news-day" data-testid="policy-area">
            <h3>
              {a.area} <span className="tiny muted num">{two(lang, `${a.total}건`, `${a.total}`)}</span>
            </h3>
            <ul>
              {a.items.map((it) => (
                <li key={it.url}>
                  <a href={it.url} target="_blank" rel="noopener noreferrer">
                    {it.title}
                  </a>
                  <span className="tiny muted num">{it.date} · {it.source}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="note">
        {two(lang, '출처: 기획재정부 보도자료, 미국 연준 통화정책 보도자료, 한국은행 의결문. ', 'Sources: Ministry of Economy and Finance press releases, Federal Reserve monetary policy releases, Bank of Korea statements. ')}
        {realBelow
          ? two(lang, '아래 진단은 이 발표와 실제 지표를 근거로 모형이 쓴 의견입니다.', 'The diagnosis below is a model opinion based on these announcements and actual indicators.')
          : two(
              lang,
              '아래의 진단·정책 점검표·연설·처방은 서비스 형태를 보여 주는 예시이며, 실제 정책에 대한 평가가 아닙니다.',
              'The diagnosis, policy review, speech and prescriptions below are illustrative samples, not an assessment of actual policy.',
            )}
      </p>
    </section>
  )
}
