// apps/web/src/lib/play-content/ghost-run.ts
// 놀이터 「지난번의 나」(일반 아케이드 Ghost Race 의 아이판): 남과 겨루지 않고 같은 놀이의 내 지난번 결과와만 나란히 보여 준다.
// 이 기기 브라우저에만 남는 편의 기록이다 — 숙달·별·서버 기록이 아니며, 저장이 막히면 비교 없이 이번 결과만 보인다.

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

/** 한 번에(도움 없이) 맞힌 활동만 센다. */
export const ghostPoint = (attempt: { firstCorrect: boolean | null; assisted: boolean }) => attempt.firstCorrect === true && !attempt.assisted ? 1 : 0
