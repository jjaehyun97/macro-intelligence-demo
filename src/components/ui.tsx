import { useContext, type ReactNode } from 'react'
import { directionLabel, levelLabel, type Lang } from '../data/i18n'
import type { AlertLevel, Move, SignalLevel } from '../data/mock'
import type { Direction } from '../lib/finance'
import { SettingsContext } from './Settings'

export type TabId =
  | 'dashboard'
  | 'global'
  | 'agents'
  | 'scenarios'
  | 'markets'
  | 'advisory'
  | 'occupations'
  | 'household'
  | 'simulator'
  | 'ask'
  | 'backtest'
  | 'news'
  | 'architecture'

export const DIRECTION_COLOR: Record<Direction, string> = {
  HAWKISH: 'var(--up)',
  NEUTRAL: 'var(--hold)',
  DOVISH: 'var(--down)',
}

export function directionText(direction: Direction, lang: Lang = 'ko'): string {
  return directionLabel(direction, lang)
}

export function DirectionBadge({ direction }: { direction: Direction }) {
  const { lang } = useContext(SettingsContext)
  return <span className={`badge ${direction.toLowerCase()}`}>{directionLabel(direction, lang)}</span>
}

export function LevelBadge({ level, label }: { level: AlertLevel | SignalLevel; label?: string }) {
  const { lang } = useContext(SettingsContext)
  return <span className={`badge ${level}`}>{label ?? levelLabel(level, lang)}</span>
}

const MOVE_SYMBOL: Record<Move, string> = { up: '▲', down: '▼', flat: '−' }

export function MoveMark({ move }: { move: Move }) {
  return <span className={`move-${move}`}>{MOVE_SYMBOL[move]}</span>
}

export function SectionTitle({ title, desc, right }: { title: string; desc?: string; right?: ReactNode }) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
      {right}
    </div>
  )
}

export function Meter({ value, color }: { value: number; color: string }) {
  const width = Math.max(0, Math.min(1, value)) * 100
  return (
    <span className="meter" aria-hidden="true">
      <span style={{ width: `${width}%`, background: color }} />
    </span>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
