// apps/web/src/app/api/csat/goal-reach/route.ts
//
// 목표 도달 관리(v5) — 학습자 본인의 화면 한 벌과 쓰기. 엔진 스위치(CSAT_MAP_ENGINE=v5)가 켜져 있을 때만 연다(아니면 404).
// **학습지도는 결과 입력만 받는다(설계서 §0-보)** — 문항을 내는 동작은 없다.
//   GET  → { view }
//   POST { action: 'record_meta', sessionId, scope?: full|reading, takenTime?, reportRawScore?, reportGrade?, solvedThrough?, marksAsked, seenBefore?: number[] }
//   POST { action: 'score_record', clientKey, examLabel, takenAt, takenTime?, total?, listening?, reading?, grade? }
//   POST { action: 'plan', clientKey, choices: [{ cell, method?, itemsPerWeek?, included?, priority? }], dailyBasics }
//   POST { action: 'plan', clientKey, rebuild: true }           채울 칸이 바뀌었을 때 — 지금의 채울 칸으로 이번 주부터 다시 만든다(학습자가 고를 때만)
//   POST { action: 'keep_plan' }                                 채울 칸이 바뀌었지만 지금 계획 그대로 둔다
//   POST { action: 'done', cell, done }                         이번 주 계획 줄의 「한 것 표시」
//   POST { action: 'after_check', clientKey, cell, dueOn, kind, method? }   2주 점검에서 고른 것
//   POST { action: 'place_check' } → 410(닫은 경로 — 문항을 배치하지 않는다)
// 목표(등급 · 목표일 · 주간 시간)는 기존 PUT /api/csat/diagnosis/map/goal, 답 45개는 기존 POST /api/csat/diagnosis/sessions(flags 포함)을 그대로 쓴다.

import { NextResponse } from 'next/server'

import { todayKst } from '@/lib/csat/diagnosis/payload'
import { failure, learnerContext, readJson } from '@/lib/csat/diagnosis/route-helpers'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { chooseAfterCheck, GoalReachClosedError, GoalReachInputError, goalNow, keepPlan, loadGoalReachView, markDone, placeCheck, savePlan, saveRecordMeta, saveScoreRecord } from '@/lib/csat/map/v5/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const off = () => NextResponse.json({ error: '지금은 쓸 수 없는 화면이에요' }, { status: 404 })

export async function GET() {
  if (!isV5()) return off()
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  try {
    return NextResponse.json({ view: (await loadGoalReachView(ctx.db, ctx.userId, goalNow())).view }, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    return failure(e)
  }
}

export async function POST(req: Request) {
  if (!isV5()) return off()
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  const body = (await readJson(req)) as Record<string, unknown> | null
  const now = goalNow()
  try {
    switch (body?.action) {
      case 'record_meta': return NextResponse.json(await saveRecordMeta(ctx.db, ctx.userId, body))
      // 본 날짜의 상한은 언제나 실제 오늘이다(시계를 옮긴 화면 확인에서도 미래 날짜는 받지 않는다)
      case 'score_record': return NextResponse.json(await saveScoreRecord(ctx.db, ctx.userId, body, todayKst(new Date())))
      case 'plan': return NextResponse.json(await savePlan(ctx.db, ctx.userId, body, now))
      case 'keep_plan': return NextResponse.json(await keepPlan(ctx.db, ctx.userId, now))
      case 'done': return NextResponse.json(await markDone(ctx.db, ctx.userId, body, now))
      case 'after_check': return NextResponse.json(await chooseAfterCheck(ctx.db, ctx.userId, body, now))
      case 'place_check': return NextResponse.json(await placeCheck())
      default: return NextResponse.json({ error: '입력 형식이 맞지 않아요' }, { status: 400 })
    }
  } catch (e) {
    if (e instanceof GoalReachClosedError) return NextResponse.json({ error: e.message, code: 'closed' }, { status: 410 })
    if (e instanceof GoalReachInputError) return NextResponse.json({ error: e.message }, { status: 400 })
    return failure(e)
  }
}
