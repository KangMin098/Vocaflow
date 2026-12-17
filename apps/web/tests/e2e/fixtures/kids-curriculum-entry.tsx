// apps/web/tests/e2e/fixtures/kids-curriculum-entry.tsx
// Real client surfaces, local UI callbacks only: no auth, server action, or DB completion.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KidsActivityView } from '../../../src/components/kids/Activities'
import { KidsCoursePlayer, KidsComplete, KidsHome } from '../../../src/components/kids/KidsApp'
import { KidsUnitQuiz, KidsQuizSupport } from '../../../src/components/kids/KidsUnitQuiz'
import { KidsFigure } from '../../../src/components/kids/KidsFigure'
import { Moru } from '../../../src/components/kids/Moru'
import { useKidsAudio } from '../../../src/components/kids/useKidsAudio'
import type { KidsActivity, KidsAttempt, KidsUnitQuiz as Quiz } from '../../../src/components/kids/contracts'
import { KIDS_COURSES } from '../../../src/app/kids/_data/catalog'
import { CONTENT_WORDS, OBJECT_WORDS, quizWord } from '../../../src/app/kids/_data/content-words'

type Scene = { kind: 'home' | 'book' | 'book-save' | 'repeat' | 'trace' | 'atlas' | 'quiz' | 'support' | 'player' | 'complete'; unit?: string; variant?: boolean; supportIndex?: number }
interface FixtureState { quizzes: Quiz[]; events: { type: string; payload: unknown }[]; audioPlayed: string[]; audioFailed: string[]; media: HTMLMediaElement[]; audioErrors: { path: string; name: string; code: number | null }[]; mount: (scene: Scene) => void }
declare global { interface Window { kidsCurriculumFixture: FixtureState; releaseBookSave?: () => void } }
const fixture = window.kidsCurriculumFixture
const libraryPositions = new Map<string, number>()
fixture.media = []; fixture.audioErrors = []
// Observe the real browser decoder/play result; do not replace audio with a fake successful promise.
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () {
  const src = this.currentSrc || this.src
  fixture.media.push(this)
  return nativePlay.call(this).then(() => { fixture.audioPlayed.push(new URL(src, location.href).pathname) }, error => {
    const path = new URL(src, location.href).pathname
    fixture.audioFailed.push(path)
    fixture.audioErrors.push({ path, name: error instanceof Error || error instanceof DOMException ? error.name : 'UnknownError', code: this.error?.code ?? null })
    throw error
  })
}
window.addEventListener('kids-fixture-refresh', () => fixture.events.push({ type: 'refresh', payload: null }))

function ActivitySurface({ activity, deferred = false }: { activity: KidsActivity; deferred?: boolean }) {
  const { play, stop, playing, activeSrc } = useKidsAudio()
  return <main className="kids-world kids-course" aria-label="UI fixture activity"><header className="kids-course-header"><span /><div className="kids-progress">{[0, 1, 2, 3, 4].map(index => <span key={index} data-active={index === 0} />)}</div><span /></header><section className="kids-activity-stage"><KidsActivityView activity={activity} play={src => void play(src)} stopAudio={stop} playingAudio={playing ? activeSrc : null} onBookBegin={deferred ? async () => ({ readId: 'fixture-read', pageIndex: 1 }) : undefined} onBookPage={deferred ? async (_, page) => { fixture.events.push({ type: 'book-save', payload: page }); await new Promise<void>(yes => { window.releaseBookSave = yes }) } : undefined} onComplete={(attempt: KidsAttempt) => { fixture.events.push({ type: 'activity-complete', payload: attempt }) }} /></section><aside className="kids-guide"><Moru mood="welcome" /></aside></main>
}

function SceneView({ scene }: { scene: Scene }) {
  if (scene.kind === 'atlas') return <main className="kids-world" aria-label="Original atlas inspection fixture"><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, 145px)', gap: 24, justifyContent: 'center', padding: 24 }}>{OBJECT_WORDS.map(word => <div key={word} data-object-word={word}><KidsFigure word={scene.variant ? quizWord(word) : CONTENT_WORDS[word]} /></div>)}</div></main>
  const quiz = fixture.quizzes.find(item => item.unitId === (scene.unit ?? 'colors'))!
  if (scene.kind === 'quiz') return <KidsUnitQuiz quiz={quiz} onSubmit={async answers => { fixture.events.push({ type: 'quiz-submit', payload: answers }) }} />
  if (scene.kind === 'support') return <KidsQuizSupport quiz={quiz} supportIndex={scene.supportIndex} onContinue={async (questionId, choiceWord) => {
    // Exercise one supportive false-result transition, then acceptance. This is NOT server grading.
    const rejected = !fixture.events.some(event => event.type === 'support-local-response')
    fixture.events.push({ type: 'support-local-response', payload: { questionId, choiceWord, correct: !rejected } })
    return { correct: !rejected, state: { fixtureOnly: true } }
  }} />
  const course = KIDS_COURSES.find(item => item.id === `${scene.unit ?? 'colors'}-v0-01`)!
  if (scene.kind === 'home') return <KidsHome availability={{ course, reason: 'ready' }} profiles={[{ id: 'fixture-child', name: '검증', avatar: 'seed' }]} selectedProfileId="fixture-child" initialProgress={0} library={scene.variant ? [0, 1, 5, 10, 15].map(index => KIDS_COURSES[index]).map(item => ({
    courseId: item.id, revision: item.revision, activity: item.activities.find(activity => activity.kind === 'book')!,
    onBegin: async () => { fixture.events.push({ type: 'library-begin', payload: item.id }); return { readId: `fixture-${item.id}`, pageIndex: libraryPositions.get(item.id) ?? 0 } },
    onPage: async (readId, page) => { libraryPositions.set(item.id, Math.min(4, page + 1)); fixture.events.push({ type: 'library-page', payload: { courseId: item.id, readId, page } }) },
  })) : undefined} />
  if (scene.kind === 'player') return <KidsCoursePlayer course={course} initialProgress={0} onProgress={async index => { fixture.events.push({ type: 'activity-saved', payload: index }) }} />
  if (scene.kind === 'complete') return <KidsComplete course={course} />
  const activity = scene.kind === 'trace'
    ? KIDS_COURSES.flatMap(item => item.activities).find(item => item.kind === 'trace' && item.letter === 'E')!
    : course.activities.find(item => item.kind === (scene.kind === 'repeat' ? 'repeat' : 'book'))!
  return <ActivitySurface activity={activity} deferred={scene.kind === 'book-save'} />
}

function Fixture() {
  const [scene, setScene] = useState<Scene>({ kind: 'book', unit: 'colors' })
  const [version, setVersion] = useState(0)
  fixture.mount = next => { fixture.events = []; fixture.audioPlayed = []; fixture.audioFailed = []; setScene(next); setVersion(value => value + 1) }
  return <div className="kids-root" data-fixture-only="no-db" data-fixture-scene={`${scene.kind}:${scene.unit ?? ''}:${scene.variant ?? false}:${scene.supportIndex ?? 0}`}><SceneView key={version} scene={scene} /></div>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
