// apps/web/src/app/api/csat/bundle/[id]/reveal/route.ts
//
// GET /api/csat/bundle/[id]/reveal?item=<slug> → 그 문항의 묶음 메모(역할 · 근거 · 비튼 자리 · 비튼 방식 · 단서)
// GET /api/csat/bundle/[id]/reveal?part=contrast → 대조 장(같았던 것 · 달랐던 것 · 기준)
//
// **정답 보호**: 이 학습자가 그 문항에 정답 노출(learning_exposures · answer_direct)을 원장에 남긴 뒤에만 준다.
// 원장은 판단 제출(/api/csat/item/[slug]/answer) · 오답 확인 마침(/probe finish) · 정답 요청(/judgment)이 쓴다.
// 대조 장은 두 공부 문항 모두에 노출이 있어야 한다. 조회 실패는 「없음」(403 · fail-closed). 모든 응답 no-store.

import { NextResponse } from 'next/server'

import { canRevealItem, revealHeldResponse } from '@/lib/csat/embargo-gate'
import { bundleItemOf, contrastRevealOf, hasAnswerExposure, itemRevealOf, studyItemIds } from '@/lib/csat/bundles/load'
import { bundleFail, bundleRouteContext, NO_STORE } from '@/lib/csat/bundles/route-gate'
import { lureBundleOf } from '@/lib/csat/method/reveal-ledger'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await bundleRouteContext(id)
  if (ctx instanceof NextResponse) return ctx
  const q = new URL(req.url).searchParams

  if (q.get('part') === 'contrast') {
    const ids = studyItemIds(ctx.def)
    for (const x of ids) if (!(await canRevealItem(x))) return revealHeldResponse()
    if (!(await hasAnswerExposure(ctx.db, ctx.userId, ids))) return bundleFail(403, '두 문항을 모두 판단한 뒤에 열려요')
    return NextResponse.json({ ok: true, contrast: contrastRevealOf(ctx.def) }, { headers: NO_STORE })
  }

  const ref = bundleItemOf(ctx.def, q.get('item') ?? '')
  if (!ref) return bundleFail(404, '묶음 안 문항이 아니에요')
  if (!(await canRevealItem(ref.id))) return revealHeldResponse()
  if (!(await hasAnswerExposure(ctx.db, ctx.userId, [ref.id]))) return bundleFail(403, '판단을 확정하거나 해설 보기를 고른 뒤에 열려요')
  const reveal = itemRevealOf(ctx.def, ref.id)
  if (!reveal) return bundleFail(404, '이 문항의 묶음 자료가 없어요')
  // 공개 뒤 원장 묶음(오답 물음 · 통념 · 갈래 이름표 · 한 줄) — 판단 전 클라이언트 조각에는 싣지 않는다(#16 A)
  return NextResponse.json({ ok: true, reveal: { ...reveal, ledger: lureBundleOf(ctx.def.typeId) } }, { headers: NO_STORE })
}
