// apps/web/src/components/kids/PlayBuddy.tsx
// 안내 친구 = 핍 하나(2026-12-12 마스코트 단일화 · 보보 은퇴). 상황별 포즈 원화(ChatGPT 생성 · scripts/kids/pip-pose-image-prompts.json).
// 장식이다(aria-hidden). 움직임 줄이기 설정에서는 CSS 가 흔들림을 끈다.
export type PipPose = 'point' | 'cheer' | 'think' | 'listen' | 'talk' | 'sleep'
const MOOD_POSE: Record<'happy' | 'cheer', PipPose> = { happy: 'point', cheer: 'cheer' }

export function PlayBuddy({ size = 96, mood = 'happy', pose, className = '' }: { size?: number; mood?: 'happy' | 'cheer'; pose?: PipPose; className?: string }) {
  const shown = pose ?? MOOD_POSE[mood]
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`play-buddy play-pip ${className}`} data-mood={mood} data-pose={shown} src={`/kids/pip-pose-${shown}.webp`} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
}
