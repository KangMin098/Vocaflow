// apps/web/src/components/kids/KidsJourney.tsx
'use client'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, BookOpen, Check, Ear, Mic, Pencil, Sprout, Star, Volume2, X } from 'lucide-react'
import type { KidsActivity, KidsCourse, KidsProfile } from './contracts'
import { KidsActivityView } from './Activities'
import { Moru } from './Moru'

const STOPS = [[15, 49], [31, 38], [49, 34], [65, 40], [82, 49]] as const
const NAMES: Record<KidsActivity['kind'], string> = { listen: '듣고 고르기', trace: '글자 그리기', initial: '첫소리 찾기', repeat: '따라 말하기', book: '그림책 읽기' }
const ICONS = { listen: Ear, trace: Pencil, initial: Volume2, repeat: Mic, book: BookOpen }

/** A display rule for the one supplied course, not a wallet, daily counter or mastery score. */
export function journeyState(course: KidsCourse | null, index: number | undefined) {
  const known = !!course && Number.isInteger(index) && index! >= 0 && index! <= course.activities.length
  const cursor = known ? index! : 0
  const complete = known && cursor === course!.activities.length && cursor > 0
  return { known, cursor, complete, stars: complete ? 3 : 0 }
}

export function KidsAvatar({ profile }: { profile?: KidsProfile }) {
  return <svg className="kids-avatar" data-avatar={profile?.avatar ?? 'none'} viewBox="0 0 80 80" role="img" aria-label={profile ? `${profile.name}의 ${profile.avatar === 'seed' ? '씨앗' : profile.avatar === 'shell' ? '조개' : '나뭇잎'} 얼굴` : '프로필을 골라 주세요'}>
    <circle cx="40" cy="42" r="31" fill={profile?.avatar === 'leaf' ? '#b6dfa3' : profile?.avatar === 'shell' ? '#ffc0ae' : '#ffe39a'} stroke="currentColor" strokeWidth="3" />
    {profile?.avatar === 'shell' ? <path d="M19 28Q14 9 29 16Q40 0 48 16Q66 8 61 29" fill="#fff2d3" stroke="currentColor" strokeWidth="3" /> : <path d="M40 19Q18 16 24 6Q43 5 40 19Q43 1 59 7Q62 20 40 19" fill="#74b981" stroke="currentColor" strokeWidth="3" />}
    <circle cx="29" cy="41" r="3.5" fill="currentColor" /><circle cx="51" cy="41" r="3.5" fill="currentColor" />
    <path d="M30 53Q40 63 50 53" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
}

export function KidsRewardStars({ earned }: { earned: number }) {
  return <div className="kids-reward-stars" data-earned={earned} role="img" aria-label={`이 코스 완료 별 ${earned}개`}>
    {[0, 1, 2].map(index => <Star key={index} aria-hidden="true" data-earned={index < earned} size={54} fill={index < earned ? 'currentColor' : 'none'} />)}
  </div>
}

export function KidsJourney({ course, cursor, known, play, playingAudio }: { course: KidsCourse; cursor: number; known: boolean; play: (src: string) => void; playingAudio?: string | null }) {
  return <ol className="kids-journey" aria-label="오늘 코스의 다섯 활동">
    {course.activities.map((activity, index) => {
      const Icon = ICONS[activity.kind]
      const state = known && index < cursor ? 'done' : known && index === cursor ? 'current' : 'upcoming'
      const [x, y] = STOPS[index] ?? STOPS[STOPS.length - 1]
      return <li key={activity.id} className="kids-journey-stop" data-state={state} style={{ '--node-x': `${x}%`, '--node-y': `${y}%` } as CSSProperties}>
        <button type="button" className="kids-journey-node" data-speaking={playingAudio === activity.instructionAudio} aria-current={state === 'current' ? 'step' : undefined} aria-label={`${NAMES[activity.kind]}${state === 'done' ? ', 지나온 활동' : state === 'current' ? ', 이어할 활동' : ''}, 안내 듣기`} onClick={() => play(activity.instructionAudio)}>
          <Icon size={38} aria-hidden="true" />{state === 'done' && <Check className="kids-journey-check" size={22} aria-hidden="true" />}
          <span className="kids-journey-sound" aria-hidden="true"><i /><i /><i /></span>
        </button>
        {state === 'current' && <svg className="kids-journey-leaf" viewBox="0 0 32 26" aria-hidden="true"><path d="M5 21C3 7 14 3 25 4C27 17 18 24 5 21Z" fill="#f4f3b9" stroke="#397557" strokeWidth="2.5" /><path d="M4 23L22 8M10 17L10 11M15 13L21 14" fill="none" stroke="#397557" strokeWidth="2" strokeLinecap="round" /></svg>}
      </li>
    })}
  </ol>
}

function useKidsDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return ref
}

const NUMBER_WORDS = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
/** Local adult-reading friction only. Account authorization remains on the server. */
export function KidsParentGate({ onClose, onPass }: { onClose: () => void; onPass: () => void }) {
  const dialog = useKidsDialog()
  const [sequence] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(3)), value => value % 10))
  const [entered, setEntered] = useState<number[]>([])
  const [retry, setRetry] = useState(false)
  function digit(value: number) {
    const next = [...entered, value]
    setRetry(false)
    if (next.length < sequence.length) { setEntered(next); return }
    if (next.every((number, index) => number === sequence[index])) onPass()
    else { setEntered([]); setRetry(true) }
  }
  return <dialog ref={dialog} className="kids-adult-dialog kids-parent-gate" aria-labelledby="kids-gate-title" onCancel={onClose}>
    <button type="button" className="kids-button kids-dialog-close" aria-label="닫기" onClick={onClose}><X /></button>
    <h2 id="kids-gate-title">보호자 확인</h2>
    <p data-testid="kids-gate-instruction">{sequence.map(number => NUMBER_WORDS[number]).join(', ')} 순서로 눌러 주세요.</p>
    <div className="kids-gate-progress" aria-label={`${sequence.length}개 중 ${entered.length}개 입력`}>{sequence.map((_, index) => <span key={index} data-filled={index < entered.length} aria-hidden="true">{index < entered.length ? '●' : '○'}</span>)}</div>
    <div className="kids-gate-digits">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(number => <button key={number} type="button" className="kids-button" aria-label={`숫자 ${number}`} onClick={() => digit(number)}>{number}</button>)}</div>
    {retry && <p role="status">적힌 순서를 다시 확인해 주세요.</p>}
  </dialog>
}

export function KidsHoldExit({ onOpen }: { onOpen: () => void }) {
  const hintId = useId()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activePointer = useRef<number | null>(null)
  const [holding, setHolding] = useState(false)
  function cancel() { if (timer.current) clearTimeout(timer.current); timer.current = null; activePointer.current = null; setHolding(false) }
  function begin() {
    if (timer.current) return
    setHolding(true)
    timer.current = setTimeout(() => { timer.current = null; setHolding(false); onOpen() }, 800)
  }
  useEffect(() => {
    const cancelWindowHold = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; activePointer.current = null; setHolding(false) }
    window.addEventListener('blur', cancelWindowHold)
    return () => { window.removeEventListener('blur', cancelWindowHold); if (timer.current) clearTimeout(timer.current) }
  }, [])
  return <><button type="button" className="kids-button kids-hold-exit" data-holding={holding} aria-label="코스 나가기 확인" aria-describedby={hintId}
    onPointerDown={event => { if (event.button !== 0 || activePointer.current !== null) return; activePointer.current = event.pointerId; event.currentTarget.setPointerCapture?.(event.pointerId); begin() }}
    onPointerMove={event => {
      if (activePointer.current !== event.pointerId) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) cancel()
    }}
    onPointerUp={event => { if (activePointer.current === event.pointerId) cancel() }}
    onPointerCancel={event => { if (activePointer.current === event.pointerId) cancel() }}
    onLostPointerCapture={event => { if (activePointer.current === event.pointerId) cancel() }}
    // Capture can produce boundary events without the pointer leaving the button.
    // Captured movement is checked against its actual bounds above instead.
    onPointerLeave={event => { if (activePointer.current === event.pointerId && !event.currentTarget.hasPointerCapture?.(event.pointerId)) cancel() }}
    onBlur={() => { if (activePointer.current === null) cancel() }}
    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); cancel(); onOpen() } else if (event.key === ' ') { event.preventDefault(); if (!event.repeat) begin() } }}
    onKeyUp={event => { if (event.key === ' ') { event.preventDefault(); cancel() } }}
    onClick={event => { if (event.detail === 0) { cancel(); onOpen() } }}><ArrowLeft size={34} /></button><span id={hintId} className="kids-sr">길게 누르거나 Enter 키를 누르면 나가기 확인이 열려요.</span></>
}

export function KidsBookReplay({ activity, play, stopAudio, onClose, onBookBegin, onBookPage, audioRecovery }: { activity: Extract<KidsActivity, { kind: 'book' }>; play: (src: string) => void; stopAudio?: () => void; onClose: () => void; onBookBegin?: (readId: string) => Promise<void | import('./contracts').KidsBookPosition>; onBookPage?: (readId: string, pageIndex: number) => Promise<void>; audioRecovery?: ReactNode }) {
  const dialog = useKidsDialog()
  return <dialog ref={dialog} className="kids-book-dialog" aria-label="그림책 다시 읽기" onCancel={onClose}>
    <button type="button" className="kids-button kids-dialog-close" aria-label="그림책 닫기" onClick={onClose}><X /></button>
    <KidsActivityView stopAudio={stopAudio} key={activity.id} activity={activity} play={play} onComplete={onClose} onBookBegin={onBookBegin} onBookPage={onBookPage} />
    {audioRecovery}
    <p className="kids-sr">다시 읽기는 코스 위치를 바꾸지 않아요.{onBookPage ? ' 같은 책을 끝까지 읽은 별은 하루 한 번이에요.' : ' 완료 별을 바꾸지 않아요.'}</p>
  </dialog>
}

export function KidsRoomPreview({ complete, onClose }: { complete: boolean; onClose: () => void }) {
  const dialog = useKidsDialog()
  return <dialog ref={dialog} className="kids-room-dialog" aria-label="핍의 방 미리보기" onCancel={onClose}>
    <button type="button" className="kids-button kids-dialog-close" aria-label="방 닫기" onClick={onClose}><X /></button>
    <div className="kids-room-stage"><KidsRewardStars earned={complete ? 3 : 0} /><Moru mood={complete ? 'happy' : 'welcome'} /><Sprout className="kids-room-plant" size={72} aria-hidden="true" /></div>
    <p className="kids-sr">{complete ? '이 코스를 마치고 받은 별 세 개예요.' : '코스를 마치면 별 세 개가 이 자리에 보여요.'} 방은 미리보기이며 물건을 사거나 별을 쓰지는 않아요.</p>
  </dialog>
}
