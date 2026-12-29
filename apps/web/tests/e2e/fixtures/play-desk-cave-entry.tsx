// apps/web/tests/e2e/fixtures/play-desk-cave-entry.tsx
// Actual local authored activities; no database, storage or microphone capture.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { TraceActivity } from '../../../src/components/kids/activities/TraceActivity'
import { RepeatActivity } from '../../../src/components/kids/activities/RepeatActivity'
import { LetterTilesActivity } from '../../../src/components/kids/activities/LetterFrames'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperInvitation } from '../../../src/components/kids/papercut/PaperFrame'
import { PaperTrail } from '../../../src/components/kids/papercut/PaperTrail'
import { PaperCourseGuide } from '../../../src/components/kids/papercut/PaperCourseGuide'
import { homeIslandId } from '../../../src/components/kids/papercut/game-art/home-layers'
import { CURRICULUM_ISLANDS } from '../../../src/lib/play-content/curriculum-plan'
import type { KidsActivity, KidsAttempt } from '../../../src/components/kids/contracts'
type Selection = { courseId: string; unitId: string; activity: KidsActivity }
declare const DESK_CAVE_ACTIVITIES: Record<string, Selection>
declare global { interface Window { __deskCaveTest: { attempts: KidsAttempt[]; audio: string[]; feedback: string[]; activity: KidsActivity } } }
const q = new URLSearchParams(location.search), island = q.get('island') ?? 'letter-island', kind = q.get('kind') ?? 'letter-tiles'
const selection = DESK_CAVE_ACTIVITIES[`${island}/${kind}`] ?? DESK_CAVE_ACTIVITIES[`sound-island/${kind}`]
const activity = selection.activity
window.__deskCaveTest = { attempts: [], audio: [], feedback: [], activity }
function App() {
  const [started, setStarted] = useState(false)
  const [feedback, setFeedback] = useState<'correct' | 'retry' | 'help' | 'idle'>('idle')
  const islandId = island === 'unknown' ? null : homeIslandId(CURRICULUM_ISLANDS, selection.unitId)
  const props = { play: (src: string) => { window.__deskCaveTest.audio.push(src) }, onComplete: (attempt: KidsAttempt) => { window.__deskCaveTest.attempts.push(attempt) }, onFeedback: (state: 'correct' | 'retry' | 'help') => { window.__deskCaveTest.feedback.push(state); setFeedback(state) } }
  const body = activity.kind === 'trace' ? <TraceActivity {...props} activity={activity} /> : activity.kind === 'repeat' ? <RepeatActivity {...props} activity={activity} /> : activity.kind === 'letter-tiles' ? <LetterTilesActivity {...props} activity={activity} /> : null
  return <div className="kids-root"><PapercutRoot screen="activity" islandId={islandId}><main className="kids-world kids-course pc-course" data-scene={activity.kind}>
    <header className="kids-course-header"><span /><PaperTrail activities={[activity]} index={0} /><span /></header>
    <section className="kids-activity-stage">{started ? body : <PaperInvitation activity={activity} onStart={() => setStarted(true)} busy={false} />}</section>
    <PaperCourseGuide pip={!started} feedback={feedback} speaking={false} disabled={false} onReplay={() => props.play(activity.instructionAudio)} slow={null} />
  </main></PapercutRoot></div>
}
createRoot(document.getElementById('root')!).render(<App />)
