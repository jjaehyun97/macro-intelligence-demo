/**
 * 대시보드 맨 위의 실데이터 요약: 다음 금통위 확률, 최근 결정과 그 배경, 전문가 설문.
 * 실데이터가 있고 진단 국가가 한국일 때만 그린다. 본문 문장은 백엔드가 주는 한국어 그대로다.
 */
import type { Lang } from '../data/i18n'
import { useLive } from '../lib/liveData'
import type { LiveDecision, LiveExperts, LiveNextMeeting, Outcome3 } from '../lib/liveExtras'
import { useSettings } from './Settings'
import type { TabId } from './ui'

/** 한국어·영어 문구. 그 밖의 언어는 영어로 보여 준다 */
export function two(lang: Lang, ko: string, en: string): string {
  return lang === 'ko' ? ko : en
}

const COLOR: Record<Outcome3, string> = { up: 'var(--up)', hold: 'var(--hold)', down: 'var(--down)' }

export function outcomeText(lang: Lang, o: Outcome3): string {
  return { up: two(lang, '인상', 'Hike'), hold: two(lang, '동결', 'Hold'), down: two(lang, '인하', 'Cut') }[o]
}

function NextMeetingCard({ next, lang }: { next: LiveNextMeeting; lang: Lang }) {
  const order: Outcome3[] = ['up', 'hold', 'down']
  return (
    <article className="card brief-card" data-testid="next-meeting">
      <div className="card-head">
        <h3>{two(lang, '다음 금통위 결과 확률', 'Next BOK meeting: outcome probabilities')}</h3>
        <span className="chip">{next.date ?? two(lang, '회의일 미정', 'Date not announced')}</span>
      </div>
      <p className="brief-top">
        <strong style={{ color: COLOR[next.top] }}>
          {outcomeText(lang, next.top)} {next.probs[next.top]}%
        </strong>{' '}
        <span className="muted tiny">{two(lang, '가장 높은 결과', 'most likely')}</span>
      </p>
      <div className="brief-bar" role="img" aria-label={order.map((o) => `${outcomeText(lang, o)} ${next.probs[o]}%`).join(', ')}>
        {order.map((o) => next.probs[o] > 0 && <span key={o} style={{ width: `${next.probs[o]}%`, background: COLOR[o] }} />)}
      </div>
      <ul className="brief-legend">
        {order.map((o) => (
          <li key={o}>
            <span className="swatch" style={{ background: COLOR[o] }} />
            {outcomeText(lang, o)} <strong className="num">{next.probs[o]}%</strong>
          </li>
        ))}
      </ul>
      {next.note && <p className="tiny muted">{next.note}</p>}
      <p className="tiny muted">
        {two(
          lang,
          '모형이 직접 예측하는 값입니다. 아래의 1M·3M·6M·12M 은 이 확률이 회의마다 반복된다고 가정해 만든 누적값입니다.',
          'This is what the model predicts directly. The 1M–12M figures below are cumulative values that assume this probability repeats at every meeting.',
        )}
      </p>
    </article>
  )
}

function DecisionCard({ d, lang }: { d: LiveDecision; lang: Lang }) {
  const sign = d.changeBp > 0 ? '+' : ''
  const dots = d.ratePath.reduce((a, b) => a + b.count, 0)
  return (
    <article className="card brief-card" data-testid="latest-decision">
      <div className="card-head">
        <h3>{two(lang, '최근 금통위 결정', 'Latest BOK decision')}</h3>
        <span className="chip">
          {d.meetingDate}
          {d.status === 'provisional' ? two(lang, ' · 잠정', ' · provisional') : ''}
        </span>
      </div>
      <p className="brief-top">
        <strong style={{ color: COLOR[d.label] }}>
          {outcomeText(lang, d.label)} {d.changeBp !== 0 ? `${sign}${d.changeBp}bp` : ''}
        </strong>{' '}
        <span className="num">
          {d.rateBefore.toFixed(2)}% → {d.rateAfter.toFixed(2)}%
        </span>
      </p>
      {d.summary && <p className="brief-text">{d.summary}</p>}
      {d.vote && (
        <p className="brief-text">
          <strong>{two(lang, '표결', 'Vote')}</strong> · {d.vote}
        </p>
      )}
      {d.sections.length > 0 && (
        <details className="brief-details">
          <summary>{two(lang, `결정 배경 자세히 보기 (${d.sections.length}개 항목)`, `Background in detail (${d.sections.length} sections)`)}</summary>
          {d.sections.map((s) => (
            <section key={s.topic + s.title}>
              <h4>{s.title}</h4>
              <p className="brief-text">{s.text}</p>
            </section>
          ))}
        </details>
      )}
      {dots > 0 && (
        <div className="brief-dots">
          <strong className="tiny">{two(lang, '금통위원의 6개월 후 금리전망', "Board members' 6-month rate outlook")}</strong>
          <ul>
            {d.ratePath.map((p) => (
              <li key={p.rate}>
                <span className="num">{p.rate.toFixed(2)}%</span>
                <span className="meter" aria-hidden="true">
                  <span style={{ width: `${(p.count / dots) * 100}%`, background: 'var(--brand)' }} />
                </span>
                <span className="num tiny">
                  {p.count}/{dots}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="tiny muted">
        {d.sourceNote}
        {d.statementUrl && (
          <>
            {' · '}
            <a href={d.statementUrl} target="_blank" rel="noopener noreferrer">
              {two(lang, '의결문 원문(PDF)', 'Original statement (PDF)')}
            </a>
          </>
        )}
      </p>
    </article>
  )
}

function ExpertCard({ e, next, lang, onNavigate }: { e: LiveExperts; next: LiveNextMeeting | null; lang: Lang; onNavigate?: (tab: TabId) => void }) {
  const sameMeeting = next?.date === e.meetingDate
  return (
    <article className="card brief-card" data-testid="expert-views">
      <div className="card-head">
        <h3>{two(lang, '전문가 설문 (회의 전)', 'Expert surveys (before the meeting)')}</h3>
        <span className="chip">{e.meetingDate}</span>
      </div>
      <p className="brief-top">
        <strong style={{ color: COLOR[e.top] }}>{outcomeText(lang, e.top)}</strong>{' '}
        <span className="muted tiny">
          {e.agree
            ? two(lang, `설문 ${e.surveys.length}건 모두 같은 방향`, `all ${e.surveys.length} surveys agree`)
            : two(lang, `설문 ${e.surveys.length}건 중 다수`, `majority of ${e.surveys.length} surveys`)}
        </span>
      </p>
      <ul className="brief-surveys">
        {e.surveys.map((s) => (
          <li key={s.url}>
            <span className="num" style={{ color: COLOR[s.label] }}>
              {outcomeText(lang, s.label)} {s.sharePct}%
            </span>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title}
            </a>
            <span className="tiny muted">
              {s.source} · {s.published}
              {s.n ? ` · ${two(lang, `${s.n}명`, `n=${s.n}`)}` : ''}
              {s.reports > 1 ? ` · ${two(lang, `보도 ${s.reports}건`, `${s.reports} reports`)}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <p className="tiny muted">
        {e.note}{' '}
        {!sameMeeting && two(lang, '다음 회의의 설문은 회의 2주 전부터 수집됩니다.', 'Surveys for the next meeting are collected from two weeks before it.')}
      </p>
      {onNavigate && (
        <button type="button" className="chip" onClick={() => onNavigate('news')}>
          {two(lang, '뉴스 근거 전체 보기 →', 'See all news evidence →')}
        </button>
      )}
    </article>
  )
}

export function LiveBrief({ onNavigate }: { onNavigate?: (tab: TabId) => void }) {
  const { lang, country } = useSettings()
  const live = useLive()
  if (!live || country !== 'KR') return null
  const { decision, nextMeeting, experts } = live.extras
  if (!decision && !nextMeeting && !experts) return null
  return (
    <div className="brief-grid">
      {nextMeeting && <NextMeetingCard next={nextMeeting} lang={lang} />}
      {decision && <DecisionCard d={decision} lang={lang} />}
      {experts && <ExpertCard e={experts} next={nextMeeting} lang={lang} onNavigate={onNavigate} />}
    </div>
  )
}
