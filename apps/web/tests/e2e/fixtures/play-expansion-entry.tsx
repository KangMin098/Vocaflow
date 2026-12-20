// apps/web/tests/e2e/fixtures/play-expansion-entry.tsx
// Real UI/native media with explicit local callbacks. Never an Auth/DB completion claim.
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KidsActivityView } from '../../../src/components/kids/Activities'
import { KidsHome } from '../../../src/components/kids/KidsApp'
import { KidsUnitQuiz } from '../../../src/components/kids/KidsUnitQuiz'
import { Ear, Play, Check } from 'lucide-react'
import { PlaySpaces, type PlaySpaceKind } from '../../../src/components/kids/PlaySpaces'
import { useKidsAudio } from '../../../src/components/kids/useKidsAudio'
import { KIDS_COURSES } from '../../../src/app/kids/_data/catalog'
import type { PlayExpansionBindings } from '../../../src/components/kids/PlayExpansionHub'
import { PLAY_PICNIC_STORY } from '../../../src/lib/play-content/stories'
import { CONTENT_WORDS } from '../../../src/app/kids/_data/content-words'
import islandOne from '../../../../../scripts/kids/expansion/island-one.bundle.json'
import { validatePlayBundle } from '../../../src/app/kids/_data/bundles'
import { activityWords } from '../../../src/components/kids/contracts'
import { projectKidsRewards } from '../../../src/app/kids/_data/rewards'
import { projectPlayMagazine } from '../../../src/app/kids/_data/magazine'
import type { KidsActivity, KidsAttempt, KidsCourse, KidsUnitQuiz as PublicQuiz } from '../../../src/components/kids/contracts'

type Scene = { activity: string } | { space: PlaySpaceKind; unitChants?: boolean; storyShelf?: boolean } | { home: true; fullMap?: boolean; missionDays?: number; missionToday?: boolean; magazineDate?: string; growth?: boolean } | { factory: true }
type Fixture = { attempts: KidsAttempt[]; played: string[]; errors: string[]; closed: number; media?: { src: string; state: string; ready: number }[]; factory?: { courses: KidsCourse[]; quiz: PublicQuiz }; quizResponses?: { questionId: string; choiceWord: string }[]; mount: (scene: Scene) => void }
declare global { interface Window { playExpansionFixture: Fixture } }
const chantBundle = validatePlayBundle(islandOne)
const chantWords = [...new Map(chantBundle.courses.flatMap(course => course.activities.flatMap(activityWords)).map(word => [word.word, word])).values()]
const fixture = window.playExpansionFixture
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () { const src = this.currentSrc || this.src; const media = { src: new URL(src, location.href).pathname, state: 'requested', ready: this.readyState }; (fixture.media ??= []).push(media); this.addEventListener('pause', () => { media.state = 'paused'; media.ready = this.readyState }); return nativePlay.call(this).then(() => { media.state = 'playing'; media.ready = this.readyState; fixture.played.push(new URL(src, location.href).pathname) }, error => { media.state = error.name; media.ready = this.readyState; if (!(error instanceof Error || error instanceof DOMException) || error.name !== 'AbortError') fixture.errors.push(`${new URL(src, location.href).pathname}:${error.name}`); throw error }) }
const sun = CONTENT_WORDS.sun, moon = CONTENT_WORDS.moon
// Explicit local fixture content; this supplies no claim about live dictionary approval.
const reviewedFixtureWords = Array.from(new Map([sun, moon, ...PLAY_PICNIC_STORY.scenes.flatMap(scene => [...scene.words])].map(word => [word.word, word])).values())
const audio = KIDS_COURSES[0].welcomeAudio
const base = { id: 'expanded-fixture', instruction: '소리를 듣고 그림으로 해 봐요.', instructionAudio: audio }
const activities: KidsActivity[] = [
  ...KIDS_COURSES[0].activities,
  { ...base, kind: 'listen-order', sequence: [sun, moon], choices: [moon, sun] },
  { ...base, kind: 'listen-find', target: sun, choices: [moon, sun, CONTENT_WORDS.star, CONTENT_WORDS.book] },
  { ...base, kind: 'listen-move', target: sun, choices: [moon, sun, CONTENT_WORDS.star] },
  { ...base, kind: 'word-find', target: sun, choices: [moon, sun] },
  { ...base, kind: 'picture-match', sequence: [sun, moon], choices: [moon, sun] },
  { ...base, kind: 'word-bingo', sequence: [sun, moon], choices: [moon, sun] },
  { ...base, kind: 'listen-color', target: sun, palette: [{ id: 'yellow', color: '#ffd54f', ko: '노랑', audio: sun.audio }, { id: 'blue', color: '#73b9e8', ko: '파랑', audio: moon.audio }, { id: 'red', color: '#c8423a', ko: '빨강', audio: sun.audio }, { id: 'green', color: '#3e8e5a', ko: '초록', audio: moon.audio }], answer: 'yellow' },
  { ...base, kind: 'sound-compare', pair: [sun, moon] },
  { ...base, kind: 'picture-card', words: [sun, moon] },
  { ...base, kind: 'chant', words: [sun, moon] },
]
function SceneView({ scene }: { scene: Scene }) {
  const { play, stop, failed, retry } = useKidsAudio()
  const [closed, setClosed] = useState(false)
  const say = (src: string) => { void play(src) }
  const recovery = failed ? <button className="kids-button" aria-label="소리 다시 준비" onClick={retry}>소리</button> : undefined
  if (closed) return <main className="kids-world"><button className="kids-button" aria-label="닫았어요">닫았어요</button></main>
  if ('factory' in scene) return <FactoryUnitHarness />
  if ('activity' in scene) { const activity = activities.find(item => item.kind === scene.activity)!; return <main className="kids-world kids-course" data-scene={activity.kind} data-fixture-activity={activity.kind}><section className="kids-activity-stage"><KidsActivityView activity={activity} play={say} stopAudio={stop} onComplete={attempt => { fixture.attempts.push(attempt) }} /></section>{recovery}</main> }
  if ('home' in scene) {
    const course = KIDS_COURSES[0]
    const quiz = { id: 'public-fixture-quiz', unitId: course.unitId!, revision: '1', questions: Array.from({ length: 5 }, (_, index) => ({ id: `fixture-question-${index}`, promptAudio: index % 2 ? moon.audio : sun.audio, choices: [sun, moon] })) }
    const state = { available: true, favorites: [], praise: [{ id: 'fixture-praise', kind: 'heart' as const, openedAt: null, createdAt: '2026-12-08T00:00:00Z' }], assessments: [], adjustments: [] }
    const bindings: PlayExpansionBindings = { childId: 'fixture-child', state, islands: [{ id: 'sound', title: '소리 섬', vLevel: 0, levels: [{ id: 'sound-1', title: '첫 소리 여행', order: 1, vLevel: 0, unitIds: [course.unitId!] }] }], words: reviewedFixtureWords, practiceCourses: KIDS_COURSES.slice(0, 3), completedUnitIds: [], currentUnitId: course.unitId!, onFavorite: async () => state, onPraise: async () => state, onOpenPraise: async id => ({ ...state, praise: state.praise.map(row => ({ ...row, openedAt: row.id === id ? '2026-12-08T00:00:01Z' : row.openedAt })) }), onLoadAssessment: async kind => ({ id: 'fixture-assessment', kind, levelId: 'sound-1', quiz }), onSubmitAssessment: async () => state, onLevel: async () => state }
    if (scene.fullMap) {
      bindings.islands = [...chantBundle.islands]
      bindings.units = [...chantBundle.units]
      bindings.words = chantWords
      bindings.currentUnitId = chantBundle.units[0].id
    }
    const curriculum = { status: scene.missionToday ? 'done_today' as const : 'course' as const, unitId: course.unitId!, dayInUnit: 1, courseId: course.id, activityIndex: scene.missionToday ? course.activities.length : 0, completedCourseIds: [] as string[], quizAttemptNo: 1 }
    const magazineBooks = KIDS_COURSES.flatMap(item => item.activities.flatMap(activity => activity.kind === 'book' ? [{ courseId: item.id, revision: item.revision, activity }] : []))
    bindings.magazine = projectPlayMagazine(magazineBooks, [...reviewedFixtureWords, ...chantWords, ...Object.values(CONTENT_WORDS)], { available: true, units: [] }, new Date(scene.magazineDate ?? '2026-12-08T03:00:00Z'))
    const rewardState = scene.missionDays === undefined ? undefined : projectKidsRewards({ courses: KIDS_COURSES, curriculum, progress: Array.from({ length: scene.missionDays }, (_, index) => ({ course_id: KIDS_COURSES[index].id, revision: KIDS_COURSES[index].revision, ordinal: index, activity_index: KIDS_COURSES[index].activities.length, completed_at: `2026-12-${String(scene.missionToday && index === scene.missionDays! - 1 ? 13 : 7 + index).padStart(2, '0')}T00:00:00+09:00` })), quizzes: [], books: [], purchases: [], usage: [], starts: [], settings: null, quizKeys: [] }, new Date('2026-12-13T03:00:00Z'))
    const rewards = rewardState ? { state: rewardState, onReload: async () => rewardState, onPurchase: async () => rewardState, onEquip: async () => rewardState, onSetLimit: async () => rewardState } : undefined
    return <KidsHome availability={{ course, reason: 'ready' }} profiles={[{ id: 'fixture-child', name: '검증', avatar: 'seed' }]} selectedProfileId="fixture-child" initialProgress={scene.missionToday ? course.activities.length : 0} curriculum={scene.missionDays === undefined ? undefined : curriculum} rewards={rewards} expansion={bindings} library={magazineBooks} growth={scene.growth ? { skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 0, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } }, words: { known: 18, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, daysThisWeek: 3 } : undefined} />
  }
  return <main className="kids-world"><PlaySpaces kind={scene.space} units={scene.unitChants ? chantBundle.units : undefined} currentUnitId={scene.unitChants ? 'my-room' : undefined} words={scene.storyShelf ? [...chantWords, ...reviewedFixtureWords] : scene.unitChants ? chantWords : scene.space === 'theater' ? reviewedFixtureWords : [sun, moon]} books={[{ courseId: KIDS_COURSES[0].id, revision: KIDS_COURSES[0].revision, activity: KIDS_COURSES[0].activities.find(activity => activity.kind === 'book')! }]} completedUnitIds={['unit-1', 'unit-2']} praise={[{ id: 'fixture-praise', kind: 'heart', createdAt: '2026-12-08T00:00:00Z', openedAt: null }]} play={say} stop={stop} onClose={() => { fixture.closed += 1; setClosed(true) }} onOpenPraise={async () => {}} audioRecovery={recovery} /></main>
}

/** This traverses five authored days immediately for UI QA, never the real daily progress gate. */
function FactoryUnitHarness() {
  const { courses, quiz } = fixture.factory!
  const [day, setDay] = useState(0), [index, setIndex] = useState(0), [phase, setPhase] = useState<'start' | 'activity' | 'end' | 'quiz' | 'done'>('start')
  const { play, stop, failed, retry } = useKidsAudio()
  const course = courses[day], activity = course.activities[index]
  const currentId = useRef<string | null>(null)
  currentId.current = phase === 'activity' ? activity.id : null
  function complete(attempt: KidsAttempt) {
    if (attempt.activityId !== currentId.current) return
    currentId.current = null; fixture.attempts.push(attempt); stop()
    if (index < course.activities.length - 1) setIndex(index + 1)
    else { setPhase('end'); void play(course.completeAudio) }
  }
  if (phase === 'quiz') return <KidsUnitQuiz quiz={quiz} onSubmit={async answers => { fixture.quizResponses = answers.map(answer => ({ ...answer })); setPhase('done') }} />
  return <main className="kids-world kids-course" data-factory-day={day + 1} data-factory-index={index} data-factory-phase={phase} data-factory-activity={phase === 'activity' ? activity.id : ''} aria-label="공장 유닛 UI 검증, 실제 일일 진행 아님">
    <section className="kids-activity-stage">{phase === 'start' ? <button className="kids-button kids-start" aria-label="공장 코스 소리로 시작" onClick={() => { stop(); setPhase('activity'); void play(course.welcomeAudio) }}><Play size={65} /></button> : phase === 'end' ? <button className="kids-button kids-start" aria-label={day === courses.length - 1 ? '공장 유닛 소리 찾기로' : '다음 날 공장 코스로'} onClick={() => { stop(); if (day === courses.length - 1) setPhase('quiz'); else { setDay(day + 1); setIndex(0); setPhase('start') } }}><Play size={65} /></button> : phase === 'done' ? <div role="status" aria-label="공장 유닛 화면 검증 끝"><Check size={100} /></div> : <KidsActivityView key={activity.id} activity={activity} play={src => void play(src)} stopAudio={stop} onComplete={complete} />}</section>
    {phase === 'activity' && <aside className="kids-guide"><button className="kids-button" aria-label="공장 활동 안내 듣기" onClick={() => void play(activity.instructionAudio)}><Ear size={40} /></button></aside>}
    {failed && <button className="kids-button" aria-label="공장 소리 다시 준비" onClick={() => void retry()}><Ear size={40} /></button>}
  </main>
}
const root = createRoot(document.getElementById('root')!)
let generation = 0
fixture.mount = scene => root.render(<div className="kids-root"><SceneView key={++generation} scene={scene} /></div>)
fixture.mount({ activity: 'listen-order' })
