// apps/web/src/components/kids/PlayLibrary.tsx
'use client'
import { flatArt } from '@/lib/play-content/flat-art'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Ear, Heart, Mic, Moon, RotateCcw, Search, X } from 'lucide-react'
import type { KidsActivity, KidsBookPosition } from './contracts'
import type { KidsRewardsState } from '@/app/kids/_data/rewards'
import { KidsBookReplay } from './KidsJourney'
import type { PlayExpansionBindings } from './PlayExpansionHub'
import { KidsFigure } from './KidsFigure'
import { PlayReadAloud } from './PlayReadAloud'
import { PlayBedtimeStory } from './PlayBedtimeStory'
import { orderByInterest, readInterests } from '@/lib/play-content/interests'
import { PlayOriginalBooks } from './PlayOriginalBooks'
import type { PlayOriginalBook } from '@/lib/play-content/original-books'
import { track } from '@/lib/analytics/client'
import './play-read-aloud.css'
import { startCueSrc } from '@/lib/play-content/guide-cue'

export interface PlayLibraryBook {
  courseId: string
  revision: string
  activity: Extract<KidsActivity, { kind: 'book' }>
  onBegin?: (readId: string) => Promise<void | KidsBookPosition>
  onPage?: (readId: string, page: number) => Promise<void | KidsRewardsState>
}

export function PlayLibrary({ books, originals = [], canRead, play, stop, onClose, audioRecovery, expansion, bookReadCounts = {}, playingAudio, audioPosition }: { playingAudio?: string | null; audioPosition?: () => number; books: PlayLibraryBook[]; originals?: PlayOriginalBook[]; canRead: boolean; play: (src: string) => void; stop: () => void; onClose: () => void; audioRecovery?: ReactNode; expansion?: PlayExpansionBindings; bookReadCounts?: Record<string,number> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<PlayLibraryBook | null>(null)
  const [mode, setMode] = useState<'listen' | 'read_aloud' | 'bedtime'>('listen')
  const currentBook = selected ? books.find(book => book.courseId === selected.courseId && book.revision === selected.revision && book.activity.id === selected.activity.id) : undefined
  useEffect(() => { if (selected && !currentBook) { stop(); setSelected(null) } }, [selected, currentBook, stop])
  const [failedCovers, setFailedCovers] = useState<string[]>([])
  const [favorites,setFavorites]=useState(expansion?.state.favorites??[]),[favoriteOnly,setFavoriteOnly]=useState(false),[query,setQuery]=useState(''),[topic,setTopic]=useState<string|null>(null),[saving,setSaving]=useState<string|null>(null),[error,setError]=useState(false)
  const sending=useRef(false),live=useRef(true)
  useEffect(()=>{live.current=true;return()=>{live.current=false}},[])
  const identity=(book:PlayLibraryBook)=>book.courseId==='sun-moon-v0-01'?'sun-moon':book.activity.id.replace(/-day-\d+-activity-\d+$/,'').replace(/-v0-\d+-book$/,'')
  const bookId=(book:PlayLibraryBook)=>book.courseId==='sun-moon-v0-01'?'sun-moon':book.courseId.replace(/-day-\d+$/,'').replace(/-v0-\d+$/,'')
  const [interests]=useState(()=>expansion?readInterests(expansion.childId):[])
  const filtered=books.filter(book=>(!favoriteOnly||favorites.includes(bookId(book)))&&(!topic||book.activity.pages.some(page=>page.words.some(word=>word.word===topic)))&&(!query.trim()||book.activity.pages.some(page=>page.imageAlt.includes(query.trim())||page.words.some(word=>`${word.word} ${word.ko}`.toLowerCase().includes(query.trim().toLowerCase())))))
  // 관심사(L5): 고른 이야기가 담긴 책을 앞으로 — 걸러 내지 않고 순서만.
  const visible=orderByInterest(filtered,book=>book.activity.pages.flatMap(page=>page.words.map(word=>word.word)),interests)
  const topics=Array.from(new Map(books.flatMap(book=>book.activity.pages[0].words.slice(0,1)).map(word=>[word.word,word])).values())
  async function favorite(book:PlayLibraryBook){if(!expansion||sending.current)return;sending.current=true;setSaving(bookId(book));setError(false);try{const next=await expansion.onFavorite(bookId(book),!favorites.includes(bookId(book)));if(live.current)setFavorites(next.favorites)}catch{if(live.current)setError(true)}finally{sending.current=false;if(live.current)setSaving(null)}}
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <>
    <dialog ref={dialog} className="kids-library-dialog" aria-label="그림책 도서관" onCancel={onClose}>
      <header className="kids-library-header"><span className="play-space-badge" aria-hidden="true"><BookOpen size={34} /></span><h2 className="play-space-title break-keep" aria-hidden="true" lang="en">Books</h2><button type="button" className="kids-button" aria-label="도서관 닫기" onClick={onClose}><X size={36} /></button></header>
      <div className="play-read-aloud-modes" role="group" aria-label="그림책 읽는 방법">
        <button className="kids-button" aria-label="그림책 소리 듣기" aria-pressed={mode === 'listen'} onClick={() => { stop(); setMode('listen') }}><Ear size={38} /><span lang="en">Listen</span></button>
        <button className="kids-button" aria-label="그림책 소리 내어 읽기" aria-pressed={mode === 'read_aloud'} onClick={() => { stop(); setMode('read_aloud'); track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'book' } }) }}><Mic size={38} /><span lang="en">Read aloud</span></button>
        {playingAudio !== undefined && <button className="kids-button" aria-label="잠자리 이야기: 어둡게 하고 끝까지 읽어 주기" aria-pressed={mode === 'bedtime'} onClick={() => { stop(); setMode('bedtime'); track({ name: 'kids_action', props: { action: 'listen', activity: 'book' } }) }}><Moon size={38} /><span lang="en">Bedtime</span></button>}
      </div>
      {expansion&&<><div className="play-library-search"><button className="kids-button" aria-label="모든 그림책 보기" aria-pressed={!favoriteOnly} onClick={()=>{setFavoriteOnly(false);setTopic(null)}}><BookOpen/></button><button className="kids-button" aria-label="즐겨찾는 그림책 보기" aria-pressed={favoriteOnly} onClick={()=>setFavoriteOnly(!favoriteOnly)}><Heart fill={favoriteOnly?'currentColor':'none'}/></button><label><Search aria-hidden="true"/><span className="kids-sr">그림책 낱말 검색</span><input value={query} onChange={event=>setQuery(event.target.value)} aria-label="그림책 낱말 검색"/></label></div><div className="play-library-topics" role="group" aria-label="그림 주제로 찾기">{topics.map(word=><button className="kids-button" key={word.word} aria-label={`${word.ko} 그림책 찾기`} aria-pressed={topic===word.word} onClick={()=>{setTopic(topic===word.word?null:word.word);play(word.audio)}}><KidsFigure word={word} size={54}/></button>)}</div></>}
      <div className="kids-library-shelves" role="group" aria-label="다시 만나는 그림책">{visible.map(book => <div className="play-library-entry" key={`${book.courseId}:${book.revision}`} data-book={identity(book)}><button type="button" className="kids-button kids-library-book" disabled={!canRead} aria-label={`${book.activity.pages[0].imageAlt} 그림책 읽기`} onClick={() => { stop(); setSelected(book); const cue = startCueSrc(book.activity); if (cue) play(cue) }}>
        {!failedCovers.includes(book.courseId) ? <>
          {/* The published page artwork identifies this exact book, not decorative stock art. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flatArt(book.activity.pages[0].image)} alt="" draggable={false} onError={() => setFailedCovers(previous => [...new Set([...previous, book.courseId])])} />
        </> : <BookOpen size={72} />}
        {mode === 'listen' ? <Ear size={30} aria-hidden="true" /> : <Mic size={30} aria-hidden="true" />}
      </button>{expansion&&<div className="play-library-record"><button className="kids-button" aria-label={`${book.activity.pages[0].imageAlt} ${favorites.includes(bookId(book))?'즐겨찾기 해제':'즐겨찾기'}`} aria-pressed={favorites.includes(bookId(book))} disabled={saving!==null} onClick={()=>void favorite(book)}><Heart fill={favorites.includes(bookId(book))?'currentColor':'none'}/></button><span aria-label={`끝까지 읽은 횟수 ${bookReadCounts[bookId(book)]??0}번`}><BookOpen size={20}/>{bookReadCounts[bookId(book)]??0}</span></div>}</div>)}</div>
      {originals.length > 0 && <PlayOriginalBooks books={originals} canRead={canRead} />}
      {visible.length===0&&<div className="play-library-empty" role="status"><BookOpen size={65}/><button className="kids-button" aria-label="모든 책 다시 보기" onClick={()=>{setTopic(null);setFavoriteOnly(false);setQuery('')}}><Search/></button></div>}
      {error&&<p role="alert"><RotateCcw size={28} aria-hidden /><span className="kids-sr">즐겨찾기를 저장하지 못했어요. 같은 하트를 다시 눌러요.</span></p>}
      {!selected && audioRecovery}
    </dialog>
    {currentBook && mode === 'bedtime' && playingAudio !== undefined ? <PlayBedtimeStory key={`bed:${currentBook.courseId}:${currentBook.revision}`} activity={currentBook.activity} play={play} stop={stop} playingAudio={playingAudio} onClose={() => { stop(); setSelected(null) }} /> : currentBook && (mode === 'read_aloud' ? <PlayReadAloud key={`${currentBook.courseId}:${currentBook.revision}`} activity={currentBook.activity} canRead={canRead} play={play} stop={stop} onClose={() => { stop(); setSelected(null) }} audioRecovery={audioRecovery} /> : <KidsBookReplay key={`${currentBook.courseId}:${currentBook.revision}`} activity={currentBook.activity} play={play} stopAudio={stop} playingAudio={playingAudio} audioPosition={audioPosition} onClose={() => { stop(); setSelected(null) }} onBookBegin={currentBook.onBegin} onBookPage={currentBook.onPage ? async (readId, page) => { await currentBook.onPage!(readId, page) } : undefined} audioRecovery={audioRecovery} />)}
  </>
}
