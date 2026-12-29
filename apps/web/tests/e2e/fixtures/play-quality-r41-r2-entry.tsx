// apps/web/tests/e2e/fixtures/play-quality-r41-r2-entry.tsx
// Exact authored activities and word bindings, with isolated local callbacks.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KidsActivityView } from '../../../src/components/kids/Activities'
import { KidsFigure } from '../../../src/components/kids/KidsFigure'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperInvitation } from '../../../src/components/kids/papercut/PaperFrame'
import { PaperTrail } from '../../../src/components/kids/papercut/PaperTrail'
import { PaperCourseGuide } from '../../../src/components/kids/papercut/PaperCourseGuide'
import type { KidsActivity, KidsAttempt, KidsWord } from '../../../src/components/kids/contracts'
type Selection = { activity: KidsActivity; courseId: string; unitId: string; page?: number; activities: KidsActivity[]; index: number }
declare const REUSE_ACTIVITIES: Record<string, Selection>
declare const REUSE_WORDS: KidsWord[]
declare global { interface Window { __reuseTest: { attempts: KidsAttempt[]; audio: string[]; pages: number[]; feedback: string[]; activity: KidsActivity | null } } }
const q = new URLSearchParams(location.search), selected = q.get('case') ?? 'gallery', selection = REUSE_ACTIVITIES[selected]
window.__reuseTest = { attempts: [], audio: [], pages: [], feedback: [], activity: selection?.activity ?? null }
function Gallery() {
  const index = Number(q.get('page') ?? 0)
  return <section style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 12, padding: '24px 16px' }}>
    {REUSE_WORDS.slice(index * 15, index * 15 + 15).map(word => <button key={word.word} data-reused-word={word.word} aria-label={word.word} onClick={() => window.__reuseTest.audio.push(word.audio)} style={{ display: 'grid', justifyItems: 'center', alignItems: 'center', height: 230, minWidth: 64, border: 0, background: 'transparent', color: 'inherit' }}>
      <KidsFigure word={word} size={150} /><span lang="en">{word.word}</span>
    </button>)}
  </section>
}
function App() {
  const [started, setStarted] = useState(false)
  const [feedback, setFeedback] = useState<'correct' | 'retry' | 'help' | 'idle'>('idle')
  const a = selection?.activity
  const play = (src: string) => { window.__reuseTest.audio.push(src) }
  return <div className="kids-root"><PapercutRoot screen="activity" islandId="phonics-island">{!a ? <Gallery /> : <main className="kids-world kids-course pc-course" data-scene={a.kind}>
    <header className="kids-course-header"><span /><PaperTrail activities={selection.activities} index={selection.index} /><span /></header>
    <section className="kids-activity-stage">{!started ? <PaperInvitation activity={a} onStart={() => setStarted(true)} busy={false} /> : <KidsActivityView activity={a} choiceAttempt={0} play={play} onComplete={attempt => { window.__reuseTest.attempts.push(attempt) }} onFeedback={state => { window.__reuseTest.feedback.push(state); setFeedback(state) }} onBookBegin={async readId => ({ readId, pageIndex: selection.page ?? 0 })} onBookPage={async (_id, page) => { window.__reuseTest.pages.push(page) }} />}</section>
    <PaperCourseGuide pip={!(started && a.kind === 'listen')} feedback={feedback} speaking={false} disabled={false} onReplay={() => play(a.instructionAudio)} slow={null} />
  </main>}</PapercutRoot></div>
}
createRoot(document.getElementById('root')!).render(<App />)
