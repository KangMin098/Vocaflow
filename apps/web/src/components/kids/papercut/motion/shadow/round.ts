// apps/web/src/components/kids/papercut/motion/shadow/round.ts
// 그림자 극장의 셈 — 장면을 아이가 놓은 차례대로 상영한다. 맞고 틀림이 없다: 점수도, 고쳐 주기도, 기록도 없다.
import { validSceneOrder, type KidsCourse } from '@/components/kids/contracts'

export type ShadowScene = { image: string; audio: string }
/** scenes = 이야기의 차례 · shown = 아래에 놓이는 차례 */
export type ShadowLesson = { scenes: ShadowScene[]; shown: number[] }
/** 장면이 셋인 차례 놓기 활동 하나. 없으면 null */
export function shadowLesson(course: Pick<KidsCourse, 'activities'>): ShadowLesson | null {
  for (const a of course.activities) if (a.kind === 'scene-order' && a.scenes.length === 3 && validSceneOrder(a)) return { scenes: a.scenes.map(({ image, audio }) => ({ image, audio })), shown: a.shown }
  return null
}
/** 막에 건 차례. 누르면 빈 자리의 앞에서부터 걸리고, 건 것을 누르면 내려온다 */
export function toggleScene(hung: readonly number[], i: number): number[] { return hung.includes(i) ? hung.filter(n => n !== i) : [...hung, i] }
