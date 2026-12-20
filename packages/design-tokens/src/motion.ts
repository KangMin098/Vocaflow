// packages/design-tokens/src/motion.ts
export const duration = {
  fast: 100,
  quick: 150,
  normal: 200,
  slow: 300,
  slower: 500,
  // DD-65 — 반복(무한) 모션 한 바퀴
  loopFast: 2000,
  loop: 4000,
  loopSlow: 30000,
} as const;

export const easing = {
  default: 'cubic-bezier(.4, 0, .2, 1)',
  in: 'cubic-bezier(.4, 0, 1, 1)',
  out: 'cubic-bezier(0, 0, .2, 1)',
  spring: 'cubic-bezier(.34, 1.56, .64, 1)',
  outQuint: 'cubic-bezier(.22, 1, .36, 1)',
  /** 2026-12-20 리뉴얼 — 형광이 그어지고 자리 잡는 곡선 하나 */
  mark: 'cubic-bezier(.2, .8, .2, 1)',
} as const;

/**
 * 2026-12-20 리뉴얼 모션 일곱(docs/design/renewal-20261220/SPEC.md §3).
 * 움직임은 「표시가 남는 순간」에만 — 장식 반복(떠다니기 · 숨쉬기 · 마퀴)은 없다.
 * CSS 쪽 이름은 `globals.css` 의 `vf-<name>` keyframes · `.vf-<name>` 클래스, 값은 tokens.css `--dur-<name>`.
 * 끝 상태가 기본 스타일이고 애니메이션은 `from` 만 갖는다 — 줄이기에서는 전부 끈다.
 */
export const marks = {
  /** 형광이 왼쪽에서 오른쪽으로 그어진다 — background-size 0→100% */
  mark: { duration: 800, easing: easing.mark },
  /** 단어가 가는 굵기에서 제 굵기로 자리 잡는다 — font-weight 200→목표 */
  settle: { duration: 1200, easing: easing.mark },
  /** 복습 응답 직후 그 단어가 굵어진다 — font-weight 전환 */
  thicken: { duration: 550, easing: easing.mark },
  /** 구획이 아래에서 올라온다 — 16px · 차례 간격 60ms */
  rise: { duration: 600, easing: easing.mark, distance: 16, stagger: 60 },
  /** 메뉴 패널이 내려온다 — 8px */
  pop: { duration: 220, easing: easing.mark, distance: 8 },
  /** 진행 막대가 왼쪽에서 찬다 — scaleX */
  grow: { duration: 900, easing: easing.mark },
  /** 누를 수 있는 카드가 뜬다 — translateY -4px */
  lift: { duration: 200, easing: easing.mark, distance: 4 },
} as const;

export type DurationKey = keyof typeof duration;
export type EasingKey = keyof typeof easing;
export type MarkKey = keyof typeof marks;
