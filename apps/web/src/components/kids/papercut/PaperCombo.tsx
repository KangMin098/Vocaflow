// apps/web/src/components/kids/papercut/PaperCombo.tsx
// 활동 틀의 작은 응원 둘 — 종이 화면판(16차 표 7).
//   PaperCombo: 한 번에 맞힌 활동이 2개 이상 이어지면 오린 종이 별이 하나씩(최대 5개) 꽂힌다. 숫자·한글은 보이지 않고 화면 읽기 상태에만.
//               끊기면 벌칙·안내 없이 조용히 사라진다. 5의 배수에서는 별이 한 번 반짝 튄다(움직임 줄이기 = 페이드만).
//   PaperRunMoment: 시작·반·끝 가까이·마지막에 한 번씩 오린 꼬리표가 떠올랐다 사라진다(영어 한 낱말 · 화면 읽기에는 숨김 — 옛 화면과 같다).
// 기록·별·숙달에는 넣지 않는다(옛 PlayCombo · runMoment 와 같은 셈 — 보이는 모습만 종이로).
'use client'
import { CutPaper } from './CutPaper'
import { PaperStar } from './art'
import type { runMoment } from '@/lib/play-content/run-moment'
import './paper-cheer.css'

/** 보이는 별의 수 상한 */
export const PAPER_COMBO_MAX = 5

export function paperComboLevel(count: number): 'warm' | 'hot' | 'blaze' | undefined {
  return count >= 12 ? 'blaze' : count >= 5 ? 'hot' : count >= 3 ? 'warm' : undefined
}

export function PaperCombo({ count }: { count: number }) {
  if (count < 2) return null
  const shown = Math.min(count, PAPER_COMBO_MAX)
  return (
    <div className="pc-combo" role="status" aria-label={`${count}번 연속 한 번에 맞혔어요`} data-level={paperComboLevel(count)} data-pop={count % PAPER_COMBO_MAX === 0 || undefined}>
      <CutPaper kind="strip" seed={41} fill="var(--pc-paper)" aspect={3.2} lift={2} straight className="pc-combo-strip" aria-hidden="true">
        <span className="pc-combo-stars" aria-hidden="true">
          {/* key 에 count 를 넣어 새로 꽂힌 별만 서는 움직임을 다시 돈다 */}
          {Array.from({ length: shown }, (_, index) => <span key={index === shown - 1 ? `new-${count}` : index} className="pc-combo-star pc-sized" data-new={index === shown - 1 || undefined}><PaperStar /></span>)}
        </span>
      </CutPaper>
    </div>
  )
}

type Moment = NonNullable<ReturnType<typeof runMoment>>

/** 판 중간의 작은 응원 꼬리표 — 누름을 가로채지 않는다(pointer-events: none). */
export function PaperRunMoment({ moment }: { moment: Moment | null }) {
  if (!moment) return null
  return (
    <span className="pc-run-moment" data-moment={moment.id} aria-hidden="true">
      <CutPaper kind="tag" seed={moment.id.length * 13} fill="var(--pc-accent)" aspect={2.6} lift={3} className="pc-run-moment-tag">
        <span className="pc-label pc-run-moment-text" lang="en">{moment.text}</span>
      </CutPaper>
    </span>
  )
}
