// apps/web/src/app/admin/play/PlayTeacherResources.tsx
//
// 「교사용 자료」 탭(서버 컴포넌트) — StoryWeaver 교육자 목록에서 모은 책별 수업 활용 안내(curation_meta.storyweaver_teacher)를
// 활동 유형 · Play 활용 · 은행 여부로 본다. 읽기 전용: 수집은 `catalog.mjs sw-teacher --commit`. 원문은 라이선스 표기가 없어
// 참고용(reference_only)이고 아이 화면에 옮기지 않는다. 설계 정본: docs/vocaflow-2.0/STORYWEAVER_TEACHER_RESOURCES.md.

import Link from 'next/link'

import { PLAY_TEACHER_USE, TEACHER_ACTIVITY_KINDS, TEACHER_ACTIVITY_LABELS, type StoryweaverTeacherMeta, type TeacherActivityKind } from '@/lib/library/storyweaver-teacher'
import { hubHref } from '@/lib/play-factory/curation-board'
import { createAdminClient } from '@/lib/supabase/admin'

interface Row {
  source_id: string
  title: string
  est_v_level: number | null
  curation_meta: { storyweaver_teacher?: StoryweaverTeacherMeta } | null
}

const SKILL_KO = { listening: '듣기', speaking: '말하기', reading: '읽기', writing: '쓰기' } as const
const isKind = (v: string | undefined): v is TeacherActivityKind => (TEACHER_ACTIVITY_KINDS as readonly string[]).includes(v ?? '')
const chip = (on: boolean) => `inline-flex min-h-11 items-center rounded-lg border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] ${on ? 'border-[var(--p)] font-semibold' : 'border-[var(--bd)]'}`

export async function PlayTeacherResources({ kind: rawKind, bank }: { kind?: string; bank?: string }) {
  const kind = isKind(rawKind) ? rawKind : null
  const bankOnly = bank === '1'
  const db = createAdminClient()
  const [catalog, books] = await Promise.all([
    db.from('library_seed_catalog').select('source_id,title,est_v_level,curation_meta').eq('source', 'storyweaver').not('curation_meta->storyweaver_teacher', 'is', null).limit(2000),
    db.from('library_books').select('source_id,status').eq('source', 'storyweaver').not('curation_metadata->teacher_guide', 'is', null).limit(2000),
  ])
  const error = catalog.error?.message ?? books.error?.message ?? null
  if (error) return <p role="alert">교사용 자료를 읽지 못했습니다 — {error}. 수치를 0 으로 바꾸지 않습니다.</p>
  const rows = (catalog.data ?? []) as Row[]
  const bankStatus = new Map(((books.data ?? []) as { source_id: string; status: string }[]).map((b) => [b.source_id, b.status]))
  const counts = Object.fromEntries(TEACHER_ACTIVITY_KINDS.map((k) => [k, 0])) as Record<TeacherActivityKind, number>
  let withUsage = 0
  for (const r of rows) {
    const t = r.curation_meta?.storyweaver_teacher
    if (t?.usage_en.length) withUsage++
    for (const k of t?.kinds ?? []) counts[k]++
  }
  const shown = rows
    .filter((r) => (!kind || r.curation_meta?.storyweaver_teacher?.kinds.includes(kind)) && (!bankOnly || bankStatus.has(r.source_id)))
    .sort((a, b) => (a.est_v_level ?? 99) - (b.est_v_level ?? 99) || a.title.localeCompare(b.title))
  const keep = (extra: Record<string, string>) => hubHref('teacher', { ...(kind ? { kind } : {}), ...(bankOnly ? { bank: '1' } : {}), ...extra })

  return <section aria-labelledby="teacher-title" className="space-y-4" data-teacher-resources>
    <div className="space-y-1">
      <h2 id="teacher-title" className="text-lg font-semibold">StoryWeaver 교사용 자료 <span className="tabular-nums">{rows.length}</span>권</h2>
      <p className="text-sm text-[var(--t2)]">교육자 목록(Lists)의 책별 수업 활용 안내 · 안내문 있음 <span className="tabular-nums">{withUsage}</span>권 · 은행 책 <span className="tabular-nums">{bankStatus.size}</span>권. 원문은 라이선스 표기가 없어 참고용이며, 아이 화면에는 아래 Play 활용으로 다시 만든 활동만 갑니다.</p>
    </div>
    <nav aria-label="활동 유형으로 거르기" className="flex flex-wrap gap-2">
      <Link className={chip(!kind)} aria-current={!kind ? 'true' : undefined} href={hubHref('teacher', bankOnly ? { bank: '1' } : {})}>모든 유형</Link>
      {TEACHER_ACTIVITY_KINDS.map((k) => <Link key={k} className={chip(kind === k)} aria-current={kind === k ? 'true' : undefined} href={keep({ kind: k })}>{TEACHER_ACTIVITY_LABELS[k]} <span className="ml-1 tabular-nums">{counts[k]}</span></Link>)}
      <Link className={chip(bankOnly)} aria-current={bankOnly ? 'true' : undefined} href={hubHref('teacher', { ...(kind ? { kind } : {}), ...(bankOnly ? {} : { bank: '1' }) })}>은행 책만{bankOnly ? ' (켜짐)' : ''}</Link>
    </nav>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] text-left text-sm">
        <caption className="sr-only">활동 유형별 Play 활용</caption>
        <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">활동 유형</th><th scope="col" className="py-2 pr-3">Play 활용</th><th scope="col" className="py-2 pr-3">기능</th><th scope="col" className="py-2">채점</th></tr></thead>
        <tbody>{TEACHER_ACTIVITY_KINDS.map((k) => <tr key={k} className="border-b border-[var(--bd)]"><th scope="row" className="py-2 pr-3 font-medium">{TEACHER_ACTIVITY_LABELS[k]}</th><td className="py-2 pr-3">{PLAY_TEACHER_USE[k].play}</td><td className="py-2 pr-3">{SKILL_KO[PLAY_TEACHER_USE[k].skill]}</td><td className="py-2">{PLAY_TEACHER_USE[k].scored ? '사전 정답으로 채점' : '자유 활동(숙달 산입 없음)'}</td></tr>)}</tbody>
      </table>
    </div>
    {shown.length === 0 ? <p className="text-sm text-[var(--t2)]">조건에 맞는 책이 없습니다. 수집 전이면 <code>catalog.mjs sw-teacher --commit</code> 을 먼저 실행합니다.</p> : <ul className="divide-y divide-[var(--bd)] rounded-lg border border-[var(--bd)]">
      {shown.slice(0, 200).map((r) => {
        const t = r.curation_meta!.storyweaver_teacher!
        const status = bankStatus.get(r.source_id)
        return <li key={r.source_id} className="space-y-1 p-3" data-teacher-book={r.source_id}>
          <p className="text-sm"><strong lang="en">{r.title}</strong> · V{r.est_v_level ?? '?'} · {status ? (status === 'published' ? '은행 발행' : '은행 대기') : '카탈로그만'} · {t.kinds.map((k) => TEACHER_ACTIVITY_LABELS[k]).join(' · ') || '안내 없음'}</p>
          <p className="text-xs text-[var(--t2)]">목록: {t.lists.map((l) => l.title).join(' / ')}</p>
          {t.usage_en.length ? <details className="text-sm"><summary className="cursor-pointer py-2">활용 안내 원문(참고용)</summary>{t.usage_en.map((u) => <p key={u} lang="en" className="mt-1">{u}</p>)}</details> : null}
        </li>
      })}
    </ul>}
    {shown.length > 200 ? <p className="text-sm text-[var(--t2)]">앞 200권만 보입니다 — 유형으로 거르세요.</p> : null}
  </section>
}
