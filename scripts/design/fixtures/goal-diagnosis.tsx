// scripts/design/fixtures/goal-diagnosis.tsx
// Actual learner components; every record, delivery and catalog is local test data.
import {
  DiagnosisBoard,
  boardHref,
  parseBoardTab,
} from '../../../apps/web/src/components/csat/diagnosis/DiagnosisBoard'
import { RecordModal } from '../../../apps/web/src/components/csat/diagnosis/RecordModal'
import { RecordDetailModal } from '../../../apps/web/src/components/csat/diagnosis/RecordDetailModal'
import { ManagedLearningMap } from '../../../apps/web/src/components/csat/diagnosis/map/ManagedLearningMap'
import { ManagedStudyPlan } from '../../../apps/web/src/components/csat/diagnosis/map/ManagedStudyPlan'
import { baselineCatalog } from '../../../apps/web/src/lib/csat/map/management/baseline'
import { learnerCatalog } from '../../../apps/web/src/lib/csat/map/management/model'
import { buildExamReport } from '../../../apps/web/src/lib/csat/diagnosis/engine/exam-report'
import { GoalEntryProvider } from '../../../apps/web/src/components/csat/home/GoalEntry'
import { AuthoredRunner } from '../../../apps/web/src/components/csat/authored/AuthoredRunner'
import { FactoryDcpRunner } from '../../../apps/web/src/components/csat/factory/FactoryDcpRunner'
import { ListeningTracer } from '../../../apps/web/src/components/csat/listening/ListeningTracer'
import { TRACE_FIXTURES, redactForClient } from '../../../apps/web/src/lib/csat/listening/fixtures'
import { GoalLegacyFixture } from './goal-legacy'

const exam = {
  id: 'synthetic-exam',
  label: '합성 검수 회차',
  organizer: 'edu_office' as const,
  kind: 'mock',
  grade: 1,
  year: 2026,
  month: 3,
}
const report = buildExamReport(
  [
    {
      id: 'synthetic-record',
      examId: exam.id,
      examLabel: exam.label,
      takenAt: '2026-11-24',
      createdAt: '2026-11-25',
      mode: 'live',
      raw: 64,
      grade: 4,
      answers: Array.from({ length: 45 }, (_, i) => ({
        no: i + 1,
        chosen: (i % 5) + 1,
        correct: i % 3 !== 0,
      })),
    },
  ],
  {},
  {}
)
const catalog = learnerCatalog(baselineCatalog(), '11111111-1111-4111-8111-111111111111')
export function GoalDiagnosisFixture() {
  const q = new URLSearchParams(location.search),
    base = '/csat/diagnosis'
  if (q.has('legacy')) return <GoalLegacyFixture />
  if (location.pathname === '/csat/map-plan')
    return (
      <ManagedStudyPlan
        initial={{ installed: true, plans: [] }}
        catalog={catalog}
        viewerId="synthetic-viewer"
      />
    )
  if (location.pathname.startsWith('/csat/learn/'))
    return (
      <AuthoredRunner
        id="synthetic-material"
        deliveryId="synthetic-delivery"
        role="guided_practice"
        format="choice_evidence"
        sentences={['A small garden provides food.', 'It also gives neighbors a place to meet.']}
        stem="What does this garden provide?"
        choices={['Food and a meeting place', 'A train station', 'A school', 'An airport', 'A factory']}
        teach={null}
        hints={['Compare the two sentences.']}
        extra={{}}
        probe={null}
        done={null}
        returnHref={`${base}?tab=map`}
        taskLabel="합성 근거 확인"
      />
    )
  if (location.pathname.startsWith('/csat/factory/'))
    return (
      <FactoryDcpRunner
        deliveryId="11111111-1111-4111-8111-111111111111"
        item={{
          id: 'synthetic-item',
          type: 'topic',
          paragraphIdx: 0,
          payload: {
            passage: 'A small garden provides food and a place to meet.',
            choices: ['A community garden', 'A long flight', 'A school exam', 'A river', 'A factory'],
            stemKo: '글의 주제를 고르세요.',
            underline: null,
            summarySentence: null,
          },
        }}
        returnHref={`${base}?tab=map`}
        attempts={0}
      />
    )
  if (location.pathname === '/csat/listening')
    return <ListeningTracer fixtures={TRACE_FIXTURES.map(redactForClient)} returnHref={`${base}?tab=map`} />
  const { tab, view } = parseBoardTab(q.get('tab') ?? undefined, q.get('view') ?? undefined, { map: true }),
    closeHref = boardHref(base, tab, view)
  const r = report.trend[0]
  return (
    <GoalEntryProvider on>
      <DiagnosisBoard
        base={base}
        tab={tab}
        view={view}
        report={q.has('empty') ? buildExamReport([], {}, {}) : report}
        typeNames={{}}
        features={{ map: true }}
        addHref={`${base}?tab=records&modal=new`}
        mapSlot={
          <ManagedLearningMap
            catalog={catalog}
            states={{}}
            readError={q.has('failed')}
            initialTask={q.get('map_task')}
          />
        }
        modal={
          q.get('modal') === 'new' ? (
            <RecordModal exams={[exam]} today="2026-11-25" closeHref={closeHref} diagnosisBase={base} />
          ) : q.has('record') ? (
            <RecordDetailModal
              record={r}
              wrongs={report.wrongAll}
              typeNames={{}}
              closeHref={closeHref}
              diagnosisHref={base}
              deleteEndpoint="/fixture-no-delete"
            />
          ) : null
        }
      />
    </GoalEntryProvider>
  )
}
