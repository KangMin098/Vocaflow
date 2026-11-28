// packages/video-factory/src/remotion/guide/GuideFirstMoment.tsx
// 학습지도 「길」 첫 순간 — 웹 화면과 같은 장면 부품(apps/web …/goal/scene)을 프레임으로 움직인다.
// 내레이션 · 음악 · 자막 문장 없음. 화면 글은 부품의 이름표와 숫자뿐. 자료는 inputProps(GuideSceneData).
import React from 'react'
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion'
import { GuideScene, sceneHeight } from '../../../../../apps/web/src/components/csat/goal/scene'
import type { GuideSceneData } from '../../../../../apps/web/src/components/csat/goal/scene/types'

export const GUIDE_FPS = 30
export const GUIDE_SECONDS = 14
export type GuideFirstMomentProps = { data: GuideSceneData }

/** 웹과 같은 곡선(--ease-out-quint). 영상은 손가락이 없으므로 화면보다 조금 길게(0.6s). */
const EASE = Easing.bezier(0.22, 1, 0.36, 1)

export const GuideFirstMoment: React.FC<GuideFirstMomentProps> = ({ data }) => {
  const frame = useCurrentFrame()
  const { fps, width, height } = useVideoConfig()
  const opt = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE } as const
  // 0–2s 길 · 2–2.6s 칸이 커짐 · 2.6–6.5s 응답 · 6.5–7.1s 교재로 · 7.1–14s 교재
  const p = interpolate(frame, [2 * fps, 2.6 * fps], [0, 1], opt) + interpolate(frame, [6.5 * fps, 7.1 * fps], [0, 1], opt)
  const pad = 16
  const w = width - pad * 2
  const h = sceneHeight(data, w)
  return (
    <AbsoluteFill style={{ background: '#fff', fontFamily: '"IBM Plex Sans KR", "Noto Sans KR", sans-serif', color: '#151412' }}>
      <div style={{ position: 'absolute', left: pad, top: Math.max(pad, (height - h) / 2) }}>
        <GuideScene data={data} width={w} selected={data.firstId} p={p} />
      </div>
    </AbsoluteFill>
  )
}
