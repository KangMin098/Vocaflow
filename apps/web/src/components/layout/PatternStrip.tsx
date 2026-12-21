// apps/web/src/components/layout/PatternStrip.tsx
//
// Tines 무늬 띠 — 참조 홈의 머리 아래 무늬 줄처럼, 허브 머리와 본문을 그림 띠로 가른다.
// band-scatter(책 · 연필 · 헤드폰 · 말풍선) 윗줄을 760px 로 줄여 가로로 잇는다. 장식이라 aria-hidden.
// 모션: 화면에 들어올 때 도착(vf-illo-view — reduced-motion 에서는 페이드만). PC 만 그린다.

type Props = { tone?: 'lavender' | 'green' | 'peach'; className?: string }

const TONE_BG = {
  lavender: 'bg-[var(--tint-lavender)]',
  green: 'bg-[var(--tint-green)]',
  peach: 'bg-[var(--tint-peach)]',
} as const

export function PatternStrip({ tone = 'lavender', className = '' }: Props) {
  return (
    <div
      aria-hidden
      data-pattern-strip
      className={`vf-illo-view pointer-events-none hidden h-[88px] rounded-[20px] ${TONE_BG[tone]} bg-[length:760px_auto] bg-[position:0_-6px] bg-repeat-x lg:block ${className}`}
      style={{ backgroundImage: 'url(/illustrations/tines/band-scatter.webp)' }}
    />
  )
}
