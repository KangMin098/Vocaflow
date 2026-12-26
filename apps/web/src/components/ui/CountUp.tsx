// apps/web/src/components/ui/CountUp.tsx
//
// 쌓인 수 — 0에서 실측값까지 오른다(내용 모션 `vf-count`, docs/design/renewal-20261220/MOTION_BY_CONTENT.md).
//
// · JS 없이 CSS 만으로 돈다(`@property --vf-n` 정수 보간 + `counter()`). 그래서 서버 컴포넌트에서도 쓴다.
// · 보이는 글자는 가상 요소라 화면 읽기 · 복사 · 테스트가 못 읽는다 → 실제 값은 옆의 sr-only 가 갖는다.
// · 1,000 이상은 쉼표를 counter 로 그릴 수 없어 움직이지 않고 그대로 적는다(틀린 표기보다 정지가 낫다).
// · 줄이기(OS · 앱)와 `@property` 미지원 브라우저에서는 끝 값이 바로 보인다.

import type { CSSProperties } from 'react'

const NF = new Intl.NumberFormat('ko-KR')

export function CountUp({
  value,
  delayMs = 0,
  className = '',
}: {
  value: number
  delayMs?: number
  className?: string
}) {
  const n = Math.max(0, Math.round(value))
  if (n >= 1000 || n === 0) return <span className={className}>{NF.format(n)}</span>
  return (
    <span className={className}>
      <span
        aria-hidden
        data-count-up={n}
        className="vf-count tabular-nums"
        style={{ '--to': n, '--count-delay': `${delayMs}ms` } as CSSProperties}
      />
      <span className="sr-only">{NF.format(n)}</span>
    </span>
  )
}
