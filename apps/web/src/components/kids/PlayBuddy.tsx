// apps/web/src/components/kids/PlayBuddy.tsx
// 안내 친구 「보보」(자체 디자인 · 2026-12-10, 다듬음 2026-12-11): 소문자 b 모양의 글자 몬스터.
// 통합 스타일 — 핍과 같은 평면 벡터·같은 색 진한 그림자·볼터치·하이라이트. 타사 캐릭터를 본뜨지 않는다.
// 장식이다(aria-hidden). 움직임 줄이기 설정에서는 CSS 가 흔들림을 끈다.
export function PlayBuddy({ size = 96, mood = 'happy', className = '' }: { size?: number; mood?: 'happy' | 'cheer'; className?: string }) {
  return <svg className={`play-buddy ${className}`} data-mood={mood} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <ellipse cx="62" cy="113" rx="36" ry="5" fill="#00000030" />
    <g className="play-buddy-body">
      {/* 발 */}
      <ellipse cx="44" cy="106" rx="12" ry="7" fill="#4a2196" /><ellipse cx="78" cy="106" rx="12" ry="7" fill="#4a2196" />
      {/* b 의 기둥 + 둥근 배 — 한 덩어리로, 아래 진한 그림자 */}
      <path d="M24 18 a13 13 0 0 1 26 0 v24 a38 38 0 1 1 -26 30z" fill="#5a2bb8" transform="translate(0 4)" />
      <path d="M24 18 a13 13 0 0 1 26 0 v24 a38 38 0 1 1 -26 30z" fill="#7b3fe4" />
      {/* 하이라이트 */}
      <path d="M30 14 a6 6 0 0 1 12 0 v22" fill="none" stroke="#a77bff" strokeWidth="5" strokeLinecap="round" />
      <path d="M48 44 q12 -8 26 -6" fill="none" stroke="#a77bff" strokeWidth="5" strokeLinecap="round" />
      {/* 배 — 노란 글자 b 무늬 */}
      <ellipse cx="66" cy="84" rx="20" ry="16" fill="#ffd54a" />
      <path d="M60 74 v18 M60 86 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0" fill="none" stroke="#e0a21a" strokeWidth="4" strokeLinecap="round" />
      {/* 팔 */}
      {mood === 'cheer'
        ? <><path d="M100 62 q10 -10 8 -24" fill="none" stroke="#7b3fe4" strokeWidth="9" strokeLinecap="round" /><circle cx="108" cy="36" r="7" fill="#7b3fe4" /></>
        : <><path d="M100 70 q10 4 12 14" fill="none" stroke="#7b3fe4" strokeWidth="9" strokeLinecap="round" /><circle cx="112" cy="86" r="7" fill="#7b3fe4" /></>}
      <path d="M26 78 q-10 6 -12 16" fill="none" stroke="#5a2bb8" strokeWidth="9" strokeLinecap="round" />
      {/* 눈 */}
      <g className="play-buddy-eyes">
        <ellipse cx="54" cy="56" rx="10" ry="12" fill="#fff" /><ellipse cx="80" cy="56" rx="10" ry="12" fill="#fff" />
        <circle cx="56" cy="58" r="5.5" fill="#22203a" /><circle cx="82" cy="58" r="5.5" fill="#22203a" />
        <circle cx="58" cy="55" r="2" fill="#fff" /><circle cx="84" cy="55" r="2" fill="#fff" />
      </g>
      {/* 볼 */}
      <ellipse cx="44" cy="70" rx="6" ry="4" fill="#ff7fb0" opacity=".85" /><ellipse cx="92" cy="70" rx="6" ry="4" fill="#ff7fb0" opacity=".85" />
      {/* 입 */}
      {mood === 'cheer'
        ? <path d="M60 68 Q68 82 76 68 Z" fill="#22203a" />
        : <path d="M61 69 Q68 76 75 69" fill="none" stroke="#22203a" strokeWidth="3.5" strokeLinecap="round" />}
      {/* 더듬이 별 */}
      <path d="M37 6 q-2 -6 2 -10" fill="none" stroke="#7b3fe4" strokeWidth="4" strokeLinecap="round" />
      <path d="M40 -12 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill="#ffc93c" transform="translate(0 6)" />
    </g>
  </svg>
}
