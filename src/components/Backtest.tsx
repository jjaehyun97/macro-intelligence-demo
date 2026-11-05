import { pick } from '../data/i18n'
import { trText } from '../data/localize'
import { backtest, type HistoryRecord, type ModelScore } from '../data/mock'
import { brierScore, type ProbabilisticRecord } from '../lib/finance'
import { formatPct } from '../lib/format'
import { CalibrationChart } from './charts'
import { useData, useSettings } from './Settings'
import { SectionTitle } from './ui'

const ORDER = ['down', 'hold', 'up'] as const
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
  const { lang } = useSettings()
  
  const records = backtest.history.map(toRecord)
  const modelBrier = brierScore(records)
  const naiveBrier = brierScore(records.map((r) => ({ probs: NAIVE_PROBS, outcome: r.outcome })))
  const maxBrier = Math.max(...backtest.models.map((m) => m.brier))
  const ours = backtest.models.find((m) => m.kind === 'ours')

  const outcomeText: Record<(typeof ORDER)[number], string> = {
    up: pick(lang, { ko: '인상', en: 'Hike', ja: '利上げ', zh: '加息', tr: 'Artış' }),
    hold: pick(lang, { ko: '동결', en: 'Hold', ja: '据置', zh: '维持', tr: 'Sabit' }),
    down: pick(lang, { ko: '인하', en: 'Cut', ja: '利下げ', zh: '降息', tr: 'İndirim' }),
  }

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '신뢰도 검증', en: 'Track Record & Calibration', ja: '信頼性検証', zh: '可信度验证', tr: 'Güvenilirlik Doğrulaması' })}
        desc={
          ds.isBase
            ? pick(lang, {
                ko: '모든 예측을 저장하고 실제 결과와 비교해 성적을 공개합니다.',
                en: 'Every forecast is logged with vintage timestamps and evaluated against actual outcomes.',
                ja: 'すべての予測を保存し、実際の結果と比較して成績を公開します。',
                zh: '保存所有预测并与实际结果对比，公开验证成绩。',
                tr: 'Tüm tahminler kaydedilir ve gerçekleşen sonuçlarla karşılaştırılarak performansı açıklanır.',
              })
            : pick(lang, {
                ko: `아래 성적은 한국은행 모델 예시입니다. ${ds.labels.countryKo}·${ds.labels.refKo} 조합의 국가별 백테스트는 데이터 확보 후 따로 계산해 공개합니다(성적 미달 국가는 "베타" 표시).`,
                en: `The metrics below illustrate the Bank of Korea model benchmark. Country-specific backtests for ${ds.labels.countryKo} · ${ds.labels.refKo} are computed and published separately once historical vintage data is finalized (flagged "Beta" if below threshold).`,
                ja: `以下の成績は韓国銀行モデルの例示です。${ds.labels.countryKo}・${ds.labels.refKo}ペアの国別バックテストはデータ確保後に別途計算して公開します（基準未達の国は「ベータ」表示）。`,
                zh: `以下成绩为韩国银行模型示例。${ds.labels.countryKo}·${ds.labels.refKo}组合的分国别回测将在历史时点数据完备后单独计算并公开（未达标国家标记为“Beta”）。`,
                tr: `Aşağıdaki sonuçlar Kore Merkez Bankası modeli örneğidir. ${ds.labels.countryKo} · ${ds.labels.refKo} ülke çifti için geriye dönük testler veri tamamlandığında ayrıca hesaplanıp yayınlanır.`,
              })
        }
        right={
          <span className="badge watch">
            {pick(lang, {
              ko: '예시 수치 · 실제 백테스트 전',
              en: 'Sample figures · Pre-live backtest',
              ja: '例示数値・実バックテスト前',
              zh: '示例数值 · 正式回测前',
              tr: 'Örnek veriler · Gerçek test öncesi',
            })}
          </span>
        }
      />
      <div className="grid grid-4">
        <div className="card kpi">
          <span className="label">
            {pick(lang, { ko: '평가 회차 (금통위 스냅샷)', en: 'Evaluated Meetings (MPC)', ja: '評価回次（金通委基準）', zh: '评估期数（金通委基准）', tr: 'Değerlendirme Sayısı (PPK)' })}
          </span>
          <span className="value">
            {pick(lang, {
              ko: `약 ${backtest.evaluations}회 (${backtest.period})`,
              en: `~${backtest.evaluations} (${backtest.period})`,
              ja: `約${backtest.evaluations}回 (${backtest.period})`,
              zh: `约${backtest.evaluations}次 (${backtest.period})`,
              tr: `~${backtest.evaluations} (${backtest.period})`,
            })}
          </span>
        </div>
        <div className="card kpi">
          <span className="label" style={{ color: 'var(--brand)' }}>
            {pick(lang, { ko: '1층: RPS (주 평가지표)', en: 'Tier 1: RPS (Primary Metric)', ja: '第1層: RPS (主評価指標)', zh: '第1层: RPS (主评估指标)', tr: 'Katman 1: RPS (Ana Metrik)' })}
          </span>
          <span className="value" style={{ color: 'var(--brand)' }}>0.08</span>
        </div>
        <div className="card kpi">
          <span className="label" style={{ color: 'var(--ok, #10b981)' }}>
            {pick(lang, { ko: '3층: BSS (상대적 우위)', en: 'Tier 3: BSS (Skill Score)', ja: '第3層: BSS (相対優位)', zh: '第3层: BSS (相对优势)', tr: 'Katman 3: BSS (Becerisi)' })}
          </span>
          <span className="value" style={{ color: 'var(--ok, #10b981)' }}>+0.15</span>
        </div>
        <div className="card kpi">
          <span className="label">
            {pick(lang, { ko: '2층: Brier · ECE (보정)', en: 'Tier 2: Brier · ECE', ja: '第2層: Brier · ECE', zh: '第2层: Brier · ECE', tr: 'Katman 2: Brier · ECE' })}
          </span>
          <span className="value">0.17 (3.2%)</span>
        </div>
      </div>
      <div className="card" style={{ marginTop: 12, marginBottom: 16, padding: '10px 14px', fontSize: '0.82rem', color: 'var(--muted)', backgroundColor: 'rgba(59, 130, 246, 0.04)', border: '1px solid var(--border)' }}>
        {pick(lang, {
          ko: '💡 4층 성과 지표 체계 안내: 기준금리는 80% 이상이 "동결"이므로 무조건 동결로 예측해도 정확도 80%가 나오는 "적중률 착시(Accuracy Illusion)"가 발생합니다. 따라서 본 모델은 단순 적중률(참고치 68%) 대신 인하<동결<인상의 순서 오차를 측정하는 RPS와 시장 내재 기대 대비 개선도를 나타내는 BSS(>0)를 핵심 주 평가지표로 확립하여 평가합니다.',
          en: '💡 4-Tier Evaluation Framework: Since policy rates are held in >80% of meetings, naive accuracy suffers from an "accuracy illusion". We adopt RPS (ordering-sensitive) and BSS (>0, skill over baseline) as primary metrics instead of raw accuracy (auxiliary 68%).',
          ja: '💡 4層評価体系案内: 基準金利は80%以上が「据置」であるため、無条件に据置と予測しても正解率80%が出る「正解率の錯覚」が発生します。当モデルは単純正解率（参考値68%）の代わりに順序誤差を反映するRPSと市場期待比改善度を示すBSS(>0)を主指標として採用しています。',
          zh: '💡 4层指标体系说明: 利率决议超80%为维持不变，单纯准确率存在“虚高错觉”。本模型采用反映有序多分类误差的 RPS 与相对市场基准改善的 BSS (>0) 作为核心主要评估指标（单纯准确率68%仅作辅助参考）。',
          tr: "💡 4 Katmanlı Değerlendirme Çerçevesi: Faiz kararlarının %80'den fazlası sabit tutulduğu için yalın doğruluk yanıltıcıdır. Bu nedenle yalın doğruluk yerine sıralı hataları ölçen RPS ve piyasa beklentisine göre beceriyi gösteren BSS ana metrik olarak kullanılır."
        })}
      </div>

      <div className="grid grid-wide">
        <div className="card">
          <h3>
            {pick(lang, {
              ko: '모델별 Brier Score (낮을수록 좋음)',
              en: 'Brier Score by Model (Lower is Better)',
              ja: 'モデル別 Brierスコア（低いほど優秀）',
              zh: '各模型 Brier 评分（越低越好）',
              tr: 'Modele Göre Brier Skoru (Düşük Daha İyi)',
            })}
          </h3>
          <div className="stack-col" style={{ gap: 12 }}>
            {backtest.models.map((m) => (
              <div key={m.name} className="hbar">
                <span>
                  {trText(m.name, lang)}{' '}
                  {m.kind === 'ours' && (
                    <span className="badge brand">
                      {pick(lang, { ko: '우리 모델', en: 'Our Model', ja: '当モデル', zh: '本模型', tr: 'Modelimiz' })}
                    </span>
                  )}
                  {m.kind === 'goal' && (
                    <span className="badge ok">
                      {pick(lang, { ko: '목표', en: 'Target', ja: '目標', zh: '目标', tr: 'Hedef' })}
                    </span>
                  )}
                  <span className="tiny faint">
                    {pick(lang, {
                      ko: ` · 정확도 ${formatPct(m.accuracy)}`,
                      en: ` · Accuracy ${formatPct(m.accuracy)}`,
                      ja: ` ・ 正解率 ${formatPct(m.accuracy)}`,
                      zh: ` · 准确率 ${formatPct(m.accuracy)}`,
                      tr: ` · Doğruluk ${formatPct(m.accuracy)}`,
                    })}
                  </span>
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
            {pick(lang, {
              ko: '처음부터 "ChatGPT보다 정확하다"고 주장하지 않고, 같은 과거 시점·같은 데이터로 기준선과 비교한 결과만 공개합니다.',
              en: 'Rather than claiming superiority upfront, we publish strictly point-in-time vintage comparisons against transparent baselines.',
              ja: '最初から「ChatGPTより正確」と主張するのではなく、同一の過去時点・同一データでベースラインと比較した結果のみを公開します。',
              zh: '我们不凭空宣称“比通用大模型更准”，而是仅公开在相同历史时点、相同数据下与基准模型的客观对比结果。',
              tr: 'Baştan "ChatGPT’den daha doğru" iddiasında bulunmak yerine, aynı geçmiş tarih ve aynı verilerle referans modellere karşı sonuçları paylaşıyoruz.',
            })}
          </p>
        </div>
        <div className="card">
          <h3>
            {pick(lang, {
              ko: '확률 보정 도표 (Calibration)',
              en: 'Probability Calibration Curve',
              ja: '確率キャリブレーション図 (Calibration)',
              zh: '概率校准曲线 (Calibration)',
              tr: 'Olasılık Kalibrasyon Grafiği',
            })}
          </h3>
          <CalibrationChart points={backtest.calibration} />
          <p className="note">
            {pick(lang, {
              ko: '점이 점선(대각선)에 가까울수록 "70%라고 말한 일이 실제로 70% 일어났다"는 뜻입니다. 점 크기는 표본 수입니다.',
              en: 'Points closer to the dashed diagonal indicate well-calibrated probabilities ("events predicted at 70% occurred ~70% of the time"). Bubble size reflects sample count.',
              ja: '点が点線（対角線）に近いほど「70%と予測した事象が実際に70%起きた」ことを意味します。円の大きさは標本数です。',
              zh: '圆点越接近虚线对角线，表示“预测70%发生的事情实际发生率也接近70%”。圆点大小代表样本量。',
              tr: 'Noktalar kesikli köşegene ne kadar yakınsa, "%70 olasılık verilen olaylar gerçekten %70 oranında gerçekleşti" anlamına gelir.',
            })}
          </p>
        </div>
      </div>

      <div className="card">
        <h3>
          {pick(lang, {
            ko: '예측 이력과 사후 채점 (샘플 4회, 브라우저에서 계산)',
            en: 'Forecast Log & Ex-Post Scoring (4 Sample Windows, Computed in Browser)',
            ja: '予測履歴と事後採点（サンプル4回、ブラウザ内で計算）',
            zh: '预测历史与事后评分（4期样本，浏览器端实时计算）',
            tr: 'Tahmin Geçmişi ve Sonradan Puanlama (4 Örnek Dönem, Tarayıcıda Hesaplanır)',
          })}
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{pick(lang, { ko: '회차', en: 'Window', ja: '回次', zh: '期次', tr: 'Dönem' })}</th>
                <th className="num">{outcomeText.down}</th>
                <th className="num">{outcomeText.hold}</th>
                <th className="num">{outcomeText.up}</th>
                <th>{pick(lang, { ko: '실제 결과 (가정)', en: 'Actual Outcome (Assumed)', ja: '実際の結果（仮定）', zh: '实际结果（假设）', tr: 'Gerçekleşen Sonuç (Varsayılan)' })}</th>
                <th className="num">Brier</th>
                <th className="num">{pick(lang, { ko: '무변화 기준선', en: 'No-Change Baseline', ja: '無変化ベースライン', zh: '无变化基准线', tr: 'Değişimsiz Referans' })}</th>
              </tr>
            </thead>
            <tbody>
              {backtest.history.map((h, i) => (
                <tr key={h.label}>
                  <td>{trText(h.label, lang)}</td>
                  <td className="num">{h.probs.down}%</td>
                  <td className="num">{h.probs.hold}%</td>
                  <td className="num">{h.probs.up}%</td>
                  <td>{outcomeText[h.actual]}</td>
                  <td className="num">{brierScore([records[i]]).toFixed(3)}</td>
                  <td className="num">{brierScore([{ probs: NAIVE_PROBS, outcome: records[i].outcome }]).toFixed(3)}</td>
                </tr>
              ))}
              <tr className="highlight">
                <td>{pick(lang, { ko: '평균', en: 'Average', ja: '平均', zh: '平均', tr: 'Ortalama' })}</td>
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
          {pick(lang, {
            ko: '무변화 기준선은 항상 "동결 100%"라고 예측하는 단순 모델입니다. 정식 서비스는 시장 내재 기대, 범용 LLM 단독 질의와도 비교합니다.',
            en: 'The no-change baseline always predicts "100% Hold." Production evaluation also benchmarks against market-implied expectations and standalone general-purpose LLMs.',
            ja: '無変化ベースラインは常に「据置100%」と予測する単純モデルです。正式サービスでは市場織り込み期待や汎用LLM単独回答とも比較します。',
            zh: '无变化基准线为始终预测“100%维持不变”的简单模型。正式服务还将与市场隐含预期及通用LLM单独问答进行对比。',
            tr: 'Değişimsiz referans her zaman "%100 Sabit" tahmin eden basit modeldir. Tam sürümde piyasa beklentileri ve tekil LLM yanıtlarıyla da karşılaştırılır.',
          })}
        </p>
      </div>

      <div className="card">
        <h3>{pick(lang, { ko: '검증 원칙', en: 'Validation Principles', ja: '検証原則', zh: '验证原则', tr: 'Doğrulama İlkeleri' })}</h3>
        <ul>
          <li>
            {pick(lang, {
              ko: 'Walk-forward: 평가 시점마다 그 시점에 공개돼 있던 데이터(vintage)만 사용합니다.',
              en: 'Walk-forward: Each evaluation date uses strictly point-in-time (vintage) data available on that date.',
              ja: 'Walk-forward: 評価時点ごとにその時点で公開されていたデータ（vintage）のみを使用します。',
              zh: 'Walk-forward：每个评估时点仅使用当时已公开的历史版本（vintage）数据。',
              tr: 'Walk-forward: Her değerlendirme tarihinde yalnızca o tarihte yayınlanmış (vintage) veriler kullanılır.',
            })}
          </li>
          <li>
            {pick(lang, {
              ko: '미국 지표는 ALFRED로 과거 vintage를 재현하고, 한국 지표는 스냅샷을 쌓으면서 수정치 사용 여부를 표시합니다.',
              en: 'US indicators replay historical vintages via ALFRED; Korean indicators accumulate snapshots and explicitly flag revised series.',
              ja: '米国指標はALFREDで過去のvintageを再現し、韓国指標はスナップショットを蓄積しつつ改定値の使用有無を表示します。',
              zh: '美国指标通过 ALFRED 还原历史时点数据，韩国指标持续积累快照并明确标注是否使用了修正值。',
              tr: 'ABD göstergeleri ALFRED ile geçmiş vintage verilerini yeniden üretir; Kore göstergeleri anlık görüntülerle revizyon durumunu işaretler.',
            })}
          </li>
          <li>
            {pick(lang, {
              ko: 'LLM이 과거 결과를 이미 학습했을 수 있어, 공개 성적은 결정론 경로 기준으로 내고 실시간 예측 기록을 함께 공개합니다.',
              en: 'Because LLMs may have memorized historical outcomes during pretraining, official backtest scores use the deterministic pipeline alongside live forward logs.',
              ja: 'LLMが過去の結果を事前学習している可能性があるため、公開成績は決定論的パスを基準に算出し、リアルタイム予測記録を併せて公開します。',
              zh: '由于LLM可能已在预训练中记忆历史结果，公开回测成绩以确定性计算路径为准，并同步公开实时前瞻预测记录。',
              tr: 'LLM geçmiş sonuçları eğitimde görmüş olabileceğinden, resmi skorlar deterministik yola dayanır ve canlı tahmin kayıtlarıyla birlikte açıklanır.',
            })}
          </li>
          <li>
            {pick(lang, {
              ko: '금통위 표본(약 40회)이 적어 월말 시점 평가와 부트스트랩 신뢰구간을 함께 씁니다.',
              en: 'Because MPC meetings provide a small sample (~40), we supplement meeting-by-meeting scores with month-end evaluations and bootstrap confidence intervals.',
              ja: '金通委の標本（約40回）が少ないため、月末時点の評価とブートストラップ信頼区間を併用します。',
              zh: '鉴于金通委会议样本较少（约40次），同时采用月末时点评估与自助法（Bootstrap）置信区间。',
              tr: 'Toplantı örneklemi (~40) küçük olduğundan ay sonu değerlendirmeleri ve bootstrap güven aralıkları birlikte kullanılır.',
            })}
          </li>
        </ul>
      </div>
    </>
  )
}
