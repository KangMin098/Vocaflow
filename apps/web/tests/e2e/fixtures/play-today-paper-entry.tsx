// apps/web/tests/e2e/fixtures/play-today-paper-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB write). 17차: 새 그래픽(papercut)의 오늘의 책 흐름을 실제 클라이언트 컴포넌트로 띄운다.
// 책 자료는 window.__PIP_ROWS(개발 DB 에서 읽기만 한 Pip 꾸러미·도서 행)를 앱과 같은 todayBookShelf 로 바꾼다.
// 기록(onRecord)·채점(onCheck)·한 권 더(onMore)는 넘기지 않는다 — 정답은 고정 화면 안의 꾸러미 답으로 보인다(앱의 서버 채점 대신).
//   #complete  완료 화면 틀(PapercutRoot complete) 안의 책 자리에서 연다 — .pc-complete 크기 기준 상자에 갇히지 않는지 본다
//   #home      홈 첫 칸처럼 그냥 띄운다
//   #listen    21차: 섬 4+ 들으며 읽기(listen_read · together) — 쪽 글의 세 글자 이상 낱말(최대 16 — 한 문장에 단추가 많은 경우)을 눌러 들을 낱말로, 이름 Pip 을 책 앞에서 만난다
//   #solo      21차: 섬 4+ 혼자 읽기(solo) — 입구 「Read by myself」 리본
//   #decode    보완 10.4: 섬 3 끝 「New words!」(처음 보는 낱말 열 개 · 글자만 · 그림 셋) — 책 자료(__PIP_ROWS) 없이 뜬다. 섬 3 코스가 개발에 아직 없어 고정 아이 id 로 띄운다.
//              기록은 화면 안 #decode-result 에만 적는다(저장소·쿠키·서버 0). 소리는 고른 뒤에만(기기 음성 대신 #decode-said 에 적는다).
import { createRoot } from 'react-dom/client'
import { PlayTodayBook } from '../../../src/components/kids/PlayTodayBook'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../../../src/lib/play-content/today-book-shelf'
import { todayMeetWords, type TodayBookPick } from '../../../src/lib/play-content/book-reads'
import { PaperDecodeCheck } from '../../../src/components/kids/papercut/PaperDecodeCheck'

function renderDecode(): void {
  const said: string[] = []
  const note = (id: string, text: string) => { const el = document.getElementById(id); if (el) el.textContent = text }
  createRoot(document.getElementById('root')!).render(
    <PapercutRoot screen="activity">
      <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
        <PaperDecodeCheck childId="00000000-0000-4000-8000-000000000010" attempt={1}
          say={word => { said.push(word); note('decode-said', said.join(' ')) }}
          onDone={({ score }) => note('decode-result', `${score.correct}/${score.total} ${score.passed ? 'pass' : 'again'} ${score.wrong.join(',')}`)}
          onClose={() => note('decode-result', 'closed')} />
        <output id="decode-said" hidden /><output id="decode-result" hidden />
      </div>
    </PapercutRoot>)
}

if (location.hash === '#decode') renderDecode()
else renderShelf()

function renderShelf(): void {
  const data = (window as unknown as { __PIP_ROWS: { rows: ShelfBundleRow[]; books: ShelfBook[] } }).__PIP_ROWS
  const books = data.books.map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }))
  const shelf = todayBookShelf(data.rows, books, { devOpen: new Set(data.rows.map(row => row.book_id)) })
  const book = shelf[0]
  const root = createRoot(document.getElementById('root')!)
  if (!book) root.render(<p id="no-book">책 없음</p>)
  else {
    const hash = location.hash
    // 누를 낱말: 모든 쪽 글의 세 글자 이상 낱말 16개까지 — 한 문장에 누를 낱말이 몰리는 경우(앱의 판정 대신 고정 — 화면 배치만 본다)
    const press = [...new Set(book.pages.flatMap(p => (p.text ?? '').toLowerCase().match(/[a-z]{3,}/g) ?? []))].slice(0, 16)
    const pick: TodayBookPick = hash === '#listen'
      ? { book, coverage: 0.96, mode: 'together', reading: 'listen_read', pressWords: press, meetNames: ['Pip'], independentEligible: false, levelShortage: false, meet: [] }
      : hash === '#solo'
        ? { book, coverage: 0.99, mode: 'alone', reading: 'solo', independentEligible: true, levelShortage: false, meet: [] }
        : { book, coverage: 0, mode: 'aloud', independentEligible: false, levelShortage: false, meet: todayMeetWords(book, [], 1) }
    const slot = <PlayTodayBook pick={pick} />
    root.render(hash === '#complete' || hash === '#listen' || hash === '#solo'
      ? <PapercutRoot screen="complete"><div className="pc-complete" style={{ position: 'relative', width: '100vw', height: '100vh', containerType: 'size' }}><span style={{ position: 'absolute', left: 24, top: 24 }}>{slot}</span></div></PapercutRoot>
      : <div style={{ padding: 16 }}>{slot}</div>)
  }
}
