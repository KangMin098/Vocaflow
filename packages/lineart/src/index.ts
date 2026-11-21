// packages/lineart/src/index.ts
// 브라우저 번들 입구 — 무대 · 계획 · 타입 · 이름 목록. zod 검증은 '@vocaflow/lineart/schema'(서버 전용)에.
export { createLineArtStage, type LineArtStage, type StageOptions } from './stage'
export {
  planLine, clampLine, sceneOfLine, modelAt, applyPlanToModel, enterSceneModel, applyInstant, faceEachOther,
  type LinePlan, type SetLineOptions, type StagePos, type SceneModel, type ActorModel,
} from './director'
export * from './registry'
export type { LineArtSpec, LineSpec, SceneSpec, ActorInit, Action, ActorAction, StageAction, Cam } from './spec'
export { DEFAULT_CAM } from './spec'
