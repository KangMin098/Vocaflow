// apps/web/src/components/kids/PlayTodayBook.tsx
'use client'
/**
 * 오늘의 책(PLAY_MOTTO_DESIGN §5.2) — 코스를 끝낸 뒤 여는 별도 순서. 코스 revision 밖이라 섬 1~2 코스는 그대로다.
 * 섬별 기본 방식: 1~2 읽어 주기 · 3~4 같이 읽기(줄을 누르면 소리) · 5~6 혼자 읽기. 언제든 더 쉬운 방식으로 바꿀 수 있고,
 * 바꾸면 도움 받아 함으로 기록한다(서버 storedBookMode). 끝에 질문 — 섬 1~2 그림 고르기 1개, 3~6 3개.
 * 첫 선택만 기록한다(다시 고른 것은 세지 않음). 시간 문(자유 활동)에서 면제.
 * 읽어 주기 책에 미리 만나기 낱말(pick.meet)이 있으면 책 앞에서 그림과 함께 먼저 만난다(10차 — 채점·기록 없음, 소리 없는 낱말은 그림만).
 * 섬 4+ (계약 판 14 · 20차): reading === 'solo' 이면 입구에 「Read by myself」 리본 한 줄 · 'listen_read' 이면 글이 보이는 이어 듣기로 열고
 * 모르는 낱말(pressWords)만 눌러 듣는다. 책 이름(meetNames)이 있으면 책 앞 만나기에서 먼저 만난다(채점·녹음 없음).
 * 보완 10.3: 읽기 기록을 보낸 뒤(지금 그대로 · 한 번) 섬 6 은 차례 놓기 → 다시 말하기 → 다시 쓰기, 섬 5 는 차례 놓기만(island prop = 아이의 섬).
 * 오늘의 책만 · 같은 책은 이 기기에서 한 번(lib/play-device/retell-done) · 서버 요청·보상 없음 · 거친 날은 별·도장 없이 닫는다(C1).
 * 움직임(pick.motion — PLAY_MOTION_ENABLED 일 때만 서버가 싣는다 · 종이 화면만): 책 앞 「보는 이야기」(누를 것 없음 · 들은 시간만 기기 장부, R15)와
 * 단계 사이 책장 넘김(미리 만나기→읽기 · 읽기→질문 · 질문/읽기→다시 말하기·마침). 책 속 쪽 넘김은 감싸지 않는다. 기록 호출은 바꾸지 않는다.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { markBookShown } from '@/lib/play-device/book-shown'
import Image from 'next/image'
import { createPortal } from 'react-dom'
import { Bookmark, BookOpen, Check, Ear, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { easierModes, retellStepsFor, todayBookQuestions, type RetellStep, type TodayBookMode, type TodayBookPick } from '@/lib/play-content/book-reads'
import { retellDoneFor, saveRetellDone } from '@/lib/play-device/retell-done'
import { flatArt } from '@/lib/play-content/flat-art'
import { useKidsAudio } from './useKidsAudio'
import { rememberArtRatio } from './guide/ReaderArt'
import { TodayBookReader } from './guide/TodayBookReader'
import { GuideStoryMeet } from './guide/GuideStoryMeet'
import { TodayChoiceArt } from './TodayChoiceArt'
import { reviewedBookImage, reviewedStoryImage } from '@/lib/play-content/reviewed-story-art'
import { createPageClock, type PageClock } from '@/lib/play-content/reading-amount'
import { MORE_QUESTION_COUNT } from '@/lib/play-content/more-books'
import { clearBookmark, readBookmark, saveBookmark } from '@/lib/play-device/more-bookmark'
import { PlayMoreBooks, SOLO_LABEL, SoloRibbon, type MoreBooksLoad } from './PlayMoreBooks'
import { flushBookReads, pushBookRead } from '@/lib/play-content/book-read-outbox'
import { usePlayArt } from '@/lib/play-device/art-mode'
import { PapercutRoot } from './papercut/PapercutRoot'
import { PaperTodayReader } from './papercut/PaperTodayReader'
import { PaperTodayAsk, PaperTodayBookmark, PaperTodayDone, PaperTodayRetell, PaperTodayRetellDone, RETELL_ACTIVITY } from './papercut/PaperTodayBookSteps'
import { PaperStoryMeet } from './papercut/PaperStoryMeet'
import { ClosedBook } from './papercut/art'
import { useBookTransition } from './papercut/motion/day/useMotionCover'
import { PlayWatchStory } from './papercut/motion/day/PlayWatchStory'
import { markWatchSeen, readWatchSeen, watchFirstTime, watchStoryFor, watchStoryUrl } from '@/lib/play-content/watch-story'
import { deviceStorage, kstDay } from '@/lib/play-content/decode-check'
import './today-book.css'
import './papercut/paper-today-flow.css'

type Answer = { index: number; choice: string }
/** reading: 어디서 연 책인지(오늘의 책·한 권 더)와 쪽마다 머문 초(읽은 양 §3.4 — 서버가 다시 정리한다). */
export type TodayBookRecorder = (bookId: string, mode: TodayBookMode, responses: Answer[], reading: { source?: 'today' | 'more' | 'shelf'; pageSeconds?: number[]; readAt?: string }) => Promise<unknown>
/** 한 권 더(§3.3) 표지 셋을 묻는다 — 시간 문을 넘었으면 빈 목록. */
export type TodayBookMore = (afterBookId: string, bookmarkId: string | null) => Promise<{ picks: TodayBookPick[]; remainingSeconds: number | null }>
/** 읽기 열기 분석 — 들으며 읽기는 따로 센다(닫힌 열거 listen-read). */
const openActivity = (pick: TodayBookPick) => pick.reading === 'listen_read' ? 'listen-read' as const : 'read-alone' as const

/** 고른 뒤 정답 그림을 서버에 묻는다 — 아이 화면 값에는 정답이 없다(withoutAnswers). 없으면(미리보기) 책 값의 정답을 쓴다. */
export type TodayBookChecker = (bookId: string, index: number, choice: string) => Promise<{ answer: string }>

export function PlayTodayBook({ pick: todayPick, childId = null, island, onRecord, onCheck, onMore, onDone, now = () => new Date() }: { pick: TodayBookPick; childId?: string | null; /** 보완 10.3: 아이의 섬(책 level 이 아니다) — 없으면 다시 말하기 없음. */ island?: number | null; onRecord?: TodayBookRecorder; onCheck?: TodayBookChecker; onMore?: TodayBookMore; /** 57차: 끝 화면에서 닫았을 때(열린 바다 읽은 뒤 한 가지로 넘어간다) — 도중에 닫으면 부르지 않는다 */ onDone?: (bookId: string) => void; now?: () => Date }) {
  // 지금 읽는 책 — 처음엔 오늘의 책, 다 읽으면 「한 권 더」에서 고른 책.
  const [current, setCurrent] = useState<{ pick: TodayBookPick; source: 'today' | 'more'; startPage: number }>({ pick: todayPick, source: 'today', startPage: 0 })
  const { pick, source } = current
  const { book } = pick
  // 쪽마다 머문 시간(읽은 양 §3.4) — 시각은 이 화면이 주입한다.
  const clock = useRef<PageClock | null>(null)
  const pageSeconds = useRef<number[]>([])
  const lastPage = useRef(0)
  const budgetTimer = useRef<number | null>(null)
  const onPage = useCallback((page: number) => { lastPage.current = page; clock.current?.at(page) }, [])
  const stopBudget = useCallback(() => { if (budgetTimer.current !== null) window.clearTimeout(budgetTimer.current); budgetTimer.current = null }, [])
  useEffect(() => stopBudget, [stopBudget])
  // 12차: 책 자리에 내보인 날을 기기에 적는다 — 섬 1~2 오늘의 책 차례(안 만난 책 먼저)에서 읽지 않고 지나간 날을 채운다.
  const nowRef = useRef(now)
  useEffect(() => { markBookShown(childId, todayPick.book.id, nowRef.current()) }, [childId, todayPick.book.id])
  // 부르는 쪽이 렌더마다 새 함수를 넘겨도 표지 셋을 다시 묻지 않게 마지막 값만 쥔다.
  const moreRef = useRef(onMore)
  useEffect(() => { moreRef.current = onMore }, [onMore])
  const loadMore = useCallback<MoreBooksLoad>(() => moreRef.current && childId ? moreRef.current(book.id, readBookmark(childId)?.bookId ?? null) : Promise.resolve({ picks: [], remainingSeconds: 0 }), [childId, book.id])
  const { play, stop, playing, activeSrc } = useKidsAudio()
  // 17차: 새 그래픽(papercut)에서는 책 화면 전체(만나기·읽어 주기·질문·끝·책갈피)를 종이 무대에서 연다.
  const paper = usePlayArt() === 'papercut'
  // 움직임은 종이 화면에서만(전환 층이 종이 흐름 안에 있다). 꺼져 있으면 turn 은 바로 바꾼다.
  const motionOn = paper && !!todayPick.motion
  const flowRef = useRef<HTMLElement>(null)
  const bookTurn = useBookTransition(motionOn, flowRef)
  const [watching, setWatching] = useState(false)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<TodayBookMode>(pick.mode)
  const turn = useRef(0)
  // 다 읽은 기록은 기기 보낼 함에 먼저 담고 보낸다(보완 2026-12-22 — 첫 걷기 §3). 끝 화면은 응답을 기다리지 않는다.
  // 보내기가 끊기거나 실패하면 함에 남아 다음 실행(홈 PlayHomeView)에서 다시 보낸다. 기기 저장이 막혔으면 한 번만 보낸다.
  const keepRecord = (bookId: string, recordMode: TodayBookMode, responses: Answer[], reading: { source: 'today' | 'more'; pageSeconds: number[] }) => {
    if (!onRecord) return
    const item = { bookId, mode: recordMode, responses, reading, readAt: new Date().toISOString() }
    const id = childId ? (() => { try { return pushBookRead(localStorage, childId, item, `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`) } catch { return null } })() : null
    if (!childId || !id) { void onRecord(bookId, recordMode, responses, { ...reading, readAt: item.readAt }).catch(() => { /* 기기 저장도 없음 — 잃는다 */ }); return }
    void flushBookReads(localStorage, childId, next => onRecord(next.bookId, next.mode, next.responses, { ...next.reading, readAt: next.readAt })).catch(() => { /* 함에 남아 다음에 다시 */ })
  }
  const pending = useRef(false)
  useEffect(() => {
    const active = turn
    return () => { active.current++ }
  }, [])
  const [step, setStep] = useState<'meet' | 'read' | 'ask' | 'retell' | 'done' | 'bookmark'>('read')
  // 보완 10.3 다시 말하기: 걸음(기록을 보낸 뒤에만 연다) · 거친 날 표시(끝 화면 별·도장 없음) · 해낸 걸음 수 · 남겼는지.
  const [retellSteps, setRetellSteps] = useState<RetellStep[]>([])
  const [retellDay, setRetellDay] = useState(false)
  const retellCount = useRef(0), retellOpen = useRef(false)
  const deviceChild = childId ?? 'preview'
  /** 다시 말하기를 끝내거나 건너뛰거나 도중에 닫으면 기기에 한 번 남긴다(같은 책은 한 번). 서버로 보내지 않는다. */
  const leaveRetell = (bookId: string, skipped: boolean) => {
    if (!retellOpen.current) return
    retellOpen.current = false
    saveRetellDone(deviceChild, { bookId, steps: Math.min(3, retellCount.current), skipped, at: nowRef.current().toISOString() })
  }
  /** 기록을 보낸 뒤의 다음 장면 — 다시 말하기 걸음이 있고 이 기기에서 이 책을 아직 안 했으면 retell, 아니면 끝. */
  const afterRecord = () => { void bookTurn.turn(afterRecordNow) }
  const afterRecordNow = () => {
    const steps = retellStepsFor(book, island, source)
    if (!steps.length || retellDoneFor(deviceChild, book.id)) { setStep('done'); return }
    retellCount.current = 0; retellOpen.current = true
    setRetellSteps(steps); setRetellDay(true); setStep('retell')
  }
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const questions = source === 'more' ? todayBookQuestions(book).slice(0, MORE_QUESTION_COUNT) : todayBookQuestions(book)
  const question = questions[answers.length]
  const assist = useCallback((next: TodayBookMode) => {
    setMode(previous => easierModes(previous).includes(next) ? next : previous)
  }, [])
  function startClock(pages: number) {
    clock.current = createPageClock(pages, () => performance.now())
    pageSeconds.current = []
  }
  function close() {
    const finished = step === 'done' ? book.id : null
    leaveRetell(book.id, true)
    setWatching(false)
    turn.current++
    pending.current = false
    stopBudget()
    stop()
    setOpen(false)
    setCurrent({ pick: todayPick, source: 'today', startPage: 0 }); setMode(todayPick.mode)
    if (finished) onDone?.(finished)
  }
  function begin() {
    turn.current++
    const meet = todayPick.meet?.length || todayPick.meetNames?.length ? 'meet' : 'read'
    // 쪽 시간(읽은 양)은 책을 펼칠 때부터 — 미리 만나기는 세지 않는다.
    // 책 앞 보는 이야기(오늘의 책 · 주소가 있을 때만) — 다 보거나 건너뛰면 그때 쪽 시계를 켠다(영상 시간은 쪽 시간이 아니다).
    // M5(27차 조율 22:40): 그 책을 처음 펼칠 때 한 번만. 틀기 시작한 날을 기기에 적는다(건너뛰어도 본 것으로 — 다시 읽는 날은 바로 책).
    const story = watchStoryFor(book.id), storage = deviceStorage()
    const watch = motionOn && !!watchStoryUrl(story, todayPick.motion?.videoBase) && watchFirstTime(story, readWatchSeen(storage, childId ?? ''))
    if (watch && story && childId) markWatchSeen(storage, childId, story.storyId, kstDay(nowRef.current()))
    setWatching(watch)
    if (meet === 'read' && !watch) startClock(book.pages.length)
    setOpen(true); setStep(meet); setAnswers([]); setPicked(null); setShown(null); setRetellDay(false)
    track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: openActivity(todayPick) } })
  }
  /** 한 권 더 — 고른 책을 연다. 책갈피 책이면 그 쪽부터. 하루 예산이 남은 만큼만 읽고, 다 되면 책갈피를 꽂는다. */
  function startMore(next: TodayBookPick, remainingSeconds: number | null) {
    turn.current++
    pending.current = false
    stop(); stopBudget()
    const mark = childId ? readBookmark(childId) : null
    const startPage = mark?.bookId === next.book.id ? Math.min(mark.page, next.book.pages.length - 1) : 0
    startClock(next.book.pages.length)
    lastPage.current = startPage
    setCurrent({ pick: next, source: 'more', startPage }); setMode(next.mode)
    setStep('read'); setAnswers([]); setPicked(null); setShown(null); setRetellDay(false)
    track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: openActivity(next) } })
    if (remainingSeconds !== null) budgetTimer.current = window.setTimeout(() => {
      budgetTimer.current = null
      if (childId) saveBookmark(childId, { bookId: next.book.id, page: lastPage.current })
      stop()
      setStep('bookmark')
    }, Math.max(0, remainingSeconds) * 1000)
  }
  function finishReading() {
    stopBudget()
    pageSeconds.current = clock.current?.finish() ?? []
    if (source === 'more' && childId) clearBookmark(childId, book.id)
    if (!questions.length) { keepRecord(book.id, mode, [], { source, pageSeconds: pageSeconds.current }); afterRecord(); return }
    void bookTurn.turn(() => { setStep('ask'); void play(questions[0].promptAudio) })
  }
  function choose(choice: string) {
    if (!question || picked || pending.current) return
    pending.current = true
    const request = ++turn.current
    stop()
    setPicked(choice)
    const next = [...answers, { index: answers.length, choice }]
    track({ name: 'kids_action', props: { action: 'answer', activity: 'read-alone' } })
    const reveal = onCheck ? onCheck(book.id, answers.length, choice).then(result => result.answer, () => null) : Promise.resolve(question.answer || null)
    void reveal.then(answer => { if (turn.current === request) setShown(answer) })
    if (next.length >= questions.length) keepRecord(book.id, mode, next, { source, pageSeconds: pageSeconds.current })
    window.setTimeout(() => {
      if (turn.current !== request) return
      turn.current++
      pending.current = false
      setPicked(null); setShown(null); setAnswers(next)
      if (next.length >= questions.length) {
        afterRecord()
        track({ name: 'kids_action', props: { action: 'complete', activity: 'read-alone' } })
      } else void play(questions[next.length].promptAudio)
    }, 900)
  }

  const retellNode = (paperStage: boolean) => <PaperTodayRetell key={`retell-${book.id}`} book={book} steps={retellSteps} paper={paperStage} play={src => { void play(src) }} stopAudio={stop}
    onTrack={(action, retellStep) => { if (action === 'complete') retellCount.current += 1; track({ name: 'kids_action', props: { action, activity: RETELL_ACTIVITY[retellStep] } }) }}
    onFinish={result => { leaveRetell(book.id, result.skipped); setStep('done') }} />
  const solo = todayPick.reading === 'solo'
  const entryLabel = `오늘의 책 ${book.title} 읽기${solo ? SOLO_LABEL : ''}`
  const pressWords = pick.reading === 'listen_read' ? pick.pressWords ?? [] : undefined
  if (!open && paper) return <button type="button" className="pc-touch pt-entry" data-destination="today-book" aria-label={entryLabel} onClick={begin}>
    <span className="pt-entry-cover" aria-hidden="true"><Image src={flatArt(book.cover)} onLoad={event => rememberArtRatio(flatArt(book.cover), event.currentTarget)} alt="" width={160} height={100} /></span>
    <span className="pt-entry-book" aria-hidden="true"><ClosedBook /></span>
    <span className="pt-entry-tag" lang="en" aria-hidden="true">Today’s book</span>
    {solo && <SoloRibbon paper />}
  </button>

  if (open && paper) {
    const moreNode = onMore && childId ? <PlayMoreBooks paper key={book.id} load={loadMore} bookmarkId={readBookmark(childId)?.bookId ?? null} onPick={startMore} /> : undefined
    // 완료 화면의 .pc-complete 는 크기 기준(container)이라 fixed 가 그 안에 갇힌다 — 몸(body)에 띄운다.
    const flow = <section ref={flowRef} className="kids-today-book pt-flow" role="dialog" aria-modal="true" aria-label={`오늘의 책 ${book.title}`} data-step={step} data-mode={mode}>
      <PapercutRoot screen="activity" className="pt-root">
        <button type="button" className="pc-touch pt-close" aria-label="오늘의 책 닫기" onClick={close}><X size={36} aria-hidden="true" /></button>
        {watching && <PlayWatchStory bookId={book.id} base={todayPick.motion?.videoBase} childId={childId} onEnd={() => { void bookTurn.turn(() => { setWatching(false); if (step === 'read') startClock(book.pages.length) }) }} />}
        {!watching && step === 'meet' && <PaperStoryMeet words={todayPick.meet ?? []} names={todayPick.meetNames} pages={book.pages.map((page,index)=>({...page,image:reviewedStoryImage(page.image,index,page.text)}))} play={src => { void play(src) }} onDone={() => { void bookTurn.turn(() => { startClock(book.pages.length); setStep('read') }) }} />}
        {/* 읽어 주기 책은 종이 책 무대에서 문장마다 읽어 준다. 같이·혼자 읽기 방식은 옛 읽기 도구(방식 바꾸기·줄 누르기)를 종이 무대 안에서 그대로 쓴다. */}
        {/* 들으며 읽기(listen_read)도 종이 책 무대 — 이어 읽기 + 불빛 + 모르는 낱말 단추. 기록 방식은 together 그대로. */}
        {!watching && step === 'read' && (mode === 'aloud' || pressWords
          ? <PaperTodayReader key={`${source}-${book.id}`} book={book} childId={childId} onPage={onPage} startPage={current.startPage} onFinish={finishReading} pressWords={pressWords} />
          : <div className="pt-classic-reader"><TodayBookReader key={`${source}-${book.id}`} book={book} childId={childId} initial={mode} onMode={assist} onPage={onPage} startPage={current.startPage} onFinish={finishReading} /></div>)}
        {step === 'ask' && question && <PaperTodayAsk displayImage={image => reviewedBookImage(book.pages, image)} question={question} index={answers.length} total={questions.length} picked={picked} shown={shown}
          speaking={playing && activeSrc === question.promptAudio} onReplay={() => void play(question.promptAudio)} onChoose={choose} />}
        {step === 'retell' && retellNode(true)}
        {step === 'done' && (retellDay ? <PaperTodayRetellDone onClose={close} more={moreNode} /> : <PaperTodayDone onClose={close} more={moreNode} />)}
        {step === 'bookmark' && <PaperTodayBookmark onClose={close} />}
        {bookTurn.layer}
      </PapercutRoot>
    </section>
    return typeof document === 'undefined' ? flow : createPortal(flow, document.body)
  }

  if (!open) return <button type="button" className="kids-button kids-complete-choice" data-destination="today-book" aria-label={entryLabel} onClick={begin}>
    <span className="kids-complete-book-cover" aria-hidden="true"><Image src={flatArt(book.cover)} onLoad={event => rememberArtRatio(flatArt(book.cover), event.currentTarget)} alt="" width={160} height={100} /><BookOpen size={40} /></span>
    <span className="break-keep" lang="en">Today’s book</span>
    {solo && <SoloRibbon />}
  </button>

  return <section className="kids-today-book play-guide-flow" role="dialog" aria-modal="true" aria-label={`오늘의 책 ${book.title}`} data-step={step} data-mode={mode}>
    <button type="button" className="play-guide-close" aria-label="오늘의 책 닫기" onClick={close}><X size={32} /></button>
    {step === 'meet' && <GuideStoryMeet words={todayPick.meet ?? []} names={todayPick.meetNames} pages={book.pages.map((page,index)=>({...page,image:reviewedStoryImage(page.image,index,page.text)}))} play={src => { void play(src) }} onDone={() => { startClock(book.pages.length); setStep('read') }} />}
    {step === 'read' && <TodayBookReader key={`${source}-${book.id}`} book={book} childId={childId} initial={mode} onMode={assist} onPage={onPage} startPage={current.startPage}
      onFinish={finishReading} pressWords={pressWords} />}
    {step === 'ask' && question && <div style={{ display: 'grid', gap: 16, justifyItems: 'center', maxWidth: 820, width: '100%' }}>
      <p className="break-keep" style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 22, fontWeight: 700 }}>{answers.length + 1} / {questions.length}</p>
      {question.prompt && <p lang="en" style={{ fontSize: 34, fontWeight: 700, color: 'var(--kids-ink, #1f2d3d)', textAlign: 'center' }}>{question.prompt}</p>}
      <button type="button" className="kids-button" aria-label="질문 듣기" onClick={() => void play(question.promptAudio)}><Ear size={36} /></button>
      <div role="group" aria-label="그림 고르기" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {question.choices.map(choice => <button key={choice.image} type="button" className="kids-button" aria-label={choice.imageAlt} disabled={!!picked} data-picked={picked === choice.image} data-correct={picked && shown ? choice.image === shown : undefined} style={{ padding: 8, outline: picked && shown && choice.image === shown ? '4px solid #2E7D5A' : undefined }} onClick={() => choose(choice.image)}>
          {picked && shown === choice.image && <Check size={32} aria-hidden />}
          <TodayChoiceArt image={reviewedBookImage(book.pages, choice.image)} />
        </button>)}
      </div>
      <p aria-live="polite" className="kids-sr">{picked && shown ? (picked === shown ? '맞았어요!' : '이 그림이었어요.') : ''}</p>
    </div>}
    {step === 'retell' && retellNode(false)}
    {step === 'done' && <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
      <BookOpen size={64} aria-hidden="true" />
      <p className="kids-sr">오늘의 책을 다 읽었어요!</p>
      <button type="button" className="kids-button" aria-label="닫기" onClick={close}><Check size={32} aria-hidden /></button>
      {onMore && childId && <PlayMoreBooks key={book.id} load={loadMore} bookmarkId={readBookmark(childId)?.bookId ?? null} onPick={startMore} />}
    </div>}
    {step === 'bookmark' && <div role="status" style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
      <Bookmark size={64} aria-hidden="true" />
      <p style={{ fontSize: 28, color: 'var(--kids-ink, #1f2d3d)' }}><span lang="en" aria-hidden="true">Bookmark in. See you tomorrow!</span><span className="kids-sr">책갈피를 꽂았어요. 내일 이 쪽에서 이어 읽어요.</span></p>
      <button type="button" className="kids-button" aria-label="닫기" onClick={close}><Check size={32} aria-hidden /></button>
    </div>}
  </section>
}
