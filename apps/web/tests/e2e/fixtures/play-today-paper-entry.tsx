// apps/web/tests/e2e/fixtures/play-today-paper-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB write). 17차: 새 그래픽(papercut)의 오늘의 책 흐름을 실제 클라이언트 컴포넌트로 띄운다.
// 책 자료는 window.__PIP_ROWS(개발 DB 에서 읽기만 한 Pip 꾸러미·도서 행)를 앱과 같은 todayBookShelf 로 바꾼다.
// 기록(onRecord)·채점(onCheck)·한 권 더(onMore)는 넘기지 않는다 — 정답은 고정 화면 안의 꾸러미 답으로 보인다(앱의 서버 채점 대신).
//   #complete  완료 화면 틀(PapercutRoot complete) 안의 책 자리에서 연다 — .pc-complete 크기 기준 상자에 갇히지 않는지 본다
//   #home      홈 첫 칸처럼 그냥 띄운다
import { createRoot } from 'react-dom/client'
import { PlayTodayBook } from '../../../src/components/kids/PlayTodayBook'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../../../src/lib/play-content/today-book-shelf'
import { todayMeetWords, type TodayBookPick } from '../../../src/lib/play-content/book-reads'

const data = (window as unknown as { __PIP_ROWS: { rows: ShelfBundleRow[]; books: ShelfBook[] } }).__PIP_ROWS
const books = data.books.map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }))
const shelf = todayBookShelf(data.rows, books, { devOpen: new Set(data.rows.map(row => row.book_id)) })
const book = shelf[0]
const root = createRoot(document.getElementById('root')!)
if (!book) root.render(<p id="no-book">책 없음</p>)
else {
  const pick: TodayBookPick = { book, coverage: 0, mode: 'aloud', independentEligible: false, levelShortage: false, meet: todayMeetWords(book, [], 1) }
  const slot = <PlayTodayBook pick={pick} />
  root.render(location.hash === '#complete'
    ? <PapercutRoot screen="complete"><div className="pc-complete" style={{ position: 'relative', width: '100vw', height: '100vh', containerType: 'size' }}><span style={{ position: 'absolute', left: 24, top: 24 }}>{slot}</span></div></PapercutRoot>
    : <div style={{ padding: 16 }}>{slot}</div>)
}
