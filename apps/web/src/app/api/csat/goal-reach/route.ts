// apps/web/src/app/api/csat/goal-reach/route.ts
//
// 목표 도달 관리(v5) — 학습자 본인의 화면 한 벌과 쓰기. 엔진 스위치(CSAT_MAP_ENGINE=v5)가 켜져 있을 때만 연다(아니면 404).
// **학습지도는 결과 입력만 받는다(설계서 §0-보)** — 문항을 내는 동작은 없다.
//   GET  → { view }
//   GET ?asOf=<내 응답지의 본 시각> → { view, sheets } 그 시각의 길(같은 계산을 그 시각으로 · 읽기만)
//   POST { action: 'record_meta', sessionId, scope?: full|reading, takenTime?, reportRawScore?, reportGrade?, solvedThrough?, marksAsked, seenBefore?: number[] }
//   POST { action: 'score_record', clientKey, examLabel, takenAt, takenTime?, total?, listening?, reading?, grade? }
//   POST { action: 'plan', clientKey, choices: [{ cell, method?, itemsPerWeek?, included?, priority? }], dailyBasics }
//   POST { action: 'plan', clientKey, rebuild: true }           채울 칸이 바뀌었을 때 — 지금의 채울 칸으로 이번 주부터 다시 만든다(학습자가 고를 때만)
//   POST { action: 'keep_plan' }                                 채울 칸이 바뀌었지만 지금 계획 그대로 둔다
//   POST { action: 'done', cell, done }                         이번 주 계획 줄의 「한 것 표시」
//   POST { action: 'after_check', clientKey, cell, dueOn, kind, method? }   2주 점검에서 고른 것
//   POST { action: 'after_check_keep_all', clientKey }                    2주 점검 — 모으는 중인 칸을 모두 「같은 방법으로 이어 가기」(요청 하나 · 대상은 서버가 고른다)
//   POST { action: 'check_start', tool: 'vocab_check' | 'speed_check' }     짧은 확인 — 낼 묶음(정답 없는 투영 · 아직 하지 않은 묶음이 먼저)
//   POST { action: 'check_submit', clientKey, tool: 'vocab_check', setId, cell?, answers: { [문항 id]: 0~4 } }   0 = 「모르겠어요」. 서버가 채점 · 계산 · 저장
//   POST { action: 'check_submit', clientKey, tool: 'speed_check', setId, cell?, passages: [{ ref, seconds, statements: (true|false|null)[], away }] }
//   POST { action: 'check_skip', clientKey, tool?, cell? }                 건너뜀(기록만)
//   POST { action: 'check_method', clientKey, checkId, method }            결과를 보고 고른 방법 → 계획의 기초 줄에 반영
//   GET 과 위 동작들의 응답에는 checks(짧은 확인 화면 한 벌)가 함께 온다 — 지도 화면 한 벌(view)과 따로 계산한다
//   POST { action: 'sheet_precheck', examId, takenAt, choices }   응답지 저장 전 — 같은 회차 · 같은 날짜의 기록이 이미 있는지(중복 저장 방지)
//   POST { action: 'basis', clientKey, basis: g1|g2|kice3, suggested? }      지도의 기준 고르기 · 바꾸기(학습자가 고른다 — 학년을 묻지 않는다)
//   POST { action: 'basis_goal', clientKey, basis: g1|g2, grade, date, weeklyMinutes }   고1 · 고2 기준의 목표(고3 · 수능은 기존 목표 API)
//   POST { action: 'place_check' } → 410(닫은 경로 — 문항을 배치하지 않는다)
//   POST { action: 'lesson_start' | 'lesson_finish', lessonId, explanationOpened? }   교재 꼭지의 시작 · 끝(은행 함수 · 학습자 세션)
//   POST { action: 'lesson_grade', lessonId, itemId, answer }                       교재 꼭지 문항 채점(bank_grade_item — 판정은 은행 함수 하나)
//   GET · 'plan' 응답에는 bank(칸마다 고를 수 있는 교재 · 이번 주에 할 것)가 함께 온다. 교재의 풀이는 칸 상태 · 판정에 들어가지 않는다
// 목표(등급 · 목표일 · 주간 시간)는 기존 PUT /api/csat/diagnosis/map/goal, 답 45개는 기존 POST /api/csat/diagnosis/sessions(flags 포함)을 그대로 쓴다.

import { NextResponse } from 'next/server'

import { todayKst } from '@/lib/csat/diagnosis/payload'
import { loadCurrentBasis } from '@/lib/csat/map/v5/load'
import { failure, learnerContext, readJson } from '@/lib/csat/diagnosis/route-helpers'
import { CheckInputError, loadShortChecksView, skipCheck, startCheck, submitCheck } from '@/lib/csat/map/v5/check-server'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { BankInputError, bankClient, lessonFinish, lessonGrade, lessonStart, loadBankViewSafe } from '@/lib/csat/map/v5/bank-server'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { evidenceSheetsOf } from '@/lib/csat/map/v5/goal-evidence'
import type { Basis } from '@/lib/csat/map/v5/definition'
import { basicsImpactOf, chooseAfterCheck, chooseBasis, keepAllCollecting, chooseCheckMethod, precheckSheet, saveBasisGoal, GoalReachClosedError, GoalReachInputError, goalNow, keepPlan, loadGoalReachView, markDone, placeCheck, savePlan, saveRecordMeta, saveScoreRecord } from '@/lib/csat/map/v5/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** 화면의 교재 부분 — 계획 단계에서만 읽는다. 교재 읽기만 실패하면 저장 · 목표 응답은 그대로 내고 교재는 failed 로(S51 · 저장은 이미 끝났다) */
async function bankOf(view: GoalReachView | undefined, basis: Basis) {
  return view?.stage === 'ready' ? loadBankViewSafe(await bankClient(), basis, view) : null
}
const needSession = async () => { const db = await bankClient(); if (!db) throw new BankInputError('로그인 정보를 확인하지 못했어요'); return db }

const off = () => NextResponse.json({ error: '지금은 쓸 수 없는 화면이에요' }, { status: 404 })

/**
 * 지나온 길(?asOf=<그 응답지의 본 시각>) — 같은 화면 한 벌 계산(loadGoalReachView)을 그 시각으로 부른 것뿐이다(새 계산 없음 · 읽기만).
 * 그 시각에 있던 응답지의 시각만 받는다. 목표 · 계획은 지금 것 그대로라 길(자리 · 안정 · 「먼저」)만 화면에 쓴다.
 */
async function pastView(asOfRaw: string) {
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  const t = Date.parse(asOfRaw)
  const now = goalNow()
  if (!Number.isFinite(t) || t > now.getTime()) return NextResponse.json({ error: '시각이 맞지 않아요' }, { status: 400 })
  const { view, data } = await loadGoalReachView(ctx.db, ctx.userId, new Date(t))
  const own = (data.records ?? []).some((r) => r.kind === 'exam' && Date.parse(r.takenAt) === t)
  if (!own) return NextResponse.json({ error: '내 응답지의 시각이 아니에요' }, { status: 400 })
  let sheets: ReturnType<typeof evidenceSheetsOf> = []
  try { sheets = evidenceSheetsOf(data.records ?? [], view) } catch { /* 길만 그린다 */ }
  return NextResponse.json({ view, sheets }, { headers: { 'cache-control': 'no-store' } })
}

export async function GET(req: Request) {
  if (!isV5()) return off()
  const asOf = new URL(req.url).searchParams.get('asOf')
  if (asOf) { try { return await pastView(asOf) } catch (e) { return failure(e) } }
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) return ctx
  try {
    const now = goalNow()
    const { view, data } = await loadGoalReachView(ctx.db, ctx.userId, now)
    // sheets = 화면(page)이 길을 그릴 때 쓰는 응답지 자리별 정오와 같은 값 — 저장 장면이 저장 뒤의 길을 다시 그린다(문항 글 · 고른 답은 없음)
    let sheets: ReturnType<typeof evidenceSheetsOf> = []
    try { sheets = evidenceSheetsOf(data.records ?? [], view) } catch { /* 없으면 장면은 채점까지만 그린다 */ }
    return NextResponse.json({ view, sheets, checks: await loadShortChecksView(ctx.db, ctx.userId, now, data.basis.current ?? 'kice3'), basicsImpact: basicsImpactOf(data, now), bank: await bankOf(view, data.basis.current ?? 'kice3') }, { headers: { 'cache-control': 'no-store' } })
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
      case 'plan': { const out = await savePlan(ctx.db, ctx.userId, body, now); return NextResponse.json({ ...out, bank: await bankOf(out.view, out.view?.basis ?? 'kice3') }) }
      case 'lesson_start': return NextResponse.json(await lessonStart(await needSession(), body))
      case 'lesson_grade': return NextResponse.json(await lessonGrade(await needSession(), body))
      case 'lesson_finish': return NextResponse.json(await lessonFinish(await needSession(), body))
      case 'keep_plan': return NextResponse.json(await keepPlan(ctx.db, ctx.userId, now))
      case 'done': return NextResponse.json(await markDone(ctx.db, ctx.userId, body, now))
      case 'after_check': return NextResponse.json(await chooseAfterCheck(ctx.db, ctx.userId, body, now))
      case 'after_check_keep_all': return NextResponse.json(await keepAllCollecting(ctx.db, ctx.userId, body, now))
      // 짧은 확인은 지금 고른 기준의 값에 견준다(트랙 A 의 기준별 값) — 기준은 서버가 읽는다(화면이 보낸 값을 쓰지 않는다)
      case 'check_start': return NextResponse.json(await startCheck(ctx.db, ctx.userId, body, await loadCurrentBasis(ctx.db, ctx.userId)), { headers: { 'cache-control': 'no-store' } })
      case 'check_submit': return NextResponse.json(await submitCheck(ctx.db, ctx.userId, body, now, await loadCurrentBasis(ctx.db, ctx.userId)))
      case 'check_skip': return NextResponse.json(await skipCheck(ctx.db, ctx.userId, body, now, await loadCurrentBasis(ctx.db, ctx.userId)))
      // 본 날짜의 상한은 실제 오늘(점수만 넣기와 같다 — 저장 API 도 실제 시각으로 본다)
      case 'sheet_precheck': return NextResponse.json(await precheckSheet(ctx.db, ctx.userId, body, new Date()), { headers: { 'cache-control': 'no-store' } })
      case 'check_method': return NextResponse.json(await chooseCheckMethod(ctx.db, ctx.userId, body, now))
      case 'basis': return NextResponse.json(await chooseBasis(ctx.db, ctx.userId, body))
      case 'basis_goal': return NextResponse.json(await saveBasisGoal(ctx.db, ctx.userId, body, todayKst(new Date())))
      case 'place_check': return NextResponse.json(await placeCheck())
      default: return NextResponse.json({ error: '입력 형식이 맞지 않아요' }, { status: 400 })
    }
  } catch (e) {
    if (e instanceof GoalReachClosedError) return NextResponse.json({ error: e.message, code: 'closed' }, { status: 410 })
    if (e instanceof BankInputError) return NextResponse.json({ error: e.message }, { status: 400 })
    if (e instanceof CheckInputError) return NextResponse.json({ error: e.message }, { status: 400 })
    if (e instanceof GoalReachInputError) return NextResponse.json({ error: e.message }, { status: 400 })
    return failure(e)
  }
}
