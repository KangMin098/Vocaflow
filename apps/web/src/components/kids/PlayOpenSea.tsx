// apps/web/src/components/kids/PlayOpenSea.tsx
'use client'
// 56차 — 열린 바다 들머리 책장. 글 없는 책장: 단계(물결 수 1~4)마다 표지 그림만 놓고, 누르면 그 책을 혼자 읽기로 연다(소리 없는 쪽).
// 기록은 쓰지 않는다(읽은 양은 보상에 들어가지 않는다). 답 확인은 서버가 책 열쇠로 한다(checkOpenSeaAnswer).
import { useEffect, useState } from 'react'
import { ArrowLeft, Waves, X } from 'lucide-react'
import { PlayTodayBook } from './PlayTodayBook'
import { checkOpenSeaAnswer, loadOpenSeaShelf, openOpenSeaBook } from '@/app/kids/_data/open-sea-actions'
import { OPEN_SEA_SHELF_STAGES, type OpenSeaShelfBook } from '@/lib/play-content/open-sea-shelf'
import type { TodayBookPick } from '@/lib/play-content/book-reads'

export function PlayOpenSea({ childId, onClose }: { childId: string; onClose: () => void }) {
  const [shelf, setShelf] = useState<OpenSeaShelfBook[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [pick, setPick] = useState<TodayBookPick | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  // 모달 dialog 는 쓰지 않는다 — 오늘의 책 흐름이 body 에 띄워져(포털) 모달 밖이면 눌리지 않는다. Esc 로 닫기만 직접 건다.
  useEffect(() => { const esc = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('.kids-today-book.pt-flow')) onClose() }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc) }, [onClose])
  useEffect(() => {
    let live = true
    loadOpenSeaShelf(childId).then(books => { if (live) setShelf(books) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [childId])
  function open(id: string) {
    if (opening) return
    setOpening(id)
    openOpenSeaBook(childId, id).then(next => { setOpening(null); if (next) setPick(next) }, () => setOpening(null))
  }
  return <div className="kids-open-sea" role="dialog" aria-label="열린 바다 책장"
    style={{ position: 'fixed', inset: 0, zIndex: 60, padding: 16, background: 'var(--kids-bg, #f3efe6)', overflowY: 'auto' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      {pick ? <button type="button" className="kids-button pc-touch" aria-label="책장으로" onClick={() => setPick(null)}><ArrowLeft size={32} aria-hidden="true" /></button> : <Waves size={40} aria-hidden="true" />}
      <button type="button" className="kids-button pc-touch" aria-label="열린 바다 닫기" onClick={onClose}><X size={32} aria-hidden="true" /></button>
    </div>
    {pick && <div data-slot="sea-book" style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
      <PlayTodayBook key={pick.book.id} childId={childId} pick={pick} onCheck={(bookId, index, choice) => checkOpenSeaAnswer(childId, bookId, index, choice)} />
    </div>}
    {!pick && failed && <p role="status" aria-label="책장을 불러오지 못했어요" />}
    {!pick && shelf && OPEN_SEA_SHELF_STAGES.map(stage => {
      const books = shelf.filter(book => book.stage === stage)
      if (!books.length) return null
      return <section key={stage} data-sea-stage={stage} aria-label={`단계 ${stage}`} style={{ marginTop: 20 }}>
        <div aria-hidden="true" style={{ display: 'flex', gap: 4, marginBottom: 8 }}>{Array.from({ length: stage }, (_, i) => <Waves key={i} size={28} />)}</div>
        <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 12, listStyle: 'none', margin: 0, padding: 0 }}>
          {books.map(book => <li key={book.id}>
            <button type="button" className="pc-touch" data-book-id={book.id} aria-label={book.title} aria-busy={opening === book.id} disabled={!!opening} onClick={() => open(book.id)}
              style={{ width: '100%', minHeight: 44, padding: 0, border: 0, borderRadius: 12, overflow: 'hidden', background: 'transparent', cursor: 'pointer' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 책 그림은 외부 저장소 주소 그대로 */}
              <img src={book.cover} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
            </button>
          </li>)}
        </ul>
      </section>
    })}
  </div>
}
