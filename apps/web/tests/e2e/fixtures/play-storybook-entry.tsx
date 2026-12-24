// apps/web/tests/e2e/fixtures/play-storybook-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB). 10회차 ④ — 완성한 이야기 책(STORY_BOOKS, 로컬 그림 파일)을
// 실제 책 화면 경로(KidsCoursePlayer → BookActivity → 게임 그림이 켜지면 PaperBook)에 넣어 본다.
//   #<책 id>/<쪽>   예: #unit-fit-sky-things/3 — 그 책을 셋째 쪽에서 연다(책 이어 읽기 자리 onBookBegin 으로)
// 낱말 짚기 자리(hotspots)·낱말 소리는 아직 없다(이야기 그림에는 낱말 자리 자료가 없다). 쪽 소리는 견본 책의 첫 쪽 소리를 빌린다(캡처는 소리를 틀지 않는다).
// 따라 읽기 글 줄은 쪽 문장 그대로, 낱말 시각(cues)은 표시 확인용 등간격.
import { createRoot } from 'react-dom/client'
import { KidsCoursePlayer } from '../../../src/components/kids/KidsApp'
import { KIDS_COURSES } from '../../../src/app/kids/_data/catalog'
import { STORY_BOOKS } from '../../../src/components/kids/papercut/story-books'

const [bookId = STORY_BOOKS[0].id, pageNo = '1'] = location.hash.slice(1).split('/')
const story = STORY_BOOKS.find(book => book.id === bookId) ?? STORY_BOOKS[0]
const pageIndex = Math.min(story.pages.length - 1, Math.max(0, Number(pageNo) - 1 || 0))

const base = KIDS_COURSES.find(item => item.activities.some(activity => activity.kind === 'book')) ?? KIDS_COURSES[0]
const bookIndex = Math.max(0, base.activities.findIndex(activity => activity.kind === 'book'))
const sample = base.activities[bookIndex]
const sampleAudio = sample?.kind === 'book' ? sample.pages[0]?.audio ?? '' : ''

const course = {
  ...base,
  activities: base.activities.map((activity, index) => index === bookIndex && activity.kind === 'book'
    ? {
      ...activity,
      credit: undefined,
      pages: story.pages.map(page => {
        const words = page.text.split(/\s+/)
        return { image: page.src, imageAlt: page.text, audio: sampleAudio, wordArt: false, words: [], hotspots: [], line: { text: page.text, cues: words.map((_, i) => 0.2 + i * 0.4) } }
      }),
    }
    : activity),
} as typeof base

function App() {
  return (
    <div className="kids-root" data-fixture-only="no-db" data-fixture-scene="storybook" data-story-book={story.id} data-story-page={pageIndex + 1}>
      <KidsCoursePlayer course={course} initialProgress={bookIndex} onBookBegin={async readId => ({ readId, pageIndex })} />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
