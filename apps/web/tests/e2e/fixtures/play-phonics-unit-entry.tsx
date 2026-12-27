// apps/web/tests/e2e/fixtures/play-phonics-unit-entry.tsx
// Authored five-day activities and real quiz; all persistence callbacks stay local.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KidsActivityView } from '../../../src/components/kids/Activities'
import { KidsFigure } from '../../../src/components/kids/KidsFigure'
import { KidsUnitQuiz, type KidsQuizView } from '../../../src/components/kids/KidsUnitQuiz'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperInvitation } from '../../../src/components/kids/papercut/PaperFrame'
import { PaperTrail } from '../../../src/components/kids/papercut/PaperTrail'
import { PaperCourseGuide } from '../../../src/components/kids/papercut/PaperCourseGuide'
import type { KidsActivity, KidsAttempt, KidsWord } from '../../../src/components/kids/contracts'
type Selection = { activity: KidsActivity; courseId: string; unitId: string }
declare const UNIT_ACTIVITIES: Record<string, Selection>
declare const UNIT_WORDS: KidsWord[]
declare const UNIT_QUIZ: KidsQuizView
declare global { interface Window { __unitArtTest: { attempts: KidsAttempt[]; audio: string[]; pages: number[]; feedback: string[]; activity: KidsActivity | null; quizAnswers: { questionId: string; choiceWord: string }[] | null } } }
const q = new URLSearchParams(location.search), selected = q.get('case') ?? 'gallery', selection = UNIT_ACTIVITIES[selected]
window.__unitArtTest = { attempts: [], audio: [], pages: [], feedback: [], activity: selection?.activity ?? null, quizAnswers: null }
function Gallery() {
  return <section style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 12, padding: '24px 16px' }}>
    {UNIT_WORDS.map(word => <button key={word.word} data-reused-word={word.word} aria-label={word.word} onClick={() => window.__unitArtTest.audio.push(word.audio)} style={{ display: 'grid', justifyItems: 'center', alignItems: 'center', height: 230, minWidth: 64, border: 0, background: 'transparent', color: 'inherit' }}>
      <KidsFigure word={word} size={150} /><span lang="en">{word.word}</span>
    </button>)}
  </section>
}
function App() {
  const [started, setStarted] = useState(false)
  const [feedback, setFeedback] = useState<'correct' | 'retry' | 'help' | 'idle'>('idle')
  const a = selection?.activity
  const play = (src: string) => { window.__unitArtTest.audio.push(src) }
  return <div className="kids-root"><PapercutRoot screen="activity" islandId="phonics-island">{selected === 'quiz'
    ? <KidsUnitQuiz quiz={UNIT_QUIZ} refreshAfterSubmit={false} onSubmit={async answers => { window.__unitArtTest.quizAnswers = answers; return {} }} />
    : !a ? <Gallery /> : <main className="kids-world kids-course pc-course" data-scene={a.kind}>
      <header className="kids-course-header"><span /><PaperTrail activities={[a]} index={0} /><span /></header>
      <section className="kids-activity-stage">{!started ? <PaperInvitation activity={a} onStart={() => setStarted(true)} busy={false} /> : <KidsActivityView activity={a} choiceAttempt={0} play={play} onComplete={attempt => { window.__unitArtTest.attempts.push(attempt) }} onFeedback={state => { window.__unitArtTest.feedback.push(state); setFeedback(state) }} onBookBegin={async readId => ({ readId, pageIndex: 0 })} onBookPage={async (_id, page) => { window.__unitArtTest.pages.push(page) }} />}</section>
      <PaperCourseGuide pip={!started || a.kind === 'book'} feedback={feedback} speaking={false} disabled={false} onReplay={() => play(a.instructionAudio)} slow={null} />
    </main>}</PapercutRoot></div>
}
createRoot(document.getElementById('root')!).render(<App />)
