// apps/web/src/app/admin/curriculum/rungs/page.tsx
// 커리큘럼 — 단계 정의(구간 설계 ⑦-1). `curriculum_rungs`(V0~V8) + `vocaflow_levels` 새 열을 칸별로 본다.
// 조회 전용이다: 안전한 쓰기 경로(승인된 RPC·감사 기록)가 아직 없어 이 화면에서 고치지 않는다 — 수정은 승인 SQL 로.
// 교과서 기준선(`kr_public_line`)은 학습자 화면에 내지 않는 열이라 여기서도 고르지 않는다(로더 공용).

import { Layers } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayCurriculumSupply } from '@/components/admin/PlayCurriculumSupply'
import { loadAdminPlayPipeline } from '@/lib/admin/play-pipeline'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdmin } from '@/lib/auth/require-admin'
import { loadCurriculum } from '@/lib/curriculum/load'
import { canDoIsEmpty } from '@/lib/curriculum/readiness'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata = { title: '커리큘럼 단계 정의 — everyEn Admin' }
export const dynamic = 'force-dynamic'

const fmt = (n: number | null) => (n === null ? '—' : n.toLocaleString('ko-KR'))

export default async function AdminCurriculumRungsPage() {
  await requireAdmin('/admin/curriculum/rungs')
  const client = createAdminClient()
  const [data, play] = await Promise.all([loadCurriculum(client), loadAdminPlayPipeline(client as unknown as SupabaseClient)])

  return (
    <>
      <AdminPageHeader icon={Layers} title="단계 정의" description="curriculum_rungs · vocaflow_levels 새 열 — 조회 전용" />
      <AdminScreenHelp screen="curriculum-rungs" className="-mt-3 mb-6" />
      <PlayCurriculumSupply data={play} />
      <p className="mb-6 rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-4 font-body text-[13px] text-[var(--t2)]">
        이 화면에는 편집 기능이 없습니다. 고칠 내용은 마이그레이션 SQL 로 올리고 승인 뒤 적용합니다.
      </p>
      {!data.levelsAvailable && <p className="font-body text-[14px] text-[var(--t2)]">vocaflow_levels 를 읽지 못했습니다.</p>}
      <ol className="space-y-4">
        {data.rungs.map((r) => (
          <li key={r.level} className="rounded-[var(--r-md)] border border-[var(--bd)] p-4">
            <h2 className="font-display text-[15px] font-[700] text-[var(--t1)]">
              <span className="font-mono">V{r.level}</span> · {r.capability ?? '—'}
              {r.cardName && r.cardName !== r.capability ? <span className="ml-2 text-[12px] font-[500] text-[var(--t2)]">카드 이름 {r.cardName}</span> : null}
              {r.isDraft ? <span className="ml-2 rounded-full border border-[var(--bd)] px-2 text-[11px] font-[600]">초안</span> : null}
            </h2>
            <dl className="mt-2 grid gap-x-4 gap-y-1 font-body text-[13px] sm:grid-cols-[10rem_1fr]">
              <dt className="text-[var(--t2)]">기본 경로</dt>
              <dd>{r.lines.reality ?? '—'}</dd>
              <dt className="text-[var(--t2)]">영어유치원 경로</dt>
              <dd>{r.lines.advanced ?? '—'}</dd>
              <dt className="text-[var(--t2)]">시험 요구선</dt>
              <dd>{r.lines.exam ?? '—'}</dd>
              <dt className="text-[var(--t2)]">누적 낱말(정의 / 사전)</dt>
              <dd className="font-mono">{fmt(r.dict.defined)} / {fmt(r.dict.measured)}</dd>
              <dt className="text-[var(--t2)]">단계 카드</dt>
              <dd>
                {!r.hasCard
                  ? '없음(curriculum_rungs 는 V0~V8)'
                  : canDoIsEmpty(r.canDo)
                    ? '할 수 있는 것 비어 있음'
                    : r.canDo.kind === 'list'
                      ? r.canDo.items.join(' · ')
                      : r.canDo.areas.map((a) => `${a.label}: ${a.items.join(' / ')}`).join(' · ')}
              </dd>
              <dt className="text-[var(--t2)]">졸업 기준</dt>
              <dd>
                {r.graduation.criteria.join(' · ') || '—'}
                {r.graduation.wordTarget !== null ? ` · 낱말 ${fmt(r.graduation.wordTarget)}` : ''}
              </dd>
              <dt className="text-[var(--t2)]">준비 문턱</dt>
              <dd className="font-mono">
                도서 {r.thresholds.readable_books_min} · 글 {r.thresholds.published_articles_min} · 단어장 {r.thresholds.word_sets_min}
              </dd>
            </dl>
          </li>
        ))}
      </ol>
    </>
  )
}
