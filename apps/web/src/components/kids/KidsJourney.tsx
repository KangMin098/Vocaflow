// apps/web/src/components/kids/KidsJourney.tsx
'use client'
import { flatArt } from '@/lib/play-content/flat-art'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, Check, Sprout, Star, X } from 'lucide-react'
import { activityWords, type KidsActivity, type KidsCourse, type KidsProfile } from './contracts'
import { KidsFigure } from './KidsFigure'
import { withArt } from '@/lib/play-content/words'
import { KidsActivityView } from './Activities'
import { Moru } from './Moru'
import { ACTIVITY_REGISTRY } from './activities/registry'
import { ACTIVITY_TITLES as activityTitles } from './activities/titles'
import { usePaperScreen } from './papercut/screen-context'
import { PipHouse } from './papercut/art'
import { sfx } from '@/lib/play-content/sfx'
import { guideLineSrc } from '@/lib/play-content/guide-line'

const STOPS = [[15, 49], [31, 38], [49, 34], [65, 40], [82, 49]] as const

/** A display rule for the one supplied course, not a wallet, daily counter or mastery score. */
export function journeyState(course: KidsCourse | null, index: number | undefined) {
  const known = !!course && Number.isInteger(index) && index! >= 0 && index! <= course.activities.length
  const cursor = known ? index! : 0
  const complete = known && cursor === course!.activities.length && cursor > 0
  return { known, cursor, complete, stars: complete ? 3 : 0 }
}

export function KidsAvatar({ profile }: { profile?: KidsProfile }) {
  return <svg className="kids-avatar" data-avatar={profile?.avatar ?? 'none'} viewBox="0 0 80 80" role="img" lang="en" aria-label={profile ? `${profile.name}'s ${profile.avatar === 'seed' ? 'seed' : profile.avatar === 'shell' ? 'shell' : 'leaf'} face` : 'Pick a profile'}>
    <circle cx="40" cy="42" r="31" fill={profile?.avatar === 'leaf' ? '#b6dfa3' : profile?.avatar === 'shell' ? '#ffc0ae' : '#ffe39a'} stroke="currentColor" strokeWidth="3" />
    {profile?.avatar === 'shell' ? <path d="M19 28Q14 9 29 16Q40 0 48 16Q66 8 61 29" fill="#fff2d3" stroke="currentColor" strokeWidth="3" /> : <path d="M40 19Q18 16 24 6Q43 5 40 19Q43 1 59 7Q62 20 40 19" fill="#74b981" stroke="currentColor" strokeWidth="3" />}
    <circle cx="29" cy="41" r="3.5" fill="currentColor" /><circle cx="51" cy="41" r="3.5" fill="currentColor" />
    <path d="M30 53Q40 63 50 53" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
}

export function KidsRewardStars({ earned }: { earned: number }) {
  return <div className="kids-reward-stars" data-earned={earned} role="img" lang="en" aria-label={`Course stars: ${earned}`}>
    {[0, 1, 2].map(index => <Star key={index} aria-hidden="true" data-earned={index < earned} size={54} fill={index < earned ? 'currentColor' : 'none'} />)}
  </div>
}

/** 카드 썸네일 — 책은 첫 쪽 그림, 그 밖은 활동의 첫 그림 낱말(학습 활동 소개용). */
function ActivityThumb({ activity, avoid }: { activity: KidsActivity; avoid: ReadonlySet<string> }) {
  if (activity.kind === 'book' && activity.pages[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="kids-card-thumb-img" src={flatArt(activity.pages[0].image)} alt="" draggable={false} />
  }
  const words = activityWords(activity)
  const word = words.find(item => !avoid.has(item.word))
  // 발행 묶음은 바꾸지 않는다 — 표지 그림만 같은 낱말의 검토된 그림을 빌린다(낱말·정답 불변).
  if (word) return <KidsFigure word={withArt(word)} size={96} />
  const { Icon } = ACTIVITY_REGISTRY[activity.kind]
  return <Icon size={56} aria-hidden="true" />
}

/** 활동 단추의 화면 읽기 이름(영어) — 활동 이름 · 지나옴/이어할 차례 · 안내 듣기. 정답 낱말은 넣지 않는다. */
const stopLabel = (kind: keyof typeof ACTIVITY_REGISTRY, state: 'done' | 'current' | 'upcoming') => `${activityTitles[kind]}${state === 'done' ? ', done' : state === 'current' ? ', up next' : ''}, hear how to play`
const courseLabel = (count: number) => `Today's course: ${count} ${count === 1 ? 'activity' : 'activities'}`

/** 학습 보드 — 오늘 코스 활동을 썸네일 카드로. 순서·상태·안내 듣기는 섬 길(KidsJourney)과 같다. */
export function KidsCourseCards({ course, cursor, known, play, playingAudio }: { course: KidsCourse; cursor: number; known: boolean; play: (src: string) => void; playingAudio?: string | null }) {
  // 카드마다 다른 낱말 그림을 보이게 앞 카드가 쓴 낱말은 피한다.
  const used = new Set<string>()
  const thumbs = course.activities.map(activity => {
    const avoid = new Set(used)
    const first = activityWords(activity).find(item => !avoid.has(item.word))
    if (first) used.add(first.word)
    return avoid
  })
  return <ol className="kids-course-cards" lang="en" aria-label={courseLabel(course.activities.length)}>
    {course.activities.map((activity, index) => {
      const { Icon } = ACTIVITY_REGISTRY[activity.kind]
      const state = known && index < cursor ? 'done' : known && index === cursor ? 'current' : 'upcoming'
      return <li key={activity.id} className="kids-course-card" data-state={state} data-kind={activity.kind}>
        <button type="button" data-speaking={!!guideLineSrc(activity.instructionAudio) && playingAudio === guideLineSrc(activity.instructionAudio)} aria-current={state === 'current' ? 'step' : undefined} aria-label={stopLabel(activity.kind, state)} onClick={() => { const line = guideLineSrc(activity.instructionAudio); if (line) play(line) }}>
          <span className="kids-card-thumb" aria-hidden="true"><ActivityThumb activity={activity} avoid={thumbs[index]} /></span>
          <span className="kids-card-label" aria-hidden="true"><Icon size={20} /><span lang="en">{activityTitles[activity.kind]}</span></span>
          <span className="kids-card-order" aria-hidden="true">{index + 1}</span>
          {state === 'done' && <Check className="kids-card-check" size={26} aria-hidden="true" />}
        </button>
      </li>
    })}
  </ol>
}

export function KidsJourney({ course, cursor, known, play, playingAudio }: { course: KidsCourse; cursor: number; known: boolean; play: (src: string) => void; playingAudio?: string | null }) {
  return <ol className="kids-journey" lang="en" aria-label={courseLabel(course.activities.length)}>
    {course.activities.map((activity, index) => {
      const { Icon } = ACTIVITY_REGISTRY[activity.kind]
      const state = known && index < cursor ? 'done' : known && index === cursor ? 'current' : 'upcoming'
      const ratio = index / Math.max(1, course.activities.length - 1)
      const [x, y] = course.activities.length === 5 ? STOPS[index] : [15 + 70 * ratio, 49 - 15 * Math.sin(Math.PI * ratio)]
      return <li key={activity.id} className="kids-journey-stop" data-state={state} style={{ '--node-x': `${x}%`, '--node-y': `${y}%` } as CSSProperties}>
        <button type="button" className="kids-journey-node" data-speaking={!!guideLineSrc(activity.instructionAudio) && playingAudio === guideLineSrc(activity.instructionAudio)} aria-current={state === 'current' ? 'step' : undefined} aria-label={stopLabel(activity.kind, state)} onClick={() => { const line = guideLineSrc(activity.instructionAudio); if (line) play(line) }}>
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

export function KidsHoldExit({ onOpen, label = 'Leave the course', hint = 'Hold it, or press Enter, to ask a grown-up.' }: { onOpen: () => void; /** 화면 읽기 이름·도움말(영어) — 보는 이야기 건너뛰기 등에서 바꾼다 */ label?: string; hint?: string }) {
  const hintId = useId()
  // 종이 장면이면 같은 길게 누르기를 핍의 집 한 채로 그린다(글·선 아이콘 없음).
  const paper = usePaperScreen() !== null
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activePointer = useRef<number | null>(null)
  const [holding, setHolding] = useState(false)
  function cancel() { if (timer.current) clearTimeout(timer.current); timer.current = null; activePointer.current = null; setHolding(false) }
  function begin() {
    if (timer.current) return
    setHolding(true)
    if (paper) sfx('paper-tick')
    timer.current = setTimeout(() => { timer.current = null; setHolding(false); onOpen() }, 800)
  }
  useEffect(() => {
    const cancelWindowHold = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; activePointer.current = null; setHolding(false) }
    window.addEventListener('blur', cancelWindowHold)
    return () => { window.removeEventListener('blur', cancelWindowHold); if (timer.current) clearTimeout(timer.current) }
  }, [])
  return <><button type="button" className={paper ? 'pc-touch pc-frame-exit' : 'kids-button kids-hold-exit'} data-holding={holding} lang="en" aria-label={label} aria-describedby={hintId}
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
    onClick={event => { if (event.detail === 0) { cancel(); onOpen() } }}>
    {paper ? <PipHouse size={64} /> : <><ArrowLeft size={30} />
    <span aria-hidden="true" lang="en">Hold</span></>}
  </button><span id={hintId} className={paper ? 'pc-sr' : 'kids-sr'} lang="en">{hint}</span></>
}

export function KidsBookReplay({ activity, play, stopAudio, onClose, onBookBegin, onBookPage, audioRecovery, playingAudio, audioPosition }: { playingAudio?: string | null; audioPosition?: () => number; activity: Extract<KidsActivity, { kind: 'book' }>; play: (src: string) => void; stopAudio?: () => void; onClose: () => void; onBookBegin?: (readId: string) => Promise<void | import('./contracts').KidsBookPosition>; onBookPage?: (readId: string, pageIndex: number) => Promise<void>; audioRecovery?: ReactNode }) {
  const dialog = useKidsDialog()
  return <dialog ref={dialog} className="kids-book-dialog" lang="en" aria-label="Read the book again" onCancel={onClose}>
    <button type="button" className="kids-button kids-dialog-close" aria-label="Close the book" onClick={onClose}><X /></button>
    <KidsActivityView stopAudio={stopAudio} key={activity.id} activity={activity} play={play} playingAudio={playingAudio} audioPosition={audioPosition} onComplete={onClose} onBookBegin={onBookBegin} onBookPage={onBookPage} />
    {audioRecovery}
    <p className="kids-sr" lang="en">Reading again keeps your place in the course.{onBookPage ? ' A book gives a star only the first time you finish it.' : ' Your stars stay the same.'}</p>
  </dialog>
}

export function KidsRoomPreview({ complete, onClose }: { complete: boolean; onClose: () => void }) {
  const dialog = useKidsDialog()
  return <dialog ref={dialog} className="kids-room-dialog" lang="en" aria-label="Peek at Pip's room" onCancel={onClose}>
    <button type="button" className="kids-button kids-dialog-close" aria-label="Close the room" onClick={onClose}><X /></button>
    <div className="kids-room-stage"><KidsRewardStars earned={complete ? 3 : 0} /><Moru mood={complete ? 'happy' : 'welcome'} /><Sprout className="kids-room-plant" size={72} aria-hidden="true" /></div>
    <p className="kids-sr" lang="en">{complete ? 'You got three stars for this course.' : 'Finish the course to see three stars here.'} This is just a peek. You do not buy things or spend stars here.</p>
  </dialog>
}
