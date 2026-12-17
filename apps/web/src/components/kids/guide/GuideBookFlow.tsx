// apps/web/src/components/kids/guide/GuideBookFlow.tsx
'use client'
// 이끎이 붙은 책 한 권의 흐름(PLAY_GUIDE_LEARNER_DESIGN §3): 누구랑 → 열기 → 읽기 → 짚기 → 끝 → 잇기.
// 갈래 화면(A1~A5·B1~B4)을 guide-flow 상태 기계로 잇는다. 기록·채점은 서버 액션(GuideFlowActions).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { koreanChildText } from '@/lib/play-content/scope'
import { guideSteps, nextGuideStep, resumeGuideStep, shouldSkipWho, type GuideLead, type GuideLeadDefault, type GuideStep } from '@/lib/play-content/guide-flow'
import type { BookReadMode } from '@/lib/play-content/guide-moments'
import { useKidsAudio } from '../useKidsAudio'
import { track } from '@/lib/analytics/client'
import { verifyAndKeep } from '@/lib/play-device/book-store'
import { guideBookClips } from './guide-clips'
import { AdultBand } from './AdultBand'
import { GuideWho } from './GuideWho'
import { GuideStoryMeet } from './GuideStoryMeet'
import { GuideOpen } from './GuideOpen'
import { GuideBookReader } from './GuideBookReader'
import { StemJourney } from './StemJourney'
import { GuideCheck } from './GuideCheck'
import { GuideCompare } from './GuideCompare'
import { GuideLinkCard } from './GuideLinkCard'
import { GuideDictation } from './GuideDictation'
import { dictationPage, type GuideDictationKind } from '@/lib/play-content/guide-dictation'
import { clipKindOf, expectedClipHash, clipIdOf, verifyClip, type ClipCheck, type ClipVerifyDeps } from '@/lib/play-device/clip-verify'
import { voiceHashIndex } from '@/lib/play-content/voice'
import { pushOutbox, type GuideOutboxItem } from '@/lib/play-content/guide-outbox'
import type { GuideBook, PlayClip } from './guide-types'
import './guide.css'
import './guide-flow.css'

export interface GuideFlowActions {
  explore?: import('@/lib/play-content/stem-view').StemSubmit
  check: (bookId: string, readAt: string, response: string[], assisted: boolean) => Promise<{ correct: boolean; checked: string }>
  save: (bookId: string, readAt: string, patch: { lead?: GuideLead; handedToPip?: boolean; estimate?: string; sayOne?: 'heard' | 'tried' | 'skipped'; readMode?: BookReadMode; met?: string[]; ended?: boolean }) => Promise<unknown>
  resume?: (bookId: string) => Promise<{ readAt: string; openAnswered: boolean; checkDone: boolean } | null>
  /** 받아쓰는 활동 첫 응답(단계 E) — 없으면 책 끝에서 받아쓰기를 권하지 않는다 */
  dictation?: (bookId: string, readAt: string, kind: GuideDictationKind, response: string[], replays: number) => Promise<{ correct: boolean }>
}

const WHO_KEY = (childId: string) => `everyen-play-guide-who:${childId}`
/** 손가락 시범은 첫 책에서만 — 본 적이 있으면 기기에 남긴다 */
const DEMO_KEY = (childId: string) => `everyen-play-guide-demo:${childId}`
function firstDemo(childId: string): boolean { try { return localStorage.getItem(DEMO_KEY(childId)) === null } catch { return false } }
function demoSeen(childId: string) { try { localStorage.setItem(DEMO_KEY(childId), '1') } catch { /* 다음에 한 번 더 보인다 */ } }
export const LEAD_DEFAULT_KEY = (childId: string) => `everyen-play-guide-lead:${childId}`
const seoulDay = (at: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(at)

/** 최근 날부터 하루 하나의 이끈 이(기기 기록) */
function readWhoHistory(childId: string): GuideLead[] {
  try { const raw = JSON.parse(localStorage.getItem(WHO_KEY(childId)) ?? '[]') as { day: string; lead: GuideLead }[]; return raw.map(item => item.lead) } catch { return [] }
}
function rememberWho(childId: string, lead: GuideLead, now: Date) {
  try {
    const raw = JSON.parse(localStorage.getItem(WHO_KEY(childId)) ?? '[]') as { day: string; lead: GuideLead }[]
    const day = seoulDay(now)
    localStorage.setItem(WHO_KEY(childId), JSON.stringify([{ day, lead }, ...raw.filter(item => item.day !== day)].slice(0, 7)))
  } catch { /* 못 남기면 다음에 다시 묻는다 */ }
}
function readLeadDefault(childId: string): GuideLeadDefault | null {
  try { const v = localStorage.getItem(LEAD_DEFAULT_KEY(childId)); return v === 'adult_english' || v === 'adult_korean' || v === 'pip' ? v : null } catch { return null }
}

/** reread = 내 책장에서 다시 연 책: 열기·짚기·잇기 없이 읽기(네 방식)와 받아쓰기만. 스스로 근거 판정은 서버가 기록으로 한다. */
export function GuideBookFlow({ book, childId, actions, shortOnTime = false, reread = false, explore = false, onClose, now = () => new Date() }: { book: GuideBook; childId: string; actions: GuideFlowActions; shortOnTime?: boolean; reread?: boolean; explore?: boolean; onClose: () => void; now?: () => Date }) {
  const guide = book.guide!
  const { play: rawPlay, stop: stopAudio, playing, activeSrc, position, paused, setSpeed, togglePause } = useKidsAudio()
  const readerControls = { childId, paused, setSpeed, togglePause }
  const request = useRef(0)
  const stop = useCallback(() => { request.current++; stopAudio() }, [stopAudio])
  useEffect(() => () => { request.current++ }, [])
  // B5 해시 대조: 책을 열 때 이끎·낱말·낭독 클립을 미리 받아 대조한다. 어긋나거나 못 받은 클립은 틀지 않는다(기기 음성 없음).
  // 해시가 있는 클립은 대조가 끝나야 튼다(덜 받았으면 기다림). 튼 주소는 원래 주소 그대로 — 읽기 불빛이 주소로 쪽을 맞춘다.
  const checks = useRef(new Map<string, ClipCheck>())
  // 두 벌 낭독 클립은 꾸러미가 준 sha256 으로 대조한다(계약 §12 — 어긋나면 그 클립은 없는 것)
  const hashIndex = useMemo(() => {
    const urls: Record<string, string> = {}
    for (const page of book.pages) for (const s of page.voice ?? []) for (const c of [s.story, s.clear]) if (c) urls[c.url] = c.sha256
    return { ...voiceHashIndex(), urls }
  }, [book.pages])
  const verifyDeps = useMemo<ClipVerifyDeps>(() => ({ fetch: src => fetch(src), toUrl: () => '', report: (src, reason) => { console.warn('[play-clip]', reason, clipIdOf(src) ?? src); track({ name: 'play_clip_check', props: { result: reason, kind: clipKindOf(src) } }) } }), [])
  useEffect(() => {
    const srcs = guideBookClips(book)
    // 대조한 그 바이트만 기기에 보관(최근 20권), 어긋난 클립은 캐시에서 지운다.
    void verifyAndKeep(book.id, srcs, hashIndex, verifyDeps).then(result => { result?.checks.forEach((value, key) => checks.current.set(key, value)) }).catch(() => undefined)
  }, [book, hashIndex, verifyDeps])
  // play 는 렌더마다 같은 함수여야 한다 — 이끎 클립 효과가 play 를 의존해 재생 위치가 바뀔 때마다 처음부터 다시 울리지 않게.
  const playImpl = useRef<PlayClip>(() => undefined)
  const play = useCallback<PlayClip>((src, options) => playImpl.current(src, options), [])
  playImpl.current = (src, options) => {
    if (!src) return
    const ticket = ++request.current
    const known = checks.current.get(src)
    if (known) { if (known.state !== 'bad') void rawPlay(src, options); else options?.onEnd?.(false); return }
    if (!expectedClipHash(clipIdOf(src), hashIndex, src)) { void rawPlay(src, options); return }
    void verifyClip(src, hashIndex, verifyDeps).then(result => {
      checks.current.set(src, result)
      if (ticket !== request.current) return
      if (result.state !== 'bad') void rawPlay(src, options)
      else options?.onEnd?.(false)
    }, () => { if (ticket === request.current) options?.onEnd?.(false) })
  }
  const leadDefault = useMemo(() => readLeadDefault(childId), [childId])
  const who = useMemo(() => shouldSkipWho(leadDefault, readWhoHistory(childId)), [childId, leadDefault])
  const steps = useMemo(() => guideSteps({ guided: !reread, hasMeet: book.meet.length > 0 || book.names.length > 0, skipWho: who.skip, shortOnTime }), [who.skip, shortOnTime, reread]) // eslint-disable-line react-hooks/exhaustive-deps
  const [step, setStep] = useState<GuideStep>(steps[0])
  const [lead, setLead] = useState<GuideLead>(who.lead ?? (leadDefault === 'adult_english' || leadDefault === 'adult_korean' ? 'adult' : 'pip'))
  const [estimate, setEstimate] = useState<string | null>(null)
  const [checked, setChecked] = useState('')
  const [page, setPage] = useState(0)
  const readAt = useRef(now().toISOString())
  const checkedRef = useRef('')
  const [dictating, setDictating] = useState(false)
  // 받아쓰기 쪽: 낭독 있는 짧은 한 문장 쪽(없으면 권하지 않는다)
  // 받아쓰기는 또렷한 낭독(clear)만 — 두 벌이 있는 쪽은 한 문장 clear 가 있을 때만 소리, story 로 대신하지 않는다(계약 §10)
  const dictationPages = useMemo(() => book.pages.map(p => ({ text: p.text, audio: p.voice ? (p.voice.length === 1 ? p.voice[0].clear?.url ?? null : null) : p.audio })), [book.pages])
  const dictationAt = useMemo(() => dictationPage(dictationPages), [dictationPages])
  const acted = useRef(false)
  // 순간 기록은 읽고-고쳐-쓰기라 한 줄로 세운다(겹치면 앞선 기록이 지워진다)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const inLine = <T,>(task: () => Promise<T>): Promise<T> => { const next = queue.current.catch(() => undefined).then(task); queue.current = next; return next }
  const korean = leadDefault !== 'adult_english'
  const demo = useMemo(() => firstDemo(childId), [childId])
  useEffect(() => { if (step === 'check' && demo) demoSeen(childId) }, [step, demo, childId])

  // 같은 책을 닫았다 다시 열면 열기 답은 남고 「이어서」가 짚기까지 데려간다.
  useEffect(() => {
    let live = true
    if (reread || explore) return
    void actions.resume?.(book.id).then(found => {
      // 아이가 이미 한 걸음 움직였으면 늦게 온 이어 가기 답으로 되돌리지 않는다
      if (!live || !found || acted.current) return
      readAt.current = found.readAt
      setStep(resumeGuideStep(steps, { openAnswered: found.openAnswered, readFinished: found.openAnswered, checkDone: found.checkDone, ended: false }))
    }).catch(() => undefined)
    return () => { live = false }
  }, [actions, book.id, steps, reread, explore])
  useEffect(() => { if (reread || explore) return; if (who.skip && who.lead) void inLine(() => actions.save(book.id, readAt.current, { lead: who.lead! })).catch(() => undefined) }, [actions, book.id, who, reread, explore]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (from: GuideStep) => { acted.current = true; stop(); setStep(nextGuideStep(steps, from)) }
  // 못 보낸 기록은 기기 보낼 함에 차례대로 담는다(B5 오프라인) — 홈이 연결되면 같은 차례로 다시 보낸다.
  const keep = (item: GuideOutboxItem) => { try { pushOutbox(localStorage, childId, item) } catch { /* 기기 저장 불가 */ } }
  const save = (patch: Parameters<GuideFlowActions['save']>[2]) => { const at = readAt.current; void inLine(() => actions.save(book.id, at, patch)).catch(() => keep({ kind: 'save', bookId: book.id, readAt: at, patch })) }
  const handToPip = () => { setLead('pip'); save({ handedToPip: true, lead: 'pip' }) }
  const moment = step === 'open' ? guide.moments.open : step === 'check' ? guide.moments.point : step === 'link' ? guide.moments.link : null
  const openPage = book.pages[guide.openPage] ?? book.pages[0]
  const evidence = book.pages[guide.evidencePage] ?? book.pages[0]

  if (explore && !reread && actions.explore && book.exploration) return <StemJourney book={book} controls={readerControls} unit={book.exploration} submit={actions.explore}
    play={play} stop={stop} playingAudio={playing ? activeSrc : null} onClose={onClose} />
  if (step === 'closed') { queueMicrotask(onClose); return null }
  return <div className="play-guide-flow" role="dialog" aria-modal="true" aria-label={book.title} data-step={step} data-reread={reread || undefined} data-lead={lead} data-dev-only={book.devOnly || undefined}>
    <button type="button" className="play-guide-close" aria-label="닫기" onClick={() => { stop(); onClose() }}><X size={32} aria-hidden /></button>
    {step === 'who' && <GuideWho onPick={picked => { setLead(picked); rememberWho(childId, picked, now()); save({ lead: picked }); go('who') }} />}
    {step === 'meet' && <GuideStoryMeet words={book.meet} names={book.names} pages={book.pages} play={play} onDone={() => { save({ met: book.meet.map(word => word.word) }); go('meet') }} />}
    {step === 'open' && <GuideOpen guide={guide} image={openPage.image} imageAlt={openPage.imageAlt} lead={lead} play={play} onEstimate={value => { setEstimate(value); save({ estimate: value }); go('open') }} />}
    {step === 'read' && <GuideBookReader key={childId} controls={readerControls} book={book} island={guide.island} play={play} stop={stop} startPage={page} onPage={setPage} onMode={mode => save({ readMode: mode })} onFinish={() => go('read')}
      playingAudio={playing ? activeSrc : null} position={position} />}
    {step === 'check' && !checked && <GuideCheck guide={guide} image={evidence.image} imageAlt={evidence.imageAlt} pages={book.pages.map(p => ({ image: p.image, imageAlt: p.imageAlt }))} lead={lead} play={play} demo={demo}
      onFirstResponse={async (response, assisted) => {
        const at = readAt.current
        try { const result = await inLine(() => actions.check(book.id, at, response, assisted)); checkedRef.current = result.checked; return result }
        catch { keep({ kind: 'check', bookId: book.id, readAt: at, response, assisted }); checkedRef.current = ''; return { correct: true, checked: '' } }
      }} onDone={() => { if (checkedRef.current) setChecked(checkedRef.current); else go('check') /* 연결 없음: 판정은 나중에 — 나란히 보기를 건너뛴다 */ }} />}
    {step === 'check' && checked && <GuideCompare estimate={estimate} checked={checked.trim()} kind={guide.kind} island={guide.island} play={play} onSay={result => save({ sayOne: result })} onDone={() => go('check')} />}
    {step === 'end' && !dictating && <div className="play-guide-end" role="status"><p lang="en">The End</p><button type="button" className="kids-button" aria-label="다음" onClick={() => { save({ ended: true }); if (dictationAt >= 0 && actions.dictation) setDictating(true); else go('end') }}>{koreanChildText(guide.island) ? '다음' : <ArrowRight size={36} aria-hidden />}</button></div>}
    {step === 'end' && dictating && <GuideDictation korean={koreanChildText(guide.island)} pages={dictationPages} page={dictationAt} seed={book.id} play={play}
      onAnswer={(kind, response, replays) => { const at = readAt.current; return inLine(() => actions.dictation!(book.id, at, kind, response, replays)).catch(() => { keep({ kind: 'dictation', bookId: book.id, readAt: at, dictation: kind, response, replays }); return null }) }} onDone={() => go('end')} />}
    {step === 'link' && <GuideLinkCard guide={guide} lead={lead} play={play} onClose={() => go('link')} />}
    {lead === 'adult' && moment && <AdultBand moment={moment} play={play} onHandToPip={handToPip} korean={korean} />}
  </div>
}
