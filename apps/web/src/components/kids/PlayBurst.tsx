// apps/web/src/components/kids/PlayBurst.tsx
'use client'

const COLORS = ['#ffd23f', '#ff4f8b', '#22b573', '#2f80ed', '#ff8a1f', '#7b3fe4']

/**
 * 축하 폭죽: 색종이 조각이 가운데에서 둘레로 퍼졌다가 사라진다. 위치는 고정 계산(무작위 없음)이라 다시 그려도 같다.
 * 장식이라 화면 읽기에서 빠지고, 움직임 줄이기에서는 페이드만 남는다.
 */
export function PlayBurst({ pieces = 14, big = false }: { pieces?: number; big?: boolean }) {
  return <span className="play-burst" data-big={big || undefined} aria-hidden="true">
    {Array.from({ length: pieces }, (_, index) => {
      const angle = (360 / pieces) * index + (index % 2 ? 9 : -6)
      const reach = (big ? 150 : 110) + (index % 3) * 22
      return <i key={index} style={{ '--burst-angle': `${angle}deg`, '--burst-reach': `${reach}px`, '--burst-color': COLORS[index % COLORS.length], '--burst-delay': `${(index % 4) * 40}ms` } as React.CSSProperties} data-shape={index % 3} />
    })}
  </span>
}
