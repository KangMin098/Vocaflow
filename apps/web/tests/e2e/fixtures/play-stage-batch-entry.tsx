// apps/web/tests/e2e/fixtures/play-stage-batch-entry.tsx
// Actual activity controllers; local authored data and isolated callbacks only.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ChoiceActivity } from '../../../src/components/kids/activities/ChoiceActivity'
import { BookActivity } from '../../../src/components/kids/activities/BookActivity'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperInvitation } from '../../../src/components/kids/papercut/PaperFrame'
import { PaperTrail } from '../../../src/components/kids/papercut/PaperTrail'
import { PaperCourseGuide } from '../../../src/components/kids/papercut/PaperCourseGuide'
import { homeIslandId } from '../../../src/components/kids/papercut/game-art/home-layers'
import { CURRICULUM_ISLANDS } from '../../../src/lib/play-content/curriculum-plan'
import reviewed from '../../../src/lib/play-content/reviewed-story-art.generated.json'
import type { KidsActivity, KidsAttempt, KidsCourse } from '../../../src/components/kids/contracts'
declare const STAGE_COURSES: Record<string, KidsCourse>
declare global { interface Window { __stageTest: { feedback: string[]; attempts: KidsAttempt[]; audio: string[]; pages: number[]; answer: string; wrong: string; choiceLabels: Record<string, string> } } }
const q = new URLSearchParams(location.search), identity = q.get('island') ?? 'letter-island', bookMode = q.get('scene') === 'book'
const course = STAGE_COURSES[identity] ?? STAGE_COURSES['sound-island']
const listen = course.activities.find(a => a.kind === 'listen') as Extract<KidsActivity, { kind: 'listen' }>
const storyId = Object.keys(reviewed)[0], story = (reviewed as Record<string, { text: string; src: string }[]>)[storyId]
const book: Extract<KidsActivity, { kind: 'book' }> = { id: 'readonly-reviewed-book', kind: 'book', instruction: '', instructionAudio: '', pages: story.map((p, i) => ({ image: `/own-stories/${storyId}/immutable-${i}.webp`, imageAlt: p.text, audio: '', wordArt: false, words: [], hotspots: [], line: { text: p.text, cues: [] } })) }
window.__stageTest = { feedback: [], attempts: [], audio: [], pages: [], answer: listen.target.word, wrong: listen.choices.find(w => w.word !== listen.target.word)!.word, choiceLabels: Object.fromEntries(listen.choices.map(w => [w.word, w.ko])) }
function App() {
  const [started, setStarted] = useState(false)
  const [feedback, setFeedback] = useState<'correct' | 'retry' | 'help' | 'idle'>('idle')
  const activity = bookMode ? book : listen
  const islandId = identity === 'unknown' ? null : homeIslandId(CURRICULUM_ISLANDS, course.unitId)
  const play = (src: string) => { window.__stageTest.audio.push(src) }
  const content = !started ? <PaperInvitation activity={activity} onStart={() => setStarted(true)} busy={false} /> : bookMode ? <BookActivity activity={book} play={play} onComplete={attempt => { window.__stageTest.attempts.push(attempt) }} onBookBegin={async readId => ({ readId, pageIndex: 0 })} onBookPage={async (_id, page) => { window.__stageTest.pages.push(page) }} /> : <ChoiceActivity activity={listen} play={play} onFeedback={state => { window.__stageTest.feedback.push(state); setFeedback(state) }} onComplete={attempt => { window.__stageTest.attempts.push(attempt) }} />
  return <div className="kids-root"><PapercutRoot screen="activity" islandId={islandId}><main className="kids-world kids-course pc-course" data-scene={activity.kind}>
    <header className="kids-course-header"><span /><PaperTrail activities={bookMode ? [book] : course.activities} index={bookMode ? 0 : course.activities.indexOf(listen)} /><span /></header>
    <section className="kids-activity-stage">{content}</section>
    <PaperCourseGuide pip={!started || bookMode} feedback={feedback} speaking={false} disabled={false} onReplay={() => play(activity.instructionAudio)} slow={null} />
  </main></PapercutRoot></div>
}
createRoot(document.getElementById('root')!).render(<App />)
