// apps/web/src/lib/play-content/guide-feedback.ts
// 앱 순간 기록 → 어드민 되먹임 값(PLAY_GUIDE_FEEDBACK_CONTRACT §2). 계산만 한다 — 보내기는 단계 G(계약 판 3·4 뒤).
// 한 아이 한 책은 가장 최근 읽기 하나로 센다(같은 아이가 여러 번 읽어도 비율이 한 아이 쪽으로 쏠리지 않게).
import type { GuideFeedbackAggregate } from '@/lib/play-factory/guide-pack'
import type { GuideMomentsRow } from './guide-moments'

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0)

/**
 * 이끈 이 칸 대응: 어른이 이끌고 핍에게 넘기지 않음 → parent · 핍이 이끎(넘김 포함) + 보호자가 한 줄을 돌려줌 → later · 그 밖 핍 → pip.
 * 「나중에」는 핍과 읽고 보호자가 한 줄로 나중에 함께한 길로 읽는다(계약 §2 「나중에」 길).
 */
function leadOf(row: GuideMomentsRow): 'parent' | 'pip' | 'later' | null {
  const m = row.moments
  if (m.lead === 'adult' && !m.handedToPip) return 'parent'
  if (m.lead === 'pip' || m.handedToPip) return m.reply ? 'later' : 'pip'
  return null
}

export function guideFeedbackAggregate(bookId: string, rows: readonly GuideMomentsRow[], loopKind?: GuideFeedbackAggregate['loopKind']): GuideFeedbackAggregate {
  const latest = new Map<string, GuideMomentsRow>()
  for (const row of rows) {
    if (row.bookId !== bookId) continue
    const seen = latest.get(row.childId)
    if (!seen || row.readAt > seen.readAt) latest.set(row.childId, row)
  }
  const list = [...latest.values()]
  const children = list.length
  const leads = { parent: 0, pip: 0, later: 0 }
  let led = 0
  const picks = new Map<string, number>()
  let estimated = 0
  let differed = 0
  let checked = 0
  let firstTry = 0
  let ended = 0
  for (const row of list) {
    const m = row.moments
    const lead = leadOf(row)
    if (lead) { leads[lead]++; led++ }
    if (m.estimate !== null) picks.set(m.estimate, (picks.get(m.estimate) ?? 0) + 1)
    if (m.matched !== null) { estimated++; if (m.matched === false) differed++ }
    if (m.check) { checked++; if (m.check.correct && !m.check.assisted) firstTry++ }
    if (m.laterLine) ended++
  }
  const pickTotal = [...picks.values()].reduce((a, b) => a + b, 0)
  return {
    bookId,
    children,
    leadShare: { parent: share(leads.parent, led), pip: share(leads.pip, led), later: share(leads.later, led) },
    openChoiceShare: Object.fromEntries([...picks].map(([value, count]) => [value, share(count, pickTotal)])),
    ...(loopKind ? { loopKind } : {}),
    estimateDiffShare: share(differed, estimated),
    checkFirstTryShare: share(firstTry, checked),
    // 섬 1~3 고리에는 「답 바꿈」이 없다(어림 비채점) — 계약대로 0 을 보내고 어드민은 읽지 않는다.
    pointChangedShare: 0,
    linkDidItShare: share(list.filter(row => row.moments.linkDoneAt).length, ended),
    parentReplyShare: share(list.filter(row => row.moments.reply).length, ended),
    finishedShare: share(ended, children),
    // 미리 만난 낱말은 아직 앱에 없다(STEM L6) — 생기기 전에는 0, 진행 기록에 명시.
    prelearnedFirstCorrect: 0,
  }
}
