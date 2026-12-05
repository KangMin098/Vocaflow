// apps/web/src/lib/csat/map/v5/outlook-says.ts
//
// 「계획 진행」 · 배분 부족 · 목표 줄에서 화면이 하는 말 — 순수 함수. **계산값(칸 상태 · 점검 판정 · 계획 · 전망)은 바꾸지 않는다.**
// 화면 한 벌(GoalReachView)에 이미 있는 사실만 읽어, 전망 규칙이 말하지 못하는 경우의 표시만 고친다(작업 F B-1 · 요청 S-1 · S-2 · S-3 · S-8).
//   S-1 채울 칸 0 인데 실제 점수가 목표 미만 — 「채울 칸이 남아 있지 않아요」 대신 그 까닭(필요 칸 기준표가 없음 / 칸은 다 안정인데 점수가 아직)
//   S-2 계획을 시작한 뒤 2주가 지났는데 그 뒤로 넣은 응답지가 없다 · 또는 지금 열린 점검이 전부 「자료 부족」 — 그 사실을 첫 사유로
// 제목의 이름(순조 · 주의 · 손볼 때)은 용어표(정본 §0-1)의 것이라 바꾸지 않는다 — 이름을 더하는 것은 정본 제안(B1_CANON_PROPOSALS.md P-2).
//   S-3 목표일까지 남은 주가 한 칸 주기(2주)보다 짧다 — 「주간 시간 늘리기」 를 빼고 그 까닭을 말한다
//   S-8 실제 점수가 이미 목표 등급보다 높다 — 그 사실을 말한다
//   LONG_B 5 관리 고리 — 2주 점검을 2주 넘게 안 고름 · 4주 넘게(오래 쉼) · 지난 주기 계획을 절반도 못 함: 그 사실을 첫 사유로 · 「진행이 계획을 따라가고 있어요」 는 뺀다

import type { GoalReachView } from './compose'
import { marginCells, type CellId, type Grade } from './definition'
import { BASELINE } from './plan'
import { STALL_LEVERS, stallSays } from './stall'

/** 전망 규칙의 「채울 칸이 없음」 사유(check.ts outlook 의 문구) — 이 문장을 다른 말로 바꿔 보여 줄 때 찾는다 */
export const NO_CELLS_REASON = '채울 칸이 남아 있지 않아요 — 실제 시험 점수로 확인해요'
export const WEEKLY_LEVER = '주간 시간 늘리기'
/** 전망 규칙의 「순조」 사유(check.ts outlook) — 관리 고리의 사실이 있으면 이 문장은 맞지 않아 뺀다 */
export const ON_TRACK_REASON = '계획한 칸이 남은 기간의 주마다 나뉘어 들어가고(배분), 진행이 계획을 따라가고 있어요'
/** 2주 점검을 이만큼 넘게 안 고르면 말한다 · 이만큼이면 「오래 쉼」 */
export const CHECK_WAIT_DAYS = 14
/** 계획을 저장하기 전의 「순조」 사유 — 배분은 되지만 아직 진행은 없다(LONG_B 4) */
export const UNSAVED_PLAN_REASON = '계획한 칸이 남은 기간의 주마다 나뉘어 들어가요(배분) — 계획을 저장하면 시작해요'
export const LONG_BREAK_DAYS = 28
const DAY = 86_400_000
/** S-3 의 말 — 남은 주는 온전한 주로 내림한 값이라(엿새 남으면 0주) 주 수를 적지 않고 「2주가 안 남아」 로 말한다 */
export const PERIOD_SHORT_SAYS = `목표일까지 ${BASELINE.weeksPerCell}주가 안 남아 한 칸 주기(${BASELINE.weeksPerCell}주)가 들어가지 않아요 — 주간 시간을 늘려도 배분되지 않아요`

export interface OutlookSays {
  reasons: string[]
  levers: string[]
  /** 왜 바꿔 말했는가(테스트 · data 속성용) — 없으면 null */
  why: 'no_table' | 'cells_met_score_short' | 'no_new_sheet' | 'long_break' | 'checks_waiting' | 'plan_behind' | 'stalled' | null
}

/** 계획을 시작한 날(굳은 계획의 첫 주) — 없으면 null */
const planStart = (v: GoalReachView): string | null => (v.planFrozen && v.alloc && v.alloc.weeks.length ? v.alloc.weeks[0].startsOn : null)
/** 남은 주가 한 칸 주기보다 짧아 어떤 주간 시간으로도 배분되지 않는가 */
export const periodTooShort = (v: GoalReachView): boolean => v.alloc !== null && v.alloc.coverage < 1 && v.alloc.weeksAvailable < BASELINE.weeksPerCell

export function outlookSays(v: GoalReachView, targetGrade: Grade | null): OutlookSays | null {
  const o = v.outlook
  if (!o) return null
  let reasons = [...o.reasons], levers = [...o.levers], why: OutlookSays['why'] = null
  // S-1 — 채울 칸 0 인데 점수는 목표 미만
  if (v.gap && v.gap.order.length === 0 && v.reached.scoreMet === false && targetGrade !== null) {
    const noTable = marginCells(targetGrade, v.basis).length === 0
    why = noTable ? 'no_table' : 'cells_met_score_short'
    const say = noTable
      ? `이 기준에는 ${targetGrade}등급에 필요한 칸 기준표가 아직 없어요 — 칸으로는 채울 곳을 말할 수 없고, 실제 시험 점수로만 확인해요`
      : '목표 등급에 필요한 칸은 모두 안정인데 실제 시험 점수는 아직 목표 등급 아래예요 — 다음 응답지 점수로 확인해요'
    reasons = reasons.map((r) => (r === NO_CELLS_REASON ? say : r))
    if (!reasons.includes(say)) reasons.unshift(say)
  }
  // S-2 — 계획 뒤로 확인할 응답지가 없다(점검은 응답지로만 판단한다)
  const start = planStart(v)
  const noSheetSince = start !== null && Date.parse(v.asOf) - Date.parse(`${start}T00:00:00Z`) >= BASELINE.weeksPerCell * 7 * DAY && (v.current.takenAt === null || v.current.takenAt.slice(0, 10) <= start)
  const openAllShort = v.checkpoints.length > 0 && v.checkpoints.every((c) => c.result.outcome === 'insufficient' || c.result.outcome === 'collecting')
  if (why === null && o.level === 'on_track' && v.gap && v.gap.order.length > 0 && (noSheetSince || openAllShort)) {
    why = 'no_new_sheet'
    reasons = [noSheetSince ? '계획을 시작한 뒤로 넣은 응답지가 없어요 — 칸이 채워졌는지는 응답지로만 판단해요' : '점검할 칸의 문항이 든 응답지가 아직 부족해요 — 칸이 채워졌는지는 응답지로만 판단해요', ...reasons]
    levers = [...new Set(['추천 회차를 풀고 응답지 넣기', ...levers])]
  }
  // B-W26 낮음 — 진행률은 끝난 지난주만 센다. 이번 주에 마친 꼭지가 0% 옆에 보이면 어긋나 보이니 무엇을 센 것인지 붙인다(값은 그대로)
  reasons = reasons.map((r) => (/^지난주 계획한 칸의 \d+%를 마쳤어요$/.test(r) ? `${r}(이번 주에 마친 꼭지는 이 주가 끝나면 셈에 들어가요)` : r))
  // LONG_B 4 — 계획을 아직 저장하지 않았는데 「진행이 계획을 따라가고 있어요」 는 맞지 않는다(배분만 말한다)
  if (!v.planFrozen && v.stage === 'ready') reasons = reasons.map((x) => (x === ON_TRACK_REASON ? UNSAVED_PLAN_REASON : x))
  // LONG_B 5 — 관리 고리: 점검을 오래 안 고름(다음 주기가 안 열린다) · 오래 쉼 · 지난 주기 계획을 절반도 못 함
  const care = careOf(v)
  if (care.length) {
    reasons = [...care.map((c) => c.say), ...reasons.filter((x) => x !== ON_TRACK_REASON)]
    levers = [...new Set([...care.flatMap((c) => c.levers), ...levers])]
    why = why ?? care[0].why
  }
  // S-3 — 남은 주가 2주보다 짧으면 시간을 늘려도 배분되지 않는다
  if (periodTooShort(v)) {
    levers = levers.filter((l) => l !== WEEKLY_LEVER)
    const say = PERIOD_SHORT_SAYS
    if (!reasons.includes(say)) reasons.push(say)
  }
  // 17:35 ⑤(R10) — 같은 뜻을 두 번 말하지 않는다: 「분량 줄이기」 와 「계획 다시 세우기(분량 줄이기)」 가 함께 나오면 괄호 쪽 하나만(제안 · 판정 값은 그대로)
  levers = levers.filter((l) => !levers.some((m) => m !== l && m.includes(`(${l})`)))
  return { reasons, levers, why }
}

/** 관리 고리의 사실(LONG_B 5) — 화면 한 벌의 2주 점검(기준일 · 실행 점검)만 읽는다. 무거운 것부터 */
export function careOf(v: GoalReachView): { why: 'long_break' | 'checks_waiting' | 'plan_behind' | 'stalled'; say: string; levers: string[] }[] {
  if (v.stage !== 'ready') return []
  // S52 — 채울 칸이 두 주기째 줄지 않음(스위치가 켜져 compose 가 v.stall 을 셌을 때만)
  const stalled = v.stall ? [{ why: 'stalled' as const, say: stallSays(v.stall), levers: [...STALL_LEVERS] }] : []
  if (v.checkpoints.length === 0) return stalled
  const out: ReturnType<typeof careOf> = []
  const oldest = v.checkpoints.map((c) => c.dueOn).sort()[0]
  const waited = Math.floor((Date.parse(v.asOf) - Date.parse(`${oldest}T00:00:00Z`)) / DAY)
  if (waited >= LONG_BREAK_DAYS) out.push({ why: 'long_break', say: `2주 점검이 ${Math.floor(waited / 7)}주째 그대로예요 — 오래 쉬었다면 응답지 한 장을 넣고 점검을 고른 뒤 계획을 다시 세워요. 남은 기간에 맞춰 다시 나눠요`, levers: ['응답지 한 장 넣기', '2주 점검 고르기', '계획 다시 세우기(분량 줄이기)'] })
  else if (waited >= CHECK_WAIT_DAYS) out.push({ why: 'checks_waiting', say: `2주 점검을 ${Math.floor(waited / 7)}주째 기다리고 있어요 — 점검을 고르면 다음 주기의 「이번 주에 할 것」 이 나와요`, levers: ['2주 점검 고르기'] })
  const weeks = v.checkpoints.reduce((a, c) => a + c.execution.weeks, 0), done = v.checkpoints.reduce((a, c) => a + c.execution.done, 0)
  if (weeks > 0 && done * 2 < weeks) out.push({ why: 'plan_behind', say: `지난 주기에 계획한 칸 × 주 ${weeks}개 가운데 ${done}개를 했다고 표시했어요 — 분량을 줄여 다시 세우면 남은 기간에 맞춰 나눠요`, levers: ['계획 다시 세우기(분량 줄이기)'] })
  return [...out, ...stalled]
}

/**
 * S46 — 실제 점수로는 목표 등급에 닿았는데 칸으로는 아직(도달 확인 = 점수 + 최소선 · 정본 그대로). 두 사실을 한 문장에 함께 말해
 * 「목표에 닿았다」 와 「채울 칸 8개」 가 서로 어긋나 보이지 않게 한다. 아니면 null.
 */
export function scoreMetCellsLeftSays(v: GoalReachView, targetGrade: Grade | null): string | null {
  if (v.stage !== 'ready' || targetGrade === null || v.reached.scoreMet !== true || v.reached.cellsMet || !v.gap || v.gap.order.length === 0) return null
  const left = v.gap.order.length
  return `최근 실제 시험 점수는 목표 등급(${targetGrade}등급) 조건을 채웠어요. 다만 그 등급을 안정적으로 받으려면 채울 칸이 ${left}개 남았어요 — 칸은 다음 응답지로 하나씩 확인해요.`
}

/**
 * LONG_B 3단계(스위치 CSAT_MAP_REACH_RULE=judgeable 일 때만 gap.unjudgeable 이 있다) — 응답지로 확인할 수 없는 칸을 정직하게 말한다.
 * 「다음 응답지로 확인해요」 라고 약속하지 않는다: 그 칸은 시험마다 문항이 거의 없어 응답지 6장을 모아도 3문항이 안 된다.
 */
export function unjudgeableSays(v: GoalReachView, name: (cell: CellId) => string): string | null {
  const cells = v.gap?.unjudgeable ?? []
  if (v.stage !== 'ready' || cells.length === 0) return null
  return `${cells.map((c) => `「${name(c)}」`).join(', ')} 칸은 시험마다 문항이 거의 없어 응답지로는 확인할 수 없어요 — 목표 도달은 나머지 칸과 실제 시험 점수로 봐요.`
}

/** S-8 — 실제 점수의 등급이 이미 목표보다 높을 때 목표 줄에 붙이는 말(아니면 null) */
export function aboveTargetSays(v: GoalReachView, targetGrade: Grade | null): string | null {
  if (targetGrade === null || v.current.grade === null || v.current.grade >= targetGrade) return null
  return `가장 최근 실제 시험은 ${v.current.grade}등급으로, 목표(${targetGrade}등급)보다 이미 높아요 — 목표 등급을 올리면 다음 등급에 필요한 칸을 안내해요.`
}

/**
 * B-W26 — judgeable3(skipBelow) 가 도달 최소선에서 뺀 칸을 이름으로 말한다(표시만 · 판정값은 그대로). 뺀 칸이 없으면 null.
 * unjudgeable(judgeable · judgeable2)과 달리 이 칸은 응답지가 쌓이면 다시 판단에 들어온다.
 */
export function reachSkippedSays(v: GoalReachView, name: (cell: CellId) => string): string | null {
  const cells = v.gap?.reachSkipped ?? []
  if (v.stage !== 'ready' || cells.length === 0) return null
  return `${cells.map((c) => `「${name(c)}」`).join(', ')} 칸은 지금 응답지에 문항이 아직 적어(자료 부족) 목표 도달 판단에서 뺐어요 — 응답지를 더 넣어 문항이 모이면 다시 판단에 넣어요.`
}

/**
 * B-W26 — 도달 표시와 남은 채울 칸이 같은 화면에 있을 때, 도달 판단이 무엇을 센 것인지 말한다(표시만).
 * 도달은 목표 등급의 「꼭 필요한 칸(딱 맞춘 판)」 으로 보고, 「필요 칸 N개 중 M개 안정」 은 넉넉히 잡은 필요 칸(여유 판)을 센 수다.
 */
export function reachedCellsLeftSays(v: GoalReachView): string | null {
  if (v.stage !== 'ready' || !v.reached.cellsMet || !v.gap || v.gap.order.length === 0) return null
  const gap = v.gap
  const step = gap.steps.find((s) => s.grade === gap.targetGrade)
  if (!step) return null
  const skipped = (gap.reachSkipped ?? gap.unjudgeable ?? []).length
  const skipText = skipped > 0 ? `(문항이 적어 뺀 ${skipped}칸은 빼고)` : ''
  return `도달 판단은 ${step.grade}등급에 꼭 필요한 칸 ${step.exactTotal - skipped}개${skipText}로 봐요. 아래 「필요 칸 ${step.marginTotal}개 중 ${step.marginStable}개 안정」 은 넉넉히 잡은 필요 칸 전체를 센 것이고, 남은 칸 ${gap.order.length}개는 목표 등급을 더 안정적으로 받기 위해 채우는 칸이에요 — 도달 표시와는 따로 봐요.`
}
