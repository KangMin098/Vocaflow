// scripts/design/fixtures/goal-journey.tsx
// Real v5/V2 components with fixed synthetic inputs; no account or shared DB.
import { createRoot } from 'react-dom/client'
import { GoalReachScreen } from '../../../apps/web/src/components/csat/goal/GoalReachScreen'
import { BankLessonRunner } from '../../../apps/web/src/components/csat/goal/BankLessonRunner'
import { composeGoalReach, type ComposeInput } from '../../../apps/web/src/lib/csat/map/v5/compose'
import { marginCells, parseCell } from '../../../apps/web/src/lib/csat/map/v5/definition'
import { shortChecksView } from '../../../apps/web/src/lib/csat/map/v5/check-view'
import type { BankView } from '../../../apps/web/src/lib/csat/map/v5/bank-server'
import type { SessionView } from '../../../apps/web/src/lib/csat/map/v5/load'
import { weekTasksOf } from '../../../apps/web/src/lib/csat/map/v5/bank'
import type { DcpItem } from '../../../apps/web/src/lib/learner/dcp'

const now = '2026-11-25T03:00:00Z'
const goal = {
  versionId: 1,
  targetGrade: 3 as const,
  targetScore: 70,
  targetDate: '2026-12-30',
  weeklyMinutes: 180,
}
const input: ComposeInput = {
  asOf: now,
  goal,
  records: [
    {
      id: 'synthetic-sheet',
      kind: 'exam',
      takenAt: '2026-11-24T03:00:00Z',
      enteredAt: now,
      marksAsked: true,
      items: marginCells(3).flatMap((cell) =>
        Array.from({ length: 6 }, (_, i) => ({
          itemId: null,
          ...parseCell(cell)!,
          correct: cell === 'R1-D1' || cell === 'R2-D2' ? i < 2 : true,
          mark: 'none' as const,
          seenBefore: false,
        }))
      ),
    },
  ],
  scores: [{ takenAt: now, total: 64, grade: 4, source: 'sheet' }],
  choices: [],
  dailyBasics: false,
  planAsOf: null,
  methodHistory: {},
  exams: [],
  takenExamIds: [],
  done: [],
  decided: [],
}
let view = composeGoalReach(input)
const bank: BankView = { offers: {}, lessons: {}, week: null }
for (const [cell, type, title, n] of [
  ['R1-D1', 'long_reference', '인물의 말과 행동을 따라가는 지칭', 1],
  ['R2-D2', 'insert', '문장 앞뒤를 연결하는 삽입', 2],
] as const) {
  const id = `00000000-0000-4000-8000-00000000000${n}`
  bank.offers[cell] = [
    {
      id,
      title,
      basis: 'kice3',
      mapTask: parseCell(cell)!.task,
      itemTypes: [type],
      units: 2,
      lessonsPerUnit: 3,
      itemsPerLesson: 3,
      lessonMinutes: 12,
      passageBand: 'in',
      passageVlAvg: null,
      edition: 1,
      fit: 'exact',
      tier: 'exact',
      share: 1,
      finished: false,
      next: false,
    },
  ]
  bank.lessons[id] = Array.from({ length: 6 }, (_, i) => ({
    lessonId: `00000000-0000-4000-8000-0000000001${n}${i}`,
    unitNo: Math.floor(i / 3) + 1,
    lessonNo: (i % 3) + 1,
    itemType: type,
    estMinutes: 12,
    items: 3,
    done: i === 0,
    correct: i === 0 ? 2 : 0,
    attempted: i === 0 ? 3 : 0,
    lastAt: i === 0 ? now : null,
  }))
}
const sessions: SessionView[] = [
  {
    id: 'synthetic-sheet',
    examId: '2026',
    kind: 'suneung',
    counts: true,
    track: 'kice3',
    noLevel: 0,
    scope: 'full',
    takenAt: now,
    enteredAt: now,
    rawScore: 64,
    readingScore: 34,
    grade: 4,
    marksAsked: true,
    reportRawScore: null,
    reportGrade: null,
    solvedThrough: 45,
    answered: 45,
    unanswered: 0,
    guessed: 0,
    timedOut: 0,
    seenBefore: 0,
    wrong: [],
  },
]
const saved = JSON.parse(sessionStorage.getItem('goal-fixture') || 'null')
if (saved) {
  view = saved.view
  Object.assign(bank.lessons, saved.lessons)
}
const remember = () => sessionStorage.setItem('goal-fixture', JSON.stringify({ view, lessons: bank.lessons }))
;(window as unknown as { goalFixture: (body: Record<string, unknown>) => unknown }).goalFixture = (body) => {
  if (body.action === 'plan') {
    const fresh = composeGoalReach({
      ...input,
      choices: body.choices as ComposeInput['choices'],
      dailyBasics: body.dailyBasics === true,
    })
    view = composeGoalReach({
      ...input,
      choices: body.choices as ComposeInput['choices'],
      planAsOf: now,
      frozen: { savedAt: now, goalVersionId: 1, lines: fresh.lines, alloc: fresh.alloc! },
    })
    bank.week = weekTasksOf(view.lines, view.progress, bank.lessons)
    remember()
    return { ok: true, view, bank }
  }
  if (body.action === 'lesson_start') return { ok: true }
  if (body.action === 'lesson_grade')
    return { ok: true, correct: true, attemptId: 'synthetic-attempt', answerKey: null }
  if (body.action === 'lesson_finish') {
    const productId = String(body.productId)
    bank.lessons[productId] = (bank.lessons[productId] ?? []).map((r) =>
      r.lessonId === body.lessonId ? { ...r, done: true, correct: 1, attempted: 1, lastAt: now } : r
    )
    const next = bank.lessons[productId].find((r) => !r.done && !r.closed)
    remember()
    return {
      ok: true,
      next: next
        ? { productId, lessonId: next.lessonId, unitNo: next.unitNo, lessonNo: next.lessonNo }
        : null,
    }
  }
  throw new Error('Unexpected synthetic action')
}
bank.week = view.planFrozen ? weekTasksOf(view.lines, view.progress, bank.lessons) : null
function Fixture() {
  const parts = location.pathname.split('/')
  if (parts[3] === 'lesson') {
    const [productId, lessonId] = parts.slice(4)
    const all = bank.lessons[productId] ?? [],
      lesson = all.find((r) => r.lessonId === lessonId)!
    const item: DcpItem =
      lesson.itemType === 'insert'
        ? {
            id: 'synthetic-item',
            type: 'insert',
            paragraphIdx: 0,
            payload: {
              remaining: ['Mina saw a bird by the window.', 'It flew into the garden.'],
              insert_sentence: 'She opened the window carefully.',
              gap_count: 3,
            },
          }
        : {
            id: 'synthetic-item',
            type: 'long_reference',
            paragraphIdx: 0,
            payload: {
              passage: 'Mina met Joon at the library. She gave him a book.',
              choices: ['Mina', 'Joon', 'Mina', 'Mina', 'Mina'],
              stemKo: '다른 인물을 가리키는 것을 고르세요.',
              underline: null,
              summarySentence: null,
            },
          }
    return (
      <BankLessonRunner lesson={lesson} items={[item]} dropped={0} all={all} productId={productId} screenV2 />
    )
  }
  return (
    <GoalReachScreen
      screenV2
      initial={view}
      goal={goal}
      sessions={sessions}
      scoreRecords={[]}
      exams={[]}
      hasPlan={view.planFrozen}
      checks={shortChecksView([], now, { vocab_check: [], speed_check: [] })}
      basicsImpact={null}
      basis={{ current: 'kice3', chosen: true, suggested: null, past: [] }}
      held={{ sheets: 0, failed: false }}
      bank={bank}
    />
  )
}
// Baseline and revised render use exactly the same props.
createRoot(document.getElementById('root')!).render(
  <div data-design-scope="csat">
    <Fixture />
  </div>
)
