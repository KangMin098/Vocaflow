// apps/web/tests/e2e/fixtures/play-free-choice-entry.tsx
// Actual authored components and media; controlled safe-course boundary, no Auth/DB claim.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PlayFreeChoice } from '../../../src/components/kids/PlayFreeChoice'
import { PlayLibrary } from '../../../src/components/kids/PlayLibrary'
import { KIDS_COURSES } from '../../../src/app/kids/_data/catalog'
import { useKidsAudio } from '../../../src/components/kids/useKidsAudio'

type View = 'free' | 'challenge' | 'library'
type Fixture = { mount: (view: View) => void; played: string[]; errors: string[]; closed: number }
declare global { interface Window { playFreeChoiceFixture: Fixture } }
const fixture = window.playFreeChoiceFixture
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () {
  return nativePlay.call(this).then(() => { fixture.played.push(new URL(this.currentSrc || this.src, location.href).pathname) })
}
const courses = KIDS_COURSES.slice(0, 3)
const book = courses[0].activities.find(activity => activity.kind === 'book')!
function App() {
  const [view, setView] = useState<View>('free')
  const { play, stop } = useKidsAudio()
  fixture.mount = next => { stop(); setView(next) }
  const close = () => { stop(); fixture.closed += 1 }
  return <div className="kids-root" style={{ minHeight: '100dvh' }}>
    {view === 'library' ? <PlayLibrary books={[{ courseId: courses[0].id, revision: courses[0].revision, activity: book }]} canRead play={src => void play(src)} stop={stop} onClose={close} /> : <PlayFreeChoice key={view} mode={view} courses={courses} currentUnitId={courses[0].unitId} play={src => void play(src)} stop={stop} onClose={close} />}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)
