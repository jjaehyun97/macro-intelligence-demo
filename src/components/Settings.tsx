import { createContext, useContext, useMemo } from 'react'
import { centralBankLabel, countries, countryName, getCountry, REFERENCE_CODES, type CountryCode } from '../data/countries'
import { buildDataset, type Dataset } from '../data/dataset'
import { LANGS, translate, type I18nKey, type Lang } from '../data/i18n'
import { countryStress, crossFxChangePct, rateGapPp } from '../lib/country'
import { applyLive, useLive } from '../lib/liveData'
import type { LiveReal } from '../lib/liveReal'
import { stressIndex, stressLevel } from '../lib/policy'
import { LevelBadge } from './ui'

export type Theme = 'light' | 'dark'

export interface Settings {
  lang: Lang
  country: CountryCode
  reference: CountryCode
  theme: Theme
}

export const DEFAULT_SETTINGS: Settings = { lang: 'ko', country: 'KR', reference: 'US', theme: 'dark' }

export const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS)

/** 현재 진단 국가·글로벌 기준·언어에 맞는 화면 데이터. 같은 조합은 캐시를 재사용한다. */
export function useData(): Dataset {
  const { country, reference, lang } = useContext(SettingsContext)
  const live = useLive()
  const base = buildDataset(country, reference, lang)
  // 실데이터가 있으면 한국(KR)의 예측 관련 필드만 덮어쓴다. 없으면 예시 데이터 그대로다.
  return useMemo(() => applyLive(base, live), [base, live])
}

export function useSettings() {
  const settings = useContext(SettingsContext)
  const t = (key: I18nKey) => translate(settings.lang, key)
  const htmlLang = LANGS.find((l) => l.id === settings.lang)?.htmlLang ?? 'ko'
  return { ...settings, t, htmlLang }
}

/**
 * 화면 설정(언어·국가·테마·관심 자산)만 브라우저 localStorage에 저장한다. 개인정보나 입력 금액은 저장하지 않는다.
 * 저장소를 쓸 수 없는 환경(SSR, 사생활 보호 모드)에서는 조용히 기본값을 쓴다.
 */
const PREFIX = 'mi.'

export function readPref(key: string): string | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

export function writePref(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(PREFIX + key, value)
  } catch {
    // 저장 실패는 기능에 영향이 없으므로 무시한다.
  }
}

export function SettingsBar({ onChange }: { onChange: (next: Partial<Settings>) => void }) {
  const { lang, country, reference, theme, t, htmlLang } = useSettings()
  const name = (code: CountryCode) => countryName(code, htmlLang)
  return (
    <div className="settings-bar">
      <label className="setting">
        <span>{t('set.country')}</span>
        <select className="select" value={country} onChange={(e) => onChange({ country: e.target.value as CountryCode })}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>{`${c.flag} ${name(c.code)}`}</option>
          ))}
        </select>
      </label>
      <label className="setting">
        <span>{t('set.reference')}</span>
        <select className="select" value={reference} onChange={(e) => onChange({ reference: e.target.value as CountryCode })}>
          {REFERENCE_CODES.map((code) => (
            <option key={code} value={code}>{`${getCountry(code).flag} ${name(code)}`}</option>
          ))}
        </select>
      </label>
      <label className="setting">
        <span>{t('set.language')}</span>
        <select className="select" value={lang} onChange={(e) => onChange({ lang: e.target.value as Lang })}>
          {LANGS.map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="btn theme-btn"
        aria-label={t('set.theme')}
        onClick={() => onChange({ theme: theme === 'dark' ? 'light' : 'dark' })}
      >
        {theme === 'dark' ? `☀ ${t('set.light')}` : `☾ ${t('set.dark')}`}
      </button>
    </div>
  )
}

function pct(v: number, signed = false): string {
  const s = signed && v > 0 ? '+' : v < 0 ? '−' : ''
  return `${s}${Math.abs(v).toFixed(2).replace(/\.?0+$/, '')}%`
}

/** 진단 국가와 글로벌 기준 국가를 나란히 비교하는 요약 띠. 모든 탭 상단에 표시한다. */
/**
 * 국가 요약 띠에 넣을 실제 값(한국, 실데이터가 있을 때). 값이 없는 칸은 null 로 두어 화면에서 뺀다.
 * 금리차·환율은 기준 국가의 실제 값이 있을 때만 계산한다(예시 값과 섞지 않는다).
 */
export function realStrip(real: LiveReal, reference: CountryCode) {
  const kr = real.world?.countries.find((c) => c.code === 'KR')
  if (!kr?.policyRate) return null
  const ref = real.world?.countries.find((c) => c.code === reference)
  const usdkrw = real.markets?.assets.find((a) => a.id === 'USDKRW')?.change.m1
  const rows = real.stress?.domestic ?? []
  const score = rows.length > 0 ? stressIndex(rows) : null
  return {
    policyRate: kr.policyRate.value,
    cpi: kr.inflation?.value ?? null,
    gdp: kr.growth?.value ?? null,
    unemployment: kr.unemployment?.value ?? null,
    stress: score === null ? null : { score, level: stressLevel(score) },
    gap: ref?.policyRate && reference !== 'KR' ? kr.policyRate.value - ref.policyRate.value : null,
    // 원/달러 환율이 오르면 원화 가치는 내린다. 달러 기준일 때만 보여 준다
    fx: reference === 'US' && usdkrw !== null && usdkrw !== undefined ? (1 / (1 + usdkrw / 100) - 1) * 100 : null,
    asOf: real.world?.asOf ?? '',
    headline: real.diagnosis ? real.diagnosis.regime : null,
  }
}

export function CountryStrip() {
  const live = useLive()
  const { country: selected, reference: refCode } = useSettings()
  const strip = live && selected === 'KR' ? realStrip(live.extras.real, refCode) : null
  return strip ? <RealCountryStrip strip={strip} /> : <SampleCountryStrip />
}

function RealCountryStrip({ strip }: { strip: NonNullable<ReturnType<typeof realStrip>> }) {
  const { country, reference, lang, t, htmlLang } = useSettings()
  const c = getCountry(country)
  const r = getCountry(reference)
  const cell = (label: string, v: number | null) =>
    v === null ? null : <div><span className="tiny faint">{label}</span><strong className="num">{pct(v)}</strong></div>
  return (
    <section className="card country-strip" aria-label={t('cs.title')} data-testid="real-country-strip">
      <div className="card-head">
        <div>
          <span className="tiny faint">{t('cs.title')}</span>
          <h3>{`${c.flag} ${countryName(c.code, htmlLang)} · ${centralBankLabel(c.code, lang)}`}</h3>
        </div>
        <span className="chip">{`${t('cs.vs')}: ${r.flag} ${countryName(r.code, htmlLang)}`}</span>
      </div>
      <p className="small muted">
        {strip.headline ? (lang === 'ko' ? `모형 진단: ${strip.headline} · ` : `Model diagnosis: ${strip.headline} · `) : ''}
        {lang === 'ko' ? `실제 발표값(${strip.asOf} 기준)` : `Published values (as of ${strip.asOf})`}
      </p>
      <div className="strip-grid">
        {cell(t('cs.policyRate'), strip.policyRate)}
        {cell(t('cs.cpi'), strip.cpi)}
        {cell(t('cs.gdp'), strip.gdp)}
        {cell(t('cs.unemployment'), strip.unemployment)}
        {strip.stress && (
          <div>
            <span className="tiny faint">{t('cs.stress')}</span>
            <span className="row">
              <strong className="num">{strip.stress.score}</strong>
              <LevelBadge level={strip.stress.level} label={t(`level.${strip.stress.level}`)} />
            </span>
          </div>
        )}
        {strip.gap !== null && (
          <div><span className="tiny faint">{t('cs.rateGap')}</span><strong className="num">{`${strip.gap > 0 ? '+' : strip.gap < 0 ? '−' : ''}${Math.abs(strip.gap).toFixed(2)}%p`}</strong></div>
        )}
        {strip.fx !== null && (
          <div><span className="tiny faint">{`${c.currency}/${r.currency} · ${t('cs.fx')}`}</span><strong className={`num ${strip.fx < 0 ? 'move-down-bad' : strip.fx > 0 ? 'move-up-good' : ''}`}>{pct(strip.fx, true)}</strong></div>
        )}
      </div>
      {lang !== 'ko' && <p className="note">{t('cs.bodyNote')}</p>}
    </section>
  )
}

function SampleCountryStrip() {
  const { country, reference, lang, t, htmlLang } = useSettings()
  const c = getCountry(country)
  const r = getCountry(reference)
  const stress = countryStress(c.z)
  const gap = rateGapPp(c.policyRate, r.policyRate)
  const fx = crossFxChangePct(c.fxVsUsd1m, r.fxVsUsd1m)
  const same = country === reference

  return (
    <section className="card country-strip" aria-label={t('cs.title')}>
      <div className="card-head">
        <div>
          <span className="tiny faint">{t('cs.title')}</span>
          <h3>{`${c.flag} ${countryName(c.code, htmlLang)} · ${centralBankLabel(c.code, lang)}`}</h3>
        </div>
        <span className="chip">{`${t('cs.vs')}: ${r.flag} ${countryName(r.code, htmlLang)}`}</span>
      </div>
      <p className="small muted">{c.headline[lang] ?? c.headline.en}</p>
      <div className="strip-grid">
        <div><span className="tiny faint">{t('cs.policyRate')}</span><strong className="num">{pct(c.policyRate)}</strong></div>
        <div><span className="tiny faint">{t('cs.cpi')}</span><strong className="num">{pct(c.cpiPct)}</strong></div>
        <div><span className="tiny faint">{t('cs.gdp')}</span><strong className="num">{pct(c.gdpPct)}</strong></div>
        <div><span className="tiny faint">{t('cs.unemployment')}</span><strong className="num">{pct(c.unemploymentPct)}</strong></div>
        <div>
          <span className="tiny faint">{t('cs.stress')}</span>
          <span className="row">
            <strong className="num">{stress.score}</strong>
            <LevelBadge level={stress.level} label={t(`level.${stress.level}`)} />
          </span>
        </div>
        {!same && (
          <>
            <div><span className="tiny faint">{t('cs.rateGap')}</span><strong className="num">{`${gap > 0 ? '+' : gap < 0 ? '−' : ''}${Math.abs(gap).toFixed(2)}%p`}</strong></div>
            <div><span className="tiny faint">{`${c.currency}/${r.currency} · ${t('cs.fx')}`}</span><strong className={`num ${fx < 0 ? 'move-down-bad' : fx > 0 ? 'move-up-good' : ''}`}>{pct(fx, true)}</strong></div>
          </>
        )}
      </div>
      {(country !== 'KR' || lang !== 'ko') && (
        <p className="note">{[country !== 'KR' ? t('cs.detailNote') : '', lang !== 'ko' ? t('cs.bodyNote') : ''].filter(Boolean).join(' ')}</p>
      )}
    </section>
  )
}
