// apps/web/tests/e2e/fixtures/play-walk-paper-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB write). 18차: 새 그래픽(papercut)의 그림 산책을 실제 클라이언트 컴포넌트로 띄운다.
// 책 자료는 window.__PIP_ROWS(개발 DB 에서 읽기만 한 꾸러미·도서 행)를 앱과 같은 pictureWalkShelf(낱말 클립 = wordClipSrc('word/<w>'))로 바꾼다.
// 본 책 기록(markWalkSeen)은 이 고정 화면 브라우저의 localStorage 에만 남는다 — 서버·DB 에는 쓰지 않는다.
//   #complete  완료 화면 틀(PapercutRoot complete) 안의 책 자리에서 연다 — 산책 화면이 body 로 떠서 크기 기준 상자에 갇히지 않는지 본다
//   #home      홈 첫 칸처럼 그냥 띄운다
import { createRoot } from 'react-dom/client'
import { PlayPictureWalk } from '../../../src/components/kids/PlayPictureWalk'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { pictureWalkShelf } from '../../../src/lib/play-content/picture-walk'
import { wordClipSrc } from '../../../src/lib/play-content/voice'
import type { ShelfBook, ShelfBundleRow } from '../../../src/lib/play-content/today-book-shelf'
// 앱에서는 같은 화면(PlayHomeView·PlayCompleteView)이 PlayTodayBook 도 불러 그 CSS(guide-flow.css 의 .play-guide-close 등)가 함께 실린다.
// PlayPictureWalk 는 그 CSS 를 스스로 부르지 않으므로, 앱과 같은 CSS 가 실리도록 PlayTodayBook 을 함께 불러 둔다(그리지는 않는다).
import '../../../src/components/kids/PlayTodayBook'

const data = (window as unknown as { __PIP_ROWS: { rows: ShelfBundleRow[]; books: ShelfBook[] } }).__PIP_ROWS
const books = data.books.map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }))
const walks = pictureWalkShelf(data.rows, books, word => wordClipSrc(`word/${word}`), { devOpen: new Set(data.rows.map(row => row.book_id)) })
const root = createRoot(document.getElementById('root')!)
if (!walks.length) root.render(<p id="no-book">책 없음</p>)
else {
  const slot = <PlayPictureWalk walks={walks} onDone={id => { document.body.dataset.walkDone = id }} />
  root.render(location.hash === '#complete'
    ? <PapercutRoot screen="complete"><div className="pc-complete" style={{ position: 'relative', width: '100vw', height: '100vh', containerType: 'size' }}><span style={{ position: 'absolute', left: 24, top: 24 }}>{slot}</span></div></PapercutRoot>
    : <div style={{ padding: 16 }}>{slot}</div>)
}
