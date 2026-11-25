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
import { GoalDiagnosisFixture } from './goal-diagnosis'
import { itemMapReturnHref, parseMapReturn, returnQueryOf } from '../../../apps/web/src/lib/csat/map-return'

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
const scenario = new URLSearchParams(location.search).get('case') ?? sessionStorage.getItem('goal-return-case') ?? 'ready'
if (scenario === 'wrong-return') {
  const cell = 'R2-D2', first = bank.offers[cell]![0]
  bank.offers[cell]!.push({...first,id:'00000000-0000-4000-8000-000000000099',title:'앞뒤 단서를 다시 대조하는 삽입'})
  Object.assign(view.guidance.find(g=>g.cell===cell)!, {itemExplanations:[{itemRef:'2026#38',dxSession:'11111111-1111-4111-8111-111111111111',no:38,says:[]}]})
}
if (scenario === 'basis' || scenario === 'goal') view = composeGoalReach({ ...input, goal: null, records: [], scores: [] })
if (scenario === 'record') view = composeGoalReach({ ...input, records: [], scores: [] })
if (scenario === 'score-only') view = composeGoalReach({ ...input, records: [] })
if (scenario === 'planned' || scenario === 'checks') {
  const asOf = scenario === 'checks' ? '2026-11-01T03:00:00Z' : now
  const before = { ...input.records[0], takenAt: '2026-10-30T03:00:00Z' }
  const base = { ...input, asOf, records: [before] }
  const draft = composeGoalReach(base)
  view = composeGoalReach({ ...base, asOf: now, records: scenario === 'checks' ? [before, input.records[0]] : [before], planAsOf: asOf, frozen: { savedAt: asOf, goalVersionId: 1, lines: draft.lines, alloc: draft.alloc! } })
}
if (scenario === 'reached') view = composeGoalReach({ ...input, records: input.records.map(r => ({ ...r, items: r.items.map(i => ({ ...i, correct: true })) })), scores: [{ takenAt: now, total: 82, grade: 2, source: 'sheet' }] })
if (scenario === 'bank-failed') bank.failed = true
let fixtureGoal = scenario === 'basis' || scenario === 'goal' ? null : goal
let fixtureBasis: 'kice3' | null = scenario === 'basis' ? null : 'kice3'
const saved = JSON.parse(sessionStorage.getItem(`goal-fixture-${scenario}`) || 'null')
if (saved) {
  fixtureGoal = saved.goal ?? fixtureGoal
  fixtureBasis = saved.basis ?? fixtureBasis
  view = saved.view
  Object.assign(bank.lessons, saved.lessons)
}
const remember = () => sessionStorage.setItem(`goal-fixture-${scenario}`, JSON.stringify({ view, lessons: bank.lessons, goal: fixtureGoal, basis: fixtureBasis }))
;(window as unknown as { goalFixture: (body: Record<string, unknown>) => unknown }).goalFixture = (body) => {
  if (body.action === 'basis') { fixtureBasis = 'kice3'; remember(); return { ok:true } }
  if (body.action === 'basis_goal') { fixtureGoal = {...goal,targetGrade:Number(body.grade) as 3,targetDate:String(body.date),weeklyMinutes:Number(body.weeklyMinutes)}; view=composeGoalReach({...input,goal:fixtureGoal,records:[],scores:[]}); remember(); return {ok:true} }
  if (body.action === 'sheet_precheck') return {ok:true,existing:[]}
  if (body.action === 'record_meta' || body.action === 'score_record') return {ok:true}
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
  if (location.pathname.startsWith('/csat/item/')) {
    const q = Object.fromEntries(new URLSearchParams(location.search))
    const href = itemMapReturnHref(parseMapReturn(returnQueryOf(q)), location.pathname.split('/').at(-1)!)
    return <main style={{padding:24}} data-testid="goal-return-item-fixture"><h1>오답 문항 복귀 링크 합성 검수</h1><p>이 지면은 복귀 주소만 검증해요. 정답·채점·실제 문항 수용 증거가 아니에요.</p><a data-testid="item-back-map" style={{minHeight:44,display:'inline-flex',alignItems:'center'}} href={href}>학습 지도로</a></main>
  }
  if (!location.pathname.startsWith('/csat/goal')) return <GoalDiagnosisFixture />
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
      goal={fixtureGoal}
      sessions={['basis', 'goal', 'record', 'score-only'].includes(scenario) ? [] : sessions}
      scoreRecords={[]}
      exams={[{ id: '2026', label: '합성 검수 회차', kind: 'suneung', year: 2026 }]}
      hasPlan={view.planFrozen}
      checks={shortChecksView([], now, { vocab_check: [], speed_check: [] })}
      basicsImpact={null}
      basis={{ current: fixtureBasis, chosen: fixtureBasis !== null, suggested: null, past: [] }}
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
