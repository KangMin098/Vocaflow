// apps/web/src/components/kids/PlayBuddy.tsx
// 안내 친구 「보보」(자체 디자인 · 2026-12-10): 소문자 b 모양의 글자 몬스터.
// 통합 스타일 — 토도식 평면 원색·같은 색 진한 두께 + Endless Alphabet 식 「글자가 살아 있는」 캐릭터. 타사 캐릭터를 본뜨지 않는다.
// 장식이다(aria-hidden). 움직임 줄이기 설정에서는 CSS 가 흔들림을 끈다.
export function PlayBuddy({ size = 96, mood = 'happy', className = '' }: { size?: number; mood?: 'happy' | 'cheer'; className?: string }) {
  return <svg className={`play-buddy ${className}`} data-mood={mood} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="112" rx="34" ry="6" fill="#00000033" />
    <g className="play-buddy-body">
      {/* b 의 기둥 */}
      <rect x="22" y="8" width="26" height="84" rx="13" fill="#5526ad" />
      <rect x="22" y="4" width="26" height="82" rx="13" fill="#7b3fe4" />
      {/* b 의 둥근 배 */}
      <circle cx="64" cy="70" r="36" fill="#5526ad" />
      <circle cx="64" cy="66" r="36" fill="#7b3fe4" />
      <circle cx="64" cy="66" r="22" fill="#ff4f8b" opacity=".9" />
      {/* 눈 */}
      <g className="play-buddy-eyes">
        <circle cx="50" cy="52" r="11" fill="#fff" /><circle cx="78" cy="52" r="11" fill="#fff" />
        <circle cx="52" cy="54" r="5" fill="#2c2a4a" /><circle cx="80" cy="54" r="5" fill="#2c2a4a" />
        <circle cx="54" cy="51" r="1.8" fill="#fff" /><circle cx="82" cy="51" r="1.8" fill="#fff" />
      </g>
      {/* 입 */}
      {mood === 'cheer'
        ? <path d="M52 72 Q64 90 76 72 Z" fill="#2c2a4a" />
        : <path d="M54 74 Q64 84 74 74" fill="none" stroke="#2c2a4a" strokeWidth="4" strokeLinecap="round" />}
      {/* 더듬이 별 */}
      <path d="M35 4 L35 -6" stroke="#7b3fe4" strokeWidth="4" strokeLinecap="round" />
      <path d="M35 -14 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill="#ffc93c" transform="translate(0 4)" />
      {/* 손 */}
      <circle cx="100" cy="62" r="8" fill="#7b3fe4" /><circle cx="22" cy="74" r="7" fill="#5526ad" />
    </g>
  </svg>
}
