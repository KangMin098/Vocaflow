// apps/web/src/components/csat/home/BundleStart.tsx
//
// 홈의 첫 길(지시 10 P5) — 묶음 스위치가 켜지면 「오늘」 맨 위에 새 과정(먼저 판단 → 장면 → 가져갈 한 줄)으로 가는 길을 둔다.
// 수치를 말하지 않는다(상수 금지 I5). 진입은 묶음 목록의 screen_viewed 가 센다.
import Link from 'next/link'

import t from './today.module.css'

export function BundleStart() {
  return (
    <section className={t.panel} aria-labelledby="bundle-start-head" data-testid="home-bundle-start">
      <h2 id="bundle-start-head" className={t.heading}>유형 묶음으로 익히기</h2>
      <ol className={t.list}>
        <li className={t.row} data-first="true">
          <Link className={t.link} href="/csat/bundle" data-testid="home-bundle-start-link">
            <span className={t.kind}>새 과정</span>
            <span className={`${t.title} break-keep`}>
              먼저 답을 고르고, 근거가 정답이 되는 장면을 본 뒤 한 줄을 들고 나가요
            </span>
            <span className={t.arrow} aria-hidden="true">→</span>
          </Link>
        </li>
      </ol>
    </section>
  )
}
