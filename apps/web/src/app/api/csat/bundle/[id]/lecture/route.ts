// apps/web/src/app/api/csat/bundle/[id]/lecture/route.ts
//
// GET /api/csat/bundle/[id]/lecture?item=<slug>&kind=open|transform|lure[&choice=n&size=long|short]
// GET /api/csat/bundle/[id]/lecture?kind=contrast
//
// 강의 조각(규격 v2)은 이 길로만 나간다 — 화면 HTML · RSC 에 큐 글이 없다.
//   open      : 언제든. 단 멈춤의 정답(accept)은 그 문항의 정답 노출 뒤에만 싣는다
//   transform · lure : 그 문항의 정답 노출(learning_exposures · answer_direct) 뒤에만(403)
//   contrast  : 두 공부 문항 모두 노출 뒤에만(403)
// 조회 실패는 「노출 없음」(fail-closed). 모든 응답 no-store.

import { NextResponse } from 'next/server'

import { canRevealItem, revealHeldResponse } from '@/lib/csat/embargo-gate'
import { bundleItemOf, getBundleLecture, hasAnswerExposure, pickFragment, studyItemIds } from '@/lib/csat/bundles/load'
import type { FragmentKind } from '@/lib/csat/bundles/model'
import { bundleFail, bundleRouteContext, NO_STORE } from '@/lib/csat/bundles/route-gate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const KINDS = new Set<FragmentKind>(['open', 'transform', 'lure', 'contrast'])

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await bundleRouteContext(id)
  if (ctx instanceof NextResponse) return ctx
  const q = new URL(req.url).searchParams
  const kind = q.get('kind') as FragmentKind | null
  if (!kind || !KINDS.has(kind)) return bundleFail(400, 'kind 는 open · transform · lure · contrast')
  const choiceRaw = q.get('choice')
  const choice = choiceRaw == null ? null : /^[1-5]$/.test(choiceRaw) ? Number(choiceRaw) : undefined
  const sizeRaw = q.get('size')
  const size = sizeRaw == null ? null : sizeRaw === 'long' || sizeRaw === 'short' ? sizeRaw : undefined
  if (choice === undefined || size === undefined) return bundleFail(400, '요청 형식이 올바르지 않아요')
  const lecture = getBundleLecture(ctx.def.id)
  if (!lecture) return bundleFail(404, '이 묶음에는 아직 강의 조각이 없어요')

  if (kind === 'contrast') {
    const ids = studyItemIds(ctx.def)
    for (const x of ids) if (!(await canRevealItem(x))) return revealHeldResponse()
    if (!(await hasAnswerExposure(ctx.db, ctx.userId, ids))) return bundleFail(403, '두 문항을 모두 판단한 뒤에 열려요')
    const f = pickFragment(lecture, { kind, itemId: null, choice: null, size: null, reveal: true, typeId: ctx.def.typeId })
    return f ? NextResponse.json({ ok: true, fragment: f }, { headers: NO_STORE }) : bundleFail(404, '조각이 없어요')
  }

  const ref = bundleItemOf(ctx.def, q.get('item') ?? '')
  if (!ref) return bundleFail(404, '묶음 안 문항이 아니에요')
  if (!(await canRevealItem(ref.id))) return revealHeldResponse()
  const exposed = await hasAnswerExposure(ctx.db, ctx.userId, [ref.id])
  if (kind !== 'open' && !exposed) return bundleFail(403, '판단을 확정하거나 해설 보기를 고른 뒤에 열려요')
  const f = pickFragment(lecture, { kind, itemId: ref.id, choice, size, reveal: exposed, typeId: ctx.def.typeId })
  return f ? NextResponse.json({ ok: true, fragment: f }, { headers: NO_STORE }) : bundleFail(404, '조각이 없어요')
}
