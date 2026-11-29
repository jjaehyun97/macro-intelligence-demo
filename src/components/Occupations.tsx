import { useState } from 'react'
import { impactLabelText, pick } from '../data/i18n'
import type { ScenarioId } from '../data/mock'
import type { Occupation } from '../data/policy'
import { useLive } from '../lib/liveData'
import { expectedImpact, impactLabel, type ImpactLabel } from '../lib/policy'
import { RealOccupations } from './RealOccupations'
import { useReal } from './RealTabs'
import { useData, useSettings } from './Settings'
import { SectionTitle, Segmented } from './ui'

type View = 'expected' | ScenarioId

/**
 * 예시 문구에 박혀 있는 시나리오 확률 "(8%)", "(12개월 46%)", "(%8)" 를 지운다.
 * 실데이터에서는 확률이 매일 바뀌므로 문구 속 옛 수치가 화면의 실제 확률과 어긋난다.
 */
export function dropStalePct(text: string): string {
  return text.replace(/\s?\((?:[^()]{0,12}\s)?(?:\d{1,3}%|%\d{1,3})\)/g, '')
}

const LABEL_CLASS: Record<ImpactLabel, string> = { favorable: 'ok', neutral: 'plain', unfavorable: 'warning' }

function futureScore(o: Occupation, view: View, scenarioProbs: Record<ScenarioId, number>): number {
  return view === 'expected' ? expectedImpact(o.scenarios, scenarioProbs) : o.scenarios[view]
}

function formatScore(score: number): string {
  return `${score > 0 ? '+' : ''}${score.toFixed(1)}`
}

function ImpactBadge({ score }: { score: number }) {
  const { lang } = useSettings()
  const label = impactLabel(score)
  return <span className={`badge ${LABEL_CLASS[label]}`}>{`${impactLabelText(label, lang)} ${formatScore(score)}`}</span>
}

/** −2 ~ +2 점수를 가운데 0 기준 막대로 그린다. */
function ScoreBar({ score }: { score: number }) {
  const half = Math.min(1, Math.abs(score) / 2) * 50
  const style = score >= 0 ? { left: '50%', width: `${half}%` } : { left: `${50 - half}%`, width: `${half}%` }
  return (
    <span className="score-bar" aria-hidden="true">
      <span className={score >= 0 ? 'pos' : 'neg'} style={style} />
    </span>
  )
}

/**
 * real 묶음에 산업·직업 통계(sectors)가 있으면 통계 기반 화면을, 없으면 예시 화면을 그린다.
 * sectors 는 lib/liveReal.ts 의 parseReal 이 lib/liveSectors.ts 의 parseSectors 로 채운다.
 */
export function Occupations() {
  const live = useLive()
  const sectors = useReal()?.sectors ?? null
  if (!live || !sectors) return <OccupationsSample />
  return <RealOccupations sectors={sectors} probs={live.target.horizons['1M']} meetingDate={live.meetingDate} />
}

function OccupationsSample() {
  const [view, setView] = useState<View>('expected')
  const liveOn = useLive() !== null && useSettings().country === 'KR'
  const clean = (t: string) => (liveOn ? dropStalePct(t) : t)
  const { getTarget, scenarios, occupations, isBase, labels } = useData()
  const { lang } = useSettings()
  
  const scenarioProbs = Object.fromEntries(scenarios.map((s) => [s.id, s.prob])) as Record<ScenarioId, number>
  const bok = getTarget('BOK')
  const viewOptions = [
    {
      value: 'expected' as View,
      label: pick(lang, {
        ko: '확률 가중 기대',
        en: 'Prob-Weighted Expected',
        ja: '確率加重期待',
        zh: '概率加权预期',
        tr: 'Olasılık Ağırlıklı Beklenti',
        id: 'Ekspektasi Tertimbang Probabilitas',
        vi: 'Kỳ vọng theo trọng số xác suất',
      }),
    },
    ...scenarios.map((s) => ({ value: s.id as View, label: `${s.ko} ${s.prob}%` })),
  ]
  const selected = view === 'expected' ? null : scenarios.find((s) => s.id === view)
  const rows = occupations
    .map((o) => ({ o, future: futureScore(o, view, scenarioProbs) }))
    .sort((a, b) => b.future - a.future)
  const winners = rows.filter((r) => impactLabel(r.future) === 'favorable')
  const losers = rows.filter((r) => impactLabel(r.future) === 'unfavorable')
  const noneText = pick(lang, { ko: '없음', en: 'None', ja: 'なし', zh: '无', tr: 'Yok', id: 'Tidak ada', vi: 'Không có' })

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '직업군별 금리 영향', en: 'Rate Impact by Occupation', ja: '職業別の金利影響', zh: '各职业群体的利率影响', tr: 'Meslek Gruplarına Göre Faiz Etkisi', id: 'Dampak Suku Bunga per Kelompok Pekerjaan', vi: 'Tác động lãi suất theo nhóm nghề nghiệp' })}
        desc={pick(lang, {
          ko: `현재 ${isBase ? '기준금리' : `${labels.countryKo} ${labels.rateName}`} ${bok.current}에서 유리·불리한 직업군과, 앞으로 12개월 금리 경로에 따라 달라지는 영향, 직업군별 대응 방법입니다.${isBase ? '' : ' 현재 점수는 실질금리(정책금리 − 물가) 수준으로 조정한 예시입니다.'}`,
          en: `Which occupations face tailwinds or headwinds at the current ${isBase ? 'Base Rate' : `${labels.countryKo} ${labels.rateName}`} (${bok.current}), how impacts shift over the 12-month rate path, and practical responses.${isBase ? '' : ' Current scores are adjusted for the real policy rate (policy rate minus inflation).'}`,
          ja: `現在の${isBase ? '基準金利' : `${labels.countryKo} ${labels.rateName}`}（${bok.current}）で有利・不利な職業群と、今後12か月の金利経路による影響変化、職業別の対応策です。${isBase ? '' : '現在のスコアは実質金利（政策金利 − 物価）水準で調整した例示です。'}`,
          zh: `展示在当前${isBase ? '基准利率' : `${labels.countryKo}${labels.rateName}`}（${bok.current}）下有利与不利的职业群体、未来12个月随利率路径变化的影响及应对策略。${isBase ? '' : '当前评分为按实际利率（政策利率 − 通胀）水平调整的示例。'}`,
          tr: `Mevcut ${isBase ? 'politika faizi' : `${labels.countryKo} ${labels.rateName}`} (${bok.current}) düzeyinde avantajlı ve dezavantajlı meslek grupları, 12 aylık faiz patikasına göre değişen etkiler ve meslek bazında öneriler.${isBase ? '' : ' Mevcut puanlar reel faiz (politika faizi − enflasyon) düzeyine göre uyarlanmıştır.'}`,
          id: `Kelompok pekerjaan yang diuntungkan dan dirugikan pada ${isBase ? 'suku bunga acuan' : `${labels.countryKo} ${labels.rateName}`} saat ini (${bok.current}), perubahan dampaknya menurut jalur suku bunga 12 bulan ke depan, serta cara menyikapinya per kelompok pekerjaan.${isBase ? '' : ' Skor saat ini adalah contoh yang disesuaikan dengan tingkat suku bunga riil (suku bunga kebijakan − inflasi).'}`,
          vi: `Các nhóm nghề nghiệp được lợi và bất lợi ở mức ${isBase ? 'lãi suất điều hành' : `${labels.countryKo} ${labels.rateName}`} hiện tại (${bok.current}), tác động thay đổi theo lộ trình lãi suất 12 tháng tới và cách ứng phó cho từng nhóm.${isBase ? '' : ' Điểm hiện tại là ví dụ đã điều chỉnh theo mức lãi suất thực (lãi suất chính sách − lạm phát).'}`,
        })}
      />

      <div className="card">
        <div className="card-head">
          <h3>{pick(lang, { ko: '미래 금리 경로 선택', en: 'Select Future Rate Path', ja: '将来の金利経路を選択', zh: '选择未来利率路径', tr: 'Gelecek Faiz Patikasını Seçin', id: 'Pilih Jalur Suku Bunga ke Depan', vi: 'Chọn lộ trình lãi suất tương lai' })}</h3>
          <Segmented
            label={pick(lang, { ko: '시나리오 선택', en: 'Select Scenario', ja: 'シナリオ選択', zh: '选择情景', tr: 'Senaryo Seçimi', id: 'Pilih Skenario', vi: 'Chọn kịch bản' })}
            value={view}
            onChange={setView}
            options={viewOptions}
          />
        </div>
        <p className="small muted">
          {selected
            ? pick(lang, {
                ko: `${selected.ko}: ${selected.summary} (12개월 후 ${selected.ratePath[12].toFixed(2)}%)`,
                en: `${selected.ko}: ${selected.summary} (${selected.ratePath[12].toFixed(2)}% in 12M)`,
                ja: `${selected.ko}: ${selected.summary}（12か月後 ${selected.ratePath[12].toFixed(2)}%）`,
                zh: `${selected.ko}：${selected.summary}（12个月后 ${selected.ratePath[12].toFixed(2)}%）`,
                tr: `${selected.ko}: ${selected.summary} (12 ay sonra %${selected.ratePath[12].toFixed(2)})`,
                id: `${selected.ko}: ${selected.summary} (${selected.ratePath[12].toFixed(2)}% setelah 12 bulan)`,
                vi: `${selected.ko}: ${selected.summary} (sau 12 tháng: ${selected.ratePath[12].toFixed(2)}%)`,
              })
            : pick(lang, {
                ko: `4개 시나리오 점수를 각 시나리오 확률(동결 ${scenarioProbs.BASE}% · 인상 ${scenarioProbs.HAWKISH}% · 인하 ${scenarioProbs.DOVISH}% · 위기 ${scenarioProbs.CRISIS}%)로 가중 평균했습니다.`,
                en: `Weighted average across the 4 scenarios by probability (Hold ${scenarioProbs.BASE}% · Hike ${scenarioProbs.HAWKISH}% · Cut ${scenarioProbs.DOVISH}% · Crisis ${scenarioProbs.CRISIS}%).`,
                ja: `4つのシナリオスコアを各シナリオ確率（据置 ${scenarioProbs.BASE}%・利上げ ${scenarioProbs.HAWKISH}%・利下げ ${scenarioProbs.DOVISH}%・危機 ${scenarioProbs.CRISIS}%）で加重平均しました。`,
                zh: `将4个情景评分按各情景概率（维持 ${scenarioProbs.BASE}% · 加息 ${scenarioProbs.HAWKISH}% · 降息 ${scenarioProbs.DOVISH}% · 危机 ${scenarioProbs.CRISIS}%）加权平均。`,
                tr: `4 senaryo puanı senaryo olasılıklarıyla (Sabit %${scenarioProbs.BASE} · Artış %${scenarioProbs.HAWKISH} · İndirim %${scenarioProbs.DOVISH} · Kriz %${scenarioProbs.CRISIS}) ağırlıklandırılmıştır.`,
                id: `Skor keempat skenario dirata-ratakan dengan bobot probabilitas tiap skenario (Tahan ${scenarioProbs.BASE}% · Naik ${scenarioProbs.HAWKISH}% · Turun ${scenarioProbs.DOVISH}% · Krisis ${scenarioProbs.CRISIS}%).`,
                vi: `Điểm của 4 kịch bản được tính bình quân gia quyền theo xác suất từng kịch bản (Giữ nguyên ${scenarioProbs.BASE}% · Tăng ${scenarioProbs.HAWKISH}% · Giảm ${scenarioProbs.DOVISH}% · Khủng hoảng ${scenarioProbs.CRISIS}%).`,
              })}
        </p>
        <div className="grid grid-2 section-gap">
          <div>
            <p className="small muted">
              {pick(lang, { ko: '유리해지는 직업군', en: 'Occupations Positioned Favorably', ja: '有利になる職業群', zh: '处境有利的职业群', tr: 'Avantajlı Konumdaki Meslekler', id: 'Kelompok Pekerjaan yang Diuntungkan', vi: 'Nhóm nghề nghiệp được hưởng lợi' })}
            </p>
            <div className="row" style={{ marginTop: 6 }}>
              {winners.length ? winners.map((r) => <span key={r.o.id} className="badge ok">{r.o.name}</span>) : <span className="faint small">{noneText}</span>}
            </div>
          </div>
          <div>
            <p className="small muted">
              {pick(lang, { ko: '불리해지는 직업군', en: 'Occupations Facing Headwinds', ja: '不利になる職業群', zh: '处境不利的职业群', tr: 'Dezavantajlı Konumdaki Meslekler', id: 'Kelompok Pekerjaan yang Dirugikan', vi: 'Nhóm nghề nghiệp chịu bất lợi' })}
            </p>
            <div className="row" style={{ marginTop: 6 }}>
              {losers.length ? losers.map((r) => <span key={r.o.id} className="badge warning">{r.o.name}</span>) : <span className="faint small">{noneText}</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="card table-wrap section-gap">
        <table>
          <thead>
            <tr>
              <th>{pick(lang, { ko: '직업군', en: 'Occupation Group', ja: '職業群', zh: '职业群体', tr: 'Meslek Grubu', id: 'Kelompok Pekerjaan', vi: 'Nhóm nghề nghiệp' })}</th>
              <th>{pick(lang, { ko: `현재 (${bok.current})`, en: `Current (${bok.current})`, ja: `現在 (${bok.current})`, zh: `当前 (${bok.current})`, tr: `Mevcut (${bok.current})`, id: `Saat ini (${bok.current})`, vi: `Hiện tại (${bok.current})` })}</th>
              <th>{pick(lang, { ko: '12개월 후', en: 'In 12 Months', ja: '12か月後', zh: '12个月后', tr: '12 Ay Sonra', id: 'Setelah 12 Bulan', vi: 'Sau 12 tháng' })}</th>
              <th>{pick(lang, { ko: '변화', en: 'Change', ja: '変化', zh: '变化', tr: 'Değişim', id: 'Perubahan', vi: 'Thay đổi' })}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ o, future }) => {
              const diff = future - o.now
              return (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td>
                    <div className="row">
                      <ScoreBar score={o.now} />
                      <ImpactBadge score={o.now} />
                    </div>
                  </td>
                  <td>
                    <div className="row">
                      <ScoreBar score={future} />
                      <ImpactBadge score={future} />
                    </div>
                  </td>
                  <td className={diff > 0.05 ? 'move-up-good' : diff < -0.05 ? 'move-down-bad' : 'muted'}>
                    {diff > 0.05
                      ? `▲ ${pick(lang, { ko: '개선', en: 'Improves', ja: '改善', zh: '改善', tr: 'İyileşir', id: 'Membaik', vi: 'Cải thiện' })} ${formatScore(diff)}`
                      : diff < -0.05
                        ? `▼ ${pick(lang, { ko: '악화', en: 'Worsens', ja: '悪化', zh: '恶化', tr: 'Kötüleşir', id: 'Memburuk', vi: 'Xấu đi' })} ${formatScore(diff)}`
                        : `− ${pick(lang, { ko: '비슷', en: 'Similar', ja: '同程度', zh: '相近', tr: 'Benzer', id: 'Serupa', vi: 'Tương đương' })}`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="note">
          {pick(lang, {
            ko: '점수는 −2(매우 불리) ~ +2(매우 유리)입니다. ±0.75 이상이면 유리·불리로 표시합니다.',
            en: 'Scores range from −2 (very unfavorable) to +2 (very favorable). Scores beyond ±0.75 are classified as Favorable or Unfavorable.',
            ja: 'スコアは −2（非常に不利）〜 +2（非常に有利）です。±0.75以上を有利・不利と表示します。',
            zh: '评分范围为 −2（非常不利）至 +2（非常有利）。超过 ±0.75 标记为有利或不利。',
            tr: 'Puanlar −2 (çok olumsuz) ile +2 (çok olumlu) arasındadır. ±0,75 üzeri Olumlu veya Olumsuz olarak sınıflandırılır.',
            id: 'Skor berkisar dari −2 (sangat merugikan) hingga +2 (sangat menguntungkan). Skor ±0,75 atau lebih ditandai sebagai menguntungkan atau merugikan.',
            vi: 'Điểm nằm trong khoảng từ −2 (rất bất lợi) đến +2 (rất có lợi). Từ ±0,75 trở lên được hiển thị là có lợi hoặc bất lợi.',
          })}
        </p>
      </div>

      <SectionTitle
        title={pick(lang, { ko: '직업군별 대응 방법', en: 'Action Playbook by Occupation', ja: '職業別の対応方法', zh: '各职业群体应对指南', tr: 'Meslek Gruplarına Göre Eylem Rehberi', id: 'Cara Menyikapi per Kelompok Pekerjaan', vi: 'Cách ứng phó theo nhóm nghề nghiệp' })}
        desc={pick(lang, {
          ko: '선택한 금리 경로 기준으로 유리한 순서입니다.',
          en: 'Ordered from most favorable to least favorable under the selected rate path.',
          ja: '選択した金利経路基準で有利な順です。',
          zh: '按所选利率路径下从最有利到最不利排列。',
          tr: 'Seçilen faiz patikasına göre en avantajlıdan başlayarak sıralanmıştır.',
          id: 'Diurutkan dari yang paling diuntungkan berdasarkan jalur suku bunga yang dipilih.',
          vi: 'Sắp xếp theo thứ tự có lợi nhất dựa trên lộ trình lãi suất đã chọn.',
        })}
      />
      <div className="grid grid-2">
        {rows.map(({ o, future }) => (
          <div key={o.id} className="card">
            <div className="card-head">
              <div>
                <h3>{o.name}</h3>
                <p className="tiny faint">{o.examples}</p>
              </div>
              <div className="row">
                <span className="tiny muted">{pick(lang, { ko: '현재', en: 'Now', ja: '現在', zh: '当前', tr: 'Şimdi', id: 'Saat ini', vi: 'Hiện tại' })}</span>
                <ImpactBadge score={o.now} />
                <span className="tiny muted">{pick(lang, { ko: '→ 12개월', en: '→ 12M', ja: '→ 12か月', zh: '→ 12个月', tr: '→ 12A', id: '→ 12 bulan', vi: '→ 12 tháng' })}</span>
                <ImpactBadge score={future} />
              </div>
            </div>
            <p className="small">
              <strong>{pick(lang, { ko: '지금: ', en: 'Current situation: ', ja: '現在: ', zh: '当前：', tr: 'Şu an: ', id: 'Saat ini: ', vi: 'Hiện nay: ' })}</strong>
              {clean(o.whyNow)}
            </p>
            <p className="small" style={{ marginTop: 6 }}>
              <strong>{pick(lang, { ko: '앞으로: ', en: '12M outlook: ', ja: '今後: ', zh: '未来：', tr: 'İleriye dönük: ', id: 'Ke depan: ', vi: 'Sắp tới: ' })}</strong>
              {clean(o.whyFuture)}
            </p>
            <ul className="evidence">
              {o.advice.map((a) => (
                <li key={a}>{clean(a)}</li>
              ))}
            </ul>
            <p className="note">
              {pick(lang, {
                ko: `확인할 지표: ${o.watch}`,
                en: `Indicators to watch: ${o.watch}`,
                ja: `確認すべき指標: ${o.watch}`,
                zh: `需关注指标：${o.watch}`,
                tr: `İzlenecek göstergeler: ${o.watch}`,
                id: `Indikator yang perlu dipantau: ${o.watch}`,
                vi: `Chỉ số cần theo dõi: ${o.watch}`,
              })}
            </p>
          </div>
        ))}
      </div>
      <p className="note">
        {pick(lang, {
          ko: '직업군 단위의 일반적인 경향이며 개인 상황(대출 규모, 고정·변동 금리, 소속 회사)에 따라 다릅니다. 특정 금융상품 가입이나 매매 권유가 아닙니다.',
          en: 'These reflect broad occupational tendencies; individual outcomes depend on personal debt levels, fixed vs. variable rate mix, and employer specifics. Not financial or career advice.',
          ja: '職業群単位の一般的な傾向であり、個人の状況（借入規模、固定・変動金利、所属企業）によって異なります。特定の金融商品の勧誘ではありません。',
          zh: '以上为按职业群体划分的一般趋势，具体影响因个人负债规模、固定/浮动利率结构及所在企业而异，不构成任何金融产品推荐。',
          tr: 'Bunlar meslek grubu düzeyinde genel eğilimlerdir; bireysel sonuçlar borç büyüklüğü, sabit/değişken faiz yapısı ve çalışılan kuruma göre değişir. Finansal tavsiye değildir.',
          id: 'Ini adalah kecenderungan umum pada tingkat kelompok pekerjaan dan dapat berbeda menurut kondisi pribadi (besaran pinjaman, suku bunga tetap atau mengambang, perusahaan tempat bekerja). Bukan ajakan untuk membeli atau memperdagangkan produk keuangan tertentu.',
          vi: 'Đây là xu hướng chung ở cấp nhóm nghề nghiệp và có thể khác nhau tùy hoàn cảnh cá nhân (quy mô khoản vay, lãi suất cố định hay thả nổi, doanh nghiệp đang làm việc). Không phải khuyến nghị tham gia hay mua bán sản phẩm tài chính cụ thể.',
        })}
      </p>
    </>
  )
}
