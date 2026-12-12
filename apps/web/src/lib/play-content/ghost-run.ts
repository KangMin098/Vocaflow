// apps/web/src/lib/play-content/ghost-run.ts
// 놀이터 「지난번의 나」(일반 아케이드 Ghost Race 의 아이판): 남과 겨루지 않고 같은 놀이의 내 지난번 결과와만 나란히 보여 준다.
// 이 기기 브라우저에만 남는 편의 기록이다 — 숙달·별·서버 기록이 아니며, 저장이 막히면 비교 없이 이번 결과만 보인다.

import type { KidsActivity } from '@/components/kids/contracts'

export type GhostRun = { got: number; total: number }
const KEY = (mode: string) => `everyen-play-ghost:${mode}`

/** 지난번 결과를 읽는다. 없거나 깨졌거나 저장소가 막히면 null. */
export function readGhost(mode: string): GhostRun | null {
  try {
    const raw = globalThis.localStorage?.getItem(KEY(mode))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<GhostRun>
    return Number.isInteger(value.got) && Number.isInteger(value.total) && value.total! > 0 && value.got! >= 0 && value.got! <= value.total! ? { got: value.got!, total: value.total! } : null
  } catch { return null }
}

/** 이번 결과를 남긴다(실패는 조용히 무시). */
export function writeGhost(mode: string, run: GhostRun): void {
  try { globalThis.localStorage?.setItem(KEY(mode), JSON.stringify(run)) } catch { /* 저장소가 막힌 브라우저 — 비교만 빠진다 */ }
}

const BEST = (mode: string) => `everyen-play-best:${mode}`
const ratio = (run: GhostRun) => run.got / run.total

/** 이 놀이의 내 최고 기록(맞힌 비율이 가장 높았던 판). 없거나 깨졌거나 저장소가 막히면 null. */
export function readBest(mode: string): GhostRun | null {
  try {
    const raw = globalThis.localStorage?.getItem(BEST(mode))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<GhostRun>
    return Number.isInteger(value.got) && Number.isInteger(value.total) && value.total! > 0 && value.got! >= 0 && value.got! <= value.total! ? { got: value.got!, total: value.total! } : null
  } catch { return null }
}

/** 이번 판이 최고 기록을 넘으면(처음 판 포함, 0개는 제외) 남기고 true. */
export function recordBest(mode: string, run: GhostRun): boolean {
  const best = readBest(mode)
  if (run.got === 0 || (best && ratio(run) <= ratio(best))) return false
  try { globalThis.localStorage?.setItem(BEST(mode), JSON.stringify(run)) } catch { /* 저장소가 막힌 브라우저 — 기록만 빠진다 */ }
  return true
}

/**
 * 오늘의 추천 놀이: 아직 안 해 본 놀이가 있으면 그중 첫째, 다 해 봤으면 지난번 비율이 가장 낮은 놀이.
 * 남과 비교하지 않고 내 기록만 본다. 후보가 없으면 null.
 */
export function recommendMode(modes: readonly string[]): string | null {
  if (!modes.length) return null
  const fresh = modes.find(mode => !readGhost(mode))
  if (fresh) return fresh
  return [...modes].sort((a, b) => ratio(readGhost(a)!) - ratio(readGhost(b)!))[0]
}

/** 한 번에(도움 없이) 맞힌 활동만 센다. */
export const ghostPoint = (attempt: { firstCorrect: boolean | null; assisted: boolean }) => attempt.firstCorrect === true && !attempt.assisted ? 1 : 0

/**
 * 맞춤 난이도(Duolingo Birdbrain·Prodigy 적응형의 아이판): 지난번에 한 번에 맞힌 비율이 40% 미만이면 이번엔 보기를 둘로 줄인다.
 * 올리기는 하지 않는다 — 보기 수를 늘리려면 검토된 오답이 더 필요하다. 기록이 없으면 그대로.
 */
export function fitEasy(last: GhostRun | null): boolean { return !!last && last.got / last.total < 0.4 }

/** 보기 줄이기: 정답 + 첫 오답 하나만 남긴다. 줄일 수 없는 틀(규칙 찾기·순서·노출)은 그대로. */
export function easeActivity(activity: KidsActivity): KidsActivity {
  const two = <T,>(items: T[], isAnswer: (item: T) => boolean) => { const answer = items.find(isAnswer); const wrong = items.find(item => !isAnswer(item)); return answer !== undefined && wrong !== undefined ? items.filter(item => item === answer || item === wrong) : items }
  switch (activity.kind) {
    case 'spell-pick': return { ...activity, choices: two(activity.choices, value => value === activity.answer) }
    case 'missing-letter': return { ...activity, choices: two(activity.choices, item => item.letter === activity.answer) }
    case 'rhyme-match': return { ...activity, choices: two(activity.choices, word => word.word === activity.answer) }
    case 'read-pick': case 'sentence-blank': return { ...activity, choices: two(activity.choices, word => word.word === activity.target.word) }
    case 'sentence-picture': return { ...activity, choices: two(activity.choices, choice => choice.image === activity.answer) }
    default: return activity
  }
}

/**
 * 코스 연속 반짝: 끝에서부터 한 번에 맞힌 응답 활동을 센다. 노출 활동(firstCorrect=null)은 건너뛰어 끊지 않고,
 * 틀림·도움에서 멈춘다. 저장된 시도 목록에서 계산하므로 이어하기에도 같다.
 */
export function comboOf(attempts: readonly { firstCorrect: boolean | null; assisted: boolean }[]): number {
  let count = 0
  for (let index = attempts.length - 1; index >= 0; index--) {
    const attempt = attempts[index]
    if (attempt.firstCorrect === null) continue
    if (!ghostPoint(attempt)) break
    count += 1
  }
  return count
}

/** 기능별 놀이터 놀이(설계 7-4 F3 · 말하기는 K3 「보고 말하기」). */
export const SKILL_PLAY_MODES: Readonly<Record<'listen' | 'speak' | 'read' | 'write', readonly string[]>> = {
  listen: ['learned-listen', 'sound-compare', 'minimal-pair', 'rhyme-match', 'odd-one-out', 'sentence-picture'],
  speak: ['learned-say'],
  read: ['learned-read', 'initial-sort', 'read-match', 'read-pick', 'sentence-blank', 'sentence-build', 'sight-pop', 'scene-order'],
  write: ['case-match', 'letter-tiles', 'missing-letter', 'spell-pick', 'word-change'],
}

/** 이번 주 가장 덜 자란 기능의 놀이가 있으면 그중에서, 없으면 전체에서 추천한다. */
export function recommendForSkill(modes: readonly string[], skill: keyof typeof SKILL_PLAY_MODES | null | undefined): string | null {
  const focused = skill ? modes.filter(mode => SKILL_PLAY_MODES[skill].includes(mode)) : []
  return recommendMode(focused.length ? focused : modes)
}
