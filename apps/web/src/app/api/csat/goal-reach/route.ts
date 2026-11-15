// apps/web/src/app/api/csat/goal-reach/route.ts
//
// 목표 도달 관리(v5) — 학습자 본인의 화면 한 벌과 쓰기. 엔진 스위치(CSAT_MAP_ENGINE=v5)가 켜져 있을 때만 연다(아니면 404).
//   GET  → { view }
//   POST { action: 'record_meta', sessionId, takenTime?, reportRawScore?, reportGrade?, solvedThrough?, marksAsked, seenBefore?: number[] }
//   POST { action: 'score_record', clientKey, examLabel, takenAt, takenTime?, total?, listening?, reading?, grade? }
//   POST { action: 'plan', clientKey, choices: [{ cell, method?, itemsPerWeek?, included?, priority? }], dailyBasics }
//   POST { action: 'place_check', cell }
//   POST { action: 'after_check', clientKey, checkId, kind, method? }
// 목표(등급 · 목표일 · 주간 시간)는 기존 PUT /api/csat/diagnosis/map/goal, 답 45개는 기존 POST /api/csat/diagnosis/sessions(flags 포함)을 그대로 쓴다.

import { NextResponse } from 'next/server'

import { todayKst } from '@/lib/csat/diagnosis/payload'
import { failure, learnerContext, readJson } from '@/lib/csat/diagnosis/route-helpers'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { chooseAfterCheck, GoalReachInputError, loadGoalReachView, placeCheck, savePlan, saveRecordMeta, saveScoreRecord } from '@/lib/csat/map/v5/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const off = () => NextResponse.json({ error: '지금은 쓸 수 없는 화면이에요' }, { status: 404 })

export async function GET() {
  if (!isV5()) return off()
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  try {
    return NextResponse.json({ view: (await loadGoalReachView(ctx.db, ctx.userId, new Date())).view }, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    return failure(e)
  }
}

export async function POST(req: Request) {
  if (!isV5()) return off()
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  const body = (await readJson(req)) as Record<string, unknown> | null
  const now = new Date()
  try {
    switch (body?.action) {
      case 'record_meta': return NextResponse.json(await saveRecordMeta(ctx.db, ctx.userId, body))
      case 'score_record': return NextResponse.json(await saveScoreRecord(ctx.db, ctx.userId, body, todayKst(now)))
      case 'plan': return NextResponse.json(await savePlan(ctx.db, ctx.userId, body, now))
      case 'place_check': return NextResponse.json(await placeCheck(ctx.db, ctx.userId, body, now))
      case 'after_check': return NextResponse.json(await chooseAfterCheck(ctx.db, ctx.userId, body, now))
      default: return NextResponse.json({ error: '입력 형식이 맞지 않아요' }, { status: 400 })
    }
  } catch (e) {
    if (e instanceof GoalReachInputError) return NextResponse.json({ error: e.message }, { status: 400 })
    return failure(e)
  }
}
