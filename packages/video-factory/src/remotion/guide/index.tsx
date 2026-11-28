// packages/video-factory/src/remotion/guide/index.tsx
// 학습지도 장면 전용 진입점 — 공장 Root(원료 JSON 필요)와 분리한다.
// 렌더: npx remotion render src/remotion/guide/index.tsx GuideFirstMoment out.mp4 --props=<json>
import React from 'react'
import { Composition, registerRoot } from 'remotion'
import { GUIDE_FPS, GUIDE_SECONDS, GuideFirstMoment, type GuideFirstMomentProps } from './GuideFirstMoment'
import sample from './default-props.json'

const GuideRoot: React.FC = () => (
  <Composition
    id="GuideFirstMoment"
    component={GuideFirstMoment}
    durationInFrames={GUIDE_SECONDS * GUIDE_FPS}
    fps={GUIDE_FPS}
    width={390}
    height={844}
    defaultProps={{ data: sample } as GuideFirstMomentProps}
  />
)

registerRoot(GuideRoot)
