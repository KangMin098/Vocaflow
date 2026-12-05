// apps/web/src/lib/csat/lecture/guide-scripts.ts
//
// **길 강의 대본(L0~L7).** 글은 `.local/csat-goal-handoff/04` §5-3 그대로 — 06 §5-3 의 고칠 것만 고쳤다
// (「얘들아」 뺌 · L3 의 채운/남은 자리 수는 길 그림과 같은 수 · 학습자 값이 없으면 04 의 대체 문장).
// 새 문장을 지어 보태지 않는다. 학습자 값은 부르는 쪽(화면)이 지금 그린 자료에서 넘긴다 — 여기서는 계산하지 않는다.
//
// ⚠️ 이 파일은 `@/` 별칭을 쓰지 않는다(types.ts 와 같은 이유).

import { estimateSec } from './speakable'
import type { GuideCue, GuideLecture, GuideRole, GuideTarget } from './types'

type Line = [target: GuideTarget, role: GuideRole, text: string]

const T = {
  goal: (id: string): GuideTarget => ({ kind: 'goal', id }),
  film: (n: number): GuideTarget => ({ kind: 'film', id: `scene:${n}` }),
  sheet: (id: string): GuideTarget => ({ kind: 'sheet', id }),
  lesson: (id: string): GuideTarget => ({ kind: 'lesson', id }),
  check: (id: string): GuideTarget => ({ kind: 'check', id }),
}

/** 큐 사이 쉼 — 말끝을 비우는 자리(04 §5-1 「말끝 비워 되묻기」 400~600ms) */
const PAUSE = 500

export function buildGuide(id: string, title: string, refrain: string, action: string, lines: Line[]): GuideLecture {
  const cues: GuideCue[] = lines.map(([target, role, text], i) => {
    const segments = [{ lang: 'ko-KR' as const, text }]
    return { id: `${id}-${i + 1}`, order: i + 1, target, role, segments, est_sec: estimateSec(segments), pause_after_ms: PAUSE }
  })
  const total = Math.round(cues.reduce((a, c) => a + c.est_sec + c.pause_after_ms / 1000, 0))
  return { id, title, refrain, action, cues, total_sec_est: total }
}

/** 강의가 가리키는 요소 키(`goal:path` …) — 화면이 그린 것과 맞춰 보는 데 쓴다 */
export const guideTargetKeys = (lec: GuideLecture): string[] => [...new Set(lec.cues.map((c) => `${c.target.kind}:${c.target.id}`))]

// ── L3. 왜 이 자리가 먼저인가 ─────────────────────────────────────────────────────────────

export interface L3Values {
  /** 채운 자리 수 — 길 그림의 「채운 자리 N」과 같은 수 */
  stable: number
  /** 남은 자리 수 — 길 그림의 「남은 자리 N」과 같은 수 */
  missing: number
  /** 오늘 자리(길의 1번) */
  cellId: string
  cellName: string
  /** 이 자리 문항이 나온 회차 수 · 문항 수 · 맞힌 수 */
  sheets: number
  n: number
  correct: number
  /** 문항이 모자라 아직 정해지지 않은 자리(확인이 더 필요한 자리) */
  short: boolean
  /** 이 유형의 회당 배점 — 없으면 null */
  points: number | null
  /** 최근 회차가 이전 회차보다 더 맞았을 때 최근 회차의 맞힌 수 — 아니면 null */
  recentCorrect: number | null
}

export function lectureL3(v: L3Values): GuideLecture {
  const cell = T.goal(`cell:${v.cellId}`)
  const lines: Line[] = [
    [T.goal('path'), 'intro', `길 나왔죠. 채운 자리 ${v.stable}개, 남은 자리 ${v.missing}개.`],
    v.missing === 1
      ? [T.goal('path'), 'intro', '한 자리 남았어요. 「거의 다 왔네, 다른 것도 좀 볼까.」 아니야. 이거 하나만 봐.']
      : [T.goal('path'), 'intro', `이거 보면 무슨 생각 들어요? 「${v.missing}개 다 해야 되네. 다 조금씩 할까.」 아니야. 다 조금씩이 제일 안 돼.`],
    [cell, 'strategy', `오늘은 여기. ${v.cellName}. 왜 여기냐. 이유가 두 개예요.`],
    [T.goal('rows'), 'evidence', v.short
      ? `하나. 이 자리는 아직 문제를 ${v.n}개밖에 못 봤어요. 채웠다고도 못 채웠다고도 말을 못 해. 그래서 걸으면서 확인하는 자리예요.`
      : v.sheets <= 1
        ? `하나. 네 응답지에 드러났어. 지난 시험에서 이 자리 문제가 ${v.n}개 나왔는데 ${v.correct}개 맞혔어요. 내가 짐작한 게 아니야. 네 답이 그래.`
        : `하나. 네 응답지에 드러났어. ${v.sheets}번 시험에서 이 자리 문제가 ${v.n}개 나왔는데 ${v.correct}개 맞혔어요. 내가 짐작한 게 아니야. 네 답이 그래.`],
  ]
  if (!v.short && v.recentCorrect !== null)
    lines.push([T.goal('rows'), 'evidence', `최근에는 ${v.recentCorrect}개 맞혔어. 올라오고 있어요. 근데 합쳐서 ${v.correct}/${v.n}, 아직 안정 전이야. 그래서 한 번 더 보는 거예요.`])
  lines.push(
    [T.goal('points'), 'evidence', v.points
      ? `둘. 남은 자리 중에 이 유형이 시험 한 번에 걸린 점수가 제일 커. 정확히 말할게요. ${v.points}점 오른다는 얘기가 아니에요. 순서 얘기야. 같은 시간이면 큰 데부터 간다. 그 얘기예요.`
      : '둘. 남은 자리 중에 이 유형이 시험에서 차지하는 몫이 제일 커. 점수가 오른다는 얘기가 아니에요. 순서 얘기야.'],
    [T.goal('next'), 'wrapup', '그래서 지도는 이렇게만 가요. 필요한 자리만. 큰 것부터. 하나씩. 오늘은 이 자리 꼭지 하나예요. 풀기 눌러요. 필요한 자리만, 큰 것부터, 하나씩.'],
  )
  return buildGuide('L3', '왜 이 자리가 먼저예요?', '필요한 자리만. 큰 것부터. 하나씩.', '꼭지 풀기', lines)
}
