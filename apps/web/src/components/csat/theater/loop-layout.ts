// apps/web/src/components/csat/theater/loop-layout.ts
// 한 바퀴(v2) 화면 배치 판정 — 지문이 보이면 막대 지도 대신 대조를 지문 위에서, 마치기 · 다음 문항은 「얻은 것」 에서만.
import type { LoopStep } from './LoopNextBar'

/** 640 폭 이하에서만 지문이 접힌다(넓은 화면은 문제지가 늘 보인다) */
export const PAPER_FOLD_QUERY = '(max-width: 640px)'

/** 지문(문제지 글자)이 지금 화면에 보이는가 — 좁은 화면은 펼친 때만 */
export const paperVisible = (paperOpen: boolean, narrow: boolean) => paperOpen || !narrow

/** 대조를 지문 위에서 할까 — 그러면 가운데 「지문 지도」 칸을 빼고 대조 칸이 그 너비까지 넓어진다. 막대 지도는 지문이 없을 때만 */
export function contrastOnPaperFor(o: { v2: boolean; contrastOn: boolean; paperShown: boolean; paperReady: boolean; mapSentences: number }) {
  return o.v2 && o.contrastOn && o.paperShown && o.paperReady && o.mapSentences > 0
}

/** 마치기 · 같은 유형 다음 문항을 감출까 — 한 바퀴 단계 중에는 「얻은 것」 에서만 낸다. 대조를 나간 뒤에는 얻은 것에 닿았는지(loopDone) */
export function loopHoldsNavFor(o: { v2: boolean; hasLoop: boolean; finished: boolean; contrastOn: boolean; step: LoopStep; loopDone: boolean }) {
  if (!o.v2 || !o.hasLoop || o.finished) return false
  return o.contrastOn ? o.step !== 'summary' : !o.loopDone
}
