/**
 * 뉴스 근거 탭: 수집한 기사 제목·링크를 날짜별로 보여 준다.
 * 본문은 수집하지 않는다. 링크는 원문(뉴스 검색 경유)으로 새 창에서 열린다.
 */
import { useLive } from '../lib/liveData'
import { two } from './LiveBrief'
import { useSettings } from './Settings'
import { SectionTitle } from './ui'

export function News() {
  const { lang, country } = useSettings()
  const live = useLive()
  const days = live && country === 'KR' ? live.extras.news : []
  const total = days.reduce((a, d) => a + d.items.length, 0)
  return (
    <>
      <SectionTitle
        title={two(lang, '뉴스 근거 기록', 'News evidence log')}
        desc={two(
          lang,
          '금통위·기준금리 관련 기사 제목과 링크를 날짜별로 쌓습니다. 모형 확률의 입력이 아니라 참고 자료입니다.',
          'Headlines and links about the BOK and the base rate, stored by date. Reference material, not an input to the model.',
        )}
        right={<span className="chip">{two(lang, `${days.length}일 · ${total}건`, `${days.length} days · ${total} items`)}</span>}
      />
      {days.length === 0 ? (
        <div className="card">
          <p className="muted">
            {country !== 'KR'
              ? two(lang, '뉴스 근거는 진단 국가가 한국일 때만 제공합니다.', 'News evidence is available only when the country is Korea.')
              : two(lang, '수집된 뉴스가 없습니다. 실데이터가 연결되면 표시됩니다.', 'No news collected yet. It appears once live data is connected.')}
          </p>
        </div>
      ) : (
        days.map((d) => (
          <section key={d.date} className="card news-day" data-testid="news-day">
            <h3 className="num">{d.date}</h3>
            <ul>
              {d.items.map((it) => (
                <li key={it.url}>
                  <a href={it.url} target="_blank" rel="noopener noreferrer">
                    {it.title}
                  </a>
                  <span className="tiny muted">{it.source}</span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <p className="tiny muted">
        {two(
          lang,
          '출처: Google 뉴스 검색 결과(제목·링크·매체·게시일만 저장). 기사 내용의 정확성은 각 매체에 있습니다.',
          'Source: Google News search results (title, link, outlet and date only). Accuracy of each article rests with its publisher.',
        )}
      </p>
    </>
  )
}
