// apps/web/src/components/csat/nav/CastEntryScene.tsx
//
// 상단 메뉴 「Cast」 카드의 그림 자리 — 기출분석공간의 네 손동작(옮긴다 · 방향 · 이음 · 맞댐)이 차례로 한 번씩 돈다.
// 색은 카드 글자색(currentColor)만 쓴다 — 어느 면 색 위에서도 읽힌다. 움직임은 CSS 만(모션 줄이기면 끝 상태).
// 뜻은 카드의 한 줄이 말한다 — 이 그림은 장식이라 낭독기에서 감춘다.
import s from './cast-entry.module.css'

export function CastEntryScene() {
  return (
    <svg className={s.scene} viewBox="0 0 132 40" aria-hidden="true" data-testid="cast-entry-scene">
      <g className={s.g1}>
        <rect x="1" y="12" width="12" height="16" rx="4" opacity=".3" fill="currentColor" />
        <rect className={s.move} x="15" y="12" width="12" height="16" rx="4" fill="currentColor" />
      </g>
      <g className={s.g2}>
        <path className={s.flip} d="M38 20H60M52 12l9 8-9 8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className={s.g3}>
        <circle cx="72" cy="27" r="4" opacity=".4" fill="currentColor" />
        <circle cx="94" cy="13" r="4" fill="currentColor" />
        <path className={s.draw} d="M76 27C82 27 84 13 90 13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" pathLength={1} />
      </g>
      <g className={s.g4}>
        <rect x="104" y="23" width="7" height="6" rx="2" opacity=".35" fill="currentColor" />
        <rect x="113" y="23" width="7" height="6" rx="2" opacity=".35" fill="currentColor" />
        <rect x="122" y="23" width="7" height="6" rx="2" opacity=".35" fill="currentColor" />
        <g className={s.snap}>
          <rect x="104" y="13" width="7" height="6" rx="2" fill="currentColor" />
          <rect x="113.75" y="13.75" width="5.5" height="4.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="122" y="13" width="7" height="6" rx="2" fill="currentColor" />
        </g>
      </g>
    </svg>
  )
}
