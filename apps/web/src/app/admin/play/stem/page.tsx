// apps/web/src/app/admin/play/stem/page.tsx
//
// 「STEM」 — 수업안 80개 주제 색인·주제 지도·탐험 유닛 작업대(PLAY_STORYWEAVER_STEM_DESIGN §6·§7.1·§7.4).
// 수업안 문장은 보이지 않는다 — 주제·과목·학년·번호·연결 책·칸별 개수·낱말과 원천 참고 링크만.
// 탐험 유닛은 중심 책 curation_metadata.play_stem_unit 에서 읽고(없으면 정적 초안 stem-pilots.ts), 편집은 StemUnitEditor → /api/admin/play/stem-unit(키 없으면 드라이런).

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { LOOP_KIND_KO } from '@/lib/play-factory/loop-classify'
import { EXPLORATION_STEPS, EXPLORATION_STEP_KO, STEM_INDEX, STEP_RULES, buildTopicMap, homeTryHazards, stemCatalogSql, stemPlanUrl, unitPublishGate, type ExplorationUnit, type StemPlan } from '@/lib/play-factory/stem'
import { STEM_PILOT_UNITS } from '@/lib/play-factory/stem-pilots'
import { loadStemBooks, type StemBookState } from '@/lib/play-factory/stem-server'
import { loadStemUnits, type LoadedUnit } from '@/lib/play-factory/stem-units-server'

import { StemUnitEditor } from './StemUnitEditor'

export const dynamic = 'force-dynamic'

const btn = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const USAGE_KO: Record<StemBookState['usage'], string> = { none: '판정 전', draft: '초안', judged: '판정(쓰임 없음)', has_use: '쓰임 확정' }
const SUBJECT_KO: Record<string, string> = { math: '수학', science: '과학·환경' }

export default async function PlayStemPage({ searchParams = {} }: { searchParams?: { topic?: string; unit?: string } }) {
  await requireAdmin('/admin/play/stem')
  const map = buildTopicMap()
  const cell = map.cells.find(c => c.row.key === searchParams.topic) ?? null
  let units: LoadedUnit[] = STEM_PILOT_UNITS.map(u => ({ unit: u, stored: false }))
  let unitError: string | null = null
  try { units = await loadStemUnits() } catch (e) { unitError = e instanceof Error ? e.message : '알 수 없는 오류' }
  const picked = units.find(x => x.unit.id === searchParams.unit) ?? null
  const unit = picked?.unit ?? null
  let books: Map<string, StemBookState> | null = null
  let loadError: string | null = null
  try { books = await loadStemBooks() } catch (e) { loadError = e instanceof Error ? e.message : '알 수 없는 오류' }
  const allBooks = new Set(STEM_INDEX.plans.flatMap(p => p.books.map(b => b.id)))
  const sql = stemCatalogSql()

  return <main className="mx-auto max-w-6xl space-y-6 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play</p><h1 className="text-2xl font-semibold">STEM 색인·탐험 유닛</h1></div>
      <div className="flex flex-wrap gap-2"><Link className={btn} href="/admin/play/curation">Play 큐레이션</Link><AdminScreenHelp screen="play-stem" /></div>
    </header>

    <p className="text-sm">수업안 {STEM_INDEX.plans.length}개(수학 {STEM_INDEX.plans.filter(p => p.subject === 'math').length} · 과학 {STEM_INDEX.plans.filter(p => p.subject === 'science').length}) · Play 후보 {STEM_INDEX.plans.length - map.later.length} · 다음 앱 몫 {map.later.length} · 연결 책 {allBooks.size}권 · 색인 {STEM_INDEX.synced_at} · 권리 참고용(문장 없음)</p>
    {loadError ? <p role="alert">카탈로그를 읽지 못했습니다 — {loadError}. 색인은 그대로 보입니다.</p> : <p className="text-sm">카탈로그 일치 {books!.size}/{allBooks.size} · 입고 {[...books!.values()].filter(b => b.imported).length} · 쓰임 확정 {[...books!.values()].filter(b => b.usage === 'has_use').length} · storyweaver_stem 저장 {[...books!.values()].filter(b => b.stemSaved).length}</p>}

    <section aria-labelledby="map-h" className="space-y-2">
      <h2 id="map-h" className="text-lg font-semibold">주제 지도</h2>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr><th className="text-left">주제</th><th className="text-left">섬 1~3</th><th className="text-left">섬 4~6</th><th>수업안</th><th>연결 책</th><th>탐험 유닛</th></tr></thead>
        <tbody>{map.cells.map(c => {
          const rowUnits = units.filter(x => x.unit.topicKey === c.row.key).map(x => x.unit)
          return <tr key={c.row.key} className={cell?.row.key === c.row.key ? 'font-semibold' : ''}>
            <td><Link className="underline focus-visible:outline focus-visible:outline-2" href={`?topic=${c.row.key}`}>{c.row.ko}</Link></td>
            <td>{c.row.early ? `섬 ${c.row.early.island}: ${c.row.early.ko}` : '—'}</td>
            <td>{c.row.late ? `섬 ${c.row.late.island}: ${c.row.late.ko}` : '—'}</td>
            <td className="text-right">{c.plans.length}</td><td className="text-right">{c.books.length}</td>
            <td>{rowUnits.length ? rowUnits.map(u => `초안 섬 ${u.island}`).join(', ') : '없음'}</td>
          </tr>
        })}</tbody>
      </table></div>
      {map.unmatched.length ? <p className="text-sm">지도 줄에 못 든 Play 후보: {map.unmatched.map(p => p.topic).join(', ')}</p> : null}
    </section>

    {cell ? <section aria-labelledby="topic-h" className="space-y-3 rounded-lg border border-[var(--bd)] p-4">
      <h2 id="topic-h" className="text-lg font-semibold">{cell.row.ko}</h2>
      <ul className="space-y-1 text-sm">{cell.plans.map((p: StemPlan) => <li key={p.id}>#{p.id} {p.topic} · {SUBJECT_KO[p.subject] ?? p.subject} {p.grade}학년 · 칸 수: 활동 {p.counts.activity} · 낱말 {p.counts.vocabulary} · 오개념 {p.counts.misconception} · 프로젝트 {p.counts.project} · <a className="underline" href={stemPlanUrl(p)} target="_blank" rel="noreferrer">원천에서 보기</a><br /><span className="text-[var(--t2)]">낱말: {p.words.join(', ') || '없음'}</span></li>)}</ul>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr><th className="text-left">책</th><th>역할</th><th>단계</th><th>입고</th><th>쓰임 판정</th></tr></thead>
        <tbody>{cell.books.map(b => { const s = books?.get(b.id); return <tr key={b.id}>
          <td>{s?.title ?? `StoryWeaver ${b.id}`}{s ? null : ' (카탈로그에 없음)'}</td>
          <td>{b.roles.map(r => (r === 'activity' ? '활동용' : '더 읽을 책')).join('·')}</td>
          <td className="text-center">{s?.level ?? '?'}</td><td className="text-center">{s?.imported ? '예' : '아니오'}</td><td>{s ? USAGE_KO[s.usage] : '—'}</td>
        </tr> })}</tbody>
      </table></div>
    </section> : null}

    <section aria-labelledby="unit-h" className="space-y-3">
      <h2 id="unit-h" className="text-lg font-semibold">탐험 유닛 작업대 — 섬 4~6 시범 초안</h2>
      {unitError ? <p role="alert" className="text-sm">저장된 유닛을 읽지 못해 정적 초안을 보입니다 — {unitError}</p> : null}
      <ul className="flex flex-wrap gap-2">{units.map(({ unit: u }) => <li key={u.id}><Link className={btn} aria-current={unit?.id === u.id ? 'true' : undefined} href={`?unit=${u.id}${cell ? `&topic=${cell.row.key}` : ''}`}>섬 {u.island} · {LOOP_KIND_KO[u.loop.kind]} · {u.centerBook.title}</Link></li>)}</ul>
      {picked ? <><UnitView u={picked.unit} stored={picked.stored} /><StemUnitEditor key={`${picked.unit.id}@${picked.unit.contentRevision}`} unit={picked.unit} stored={picked.stored} /></> : <p className="text-sm text-[var(--t2)]">유닛을 고르면 다섯 걸음·보호자 칸·발행 관문을 봅니다.</p>}
    </section>

    <details className="rounded-lg border border-[var(--bd)] p-4">
      <summary className="cursor-pointer font-semibold">카탈로그 키 저장 SQL(승인 ④ 대기 · {sql.rows}행 · curation_meta.storyweaver_stem)</summary>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-xs">{sql.apply.slice(0, 1500)}{sql.apply.length > 1500 ? '\n…' : ''}</pre>
      <p className="mt-2 text-sm">되돌리기:</p><pre className="whitespace-pre-wrap text-xs">{sql.rollback}</pre>
    </details>
  </main>
}

function UnitView({ u, stored }: { u: ExplorationUnit; stored: boolean }) {
  const sim = u.similarityCheck && u.similarityCheck.revision === u.contentRevision ? { score: u.similarityCheck.score, ok: u.similarityCheck.ok, flagged: [] } : null
  const gate = unitPublishGate({ unit: u, rightsOk: false, similarity: sim })
  const hz = homeTryHazards(u.parent)
  return <div className="space-y-3 rounded-lg border border-[var(--bd)] p-4 text-sm">
    <p>중심 책 <b>{u.centerBook.title}</b>({u.centerBook.source}) · 고리 {LOOP_KIND_KO[u.loop.kind]} · 묻는 말 「{u.loop.question_en}」 · 근거 쪽 {u.loop.evidence_page} · 상태 {u.status}</p>
    <ol className="space-y-1">{EXPLORATION_STEPS.map(k => <li key={k}><b>{EXPLORATION_STEP_KO[k]}</b> ({STEP_RULES[k].scored ? (STEP_RULES[k].selfEvidence ? '채점·스스로 근거' : '채점') : '채점 없음'}) — {u.steps[k]?.en ?? '비어 있음'}{u.steps[k]?.pages ? ` · 쪽 ${u.steps[k]!.pages!.join(',')}` : ''}</li>)}</ol>
    <dl className="grid gap-1 sm:grid-cols-[10rem_1fr]">
      <dt>만나는 것</dt><dd>{u.parent.learnKo}</dd>
      <dt>같이 이야기할 질문</dt><dd>{(u.parent.questionsKo ?? []).join(' / ')}</dd>
      <dt>집에서 해 보기</dt><dd>{u.parent.homeTryKo} (준비물: {u.parent.materialsKo}){hz.length ? ` — 안전 관문 막힘: ${hz.join(', ')}` : ' — 안전 낱말 없음'}</dd>
      <dt>우리 집에서 찾아보기</dt><dd>{u.parent.findAtHomeKo}</dd>
      <dt>헷갈리는 생각</dt><dd>{u.parent.misconceptionKo}</dd>
      <dt>이번 주에 한 생각</dt><dd>{(u.parent.abilities ?? []).join(', ')}</dd>
    </dl>
    <p>저장: {stored ? 'DB(curation_metadata.play_stem_unit)' : '정적 초안 — 저장 키 승인 전'} · 개정 {u.contentRevision}</p>
    <p>수업안 유사도: {u.similarityCheck ? `${u.similarityCheck.score} (기준 0.3 미만 ${u.similarityCheck.ok ? '통과' : '막힘'} · 수업안 ${u.similarityCheck.plans.map(n => `#${n}`).join(' ')} · 개정 ${u.similarityCheck.revision}${u.similarityCheck.revision === u.contentRevision ? '' : ' — 지난 개정, 다시 재야 함'})` : '미측정'}</p>
    <div><p>검수 기록 {u.reviews?.length ?? 0}건(AI 검수는 ai_review 로 기록되고 사람 검수로 세지 않음)</p>
      <ul className="list-disc pl-5">{(u.reviews ?? []).map((r, n) => <li key={n}>{r.role} · {r.decision === 'approved' ? '승인' : '고침 요청'} · {r.reviewer_kind === 'ai_review' ? `AI(${r.ai_model})` : '사람'} · 개정 {r.revision}{r.role === 'tone_safety' ? ` · 안전 점검 ${r.safetyChecklist ? '통과' : '미통과'}` : ''} — {r.note}</li>)}</ul></div>
    {u.evidenceChecks?.length ? <div><p>근거 쪽 그림 확인</p><ul className="list-disc pl-5">{u.evidenceChecks.map((c, n) => <li key={n}>{c.page}쪽 · {c.decision === 'confirmed' ? '확인' : '거부'} · {c.review === 'ai_review' ? `AI(${c.ai_model})` : '사람'} — {c.note}</li>)}</ul></div> : null}
    <p role="status">발행 관문(드라이런): {gate.ok ? '통과' : `막힘 — ${gate.reasons.join(', ')}`}</p>
  </div>
}
