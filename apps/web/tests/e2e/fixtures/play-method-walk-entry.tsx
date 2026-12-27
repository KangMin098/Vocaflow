// apps/web/tests/e2e/fixtures/play-method-walk-entry.tsx
// 「가로 패드 걷기」 브라우저 쪽 — 실제 화면 컴포넌트를 node 쪽 순수 함수가 만든 장면 데이터로 그린다.
// 로그인·DB·서버 채점 없음. 오늘의 책 server action 은 play-method-walk-actions.ts 로 바꿔 끼운다(기록만).
import { useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PlayCompleteView } from '../../../src/components/kids/PlayCompleteView'
import { PlayTodayBook } from '../../../src/components/kids/PlayTodayBook'
import { KidsCoursePlayer } from '../../../src/components/kids/KidsApp'
import { KidsUnitQuiz } from '../../../src/components/kids/KidsUnitQuiz'
import { PlayListenOnly } from '../../../src/components/kids/guide/PlayListenOnly'
import { checkTodayBookAnswer, loadMoreBooks, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'
import type { PlayCommands } from '../../../src/lib/play-port/contract'
import type { KidsCourse, KidsUnitQuiz as PublicQuiz } from '../../../src/components/kids/contracts'
import type { RereadBook, TodayBookPick } from '../../../src/lib/play-content/book-reads'

export type WalkScene =
  | { kind: 'home-book'; childId: string; pick: TodayBookPick }
  | { kind: 'complete'; childId: string; course: KidsCourse; pick: TodayBookPick | null }
  | { kind: 'course'; course: KidsCourse; resumeAt: number }
  | { kind: 'unit-check'; quiz: PublicQuiz }
  | { kind: 'listen'; childId: string; books: RereadBook[]; minutes: number }

interface WalkFixture { events: { type: string; payload: unknown }[]; played: string[]; media: HTMLMediaElement[]; mount: (scene: WalkScene) => void }
declare global { interface Window { playMethodWalk: WalkFixture } }

const fixture = window.playMethodWalk
fixture.media = []
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () {
  const src = this.currentSrc || this.src
  if (!fixture.media.includes(this)) fixture.media.push(this)
  return nativePlay.call(this).then(() => { fixture.played.push(src.startsWith('blob:') ? 'blob' : new URL(src, location.href).pathname) })
}
window.addEventListener('kids-fixture-refresh', () => fixture.events.push({ type: 'refresh', payload: null }))

function ListenScene({ scene }: { scene: Extract<WalkScene, { kind: 'listen' }> }) {
  const [open, setOpen] = useState(false)
  // 실제 앱처럼 아이가 단추를 눌러 연다(소리 재생에 필요한 사용자 동작).
  if (!open) return <main className="kids-world"><button type="button" className="kids-button" data-walk="open-listen" aria-label="듣기만 열기" onClick={() => setOpen(true)}>Just listen</button></main>
  return <PlayListenOnly books={scene.books} childId={scene.childId} minutes={scene.minutes}
    onListened={bookId => fixture.events.push({ type: 'listened', payload: bookId })} onClose={() => { fixture.events.push({ type: 'listen-close', payload: null }); setOpen(false) }} />
}

function Scene({ scene }: { scene: WalkScene }) {
  if (scene.kind === 'home-book') {
    const childId = scene.childId
    // PlayHomeView 의 홈 첫 순서 자리와 같은 묶음(GuideHomeShelf·KidsHome 은 그리지 않는다).
    return <main className="kids-world"><div className="kids-today-book-first" data-slot="first" style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
      <PlayTodayBook key={childId} childId={childId} pick={scene.pick}
        onRecord={(bookId, mode, responses, reading) => recordTodayBookRead(childId, bookId, mode, responses, reading)}
        onCheck={(bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice)}
        onMore={(afterId, bookmarkId) => loadMoreBooks(childId, afterId, bookmarkId)} />
    </div></main>
  }
  if (scene.kind === 'complete') return <PlayCompleteView data={{ view: 'complete', childId: scene.childId, course: scene.course, rewardsEnabled: false, todayBook: scene.pick }} port={{} as PlayCommands} />
  if (scene.kind === 'course') return <KidsCoursePlayer course={scene.course} initialProgress={scene.resumeAt} onProgress={async index => { fixture.events.push({ type: 'course-progress', payload: index }) }} />
  if (scene.kind === 'unit-check') return <KidsUnitQuiz quiz={scene.quiz} onSubmit={async answers => { fixture.events.push({ type: 'unit-check-submit', payload: answers }); return { saved: true } }} />
  return <ListenScene scene={scene} />
}

let root: Root | null = null
fixture.mount = scene => {
  root?.unmount()
  const host = document.getElementById('walk-root')!
  root = createRoot(host)
  host.dataset.walkScene = scene.kind
  root.render(<Scene scene={scene} />)
}
