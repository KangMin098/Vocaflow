// apps/web/src/app/api/csat/bundle/[id]/task/route.ts
//
// POST /api/csat/bundle/[id]/task { pick } — 묶음 시작의 「① 과제 특정」 보기를 서버가 판정한다.
// 고르기 전 화면에는 보기 글만 있고 accept · why 는 이 응답으로만 온다. 기록하지 않는다(숙달 아님).

import { NextResponse } from 'next/server'

import { gradeTask } from '@/lib/csat/bundles/load'
import { bundleFail, bundleRouteContext, NO_STORE } from '@/lib/csat/bundles/route-gate'
import { readJson } from '@/lib/csat/diagnosis/route-helpers'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await bundleRouteContext(id)
  if (ctx instanceof NextResponse) return ctx
  const o = ((await readJson(req)) ?? {}) as Record<string, unknown>
  const pick = typeof o.pick === 'number' && Number.isInteger(o.pick) && o.pick >= 0 && o.pick < ctx.def.task.options.length ? o.pick : null
  if (pick == null) return bundleFail(400, '요청 형식이 올바르지 않아요')
  return NextResponse.json({ ok: true, ...gradeTask(ctx.def, pick) }, { headers: NO_STORE })
}
