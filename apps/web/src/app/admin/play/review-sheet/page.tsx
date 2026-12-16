// apps/web/src/app/admin/play/review-sheet/page.tsx
// 검수 한 장(ROUND2 지시 §6) — 개발 발행 이끎 꾸러미마다 근거 쪽 그림·주석 수, AI 검수가 짚은 곳·고친 칸, 들을 소리 셋을 한 화면에.
// 읽기만. 사람 검수를 대신하지 않는다 — 확정·검수 저장은 기존 이끎 편집기(/admin/play/guide)에서.

import { ClipboardCheck } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import type { ReviewSheet } from '@/lib/play-factory/review-sheet'
import { loadReviewSheets } from '@/lib/play-factory/review-sheet-server'

import { ReviewSheetCard } from './ReviewSheetCard'

export const metadata = { title: '검수 한 장 — everyEn Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminPlayReviewSheetPage() {
  await requireAdmin('/admin/play/review-sheet')
  let sheets: ReviewSheet[] = []
  let failed: string | null = null
  try { sheets = await loadReviewSheets() } catch (e) { failed = e instanceof Error ? e.message : '조회 실패' }
  return (
    <>
      <AdminPageHeader icon={ClipboardCheck} title="검수 한 장" description={`개발 발행 꾸러미 ${sheets.length}권 — 근거 쪽 · AI가 짚은 곳 · 들을 소리 셋`} />
      <AdminScreenHelp screen="play-review-sheet" className="-mt-3 mb-6" />
      {failed ? <p role="alert" className="text-[14px]">조회하지 못했습니다: {failed}</p>
        : sheets.length === 0 ? <p className="text-[14px]">개발 발행된 꾸러미가 없습니다.</p>
        : <div className="space-y-4">{sheets.map((s) => <ReviewSheetCard key={s.bundleId} s={s} />)}</div>}
    </>
  )
}
