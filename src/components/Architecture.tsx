import { Fragment } from 'react'
import { pick, sourceStatusLabel } from '../data/i18n'
import { trText } from '../data/localize'
import { pipelineSources, roadmap } from '../data/mock'
import { useSettings } from './Settings'
import { SectionTitle } from './ui'

type Tone = 'accent' | 'local'

const LAYERS: { name: string; boxes: { label: string; tone?: Tone }[] }[] = [
  { name: '사용자', boxes: [{ label: '반응형 웹 대시보드 (MVP)' }, { label: 'Electron 데스크톱 (Post-MVP)' }, { label: 'B2B REST API (Post-MVP)' }] },
  { name: '게이트웨이', boxes: [{ label: 'API Gateway · FastAPI' }, { label: 'Input Guard · PII 마스킹' }] },
  { name: '오케스트레이션', boxes: [{ label: 'Macro Orchestrator (Strands Agents · Step Functions)', tone: 'accent' }] },
  { name: '수집 (이벤트 드리븐 · 금통위 캘린더 트리거)', boxes: [{ label: 'Data Engine' }, { label: 'News Engine' }, { label: 'Market Engine' }, { label: 'Research Ingest (Deep Research 보고서)' }, { label: 'Lambda + EventBridge' }] },
  { name: '저장', boxes: [{ label: 'DynamoDB · 관측값 / vintage / 예측 이력' }, { label: 'S3 · 원문' }, { label: '검색 색인' }] },
  { name: '결정론적 연산', boxes: [{ label: 'YoY · MoM · 추세 · Z-score · Surprise (Python)' }] },
  { name: '판단 (LLM)', boxes: [{ label: '6 Analyst Agents (Bedrock / AITESTBED)', tone: 'accent' }, { label: 'Cross Validation' }] },
  { name: '예측 (확률 엔진)', boxes: [{ label: 'Scenario Engine' }, { label: 'Python 통계 모형 (정규화 로지스틱 회귀 + Temperature Scaling)', tone: 'accent' }] },
  { name: '출력', boxes: [{ label: 'Report Generator' }, { label: 'Output Validator · 4대 면책 고지' }] },
]

const LOCAL_BOXES = ['로컬 LLM 워커 (뉴스 1차 분류·요약)', 'RSI 루프 · 오차 분석', '평가 게이트 통과 시에만 반영']

/** design.md "인프라 경우의 수" 표와 같은 내용. 어느 구성에서도 화면 기능은 같다. */
export const INFRA_MODES = [
  {
    name: 'A. AWS 단독 + Mac mini',
    collect: 'Lambda · EventBridge',
    triage: '로컬 LLM (Mac mini)',
    reasoning: 'Bedrock',
    research: 'Deep Research 보고서 업로드(S3)',
    tradeoff: '기본안. 토큰 비용이 가장 낮습니다.',
  },
  {
    name: 'B. AWS 단독, Mac mini 없음',
    collect: 'Lambda · EventBridge',
    triage: 'Bedrock 경량 모델 (배치)',
    reasoning: 'Bedrock',
    research: 'Deep Research 보고서 업로드(S3)',
    tradeoff: '로컬 분담이 없어 비용이 늘어납니다. 하루 1회 배치·캐시·건수 상한으로 억제합니다.',
  },
  {
    name: 'C. 멀티 클라우드 체리피킹',
    collect: 'AWS (Lambda) 유지',
    triage: '로컬 또는 Gemini Flash 계열',
    reasoning: 'Bedrock + Vertex AI Gemini (Google 검색 그라운딩)',
    research: 'Deep Research API 자동 실행',
    tradeoff: '최신 웹 정보 확보가 쉬워지지만 키·과금·로그가 두 곳으로 나뉩니다.',
  },
  {
    name: 'D. Google Cloud 중심',
    collect: 'Cloud Run Jobs · Cloud Scheduler',
    triage: 'Gemini Flash 계열',
    reasoning: 'Vertex AI Gemini + 그라운딩',
    research: 'Deep Research API 자동 실행',
    tradeoff: 'Google 생태계로 단순해지지만 기존 AWS 기반 프로토타입 이전 비용이 듭니다.',
  },
  {
    name: 'E. 최소 비용 폴백',
    collect: '로컬 PC 스케줄러 또는 GitHub Actions',
    triage: '규칙 기반 분류 (LLM 없음)',
    reasoning: '결정론 경로만 + 템플릿 문장',
    research: '수동 업로드',
    tradeoff: '해석 문장 품질이 낮아지지만 확률·시뮬레이션·점수는 그대로 계산됩니다.',
  },
]

const HYBRID = [
  { task: '수집 · 연산 · 확률 집계 · 시뮬레이션 · 백테스트 지표', who: '코드', why: '재현성, 비용 없음' },
  { task: '뉴스 1차 분류 · 요약 · 이벤트 후보 추출 · 오차 분석 초안', who: '로컬 LLM (Mac mini 등)', why: '호출량이 많고 난도가 낮음' },
  { task: '6개 에이전트 해석 · 시나리오 서술 · 리포트 · 질의응답', who: '클라우드 LLM (Bedrock)', why: '추론 품질이 중요함' },
]

const SECURITY = [
  'API 키는 Secrets Manager(로컬은 .env)에만 저장',
  '수집기·에이전트별 IAM 최소 권한',
  '수집한 뉴스·문서는 데이터로만 처리 (프롬프트 인젝션 방어)',
  'PII 마스킹 · Input Guard',
  '근거 없는 수치·투자 권유 문구 차단 (Output Validator)',
  '예측 생성·모델 버전 감사 로그',
]

const OBSERVATION_SAMPLE = JSON.stringify(
  {
    indicator: 'KR_CPI',
    country: 'KR',
    value: 2.1,
    unit: 'pct_yoy',
    period: '2026-09',
    release_date: '2026-10-02',
    retrieved_at: '2026-10-02T06:01:12+09:00',
    vintage: '2026-10-02',
    previous: 2.3,
    consensus: 2.3,
    revision_of: null,
    source: 'KOSIS',
    quality: 'official',
  },
  null,
  2,
)

export function Architecture() {
  const { lang } = useSettings()
  
  const tr = (s: string) => trText(s, lang)

  return (
    <>
      <SectionTitle
        title={pick(lang, { ko: '시스템 구조', en: 'System Architecture', ja: 'システム構造', zh: '系统架构', tr: 'Sistem Mimarisi', id: 'Arsitektur Sistem', vi: 'Kiến trúc hệ thống' })}
        desc={pick(lang, {
          ko: '데이터와 판단을 분리해 재현 가능한 예측을 만드는 구조입니다.',
          en: 'Decouples deterministic data processing from LLM reasoning to ensure reproducible, auditable forecasts.',
          ja: 'データと推論判断を分離し、再現可能な予測を実現するアーキテクチャです。',
          zh: '将数据计算与大模型推理分离，确保预测结果可复现、可审计。',
          tr: 'Tekrarlanabilir tahminler üretmek için deterministik veri işlemeyi LLM muhakemesinden ayıran yapı.',
          id: 'Struktur yang memisahkan data dari penilaian untuk menghasilkan prakiraan yang dapat direproduksi.',
          vi: 'Kiến trúc tách dữ liệu khỏi phần suy luận để tạo ra dự báo có thể tái lập.',
        })}
      />
      <div className="grid grid-wide">
        <div className="card">
          <h3>
            {pick(lang, {
              ko: '레이어별 구성 (AWS 기준)',
              en: 'Layered Architecture (AWS Reference)',
              ja: 'レイヤー別構成（AWS基準）',
              zh: '分层架构（基于 AWS）',
              tr: 'Katmanlı Mimari (AWS Referanslı)',
              id: 'Susunan per Lapisan (Acuan AWS)',
              vi: 'Cấu trúc theo tầng (theo AWS)',
            })}
          </h3>
          <div className="layers">
            {LAYERS.map((layer, i) => (
              <Fragment key={layer.name}>
                {i > 0 && <div className="layer-arrow">↓</div>}
                <div className="layer">
                  <span className="layer-name">{tr(layer.name)}</span>
                  <div className="layer-boxes">
                    {layer.boxes.map((b) => (
                      <span key={b.label} className={`box${b.tone ? ` ${b.tone}` : ''}`}>
                        {tr(b.label)}
                      </span>
                    ))}
                  </div>
                </div>
              </Fragment>
            ))}
          </div>
        </div>

        <div className="stack-col">
          <div className="card">
            <h3>
              {pick(lang, {
                ko: '클라우드-로컬 하이브리드',
                en: 'Cloud–Local Hybrid Split',
                ja: 'クラウド・ローカルハイブリッド',
                zh: '云端—本地混合架构',
                tr: 'Bulut–Yerel Hibrit Yapı',
                id: 'Hibrida Cloud–Lokal',
                vi: 'Kết hợp đám mây – cục bộ',
              })}
            </h3>
            <div className="layer-boxes" style={{ marginBottom: 12 }}>
              {LOCAL_BOXES.map((b) => (
                <span key={b} className="box local">
                  {tr(b)}
                </span>
              ))}
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{pick(lang, { ko: '작업', en: 'Workload', ja: '作業', zh: '任务', tr: 'İş Yükü', id: 'Pekerjaan', vi: 'Tác vụ' })}</th>
                    <th>{pick(lang, { ko: '담당', en: 'Handled By', ja: '担当', zh: '执行方', tr: 'Sorumlu', id: 'Penanggung Jawab', vi: 'Phụ trách' })}</th>
                    <th>{pick(lang, { ko: '이유', en: 'Rationale', ja: '理由', zh: '原因', tr: 'Gerekçe', id: 'Alasan', vi: 'Lý do' })}</th>
                  </tr>
                </thead>
                <tbody>
                  {HYBRID.map((h) => (
                    <tr key={h.who}>
                      <td style={{ whiteSpace: 'normal' }}>{tr(h.task)}</td>
                      <td>{tr(h.who)}</td>
                      <td className="muted">{tr(h.why)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">
              {pick(lang, {
                ko: '목표: 반복 작업을 로컬로 옮겨 클라우드 LLM 운영 비용을 70% 이상 줄입니다.',
                en: 'Goal: Offload high-frequency triage to local workers, cutting cloud LLM operating costs by over 70%.',
                ja: '目標: 反復作業をローカルに移し、クラウドLLMの運用コストを70%以上削減します。',
                zh: '目标：将高频重复任务卸载至本地运行，降低70%以上的云端LLM运营成本。',
                tr: 'Hedef: Tekrarlayan işleri yerele taşıyarak bulut LLM işletim maliyetini %70’in üzerinde azaltmak.',
                id: 'Target: memindahkan pekerjaan berulang ke lokal sehingga biaya operasional LLM cloud turun lebih dari 70%.',
                vi: 'Mục tiêu: chuyển các tác vụ lặp lại về máy cục bộ để giảm hơn 70% chi phí vận hành LLM trên đám mây.',
              })}
            </p>
          </div>
          <div className="card">
            <h3>{pick(lang, { ko: '보안·운영', en: 'Security & Operations', ja: 'セキュリティ・運用', zh: '安全与运维', tr: 'Güvenlik ve Operasyon', id: 'Keamanan & Operasional', vi: 'Bảo mật & vận hành' })}</h3>
            <ul>
              {SECURITY.map((s) => (
                <li key={s}>{tr(s)}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="card section-gap">
        <h3>
          {pick(lang, {
            ko: '인프라 경우의 수와 기능 보장',
            en: 'Infrastructure Deployment Modes & Feature Parity',
            ja: 'インフラ構成オプションと機能保証',
            zh: '基础设施部署模式与功能保障',
            tr: 'Altyapı Seçenekleri ve İşlev Garantisi',
            id: 'Opsi Infrastruktur dan Jaminan Fungsi',
            vi: 'Các phương án hạ tầng và bảo đảm tính năng',
          })}
        </h3>
        <p className="small muted">
          {pick(lang, {
            ko: 'LLM·클라우드는 공통 인터페이스(LLM Provider) 뒤에 두고 설정으로 바꿉니다. 화면은 REST API와 직전 정상 결과(스냅샷)에만 의존하므로, 어느 구성이든 모든 탭이 동작합니다.',
            en: 'LLMs and cloud services sit behind a unified LLM Provider interface switched via configuration. Because the UI relies solely on the REST API and last-known-good snapshots, every tab functions identically across all modes.',
            ja: 'LLM・クラウドは共通インターフェース（LLM Provider）の背後に置き、設定で切り替えます。画面はREST APIと直前の正常スナップショットのみに依存するため、どの構成でも全タブが動作します。',
            zh: '大模型与云服务封装在统一的 LLM Provider 接口之后，通过配置切换。前端仅依赖 REST API 与最近一次正常快照，因此任何部署模式下所有标签页均可正常工作。',
            tr: 'LLM ve bulut servisleri ortak bir arayüz (LLM Provider) arkasında yapılandırmayla değiştirilir. Ekran yalnızca REST API ve son geçerli anlık görüntüye dayandığından tüm sekmeler her seçenekte çalışır.',
            id: 'LLM dan cloud ditempatkan di balik antarmuka bersama (LLM Provider) dan diganti lewat konfigurasi. Karena layar hanya bergantung pada REST API dan hasil normal terakhir (snapshot), semua tab berfungsi pada konfigurasi mana pun.',
            vi: 'LLM và đám mây được đặt sau một giao diện chung (LLM Provider) và thay đổi bằng cấu hình. Giao diện chỉ phụ thuộc vào REST API và kết quả hợp lệ gần nhất (snapshot), nên mọi tab đều hoạt động với bất kỳ cấu hình nào.',
          })}
        </p>
        <div className="table-wrap">
          <table className="wrap-cells">
            <thead>
              <tr>
                <th>{pick(lang, { ko: '구성', en: 'Mode', ja: '構成', zh: '配置模式', tr: 'Yapılandırma', id: 'Konfigurasi', vi: 'Cấu hình' })}</th>
                <th>{pick(lang, { ko: '수집·연산', en: 'Ingest & Compute', ja: '収集・演算', zh: '采集与计算', tr: 'Toplama ve Hesaplama', id: 'Pengumpulan & Komputasi', vi: 'Thu thập & tính toán' })}</th>
                <th>{pick(lang, { ko: '뉴스 1차 분류', en: 'News Triage', ja: 'ニュース一次分類', zh: '新闻初筛', tr: 'Haber Ön Sınıflandırma', id: 'Klasifikasi Awal Berita', vi: 'Phân loại tin tức sơ bộ' })}</th>
                <th>{pick(lang, { ko: '에이전트 해석·리포트', en: 'Agent Reasoning & Reports', ja: 'エージェント解釈・レポート', zh: '智能体推理与报告', tr: 'Ajan Yorumu ve Rapor', id: 'Interpretasi Agen & Laporan', vi: 'Diễn giải của agent & báo cáo' })}</th>
                <th>{pick(lang, { ko: '외부 리서치 보강', en: 'External Research Ingest', ja: '外部リサーチ補強', zh: '外部研究增强', tr: 'Dış Araştırma Desteği', id: 'Penguatan Riset Eksternal', vi: 'Bổ sung nghiên cứu bên ngoài' })}</th>
                <th>{pick(lang, { ko: '달라지는 점', en: 'Trade-offs', ja: '違い・トレードオフ', zh: '权衡与差异', tr: 'Farklar', id: 'Perbedaan', vi: 'Điểm khác biệt' })}</th>
              </tr>
            </thead>
            <tbody>
              {INFRA_MODES.map((m) => (
                <tr key={m.name}>
                  <td>
                    <strong>{tr(m.name)}</strong>
                  </td>
                  <td>{tr(m.collect)}</td>
                  <td>{tr(m.triage)}</td>
                  <td>{tr(m.reasoning)}</td>
                  <td>{tr(m.research)}</td>
                  <td className="muted">{tr(m.tradeoff)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          {pick(lang, {
            ko: '어떤 경로가 실패해도 화면은 직전 정상 결과를 "갱신 지연" 표시와 함께 보여줍니다. Gemini Deep Research 보고서는 보조 근거로만 쓰고, 공식 통계 수치를 덮어쓰지 않습니다.',
            en: 'If any upstream job fails, the UI serves the last verified snapshot flagged as "Delayed." Gemini Deep Research reports are used strictly as supplementary context and never overwrite official statistical releases.',
            ja: 'どの経路が失敗しても画面は直前の正常結果を「更新遅延」表示とともに表示します。Gemini Deep Researchレポートは補助根拠としてのみ使用し、公式統計数値を上書きしません。',
            zh: '即便任一上游链路失败，界面仍会展示最近一次正常结果并标注“更新延迟”。Gemini Deep Research 报告仅作为辅助依据，绝不覆盖官方统计数据。',
            tr: 'Herhangi bir adım başarısız olsa bile ekran son geçerli sonucu "Gecikmeli" etiketiyle gösterir. Gemini Deep Research raporları yalnızca ek kanıt olarak kullanılır, resmi istatistiklerin üzerine yazılmaz.',
            id: 'Jalur mana pun yang gagal, layar tetap menampilkan hasil normal terakhir dengan tanda "pembaruan tertunda". Laporan Gemini Deep Research hanya dipakai sebagai bukti pendukung dan tidak menimpa angka statistik resmi.',
            vi: 'Dù luồng nào gặp lỗi, giao diện vẫn hiển thị kết quả hợp lệ gần nhất kèm nhãn "cập nhật chậm". Báo cáo Gemini Deep Research chỉ dùng làm căn cứ bổ trợ và không ghi đè số liệu thống kê chính thức.',
          })}
        </p>
      </div>

      <div className="card">
        <h3>
          {pick(lang, {
            ko: '데이터 수집 현황 (예시)',
            en: 'Data Ingestion Pipeline Status (Sample)',
            ja: 'データ収集状況（例示）',
            zh: '数据采集状态（示例）',
            tr: 'Veri Toplama Durumu (Örnek)',
            id: 'Status Pengumpulan Data (contoh)',
            vi: 'Tình trạng thu thập dữ liệu (ví dụ)',
          })}
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{pick(lang, { ko: '엔진', en: 'Engine', ja: 'エンジン', zh: '引擎', tr: 'Motor', id: 'Mesin', vi: 'Engine' })}</th>
                <th>{pick(lang, { ko: '소스', en: 'Source', ja: 'ソース', zh: '数据源', tr: 'Kaynak', id: 'Sumber', vi: 'Nguồn' })}</th>
                <th>{pick(lang, { ko: '수집 항목', en: 'Collected Series', ja: '収集項目', zh: '采集项目', tr: 'Toplanan Veriler', id: 'Item yang Dihimpun', vi: 'Hạng mục thu thập' })}</th>
                <th>{pick(lang, { ko: '주기', en: 'Schedule', ja: '周期', zh: '频率', tr: 'Sıklık', id: 'Frekuensi', vi: 'Tần suất' })}</th>
                <th>{pick(lang, { ko: '상태', en: 'Status', ja: '状態', zh: '状态', tr: 'Durum', id: 'Status', vi: 'Trạng thái' })}</th>
                <th>{pick(lang, { ko: '마지막 실행', en: 'Last Run', ja: '最終実行', zh: '最近运行', tr: 'Son Çalışma', id: 'Eksekusi Terakhir', vi: 'Lần chạy gần nhất' })}</th>
              </tr>
            </thead>
            <tbody>
              {pipelineSources.map((s) => (
                <tr key={s.name}>
                  <td>
                    <span className="badge plain">{s.engine}</span>
                  </td>
                  <td>{tr(s.name)}</td>
                  <td className="muted" style={{ whiteSpace: 'normal', minWidth: 220 }}>
                    {tr(s.items)}
                  </td>
                  <td>{tr(s.schedule)}</td>
                  <td>
                    <span className={`badge ${s.status}`}>{sourceStatusLabel(s.status, lang)}</span>
                  </td>
                  <td className="muted">{tr(s.lastRun)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          {pick(lang, {
            ko: '신뢰도 순서는 공식 통계 → 시장 가격 → 뉴스입니다. 이용조건을 확인한 소스만 수집합니다.',
            en: 'Source hierarchy: Official Statistics → Market Prices → News. Only sources with verified terms of use are ingested.',
            ja: '信頼度の順序は 公式統計 → 市場価格 → ニュース です。利用規約を確認したソースのみを収集します。',
            zh: '可信度优先级为：官方统计 → 市场价格 → 新闻。仅采集已确认使用条款的数据源。',
            tr: 'Güvenilirlik sırası: Resmi İstatistikler → Piyasa Fiyatları → Haberler. Yalnızca kullanım koşulları doğrulanmış kaynaklar toplanır.',
            id: 'Urutan keandalan: statistik resmi → harga pasar → berita. Hanya sumber yang ketentuan penggunaannya telah diperiksa yang dihimpun.',
            vi: 'Thứ tự độ tin cậy: thống kê chính thức → giá thị trường → tin tức. Chỉ thu thập các nguồn đã kiểm tra điều khoản sử dụng.',
          })}
        </p>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>{pick(lang, { ko: '구축 로드맵', en: 'Implementation Roadmap', ja: '構築ロードマップ', zh: '建设路线图', tr: 'Uygulama Yol Haritası', id: 'Peta Jalan Pembangunan', vi: 'Lộ trình xây dựng' })}</h3>
          <div className="stack-col">
            {roadmap.map((r) => (
              <div key={r.phase} className="row between">
                <span>
                  <strong>
                    {r.phase}. {tr(r.name)}
                  </strong>{' '}
                  <span className="small muted">{tr(r.desc)}</span>
                </span>
                <span className={`badge ${r.scope === 'MVP' ? 'brand' : 'plain'}`}>{tr(r.scope)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>
            {pick(lang, {
              ko: 'Vintage 관측값 스키마 예시',
              en: 'Point-in-Time (Vintage) Observation Schema',
              ja: 'Vintage 観測値スキーマ例',
              zh: 'Vintage 观测值模式示例',
              tr: 'Vintage Gözlem Şeması Örneği',
              id: 'Contoh Skema Observasi Vintage',
              vi: 'Ví dụ lược đồ quan sát Vintage',
            })}
          </h3>
          <p className="small muted">
            {pick(lang, {
              ko: '발표 시점 데이터를 덮어쓰지 않고 버전으로 쌓아야 미래 정보 누출 없이 백테스트할 수 있습니다.',
              en: 'Storing each release as an immutable vintage rather than overwriting prior values prevents look-ahead leakage in backtesting.',
              ja: '発表時点のデータを上書きせずバージョンとして蓄積することで、将来情報の漏洩なしにバックテストが可能になります。',
              zh: '将每次发布的数据按版本追加保存而非覆盖，才能在回测中避免未来信息泄露。',
              tr: 'Yayınlanma anındaki verilerin üzerine yazmak yerine sürüm olarak saklamak, geriye dönük testlerde gelecek bilgi sızıntısını önler.',
              id: 'Data pada saat rilis tidak ditimpa, melainkan ditumpuk sebagai versi, agar backtest dapat dilakukan tanpa kebocoran informasi masa depan.',
              vi: 'Dữ liệu tại thời điểm công bố không bị ghi đè mà được lưu chồng theo phiên bản, nhờ đó có thể backtest mà không rò rỉ thông tin tương lai.',
            })}
          </p>
          <pre className="code">{OBSERVATION_SAMPLE}</pre>
        </div>
      </div>
    </>
  )
}
