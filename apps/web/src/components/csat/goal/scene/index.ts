// apps/web/src/components/csat/goal/scene/index.ts
// 순수 SVG 부품만 내보낸다(화면 · 영상 공용). 자료 만들기(scene-data.ts)는 웹 전용이라 여기서 내보내지 않는다.
export { GuideScene } from './GuideScene'
export { RoadPath } from './RoadPath'
export { ResponseMarks, Mark } from './ResponseMarks'
export { BookPiece } from './BookPiece'
export { WalkScene, walkHeight, type WalkData } from './WalkScene'
export { sceneLayout, sceneHeight, hitBoxes } from './layout'
export type { GuideSceneData, SceneCell, SceneSheet, SceneBook, SceneLesson } from './types'
