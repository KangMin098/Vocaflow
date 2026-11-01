// output/claude-team/dishup-reviewed-evidence/entry.tsx
// Controlled PC fixture: real MeaningEvidence and real DcpPlayer with doubled grade/cause transports. No network, storage or DB.
import { createRoot } from 'react-dom/client'
import { MeaningEvidence, reviewedEvidenceQuotes } from '../../../apps/web/src/components/practice/MeaningEvidence'
import { DcpPlayer } from '../../../apps/web/src/components/practice/DcpPlayer'
import { meaningEvidenceSentences } from '../../../apps/web/src/lib/learner/meaning-evidence'
import receipts from './receipts.json'

const w = window as unknown as { __calls: Record<string, number> }
w.__calls = { grade: 0, cause: 0 }
const params = new URLSearchParams(location.search)
const idx = Number(params.get('i') ?? 0)
const r = receipts[idx] as (typeof receipts)[number]
const item = r.item as never as import('../../../apps/web/src/lib/learner/dcp').DcpItem
const passage = r.item.payload.passage
const result = { ok: true as const, correct: false, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: { answer: 1 }, reviewedEvidence: r.reviewedEvidence ?? undefined }
const quotes = reviewedEvidenceQuotes(r.item.id, passage, r.reviewedEvidence)

function App() {
  if (params.get('mode') === 'composed') {
    return <DcpPlayer items={[item]} causeChips={false} grade={async () => { w.__calls.grade++; return result }} recordCause={async () => { w.__calls.cause++; return { ok: true } }} />
  }
  return <MeaningEvidence sentences={meaningEvidenceSentences('title', passage) ?? []} explanation={null} chosen={{ n: 2, text: String(r.item.payload.choices[1]) }} correct={false} stem={r.item.payload.stemKo} choices={r.item.payload.choices as string[]} reviewedQuotes={quotes} />
}
createRoot(document.getElementById('root')!).render(<main className="mx-auto max-w-[760px] px-6 py-8"><App /></main>)
