/** 외부 차트 라이브러리 없이 SVG·CSS로 그리는 차트 모음. */
import { useContext } from 'react'
import { pick } from '../data/i18n'
import { HORIZONS, type Horizon, type OutcomeLabels, type OutcomePct } from '../data/mock'
import { SettingsContext } from './Settings'

type OutcomeKey = keyof OutcomePct

export const OUTCOME_COLORS: Record<OutcomeKey, string> = {
  up: 'var(--up)',
  hold: 'var(--hold)',
  down: 'var(--down)',
}

/** 왼쪽(완화) → 오른쪽(긴축) 순서 */
const LEFT_TO_RIGHT: OutcomeKey[] = ['down', 'hold', 'up']

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)]
}

/** 각도(도) fromDeg → toDeg로 위쪽 반원을 따라 시계 방향으로 그리는 호 */
function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number): string {
  const [x0, y0] = polar(cx, cy, r, fromDeg)
  const [x1, y1] = polar(cx, cy, r, toDeg)
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

/** 확률이 가장 큰 결과. 동률이면 동결(hold)을 우선한다. */
export function dominantKey(probs: OutcomePct): OutcomeKey {
  return LEFT_TO_RIGHT.reduce((best, k) => (probs[k] > probs[best] ? k : best), 'hold' as OutcomeKey)
}

export function ProbabilityGauge({ probs, labels }: { probs: OutcomePct; labels: OutcomeLabels }) {
  const { lang } = useContext(SettingsContext)
  const cx = 100
  const cy = 96
  const r = 78
  const gap = 1.6
  const total = probs.up + probs.hold + probs.down || 1
  let cursor = 180
  const segments = LEFT_TO_RIGHT.map((key) => {
    const span = (probs[key] / total) * 180
    const from = cursor
    const to = cursor - span
    cursor = to
    const pad = span > gap * 2 ? gap / 2 : 0
    return { key, d: span > 0 ? arcPath(cx, cy, r, from - pad, to + pad) : null }
  })
  const top = dominantKey(probs)
  const aria = LEFT_TO_RIGHT.map((k) => `${labels[k]} ${probs[k]}%`).join(', ')
  const domWord = pick(lang, {
    ko: '우세',
    en: 'lead',
    ja: '優勢',
    zh: '占优',
    tr: 'baskın',
    id: 'unggul',
    vi: 'chiếm ưu thế',
  })

  return (
    <svg viewBox="0 0 200 118" className="gauge" role="img" aria-label={aria}>
      <path d={arcPath(cx, cy, r, 180, 0)} stroke="var(--line)" strokeWidth={16} fill="none" />
      {segments.map((s) =>
        s.d ? <path key={s.key} d={s.d} stroke={OUTCOME_COLORS[s.key]} strokeWidth={16} fill="none" /> : null,
      )}
      <text x={cx} y={80} textAnchor="middle" className="gauge-value">
        {probs[top]}%
      </text>
      <text x={cx} y={97} textAnchor="middle" className="gauge-label">
        {`${labels[top]} ${domWord}`}
      </text>
      <text x={16} y={114} className="svg-label">
        {labels.down}
      </text>
      <text x={184} y={114} textAnchor="end" className="svg-label">
        {labels.up}
      </text>
    </svg>
  )
}

/** 압력 지수(−1 완화 ~ +1 긴축) 바늘 게이지 */
export function PressureGauge({ value }: { value: number }) {
  const { lang } = useContext(SettingsContext)
  const cx = 100
  const cy = 96
  const r = 78
  const clamped = Math.max(-1, Math.min(1, value))
  const [nx, ny] = polar(cx, cy, r - 18, 90 - clamped * 90)
  const ariaPrefix = pick(lang, {
    ko: '정책 압력 지수',
    en: 'Policy pressure index',
    ja: '政策圧力指数',
    zh: '政策压力指数',
    tr: 'Politika baskı endeksi',
    id: 'Indeks tekanan kebijakan',
    vi: 'Chỉ số áp lực chính sách',
  })
  const easingText = pick(lang, { ko: '완화', en: 'Easing', ja: '緩和', zh: '宽松', tr: 'Gevşeme', id: 'Pelonggaran', vi: 'Nới lỏng' })
  const tighteningText = pick(lang, { ko: '긴축', en: 'Tightening', ja: '引締め', zh: '紧缩', tr: 'Sıkılaşma', id: 'Pengetatan', vi: 'Thắt chặt' })
  return (
    <svg viewBox="0 0 200 118" className="gauge" role="img" aria-label={`${ariaPrefix} ${clamped.toFixed(2)}`}>
      <defs>
        <linearGradient id="pressure-grad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f87171" />
        </linearGradient>
      </defs>
      <path d={arcPath(cx, cy, r, 180, 0)} stroke="url(#pressure-grad)" strokeWidth={12} fill="none" strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={nx.toFixed(2)} y2={ny.toFixed(2)} stroke="var(--text)" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill="var(--text)" />
      <text x={16} y={114} className="svg-label">
        {easingText}
      </text>
      <text x={184} y={114} textAnchor="end" className="svg-label">
        {tighteningText}
      </text>
    </svg>
  )
}

export function StackedBar({
  probs,
  labels,
  showLegend = true,
}: {
  probs: OutcomePct
  labels: OutcomeLabels
  showLegend?: boolean
}) {
  const total = probs.up + probs.hold + probs.down || 1
  return (
    <div>
      <div className="stack" role="img" aria-label={LEFT_TO_RIGHT.map((k) => `${labels[k]} ${probs[k]}%`).join(', ')}>
        {LEFT_TO_RIGHT.map((k) => {
          const width = (probs[k] / total) * 100
          return (
            <span key={k} style={{ width: `${width}%`, background: OUTCOME_COLORS[k] }}>
              {width >= 12 ? `${probs[k]}%` : ''}
            </span>
          )
        })}
      </div>
      {showLegend && <OutcomeLegend probs={probs} labels={labels} />}
    </div>
  )
}

export function OutcomeLegend({ probs, labels }: { probs?: OutcomePct; labels: OutcomeLabels }) {
  return (
    <div className="legend">
      {LEFT_TO_RIGHT.map((k) => (
        <span key={k}>
          <i style={{ background: OUTCOME_COLORS[k] }} />
          {labels[k]}
          {probs ? ` ${probs[k]}%` : ''}
        </span>
      ))}
    </div>
  )
}

export function HorizonColumns({ horizons, active }: { horizons: Record<Horizon, OutcomePct>; active?: Horizon }) {
  return (
    <div className="hcols">
      {HORIZONS.map((h) => {
        const p = horizons[h]
        return (
          <div key={h} className={`hcol${h === active ? ' active' : ''}`}>
            <div className="hcol-bar">
              {(['up', 'hold', 'down'] as const).map((k) => (
                <span key={k} style={{ height: `${p[k]}%`, background: OUTCOME_COLORS[k] }}>
                  {p[k] >= 9 ? `${p[k]}%` : ''}
                </span>
              ))}
            </div>
            <span className="small">{h}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Sparkline({
  values,
  color = 'var(--brand)',
  width = 96,
  height = 28,
}: {
  values: number[]
  color?: string
  width?: number
  height?: number
}) {
  if (values.length < 2) return null
  const pad = 3
  const min = Math.min(...values)
  const max = Math.max(...values)
  const stepX = (width - pad * 2) / (values.length - 1)
  const toY = (v: number) =>
    max === min ? height / 2 : height - pad - ((v - min) / (max - min)) * (height - pad * 2)
  const points = values.map((v, i) => [pad + i * stepX, toY(v)] as const)
  const [lx, ly] = points[points.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark" aria-hidden="true">
      <polyline
        points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lx} cy={ly} r={2.4} fill={color} />
    </svg>
  )
}

export interface PathSeries {
  id: string
  label: string
  color: string
  values: number[]
  weight: number
}

/** 시나리오별 금리 경로(계단형) */
export function RatePathChart({ series }: { series: PathSeries[] }) {
  const { lang } = useContext(SettingsContext)
  const W = 560
  const H = 230
  const L = 48
  const R = 14
  const T = 14
  const B = 30
  const all = series.flatMap((s) => s.values)
  const lo = Math.floor((Math.min(...all) - 0.25) * 4) / 4
  const hi = Math.ceil((Math.max(...all) + 0.25) * 4) / 4
  const n = Math.max(...series.map((s) => s.values.length)) - 1
  const x = (i: number) => L + (i / n) * (W - L - R)
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B)
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += 0.25) ticks.push(Number(v.toFixed(2)))
  const stepPath = (vals: number[]) =>
    vals.reduce((d, v, i) => (i === 0 ? `M ${x(0)} ${y(v)}` : `${d} H ${x(i)} V ${y(v)}`), '')
  const ordered = [...series].sort((a, b) => a.weight - b.weight)
  const aria = pick(lang, {
    ko: '시나리오별 기준금리 경로',
    en: 'Policy rate path by scenario',
    ja: 'シナリオ別政策金利パス',
    zh: '各情景政策利率路径',
    tr: 'Senaryolara göre politika faizi patikası',
    id: 'Jalur suku bunga acuan per skenario',
    vi: 'Lộ trình lãi suất điều hành theo kịch bản',
  })
  const nowText = pick(lang, { ko: '현재', en: 'Now', ja: '現在', zh: '当前', tr: 'Şimdi', id: 'Saat ini', vi: 'Hiện tại' })

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={aria}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray="3 4" />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" className="svg-label">
            {t.toFixed(2)}%
          </text>
        </g>
      ))}
      {[0, 3, 6, 9, 12].filter((m) => m <= n).map((m) => (
        <text key={m} x={x(m)} y={H - 8} textAnchor="middle" className="svg-label">
          {m === 0 ? nowText : `${m}M`}
        </text>
      ))}
      {ordered.map((s) => (
        <path
          key={s.id}
          d={stepPath(s.values)}
          fill="none"
          stroke={s.color}
          strokeWidth={1.5 + s.weight * 3.5}
          strokeLinejoin="round"
          opacity={0.95}
        />
      ))}
    </svg>
  )
}

/** 확률 보정 도표: 대각선에 가까울수록 "말한 확률 = 실제 빈도" */
export function CalibrationChart({ points }: { points: { bin: number; observed: number; count: number }[] }) {
  const { lang } = useContext(SettingsContext)
  const S = 240
  const P = 34
  const span = S - P - 12
  const sx = (v: number) => P + v * span
  const sy = (v: number) => S - P - v * span
  const grid = [0, 0.25, 0.5, 0.75, 1]
  const aria = pick(lang, {
    ko: '확률 보정 도표',
    en: 'Probability calibration chart',
    ja: '確率キャリブレーション図',
    zh: '概率校准图',
    tr: 'Olasılık kalibrasyon grafiği',
    id: 'Diagram kalibrasi probabilitas',
    vi: 'Biểu đồ hiệu chỉnh xác suất',
  })
  const xLabel = pick(lang, {
    ko: '예측 확률 (%)',
    en: 'Predicted probability (%)',
    ja: '予測確率 (%)',
    zh: '预测概率 (%)',
    tr: 'Tahmin edilen olasılık (%)',
    id: 'Probabilitas prakiraan (%)',
    vi: 'Xác suất dự báo (%)',
  })
  const yLabel = pick(lang, {
    ko: '실제 빈도 (%)',
    en: 'Observed frequency (%)',
    ja: '実際の頻度 (%)',
    zh: '实际频率 (%)',
    tr: 'Gözlenen sıklık (%)',
    id: 'Frekuensi aktual (%)',
    vi: 'Tần suất thực tế (%)',
  })
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="calib" role="img" aria-label={aria}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={sx(0)} x2={sx(1)} y1={sy(g)} y2={sy(g)} stroke="var(--line)" />
          <line x1={sx(g)} x2={sx(g)} y1={sy(0)} y2={sy(1)} stroke="var(--line)" />
          <text x={sx(g)} y={S - P + 14} textAnchor="middle" className="svg-label">
            {Math.round(g * 100)}
          </text>
          <text x={P - 6} y={sy(g) + 4} textAnchor="end" className="svg-label">
            {Math.round(g * 100)}
          </text>
        </g>
      ))}
      <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="var(--faint)" strokeDasharray="5 5" />
      <polyline
        points={points.map((p) => `${sx(p.bin).toFixed(1)},${sy(p.observed).toFixed(1)}`).join(' ')}
        fill="none"
        stroke="var(--brand)"
        strokeWidth={2}
      />
      {points.map((p) => (
        <circle key={p.bin} cx={sx(p.bin)} cy={sy(p.observed)} r={3 + Math.sqrt(p.count) / 1.5} fill="var(--brand)" opacity={0.85} />
      ))}
      <text x={S / 2 + 8} y={S - 4} textAnchor="middle" className="svg-label">
        {xLabel}
      </text>
      <text x={10} y={S / 2 - 10} textAnchor="middle" className="svg-label" transform={`rotate(-90 10 ${S / 2 - 10})`}>
        {yLabel}
      </text>
    </svg>
  )
}
