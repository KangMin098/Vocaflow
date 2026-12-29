// apps/web/src/components/kids/PlayOpenSea.tsx
'use client'
// 56차 — 열린 바다 들머리 책장. 글 없는 책장: 누르면 그 책을 혼자 읽기로 연다(소리 없는 쪽).
// 57차 — 책장 자리에 항구(OpenHarbor: 배 = 주제 · 칸 = 단계 물결 수)를 놓고, 책 끝 화면에서 닫으면 「읽은 뒤 한 가지」(그림 물음 하나 ·
// 다시 말하기 틀 — 채점·녹음·기록 없음)를 한 번 보인다. 그 책의 읽은 뒤 자료가 없으면 바로 항구로 돌아온다. 항구 장면을 못 그리면 글 없는 표지 책장.
// 기록은 쓰지 않는다(읽은 양은 보상에 들어가지 않는다). 답 확인은 서버가 책 열쇠로 한다(checkOpenSeaAnswer). 수·읽은 표시는 어디에도 없다.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, RotateCcw, Waves, X } from 'lucide-react'
import { PlayTodayBook } from './PlayTodayBook'
import { PlayOpenSeaAfterRead } from './PlayOpenSeaAfterRead'
import { OpenHarbor } from './papercut/motion/harbor/OpenHarbor'
import { reducedMotion } from './papercut/PapercutRoot'
import { checkOpenSeaAnswer, loadOpenSeaHarbor, openOpenSeaAfterRead, openOpenSeaBook } from '@/app/kids/_data/open-sea-actions'
import type { OpenSeaAfterRead, OpenSeaHarborTheme } from '@/lib/play-content/open-sea-harbor'
import type { TodayBookPick } from '@/lib/play-content/book-reads'

/** 바다 위에 얹는 단추 — 항구의 돌아가기 단추와 같은 노란 동그라미 */
const SEA_BUTTON = { display: 'grid', placeItems: 'center', width: 76, height: 76, padding: 0, border: 0, borderRadius: '50%', background: '#ffcf47', color: '#fff', boxShadow: 'inset 0 0 0 6px #fff1c2, 0 5px 0 #d99b2b, 0 10px 12px rgb(40 70 90 / .3)' } as const

/** initialBook: 만남 뒤 「새 친구의 책」(D2 §95) — 열 때 그 책을 바로 연다. 못 열면 항구 그대로. */
export function PlayOpenSea({ childId, onClose, initialBook = null }: { childId: string; onClose: () => void; initialBook?: string | null }) {
  const [harbor, setHarbor] = useState<OpenSeaHarborTheme[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [flat, setFlat] = useState(false)
  const [pick, setPick] = useState<TodayBookPick | null>(null)
  const [after, setAfter] = useState<OpenSeaAfterRead | null>(null)
  const [afterOpen, setAfterOpen] = useState(false)
  const [opening, setOpening] = useState<string | null>(null)
  /** 책을 읽고 돌아왔을 때 열려 있을 배 */
  const [at, setAt] = useState<string | null>(null)
  const reduced = useMemo(() => reducedMotion(), [])
  // 모달 dialog 는 쓰지 않는다 — 오늘의 책 흐름이 body 에 띄워져(포털) 모달 밖이면 눌리지 않는다. Esc 로 닫기만 직접 건다.
  useEffect(() => { const esc = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('.kids-today-book.pt-flow')) onClose() }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc) }, [onClose])
  useEffect(() => {
    let live = true
    loadOpenSeaHarbor(childId).then(themes => { if (live) setHarbor(themes) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [childId, tries])
  function open(id: string) {
    if (opening || pick) return
    setOpening(id)
    // 읽은 뒤 한 가지는 그 책 하나치만 받는다. 못 받으면 건너뛴다(책 읽기는 그대로).
    Promise.all([openOpenSeaBook(childId, id), openOpenSeaAfterRead(childId, id).catch(() => null)]).then(([next, item]) => {
      setOpening(null)
      if (next) { setPick(next); setAfter(item); setAfterOpen(false) }
    }, () => setOpening(null))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 열 때 한 번
  useEffect(() => { if (initialBook) open(initialBook) }, [])
  function backToHarbor() { setPick(null); setAfter(null); setAfterOpen(false) }
  function bookDone(bookId: string) {
    if (after && pick?.book.id === bookId) setAfterOpen(true)
    else backToHarbor()
  }
  // 항구를 기다리는 동안 · 못 받았을 때 · 항구가 섰을 때는 바다가 바탕이고 닫기만 장면 위에 얹힌다(게시판 §86). 책을 읽거나 표지 책장이면 종이 바탕
  const atSea = !pick && !flat
  return <div className="kids-open-sea" role="dialog" aria-label="열린 바다 책장"
    style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', background: atSea ? '#8fcbe9 url(/kids/papercut/world/sea2-bg.webp) center bottom / cover no-repeat' : 'var(--kids-bg, #f3efe6)', overflowY: pick || flat ? 'auto' : 'hidden' }}>
    <div style={{ display: 'flex', justifyContent: atSea ? 'flex-end' : 'space-between', alignItems: 'center', gap: 12, padding: 16, ...(atSea ? { position: 'absolute', top: 0, right: 0, zIndex: 2 } as const : {}) }}>
      {pick ? <button type="button" className="kids-button pc-touch" aria-label="책장으로" onClick={backToHarbor}><ArrowLeft size={32} aria-hidden="true" /></button> : !atSea && <Waves size={40} aria-hidden="true" />}
      <button type="button" className="kids-button pc-touch" aria-label="열린 바다 닫기" onClick={onClose} style={atSea ? SEA_BUTTON : undefined}><X size={atSea ? 40 : 32} strokeWidth={atSea ? 4 : 2} aria-hidden="true" /></button>
    </div>
    {pick && !afterOpen && <div data-slot="sea-book" style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
      <PlayTodayBook key={pick.book.id} childId={childId} pick={pick} onDone={bookDone} onCheck={(bookId, index, choice) => checkOpenSeaAnswer(childId, bookId, index, choice)} />
    </div>}
    {pick && afterOpen && after && <PlayOpenSeaAfterRead key={pick.book.id} item={after} onClose={backToHarbor} />}
    {!pick && failed && <div role="status" aria-label="책장을 불러오지 못했어요" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 종이배 그림 */}
      <img src="/kids/papercut/map-boat.webp" alt="" aria-hidden="true" style={{ width: 'min(46vmin, 360px)' }} />
      <button type="button" className="kids-button pc-touch" aria-label="다시 불러오기" style={{ ...SEA_BUTTON, width: 96, height: 96 }} onClick={() => { setFailed(false); setTries(n => n + 1) }}><RotateCcw size={46} strokeWidth={4} aria-hidden="true" /></button>
    </div>}
    {!pick && harbor && !flat && <div data-slot="sea-harbor" aria-busy={!!opening} style={{ flex: 1, minHeight: 0 }}>
      <OpenHarbor themes={harbor} at={at} reduced={reduced} onBook={open} onTheme={setAt} onFallback={() => setFlat(true)} />
    </div>}
    {!pick && harbor && flat && <FlatShelf themes={harbor} opening={opening} onBook={open} />}
  </div>
}

/** 항구 장면을 못 그릴 때(그림 판 없음 등) — 같은 차림을 배마다 칸(물결 수)별 표지로. 글·수 없음. */
function FlatShelf({ themes, opening, onBook }: { themes: readonly OpenSeaHarborTheme[]; opening: string | null; onBook: (id: string) => void }) {
  return <div data-slot="sea-flat" style={{ padding: 16 }}>
    {themes.map(theme => <section key={theme.id} data-sea-theme={theme.id} aria-label={theme.label} style={{ marginTop: 20 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 돛 그림 · 표지는 주소 그대로 */}
      <img src={theme.picture} alt="" aria-hidden="true" style={{ width: 72, height: 72, objectFit: 'contain', display: 'block' }} />
      {theme.levels.map((books, i) => books.length > 0 && <div key={i} data-sea-stage={i + 1} style={{ marginTop: 12 }}>
        <div aria-hidden="true" style={{ display: 'flex', gap: 4, marginBottom: 8 }}>{Array.from({ length: i + 1 }, (_, k) => <Waves key={k} size={28} />)}</div>
        <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 12, listStyle: 'none', margin: 0, padding: 0 }}>
          {books.map(book => <li key={book.id}>
            <button type="button" className="pc-touch" data-book-id={book.id} aria-label={book.title} aria-busy={opening === book.id} disabled={!!opening} onClick={() => onBook(book.id)}
              style={{ width: '100%', minHeight: 44, padding: 0, border: 0, borderRadius: 12, overflow: 'hidden', background: 'transparent', cursor: 'pointer' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 책 그림은 외부 저장소 주소 그대로 */}
              <img src={book.cover} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
            </button>
          </li>)}
        </ul>
      </div>)}
    </section>)}
  </div>
}
