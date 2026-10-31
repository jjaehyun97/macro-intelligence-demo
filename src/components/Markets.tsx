import { useState } from 'react'
import type { Move, ScenarioId } from '../data/mock'
import {
  buildWatchAsset,
  CLASS_TEXT,
  searchCatalog,
  watchCatalog,
  WATCHLIST_MAX,
  type AssetClass,
  type MarketAsset,
} from '../data/markets'
import { formatRange, midpoint, upProbability, weightedMidpoint } from '../lib/markets'
import { readPref, useData, useSettings, writePref } from './Settings'
import { MoveMark, SectionTitle, Segmented } from './ui'

/** 저장된 관심 자산 id 목록을 읽는다. 카탈로그에 없는 값과 초과분은 버린다. */
function loadWatchlist(): string[] {
  try {
    const raw = JSON.parse(readPref('watchlist') ?? '[]')
    if (!Array.isArray(raw)) return []
    const ids = new Set(watchCatalog.map((w) => w.id))
    return raw.filter((v): v is string => typeof v === 'string' && ids.has(v)).slice(0, WATCHLIST_MAX)
  } catch {
    return []
  }
}

function Watchlist({ view }: { view: View }) {
  const { t } = useSettings()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [ids, setIds] = useState<string[]>(loadWatchlist)
  const save = (next: string[]) => {
    setIds(next)
    writePref('watchlist', JSON.stringify(next))
  }
  const results = searchCatalog(query)
  const full = ids.length >= WATCHLIST_MAX
  const items = ids.map((id) => watchCatalog.find((w) => w.id === id)).filter((w) => w !== undefined)

  return (
    <div className="stack-col section-gap">
      <div className="card">
        <div className="card-head">
          <h3>{`${t('wl.title')} (${ids.length}/${WATCHLIST_MAX})`}</h3>
          <button type="button" className="btn primary" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? t('wl.close') : `＋ ${t('wl.toggle')}`}
          </button>
        </div>
        {open && (
          <div className="watch-panel">
            <input
              className="input"
              type="search"
              maxLength={40}
              value={query}
              placeholder={t('wl.search')}
              aria-label={t('wl.search')}
              onChange={(e) => setQuery(e.target.value)}
            />
            {results.length === 0 ? (
              <p className="small muted">{t('wl.noResult')}</p>
            ) : (
              <ul className="watch-results">
                {results.map((w) => {
                  const added = ids.includes(w.id)
                  return (
                    <li key={w.id}>
                      <span className="badge plain">{CLASS_TEXT[w.cls]}</span>
                      <span className="small">{w.name}</span>
                      <span className="tiny faint num">{w.ticker}</span>
                      <button
                        type="button"
                        className="btn"
                        disabled={added || full}
                        onClick={() => save([...ids, w.id])}
                      >
                        {added ? t('wl.added') : full ? t('wl.limit') : t('wl.add')}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
        {items.length === 0 && !open && <p className="small muted">{t('wl.empty')}</p>}
        <p className="note">{t('wl.method')}</p>
      </div>
      {items.length > 0 && (
        <div className="grid grid-3">
          {items.map((w) => (
            <div key={w.id} className="watch-card">
              <AssetCard a={buildWatchAsset(w)} view={view} badge={t('wl.estimated')} />
              <button type="button" className="btn small watch-remove" onClick={() => save(ids.filter((x) => x !== w.id))}>
                {`✕ ${t('wl.remove')}`}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

type ClassFilter = 'all' | AssetClass
type View = 'expected' | ScenarioId

const SENS_TEXT: Record<Move, string> = { up: '같은 방향', down: '반대 방향', flat: '영향 작음' }

function moveClass(v: number): string {
  return v > 0 ? 'move-up-good' : v < 0 ? 'move-down-bad' : 'muted'
}

function signed(v: number): string {
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
}

function AssetCard({ a, view, badge }: { a: MarketAsset; view: View; badge?: string }) {
  const { scenarios } = useData()
  const probs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const value = view === 'expected' ? weightedMidpoint(a.scenarios, probs) : midpoint(a.scenarios[view])
  const label = view === 'expected' ? '확률 가중 중앙값' : `${scenarios.find((s) => s.id === view)?.ko} 시 범위 ${formatRange(a.scenarios[view])}`
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <span className="tiny faint">{CLASS_TEXT[a.cls]}</span>
          {badge && <span className="badge watch" style={{ marginLeft: 6 }}>{badge}</span>}
          <h3>{a.name}</h3>
        </div>
        <span className="small num muted">{a.current}</span>
      </div>
      <div className="row">
        <span className={`big num ${moveClass(value)}`}>{signed(value)}</span>
        <span className="small muted">{label}</span>
      </div>
      <p className="tiny faint">{`상승 시나리오 확률 합 ${upProbability(a.scenarios, probs)}% · 3개월 기준`}</p>
      <div className="mini-scn">
        {scenarios.map((s) => (
          <span key={s.id} className="small">
            <span className="faint">{s.ko}</span> <span className="num">{formatRange(a.scenarios[s.id])}</span>
          </span>
        ))}
      </div>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        {`금리 ${SENS_TEXT[a.sensitivity.rate]} · 달러 ${SENS_TEXT[a.sensitivity.usd]} · 위험선호 ${SENS_TEXT[a.sensitivity.risk]}`}
      </p>
      <details className="asset-detail">
        <summary className="small">전파 경로·과거 사례·위험 보기</summary>
        <p className="small">
          <strong>전파 경로: </strong>
          {a.channel}
        </p>
        <p className="small">
          <strong>주요 변수: </strong>
          {a.drivers.join(' · ')}
        </p>
        <p className="small">
          <strong>과거 비슷한 국면: </strong>
          {a.history}
        </p>
        <p className="small">
          <strong>주의할 위험: </strong>
          {a.risk}
        </p>
        <p className="note">{`확인할 지표: ${a.watch.join(' · ')}`}</p>
      </details>
    </div>
  )
}

export function Markets() {
  const [cls, setCls] = useState<ClassFilter>('all')
  const [view, setView] = useState<View>('expected')
  const { marketAssets, sectorImpacts, linkages, scenarios, isBase, labels } = useData()
  const assets = marketAssets.filter((a) => cls === 'all' || a.cls === cls)

  return (
    <>
      <SectionTitle
        title="자산시장 영향"
        desc="기준금리 시나리오에 따라 주식·코인·원자재가 어떻게 움직일 수 있는지, 어떤 경로로 영향을 받는지 정리했습니다."
      />

      <div className="card section-gap">
        <div className="row between">
          <Segmented
            label="자산군"
            value={cls}
            onChange={setCls}
            options={[
              { value: 'all', label: '전체' },
              { value: 'equity', label: '주식' },
              { value: 'crypto', label: '코인' },
              { value: 'commodity', label: '원자재' },
            ]}
          />
          <Segmented
            label="시나리오"
            value={view}
            onChange={setView}
            options={[
              { value: 'expected' as View, label: '확률 가중' },
              ...scenarios.map((s) => ({ value: s.id as View, label: `${s.ko} ${s.prob}%` })),
            ]}
          />
        </div>
        <p className="note">
          {`범위는 그 시나리오가 실현될 때 3개월 동안의 대략적인 변동 폭(예시)이며 목표 가격이 아닙니다. 확률은 시나리오·전망 탭의 ${isBase ? '한국은행' : labels.cb} 3M 시나리오 확률입니다.`}
        </p>
      </div>

      <Watchlist view={view} />

      <div className="grid grid-3 section-gap">
        {assets.map((a) => (
          <AssetCard key={a.id} a={a} view={view} />
        ))}
      </div>

      {(cls === 'all' || cls === 'equity') && (
        <>
          <SectionTitle title="업종별 영향" desc="같은 주식시장 안에서도 금리 경로에 따라 유리한 업종이 다릅니다." />
          <div className="card table-wrap section-gap">
            <table className="wrap-cells">
              <thead>
                <tr>
                  <th>시장</th>
                  <th>업종</th>
                  {scenarios.map((s) => (
                    <th key={s.id} className="center">
                      {s.ko}
                    </th>
                  ))}
                  <th>이유</th>
                </tr>
              </thead>
              <tbody>
                {sectorImpacts.map((s) => (
                  <tr key={`${s.region}-${s.sector}`}>
                    <td>
                      <span className="badge plain">{s.region}</span>
                    </td>
                    <td>{s.sector}</td>
                    {scenarios.map((sc) => (
                      <td key={sc.id} className="center">
                        <MoveMark move={s.impacts[sc.id]} />
                      </td>
                    ))}
                    <td className="small muted">{s.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <SectionTitle title="자산 간 연결 고리" desc="한 자산의 움직임이 다른 자산에 어떻게 이어지는지입니다." />
      <div className="grid grid-2">
        {linkages.map((l) => (
          <div key={l.pair} className="card">
            <div className="card-head">
              <h3>{l.pair}</h3>
              <span className="badge plain">{l.relation}</span>
            </div>
            <p className="small muted">{l.meaning}</p>
          </div>
        ))}
      </div>
      <p className="note">
        자산 가격의 일반적인 반응을 설명하는 정보이며 특정 종목·코인·상품의 매수·매도 권유가 아닙니다. 코인과 원자재는 변동성이 매우 크고 원금 손실 위험이 있습니다.
      </p>
    </>
  )
}
