// apps/web/src/lib/play-factory/loop-check.ts
// 확인 활동(check.method 8종) 판정 — 순수 함수. React·시계 없음.
// CheckActivityPreview(관리자 미리보기)가 쓰며, 판정 결과와 설명 문구를 같이 돌려준다.
import type { LoopValue, PageNoteItem, PageNotes } from './guide-pack'

export type CheckAnswer = LoopValue | LoopValue[]
export interface CheckVerdict { ok: boolean; detail: string }

/** 정답 한 값과 고른 값 비교 — 앞뒤 공백·대소문자 무시. 정답이 배열이면 늘 거짓. */
export function sameValue(answer: CheckAnswer, value: LoopValue): boolean {
  return typeof answer !== 'object' && String(answer).trim().toLowerCase() === String(value).trim().toLowerCase()
}

/** 누르기 토글 — 있으면 빼고 없으면 뒤에 붙인다. */
export function toggleIndex(list: readonly number[], i: number): number[] {
  return list.includes(i) ? list.filter((x) => x !== i) : [...list, i]
}

/** tap_count — 누른 점 개수가 정답 수와 같은가. */
export function judgeTapCount(answer: CheckAnswer, tapped: readonly number[]): CheckVerdict {
  return { ok: Number(answer) === tapped.length, detail: `센 수 ${tapped.length} · 정답 ${String(answer)}` }
}

/** tap_find — 고른 점의 이름이 정답인가. pick 이 null 이면 판정 전(ok 거짓, detail 빈 값). */
export function judgeTapFind(answer: CheckAnswer, items: readonly PageNoteItem[], pick: number | null): CheckVerdict {
  const it = pick !== null ? items[pick] : undefined
  if (!it) return { ok: false, detail: '' }
  return { ok: sameValue(answer, it.label), detail: `고른 것 ${it.label} · 정답 ${String(answer)}` }
}

/** drag_group — 정답 묶음 이름에 속한 점 번호들. */
export function dragGroupTargets(items: readonly PageNoteItem[], answer: CheckAnswer): number[] {
  const target = String(answer).trim().toLowerCase()
  return items.map((it, i) => (it.group !== undefined && String(it.group).trim().toLowerCase() === target ? i : -1)).filter((i) => i >= 0)
}

/** drag_group — 바구니가 정답 묶음과 정확히 같은가(빈 묶음은 늘 오답). */
export function judgeDragGroup(items: readonly PageNoteItem[], answer: CheckAnswer, bin: readonly number[]): CheckVerdict {
  const want = dragGroupTargets(items, answer)
  const ok = want.length > 0 && want.length === bin.length && want.every((i) => bin.includes(i))
  return { ok, detail: `모은 것 ${bin.length} · 「${String(answer)}」 ${want.length}개` }
}

/** page_turn — 고를 수 있는 이름(중복 제거, 처음 나온 차례). */
export function pageTurnLabels(items: readonly PageNoteItem[]): string[] {
  return [...new Set(items.map((i) => i.label))]
}

/** page_turn · side_by_side — 고른 이름이 정답인가. */
export function judgePick(answer: CheckAnswer, pick: string | null): CheckVerdict {
  return { ok: pick !== null && sameValue(answer, pick), detail: `고른 것 ${pick ?? ''} · 정답 ${String(answer)}` }
}

/** side_by_side — 견줄 두 이름: 주석의 첫 짝, 없으면 점 앞의 둘, 그것도 없으면 null. */
export function sideBySidePair(items: readonly PageNoteItem[], notes: PageNotes | undefined): [string, string] | null {
  return notes?.pairs?.[0] ?? (items.length >= 2 ? [items[0].label, items[1].label] : null)
}

/** order_scenes — 정답 기준 차례: 주석 order, 없으면 점 이름 차례. */
export function orderScenesBase(items: readonly PageNoteItem[], notes: PageNotes | undefined): string[] {
  return notes?.order?.length ? [...notes.order] : items.map((i) => i.label)
}

/** order_scenes — 출발 차례. 한 칸 돌려 기준과 다르게 시작(무작위 아님: 재현 가능). */
export function orderScenesStart(base: readonly string[]): string[] {
  return base.length > 1 ? [...base.slice(1), base[0]] : [...base]
}

/** order_scenes — i 와 j 자리 바꾸기. 범위 밖이면 null(바꾸지 않음). */
export function swapOrder(order: readonly string[], i: number, j: number): string[] | null {
  if (j < 0 || j >= order.length) return null
  const o = [...order]
  ;[o[i], o[j]] = [o[j], o[i]]
  return o
}

/** order_scenes — 놓은 차례가 정답 배열과 같은가. 정답이 배열이 아니면 늘 오답. */
export function judgeOrderScenes(answer: CheckAnswer, order: readonly string[]): CheckVerdict {
  const want = Array.isArray(answer) ? answer.map(String) : []
  return { ok: want.length > 0 && want.join('|') === order.join('|'), detail: `놓은 차례 ${order.join(' → ')} · 정답 ${want.join(' → ')}` }
}

/** rechoose — 읽은 뒤 다시 고른 답만 채점(처음 답은 채점 안 함). */
export function judgeRechoose(answer: CheckAnswer, first: string | null, second: string | null): CheckVerdict {
  return { ok: second !== null && sameValue(answer, second), detail: `처음 ${first ?? '-'} → 다시 ${second ?? ''} · 정답 ${String(answer)}` }
}

/** table_place — 표의 칸(묶음 이름, 중복 제거). */
export function tablePlaceGroups(items: readonly PageNoteItem[]): string[] {
  return [...new Set(items.map((i) => i.group).filter((g): g is string => !!g))]
}

/** table_place — 모든 점이 제 묶음 칸에 놓였는가(점이 없으면 오답). */
export function judgeTablePlace(items: readonly PageNoteItem[], put: Readonly<Record<number, string>>): CheckVerdict {
  const right = items.filter((it, i) => put[i] === it.group).length
  return { ok: items.length > 0 && right === items.length, detail: `${right}/${items.length} 맞게 놓음` }
}
