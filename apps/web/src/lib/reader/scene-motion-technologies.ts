// apps/web/src/lib/reader/scene-motion-technologies.ts
import type { IllustrationMotionSpec } from './scene-motion'

export const MOTION_TECHNOLOGIES = [
  { id: 'canvas', title: 'Canvas · 기준', detail: 'GSAP 시간 제어와 원화 부분 변형. 현재 독서 화면에 연결한 방식입니다.' },
  { id: 'gpu', title: '1 · GPU 변형', detail: 'Three.js 셰이더가 물결·바람을 픽셀 단위로 연속 변형합니다. 공간별로 다른 움직임을 만들 수 있습니다.' },
  { id: 'rive', title: '2 · Rive 메시', detail: '공식 Rive CLI에서 만든 이미지 메시 애니메이션의 렌더 미리보기입니다. 현재는 MP4로 표시합니다. 웹 런타임용 .riv 내보내기에는 Rive 로그인이 필요해 직접 재생은 미연결입니다.' },
  { id: 'lottie', title: '3 · Lottie 레이어', detail: '실제 Lottie 타임라인으로 분리한 원화 영역을 이동·회전합니다. 형태 내부의 유동 변형은 제한됩니다.' },
  { id: 'video', title: '4 · 짧은 영상', detail: '같은 GPU 모션을 로컬에서 미리 렌더한 무음 MP4입니다. 영상 전달 방식 비교이며 AI 생성 영상은 아닙니다.' },
] as const
export type MotionTechnology = typeof MOTION_TECHNOLOGIES[number]['id']
export const motionTechnology = (value?: string): MotionTechnology => MOTION_TECHNOLOGIES.find(item => item.id === value)?.id ?? 'canvas'
export const sampleAsset = (spec: IllustrationMotionSpec, extension: 'json' | 'mp4' | 'rive.mp4') => `/dev-motion/${spec.id}/scene.${extension}`

/** No new engine or media is requested before the explicit observation action. */
export async function loadMotionTechnology(technology: MotionTechnology) {
  if (technology === 'gpu') return import('./scene-motion-gpu')
  if (technology === 'canvas') return import('./scene-motion-renderer')
  const { playTechnology } = await import('./scene-motion-media')
  return { playSceneMotion: (...args: Parameters<typeof import('./scene-motion-renderer').playSceneMotion>) => playTechnology(technology, ...args) }
}
