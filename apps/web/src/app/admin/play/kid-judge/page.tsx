// apps/web/src/app/admin/play/kid-judge/page.tsx
// 아이용 판정(차례 5) — 그림책 원천의 미판정 책을 모아 사람이 빠르게 판정하고, 레벨 × 고리 유형 재고를 본다.
// 기계 제안은 ai_review 로만 보이고 저장되지 않는다. 저장은 KidJudgeQueue 에서 사람이 고른 판정만.

import { Baby } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { LOOP_KIND_KO } from '@/lib/play-factory/loop-classify'
import { kidAiSuggestionMap, kidInventory, levelLabel, rightsOk, suggestKidBand } from '@/lib/play-factory/kid-judge'
import kidAiFile from '@/lib/play-factory/kid-judge-ai-20261216.json'
import kidAiIsland2File from '@/lib/play-factory/kid-judge-ai-island2-20261216.json'
import kidAiIsland2bFile from '@/lib/play-factory/kid-judge-ai-island2b-20261216.json'
import kidAiOpenFile from '@/lib/play-factory/kid-judge-ai-open-20261217.json'
import { loadKidJudgeBooks } from '@/lib/play-factory/kid-judge-server'
import { OPEN_SEA_LOOPS, openSeaReady, openSeaStock } from '@/lib/play-factory/open-sea'
import { loadOpenSeaCatalogCounts } from '@/lib/play-factory/open-sea-server'
import { LOOP_KINDS } from '@/lib/play-factory/guide-pack'

import { KidJudgeQueue, type KidQueueItem } from './KidJudgeQueue'

export const metadata = { title: '아이용 판정 — everyEn Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminPlayKidJudgePage() {
  await requireAdmin('/admin/play/kid-judge')
  let books: Awaited<ReturnType<typeof loadKidJudgeBooks>> = []
  let failed: string | null = null
  let catalogCounts: Awaited<ReturnType<typeof loadOpenSeaCatalogCounts>> = {}
  try { [books, catalogCounts] = await Promise.all([loadKidJudgeBooks(), loadOpenSeaCatalogCounts()]) } catch (e) { failed = e instanceof Error ? e.message : '조회 실패' }

  // 대기열 순서: 권리 통과 → 모으기·잇기(섬 2, 가장 모자람) → 나머지 고리 → 판정 보류 → 레벨.
  const rank = (loop: string | null) => (loop === 'sort_pattern' ? 0 : loop ? 1 : 2)
  const ai = kidAiSuggestionMap({ books: [...kidAiFile.books, ...kidAiIsland2File.books, ...kidAiIsland2bFile.books, ...kidAiOpenFile.books] })
  const items: KidQueueItem[] = books
    .filter((b) => b.ageBand === null)
    .sort((a, b) => Number(rightsOk(b.license)) - Number(rightsOk(a.license)) || rank(a.loop) - rank(b.loop) || levelLabel(a).localeCompare(levelLabel(b)) || a.title.localeCompare(b.title))
    .map((b) => ({ id: b.id, title: b.title, source: b.source, status: b.status, level: levelLabel(b), loop: b.loop ? LOOP_KIND_KO[b.loop] : '판정 보류', rights: rightsOk(b.license), pages: b.pages, suggestion: suggestKidBand(b), ai: ai.get(b.id) ?? null }))
  const inv = kidInventory(books)
  const kidsTotal = inv.reduce((s, c) => s + c.count, 0)
  const sea = openSeaStock(books, catalogCounts)
  const loopCols = [...OPEN_SEA_LOOPS, ...LOOP_KINDS.filter((k) => !OPEN_SEA_LOOPS.includes(k))]

  return (
    <>
      <AdminPageHeader icon={Baby} title="아이용 판정" description="그림책 원천의 미판정 책 — 사람이 판정 · 기계 제안은 참고(ai_review)" />
      <AdminScreenHelp screen="play-kid-judge" className="-mt-3 mb-6" />
      {failed ? <p role="alert" className="text-[14px]">조회하지 못했습니다: {failed}</p> : (
        <>
          <section aria-label="재고" className="mb-6">
            <h2 className="mb-2 font-display text-[15px] font-[600]">아이용·CC BY 재고 {kidsTotal}권 (레벨 × 고리 유형)</h2>
            <table className="text-[13px]">
              <thead><tr><th scope="col" className="pr-4 text-left">레벨</th><th scope="col" className="pr-4 text-left">고리</th><th scope="col" className="text-right">권</th></tr></thead>
              <tbody>{inv.map((c) => <tr key={`${c.level}|${c.loop}`}><td className="pr-4">{c.level}</td><td className="pr-4">{c.loop}</td><td className="text-right">{c.count}</td></tr>)}</tbody>
            </table>
          </section>
          <section aria-label="열린 바다 재고" className="mb-6">
            <h2 className="mb-2 font-display text-[15px] font-[600]">열린 바다 재고 (책 단계 × 고리 유형 · 최소 {sea.min}권/단계) — {openSeaReady(sea.stages) ? '열 수 있음' : '아직 열 수 없음'}</h2>
            <div className="overflow-x-auto">
              <table className="text-[13px]">
                <thead><tr><th scope="col" className="pr-4 text-left">단계</th><th scope="col" className="pr-3 text-right">쓸 수 있음</th><th scope="col" className="pr-3 text-right">부족</th>{loopCols.map((k) => <th key={k} scope="col" className="pr-3 text-right">{LOOP_KIND_KO[k]}</th>)}<th scope="col" className="pr-3 text-right">고리 전</th><th scope="col" className="pr-3 text-right">판정 전 CC BY</th><th scope="col" className="pr-3 text-right">입고</th><th scope="col" className="text-right">입고 전(카탈로그)</th></tr></thead>
                <tbody>{[...sea.stages.map((r) => ({ key: `${r.stage}단계`, r })), { key: '계', r: sea.total }].map(({ key, r }) => <tr key={key}><td className="pr-4">{key}</td><td className="pr-3 text-right">{r.usable}</td><td className="pr-3 text-right">{r.shortfall}</td>{loopCols.map((k) => <td key={k} className="pr-3 text-right">{r.byLoop[k]}</td>)}<td className="pr-3 text-right">{r.byLoop.none}</td><td className="pr-3 text-right">{r.unjudged}</td><td className="pr-3 text-right">{r.imported}</td><td className="text-right">{r.catalogOnly}</td></tr>)}</tbody>
              </table>
            </div>
          </section>
          <KidJudgeQueue items={items} />
        </>
      )}
    </>
  )
}
