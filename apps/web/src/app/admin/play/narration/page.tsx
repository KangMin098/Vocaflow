// apps/web/src/app/admin/play/narration/page.tsx
//
// 낭독 재생 미리보기(재료 확인용, 차례 3). 두 벌 낭독(story·clear) 연출표를 책마다 보고 문장 두 벌을 듣는다.
// 연출표 = lib/play-content/narration-directions.json(scripts/kids/voice/narration-directions.mjs 가 쪽 글로 만든 초안).
// 소리는 §17 확인 묶음(How Do You Sleep?)만 있고 나머지는 「없음」. DB·TTS 호출 없음.

import fs from 'node:fs'
import path from 'node:path'

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { BOOK_FLAVOR_KO, narrationPlan, type NarrationDirection } from '@/lib/play-content/narration'
import directionsFile from '@/lib/play-content/narration-directions.json'
import { DEMO_BOOK_ID, DEMO_CLIP_NAME, coverage, previewSentences } from '@/lib/play-content/narration-preview'

import { NarrationPreview } from './NarrationPreview'

export const dynamic = 'force-dynamic'

const linkBase = 'inline-flex min-h-11 items-center rounded-lg border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

function demoFiles(): Set<string> {
  try {
    const dir = path.resolve(process.cwd(), '../../scripts/kids/voice/checks/20261215')
    return new Set(fs.readdirSync(dir).filter((f) => DEMO_CLIP_NAME.test(f)))
  } catch {
    return new Set()
  }
}

export default async function PlayNarrationPage({ searchParams = {} }: { searchParams?: { book?: string } }) {
  await requireAdmin('/admin/play/narration')
  const directions = directionsFile.directions as unknown as (NarrationDirection & { island?: number | null })[]
  const picked = directions.find((d) => d.book_id === searchParams.book) ?? directions.find((d) => d.book_id === DEMO_BOOK_ID) ?? directions[0]
  const files = picked.book_id === DEMO_BOOK_ID ? demoFiles() : new Set<string>()
  const list = previewSentences(picked, files, (f) => `/admin/play/narration/clip?f=${encodeURIComponent(f)}`)
  const cov = coverage(list)
  const plan = narrationPlan(directions)
  const one = narrationPlan([picked])

  return <main className="mx-auto max-w-6xl space-y-6 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play · 재료 확인용</p><h1 className="text-2xl font-semibold">낭독 재생 미리보기</h1></div>
      <AdminScreenHelp screen="play-narration" />
    </header>

    <section aria-label="생성 계획" className="rounded-xl border border-[var(--bd)] p-4 text-sm">
      <p>시범 {plan.books}권 두 벌 낭독 계획(실행 안 함) — 만들기는 <Link href="/admin/play/voice-queue" className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">음성 대기열</Link>에서 책마다 「대기열에 넣기」 — {plan.model} · 문장 {plan.sentences} · 클립 {plan.clips.total} · 글자 {plan.chars.toLocaleString()} · 예상 {plan.minutes}분 · 약 ${plan.dollars}</p>
    </section>

    <nav aria-label="책" className="flex flex-wrap gap-2">
      {directions.map((d) => <Link key={d.book_id} href={`/admin/play/narration?book=${d.book_id}`} aria-current={d.book_id === picked.book_id ? 'page' : undefined} className={`${linkBase} ${d.book_id === picked.book_id ? 'border-[var(--p)] font-semibold' : 'border-[var(--bd)]'}`}>{d.title}</Link>)}
    </nav>

    <section aria-label="연출표" className="space-y-1 text-sm">
      <h2 className="text-lg font-semibold">{picked.title}</h2>
      <p>맛 {BOOK_FLAVOR_KO[picked.flavor]} · 낭독자 {picked.narrator} · 빠르기 {picked.pace === 'slow' ? '느리게' : '보통'} · 등급 {picked.grade} · {picked.status === 'draft' ? '자동 초안(확정 전)' : '확정'} · 섬 {picked.island ?? '—'}</p>
      <p className="text-[var(--t2)]">한 줄 연출: {picked.line}</p>
      <p>인물 {picked.characters.length ? picked.characters.map((c) => `${c.name}(${c.voice})`).join(' · ') : '없음'} · 되풀이 구절 {picked.refrains.length} · 이 책 클립 {one.clips.total}개 약 ${one.dollars}</p>
      <p>있는 소리: 이야기 {cov.story}/{cov.sentences} · 또렷한 {cov.clear}/{cov.sentences}{cov.story + cov.clear === 0 ? ' — 이 책은 아직 소리가 없습니다(생성은 승인 뒤).' : ''}</p>
    </section>

    <NarrationPreview sentences={list} />
  </main>
}
