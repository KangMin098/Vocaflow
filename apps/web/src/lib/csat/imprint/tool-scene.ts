// apps/web/src/lib/csat/imprint/tool-scene.ts
//
// **네 도구 — 푸는 손 넷의 입체 장면**(Blender 로 빚음 · 설계 docs/csat-learner/TOOLS3D_DESIGN.md · 만드는 법 scripts/csat/tools3d).
//   · 걸음 셋의 글자는 원장 act 를 **자른 것**이다. 여기서 방법 문장을 새로 쓰지 않는다 — 이어 붙이면 act 와 같다(회귀가 대조).
//   · 도구의 부품 셋은 각인판의 막대 셋과 같은 기록이다. 새 점수를 만들지 않고 숙달로 말하지 않는다.
import type { BoardColumn } from './board'
import { rootById, type RootId } from './roots'

/** 도구 이름 — 그림의 이름표(방법 문장이 아니다) */
export const TOOL_NAME: Readonly<Record<RootId, string>> = { R1: '옮기는 문', R2: '방향 전환기', R3: '고리 열차', R4: '맞대는 판' }

/** 걸음마다 16장 × 3 = 48장, 가로 6칸. scripts/csat/tools3d/build.py 의 FRAMES 와 같다 */
export const TOOL_FRAMES = 48
export const TOOL_COLS = 6
export const TOOL_STEPS = 3
/** 걸음 n(0~3)이 끝난 장 */
export const frameOfStep = (step: number): number => Math.round((Math.min(Math.max(step, 0), TOOL_STEPS) / TOOL_STEPS) * (TOOL_FRAMES - 1))
/** 지금 장이 몇째 걸음 안인가(0 = 아직 움직이지 않음 · 1~3) */
export const stepOfFrame = (frame: number): number => [0, 1, 2].find((n) => frame <= frameOfStep(n)) ?? TOOL_STEPS

/** 원장 act 를 자르는 자리 — 이 말 바로 뒤에서 끊는다 */
const CUT: Readonly<Record<RootId, readonly [string, string]>> = {
  R1: ['먼저 잡고,', '합친'],
  R2: ['연결사로', '먼저 정하고,'],
  R3: ['짚고', '이어'],
  R4: ['쪼개', '대어'],
}
/** 걸음 셋의 글자 — 자르는 말이 원장에 없으면(원장이 바뀌면) 빈 배열: 틀린 글자를 보이느니 보이지 않는다 */
export function toolSteps(root: RootId): string[] {
  const act = rootById(root)?.act ?? ''
  const [a, b] = CUT[root]
  const i = act.indexOf(a)
  const j = i < 0 ? -1 : act.indexOf(b, i + a.length)
  if (j < 0) return []
  return [act.slice(0, i + a.length), act.slice(i + a.length, j + b.length), act.slice(j + b.length)].map((x) => x.trim())
}

export interface ToolBuild {
  /** 부품 셋 — 받침(한 줄을 채움) · 움직임(새 문항에 혼자 맞게 씀) · 등(며칠 뒤 다시 떠올림) */
  parts: [boolean, boolean, boolean]
  /** 그림 칸 — 받침 1 · 움직임 2 · 등 4 */
  cell: number
  /** 다음 부품이 생기는 길 — 다 놓였으면 null */
  next: string | null
  /** 그림 아래 한 줄 — 다 놓여도 「다 배웠다」고 하지 않고, 막대 셋이 찬 유형 수를 말한다 */
  say: string
}
const NEXT = ['한 줄을 채우면 받침이 놓여요', '새 문항에 혼자 써서 맞히면 움직여요', '며칠 뒤 다시 떠올리면 등이 켜져요'] as const

/** 기둥(뿌리) 하나의 도구 상태 — 그 뿌리의 유형 중 하나라도 이룬 부품은 놓인다 */
export function toolBuildOf(col: Pick<BoardColumn, 'cells'>): ToolBuild {
  const parts = [0, 1, 2].map((i) => col.cells.some((c) => c.seg[i])) as ToolBuild['parts']
  const miss = parts.indexOf(false)
  const next = miss < 0 ? null : NEXT[miss]
  return { parts, cell: parts.reduce((n, on, i) => n + (on ? 1 << i : 0), 0), next, say: next ?? `부품이 다 놓였어요 · 막대가 다 찬 유형 ${col.cells.filter((c) => c.seg.every(Boolean)).length} / ${col.cells.length}` }
}
export const toolBuildLabel = (root: RootId, b: ToolBuild): string =>
  `${TOOL_NAME[root]} — ${b.parts[0] ? '받침 있음' : '받침 없음'} · ${b.parts[1] ? '움직임' : '아직 움직이지 않음'} · ${b.parts[2] ? '등 켜짐' : '등 꺼짐'}`
