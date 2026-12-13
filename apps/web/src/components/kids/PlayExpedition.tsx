// apps/web/src/components/kids/PlayExpedition.tsx
'use client'

// 「탐험」: 동료를 여섯 곳 중 한 곳으로 보내고, 실제로 논 만큼 길을 따라 나아간다.
// 놀이 5번 + 출발 다음 날(늦은 쪽)이면 돌아와 기념품과 영어 사진 엽서 한 장 — 엽서는 앨범에 쌓이기만 한다. 금화를 쓰지 않는다.
// 기념품은 곳마다 다섯 종: 여행 동안 가장 많이 한 기능·동료 단계·갈림길로 정해진다(뽑기 없음). 진열장은 곳별·종류별 수집률.
// 사진 엽서: 장소 장면 원화 + 장소 풍경 + 동료(자리·기분·소품) + 시간대 색조. 영어 문장 듣기·따라 읽기.
// 엽서를 받으면 먼저 듣기 문제 하나(어디에 갔을까·무엇을 찾았을까 — 그림 셋 중 고르기, 틀리면 다시, 기록 없음) 뒤에 엽서가 열린다.
// 배지: 곳마다 기념품 다섯 종을 다 모으면 곳 배지, 처음 여섯 곳 모두면 「세계 탐험가」, 열 곳 모두면 「온 세상 탐험가」 — 앨범에서 바로 셈한다(따로 저장 없음).
// 먼 곳 네 곳은 기억한 낱말 사다리로 열리고, 한 번 열린 곳은 기억해 두어 다시 잠기지 않는다.
// 엽서 장면 컷: 여행 동안 실제로 한 놀이(기능)마다 한 컷. 엽서 목소리: 엽서 문장을 읽어 녹음(기기에만 — 보호자가 켠 보관일 때만 남긴다),
// 같은 곳 첫 녹음과 최근 녹음을 「그때 vs 지금」으로 나란히(PlayThenAndNow 재사용). 마이크를 쓸 수 없으면 녹음 칸을 숨긴다.
// 보호자가 이 기기 목소리 보관을 켜지 않았으면 녹음 단추를 두지 않는다 — 마이크 권한도 묻지 않는다(안내 한 줄만).
// 엽서 낱말: 이 아이의 기억 낱말 중 흐려진 낱말을 먼저 적어 오고, 엽서를 받을 때 그 낱말을 듣고 셋 중 한 번 고른다 —
// 첫 답만 「다시 떠올리기」 입구(usePlayRecall)로 보내 다시 만나기와 같은 서버 증거로 남긴다(입구가 없으면 놀이만).
// 앨범 접기: 저장할 때 오래된 엽서는 요약 한 줄로 접는다(packTrip) — 접힌 엽서는 곳·날짜·낱말만 작게 보인다. 장수·기념품은 그대로.
// 짐 꾸리기: 곳을 누르면 바로 떠나지 않고, 동료가 영어로 말한 준비물 둘을 듣고 여섯 그림 중 골라 가방(두 칸)에 담는다 — 틀려도 「출발!」(벌 없음).
// 담은 물건은 여행 이야기 줄에, 맞게 챙긴 물건은 엽서 소품·엽서 영어 한 줄에 나온다.
// 집에 남은 손님: 여행 2걸음부터 다른 동료가 지도 집 칸에 들러 영어 쪽지 한 줄과 엽서 스티커를 두고 간다(여행 순번으로 결정) — 엽서에 붙어 앨범에 쌓인다. 금화 없음.

import { eul, euro, iga } from '@/lib/play-content/josa'
import { CalendarClock, Check, Hourglass, Lock, Mail, MapPin, Mic, Play, RotateCcw, Square, Volume2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import {
  arrivalQuiz, cardGuest, cardSouvenir, chooseFork, cleanTrip, collectTrip, dayDate, EMPTY_TRIP, expeditionBadges, forkAt, GRAND_BADGE, GUEST_STEP, guestBook, isPostcardVoiceMeta, keepPostcardVoices, newBadges,
  nextFarPlace, PACK_SLOTS, packList, packThing, packTrip, pendingFork, PLACE_SCENES, PLACES, placeOf, placeUnlock, placeVisits, placeVoiceCompare, placeVoices, postcardPackLine, postcardShot, postcardVoiceKey, postcardWordCheck, postcardWordLine, rememberOpened, souvenirFor,
  souvenirShelf, SOUVENIR_RULE_HINT, SOUVENIR_RULE_SHORT, startTrip, storyLine, TRIP_LENGTH, tripCuts, tripDone, tripLeadSkill, tripProgress, tripReturnNote,
  tripSkillCounts, tripVisitor, metCompanionIds, VOICE_MAX_BYTES, WORLD_BADGE, WORLD_PLACES, type AlbumCard, type PackItem, type PathChoice, type PlaceBadge, type PlaceId, type PostcardVoiceMeta,
  type Trip, type TripGuest, type TripState,
} from '@/lib/play-content/expedition'
import type { PlayGrowth, Skill } from '@/lib/play-content/growth'
import { dayNumber } from '@/lib/play-content/pet-care'
import { sfx } from '@/lib/play-content/sfx'
import { canSpeakEnglish, speakEnglish, subscribeVoices } from '@/lib/play-content/speak'
import { BadgeArt, PlaceLandmark, PlaceScenery, ShotMoodArt, ShotPropArt, SouvenirArt, TripCutArt } from './PlayExpeditionArt'
import { usePlayRecall } from './PlayRecall'
import { PlayThenAndNow, playLocalRecordingStore, usePlayLocalRecordings, type PlayLocalRecordingStore } from './PlayLocalRecordings'
import { useKidsAudio } from './useKidsAudio'
import { useVoiceRecorder } from './useVoiceRecorder'
import './play-expedition.css'

const listeners = new Set<() => void>()
const cache = new Map<string, { raw: string | null; state: TripState }>()
const keyOf = (childId: string) => `everyen-play-trip:${childId}`

function readTrip(childId: string | undefined): TripState {
  if (!childId) return EMPTY_TRIP
  let raw: string | null = null
  try { raw = localStorage.getItem(keyOf(childId)) } catch { /* 저장소 없음 */ }
  const hit = cache.get(childId)
  if (hit && hit.raw === raw) return hit.state
  let state = EMPTY_TRIP
  try { state = raw ? cleanTrip(JSON.parse(raw)) : EMPTY_TRIP } catch { /* 깨진 값 */ }
  cache.set(childId, { raw, state })
  return state
}

function useTrip(childId: string | undefined): [TripState, (next: TripState) => void] {
  const state = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, () => readTrip(childId), () => EMPTY_TRIP)
  const save = useCallback((next: TripState) => {
    if (!childId) return
    // 오래된 엽서는 접어서 저장한다 — 읽을 때 요약 카드로 펼쳐지므로 장수·기념품 수는 그대로
    try { localStorage.setItem(keyOf(childId), JSON.stringify(packTrip(next))) } catch { /* 저장소 없음 */ }
    for (const listener of listeners) listener()
  }, [childId])
  return [state, save]
}

/** 영어 음성을 낼 수 있는 기기에서만 듣기 버튼을 둔다(서버 그림에서는 없음). */
function useCanSpeak(): boolean {
  return useSyncExternalStore(subscribeVoices, canSpeakEnglish, () => false)
}

/** 오늘(일 번호, 다른 Play 화면과 같은 로컬 자정 기준) — 시계는 이 경계 한 곳에서만 읽고 계산에는 값으로 넘긴다.
 *  화면으로 돌아오거나 1분마다 다시 읽어 자정을 넘기면 「내일 돌아와요」가 풀린다. 서버 그림에서는 모른다(null). */
function subscribeDay(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const timer = window.setInterval(listener, 60_000)
  window.addEventListener('focus', listener)
  document.addEventListener('visibilitychange', listener)
  return () => { window.clearInterval(timer); window.removeEventListener('focus', listener); document.removeEventListener('visibilitychange', listener) }
}
const readDay = () => dayNumber(new Date())
function useToday(injected: number | undefined): number | null {
  const clock = useSyncExternalStore<number | null>(subscribeDay, readDay, () => null)
  return injected ?? clock
}

const SKILL_NAME: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

/* ── 엽서 목소리 — 기기 저장소(보호자 목소리 보관과 같은 저장소, 다른 칸)에만. 서버·분석으로 보내지 않는다. ── */

type VoiceClip = PostcardVoiceMeta & { blob: Blob }
interface PostcardVoices { clips: readonly VoiceClip[]; keep: boolean; add: (place: PlaceId, card: number, url: string) => Promise<boolean> }

function isVoiceClip(raw: unknown): raw is VoiceClip {
  if (!isPostcardVoiceMeta(raw)) return false
  const blob = (raw as { blob?: unknown }).blob
  return blob instanceof Blob && blob.type.startsWith('audio/') && blob.size > 0 && blob.size <= VOICE_MAX_BYTES
}

/** 이 아이의 엽서 녹음 — 읽기는 늘, 새로 남기기는 보호자가 이 기기 목소리 보관을 켰을 때만(keep). 쓰기는 한 줄로 차례차례. */
function usePostcardVoices(childId: string | undefined, store: PlayLocalRecordingStore, now: () => number): PostcardVoices {
  const local = usePlayLocalRecordings()
  const keep = !!childId && !!local?.enabled && local.childId === childId
  const [clips, setClips] = useState<readonly VoiceClip[]>([])
  const current = useRef<readonly VoiceClip[]>([])
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const deps = useRef({ store, now })
  useEffect(() => { deps.current = { store, now } }, [store, now])
  useEffect(() => {
    if (!childId) return
    let cancelled = false
    deps.current.store.read(postcardVoiceKey(childId)).then(record => {
      if (cancelled || !record || !Array.isArray(record.clips)) return
      const safe = (record.clips as unknown[]).filter(isVoiceClip)
      current.current = safe; setClips(safe)
    }).catch(() => { /* 기기 저장소를 쓸 수 없으면 비교 없이 녹음만 */ })
    return () => { cancelled = true }
  }, [childId])
  const add = useCallback(async (place: PlaceId, card: number, url: string) => {
    if (!childId || !keep || !url.startsWith('blob:')) return false
    try {
      const blob = await (await fetch(url)).blob()
      if (!blob.type.startsWith('audio/') || !blob.size || blob.size > VOICE_MAX_BYTES) return false
      const createdAt = deps.current.now()
      const clip: VoiceClip = { id: `${place}-${card}-${Math.floor(createdAt)}`, place, card, createdAt, blob }
      const task = queue.current.catch(() => {}).then(async () => {
        const next = keepPostcardVoices(current.current, clip)
        await deps.current.store.write({ childId: postcardVoiceKey(childId), enabled: true, clips: next })
        current.current = next; setClips(next)
      })
      queue.current = task
      await task
      return true
    } catch { return false }
  }, [childId, keep])
  return { clips, keep, add }
}

const noSubscribe = () => () => {}
const recorderSupported = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
/** 마이크를 쓸 수 있는가 — 녹음 기능이 없거나 권한이 거부됐으면 false(녹음 칸을 숨긴다). 서버 그림에서는 false. */
function useMicAvailable(): boolean {
  const supported = useSyncExternalStore(noSubscribe, recorderSupported, () => false)
  const [denied, setDenied] = useState(false)
  useEffect(() => {
    if (!supported || !navigator.permissions?.query) return
    let alive = true
    let status: PermissionStatus | null = null
    const apply = () => { if (alive && status) setDenied(status.state === 'denied') }
    navigator.permissions.query({ name: 'microphone' as PermissionName }).then(result => { status = result; apply(); result.addEventListener?.('change', apply) }).catch(() => { /* 묻지 못하면 눌렀을 때 판단 */ })
    return () => { alive = false; status?.removeEventListener?.('change', apply) }
  }, [supported])
  return supported && !denied
}

/** 지난 녹음 한 개 듣기 단추 — 기기 안 녹음 파일을 이 화면에서만 연다. */
function VoiceClipButton({ clip, label, play, stop }: { clip: VoiceClip; label: string; play: (src: string) => void; stop: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => { const next = URL.createObjectURL(clip.blob); setUrl(next); return () => { stop(); URL.revokeObjectURL(next) } }, [clip.blob, stop])
  return <button type="button" className="play-postcard-say" disabled={!url} aria-label={`${label} 듣기`} onClick={() => { if (url) { stop(); play(url) } }}>
    <Play size={16} aria-hidden="true" /> {label}
  </button>
}

/**
 * 엽서 소리 내어 읽기 — 보호자가 이 기기 목소리 보관을 켰을 때만 녹음 단추를 둔다(꺼져 있으면 마이크 권한을 묻지 않는다).
 * 곳마다 첫 녹음과 최근 녹음을 남겨 「그때 vs 지금」(7일 이상 사이)으로 나란히 들려준다. 채점하지 않는다.
 * 이미 남은 녹음 듣기는 보관을 꺼도 그대로 — 마이크가 필요 없다.
 */
function PostcardVoice({ card, english, voices, compare }: { card: AlbumCard; english: string; voices: PostcardVoices; compare: boolean }) {
  const audio = useKidsAudio()
  const supported = useSyncExternalStore(noSubscribe, recorderSupported, () => false)
  const pair = compare ? placeVoiceCompare(voices.clips, card.place) : null
  if (!voices.keep && !pair && !supported) return null
  return <div className="play-postcard-voice" role="group" aria-label="엽서 소리 내어 읽고 녹음하기">
    {voices.keep
      ? <PostcardRecorder card={card} english={english} voices={voices} audio={audio} />
      : supported && <p className="play-postcard-voice-off break-keep" role="note"><Lock size={16} aria-hidden="true" /> 엽서 읽기 녹음은 보호자가 켜면 쓸 수 있어요</p>}
    {pair?.kind === 'pair' && <div className="play-postcard-thennow break-keep"><PlayThenAndNow clips={placeVoices(voices.clips, card.place)} play={audio.play} stop={audio.stop} /></div>}
    {pair?.kind === 'one' && <div className="play-postcard-voice-last">
      <VoiceClipButton clip={pair.now} label="지난번 내 목소리" play={audio.play} stop={audio.stop} />
      <small className="break-keep">일주일 뒤에 다시 읽으면 그때와 지금 목소리를 나란히 들을 수 있어요</small>
    </div>}
  </div>
}

/** 녹음 단추 — 보호자가 보관을 켰을 때만 그려진다(그 전에는 녹음기·권한 확인 자체를 열지 않는다). 녹음 → 바로 듣기 → 이 기기에 보관. */
function PostcardRecorder({ card, english, voices, audio }: { card: AlbumCard; english: string; voices: PostcardVoices; audio: ReturnType<typeof useKidsAudio> }) {
  const mic = useMicAvailable()
  const { status, unavailableReason, recording, start, stopRecording, cancel } = useVoiceRecorder()
  const saved = useRef(new Set<string>())
  const [kept, setKept] = useState(false)
  const { keep, add } = voices
  useEffect(() => {
    if (status !== 'ready' || !recording || !keep || saved.current.has(recording)) return
    saved.current.add(recording)
    void add(card.place, card.n, recording).then(ok => { if (ok) setKept(true); else saved.current.delete(recording) })
  }, [status, recording, keep, add, card.place, card.n])
  if (!mic || unavailableReason === 'permission' || unavailableReason === 'unsupported') return null
  const waiting = status === 'requesting' || status === 'finalizing'
  const capturing = waiting || status === 'recording'
  const record = () => { audio.stop(); if (status === 'recording') stopRecording(); else { setKept(false); void start() } }
  const note = status === 'recording' ? '듣고 있어요. 다 읽으면 다시 눌러요'
    : status === 'requesting' ? '마이크 허용을 기다려요'
      : status === 'unavailable' ? '녹음이 안 됐어요. 다시 눌러 봐요'
        : kept ? '이 기기에 보관했어요' : '목소리는 이 기기에만 보관해요'
  return <>
    <div className="play-postcard-voice-row">
      <button type="button" className="play-postcard-record" data-recording={status === 'recording' || undefined} disabled={waiting} aria-busy={waiting}
        aria-label={status === 'recording' ? '녹음 끝내기' : `엽서 문장 읽고 녹음하기: ${english}`} onClick={record}>
        {waiting ? <Hourglass size={18} aria-hidden="true" /> : status === 'recording' ? <Square size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
        <span aria-hidden="true">{waiting ? '잠깐' : status === 'recording' ? '다 읽었어요' : '읽고 녹음'}</span>
      </button>
      {waiting && <button type="button" className="play-postcard-say" aria-label="녹음 취소" onClick={cancel}><X size={16} aria-hidden="true" /></button>}
      {recording && !capturing && <button type="button" className="play-postcard-say" aria-label="방금 녹음한 내 목소리 듣기" onClick={() => { audio.stop(); audio.play(recording) }}>
        <Play size={16} aria-hidden="true" /> 내 목소리
      </button>}
    </div>
    <p className="play-postcard-voice-note break-keep" role="status">{note}</p>
  </>
}

/** 집에서 목적지까지 구불구불한 길 — 아래 SEGMENTS 는 같은 곡선(S 의 반사 조절점을 풀어 쓴 3차 곡선 셋) */
const PATH = 'M 30 150 C 90 150 90 60 160 70 S 230 150 300 120 S 360 40 380 50'
type Pt = readonly [number, number]
const SEGMENTS: readonly (readonly [Pt, Pt, Pt, Pt])[] = [
  [[30, 150], [90, 150], [90, 60], [160, 70]],
  [[160, 70], [230, 80], [230, 150], [300, 120]],
  [[300, 120], [370, 90], [360, 40], [380, 50]],
]
function bezier([a, b, c, d]: readonly [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]]
}
/** 길을 잘게 나눈 점과 누적 길이 — 걸음 자리를 길이 비율로 정한다(동료가 늘 곡선 위에 선다) */
const TRAIL: readonly { pt: Pt; len: number }[] = (() => {
  const out: { pt: Pt; len: number }[] = [{ pt: SEGMENTS[0][0], len: 0 }]
  for (const segment of SEGMENTS) for (let i = 1; i <= 48; i++) {
    const pt = bezier(segment, i / 48)
    const prev = out[out.length - 1]
    out.push({ pt, len: prev.len + Math.hypot(pt[0] - prev.pt[0], pt[1] - prev.pt[1]) })
  }
  return out
})()
/** 길 위 비율(0~1) 자리의 점 */
function trailPoint(fraction: number): Pt {
  const total = TRAIL[TRAIL.length - 1].len
  const want = Math.max(0, Math.min(1, fraction)) * total
  const i = TRAIL.findIndex(item => item.len >= want)
  if (i <= 0) return TRAIL[Math.max(0, i)].pt
  const a = TRAIL[i - 1]
  const b = TRAIL[i]
  const t = (want - a.len) / Math.max(1e-6, b.len - a.len)
  return [a.pt[0] + (b.pt[0] - a.pt[0]) * t, a.pt[1] + (b.pt[1] - a.pt[1]) * t]
}
/** 걸음 자리(0~TRIP_LENGTH) — 놀이 한 번마다 길 길이의 1/5 씩 */
const POINTS: readonly Pt[] = Array.from({ length: TRIP_LENGTH + 1 }, (_, i) => trailPoint(i / TRIP_LENGTH))

/** 걸음 사이 고른 갈래 — 위(0) 또는 아래(1)로 휘어 다음 점에 닿는 곁길 */
function branchPath(step: number, choice: 0 | 1): string {
  const [ax, ay] = POINTS[step - 1]
  const [bx, by] = POINTS[step]
  const bend = choice === 0 ? -34 : 34
  return `M ${ax} ${ay} Q ${(ax + bx) / 2} ${(ay + by) / 2 + bend} ${bx} ${by}`
}

function TripMap({ color, progress, art, name, choices, remain, walk, camping, guest }: { color: string; progress: number; art: string | null; name: string; choices: PathChoice[]; remain: number; walk: number; camping: boolean
  /** 집 칸에 들른 손님(동료 그림) — 여행 GUEST_STEP 걸음부터 */
  guest: { name: string; art: string | null } | null }) {
  const [x, y] = POINTS[Math.max(0, Math.min(progress, POINTS.length - 1))]
  /** 지나온 길(놀이 수 / 5) — 길 위에 색을 칠해 「여기까지 왔다」를 보인다 */
  const share = Math.round(Math.max(0, Math.min(progress, TRIP_LENGTH)) / TRIP_LENGTH * 100)
  const walker = useRef<SVGGElement>(null)
  // 떠나는 순간: 동료가 점선 길을 따라 목적지까지 걸어가 보고, 지금 걸음 자리로 돌아와 선다.
  useEffect(() => {
    const node = walker.current
    if (!walk || !node || typeof node.animate !== 'function') return
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const frames = reduce
      ? [{ opacity: 0.3 }, { opacity: 1 }]
      : [...Array.from({ length: 25 }, (_, i) => trailPoint(i / 24)), POINTS[Math.min(progress, POINTS.length - 1)]].map(([px, py]) => ({ transform: `translate(${px}px, ${py - 30}px)` }))
    const run = node.animate(frames, { duration: reduce ? 500 : 3200, easing: 'ease-in-out' })
    return () => run.cancel()
  }, [walk]) // eslint-disable-line react-hooks/exhaustive-deps
  return <svg className="play-trip-map" viewBox="0 -20 410 210" role="img" aria-label={`${name} 가는 길 ${progress}/${TRIP_LENGTH}${guest ? `, 집에 손님 ${guest.name}` : ''}`}>
    <defs>
      <linearGradient id="play-trip-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffaf0" /><stop offset="1" stopColor="#f7e6c4" /></linearGradient>
      <radialGradient id="play-trip-knob" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity="0.85" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /></radialGradient>
    </defs>
    <rect x="0" y="-20" width="410" height="210" rx="20" fill="url(#play-trip-ground)" />
    <path d={PATH} fill="none" stroke="#d9c49a" strokeWidth="16" strokeLinecap="round" transform="translate(0 3)" opacity="0.7" />
    <path d={PATH} fill="none" stroke="#eedcb6" strokeWidth="14" strokeLinecap="round" />
    <path d={PATH} fill="none" stroke="#fff6df" strokeWidth="5" strokeLinecap="round" transform="translate(-1 -3)" opacity="0.8" />
    <path className="play-trip-walked" d={PATH} pathLength={100} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${share} 100`} opacity="0.32" />
    <path d={PATH} fill="none" stroke={color} strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
    <ellipse cx="30" cy="166" rx="14" ry="3" fill="#3a2410" opacity="0.14" />
    <circle cx="30" cy="150" r="14" fill="#ffd27a" stroke="#d99a2b" strokeWidth="2" />
    <circle cx="30" cy="150" r="14" fill="url(#play-trip-knob)" />
    <path d="M 22 152 L 30 140 L 38 152 Z M 24 152 h 12 v 8 h -12 Z" fill="#a86b2d" />
    <ellipse cx="380" cy="72" rx="18" ry="3.5" fill="#3a2410" opacity="0.14" />
    <circle cx="380" cy="50" r="20" fill={color} />
    <circle cx="380" cy="50" r="20" fill="url(#play-trip-knob)" />
    <circle cx="380" cy="50" r="20" fill="none" stroke="#3a2410" strokeOpacity="0.18" strokeWidth="2" />
    <path d="M 380 38 l 4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#fff" />
    {choices.map((choice, index) => choice === null || index + 1 > progress ? null
      : <g key={`b${index}`} className="play-trip-branch">
        <path d={branchPath(index + 1, choice)} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" opacity="0.35" />
        <path className="play-trip-branch-flow" d={branchPath(index + 1, choice)} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray="6 10" />
      </g>)}
    {POINTS.slice(1, -1).map(([px, py], index) => <circle key={index} className="play-trip-step" cx={px} cy={py} r="6" fill={index < progress ? color : '#fff'} stroke={color} strokeWidth="2" />)}
    {guest && <g className="play-trip-guest" transform="translate(30 110)" aria-hidden="true">
      <g className="play-trip-guest-body">
        <circle r="17" fill="#fff" stroke="#e0a526" strokeWidth="2.5" />
        <circle r="17" fill="url(#play-trip-knob)" opacity="0.6" />
        {guest.art ? <image href={guest.art} x="-15" y="-15" width="30" height="30" /> : <circle r="8" fill="#e0a526" />}
        <g className="play-trip-guest-letter" transform="translate(17 9)">
          <rect x="-8" y="-6" width="16" height="12" rx="2" fill="#fffaf0" stroke="#b59a6a" strokeWidth="1.5" />
          <path d="M -8 -6 L 0 1 L 8 -6" stroke="#b59a6a" strokeWidth="1.5" fill="none" />
        </g>
      </g>
    </g>}
    {camping && <g className="play-trip-tent" transform="translate(338 66)" aria-hidden="true">
      <path d="M0 34 L22 0 L44 34 Z" fill="#ff8f6b" stroke="#c4553a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M22 0 L22 34 M16 34 L22 18 L28 34" stroke="#fff3e6" strokeWidth="2" fill="none" />
      <path d="M52 -26 a9 9 0 1 0 6 16 a7 7 0 1 1 -6 -16 Z" fill="#ffd84d" />
    </g>}
    <g ref={walker} className="play-trip-traveller" style={{ transform: `translate(${x}px, ${y - 30}px)` }}>
      <ellipse cy="30" rx="16" ry="3.5" fill="#3a2410" opacity="0.16" />
      <g className="play-trip-traveller-body">
        <circle r="24" fill="#fff" stroke={color} strokeWidth="3" />
        <circle r="24" fill="url(#play-trip-knob)" opacity="0.6" />
        {art ? <image href={art} x="-22" y="-22" width="44" height="44" /> : <circle r="10" fill={color} />}
      </g>
      {remain > 0 && <g transform="translate(0 -38)">
        <rect x="-36" y="-12" width="72" height="22" rx="11" fill="#3a2e1c" />
        <text y="4" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{`남은 ${remain}걸음`}</text>
      </g>}
    </g>
  </svg>
}

/** 엽서 사진 속 동료 — 그 카드의 동료·단계 원화(옛 카드는 단계 기록이 없어 2단계) */
function cardBuddyArt(card: AlbumCard): string | null {
  const companion = COMPANIONS.find(item => item.id === card.companionId)
  if (!companion || !companion.hasArt) return null
  return `/kids/${companion.art}-${card.stage ?? 2}.webp`
}

const TIME_NAME = { morning: '아침', sunset: '노을', night: '밤' } as const

/** 엽서 장면 컷 — 여행 동안 실제로 한 놀이(기능)마다 한 컷. 많이 한 놀이부터. 누르면 그 장면 영어 한 줄을 들려준다. */
function TripCutStrip({ card, color, canSpeak }: { card: AlbumCard; color: string; canSpeak: boolean }) {
  const cuts = tripCuts(card)
  if (!cuts.length) return null
  return <div className="play-postcard-cuts">
    <p className="play-postcard-cuts-title break-keep">여행 장면 <small>여행 동안 한 놀이</small></p>
    <ol aria-label="여행 장면 — 여행 동안 한 놀이">{cuts.map(cut => {
      const times = cut.plays ? ` ${cut.plays}번` : ''
      const inner = <>
        <span className="play-postcard-cut-pic"><TripCutArt cut={cut.id} color={color} /></span>
        <span className="play-postcard-cut-tag break-keep" data-skill={cut.skill}>{SKILL_NAME[cut.skill]}{times}</span>
        <span className="play-postcard-cut-en" lang="en">{cut.en}</span>
        <span className="play-postcard-cut-ko break-keep">{cut.ko}</span>
      </>
      return <li key={cut.skill}>{canSpeak
        ? <button type="button" className="play-postcard-cut" onClick={() => speakEnglish(cut.en, 0.85)} aria-label={`${SKILL_NAME[cut.skill]}${times} 장면 듣기: ${cut.en}`}>{inner}</button>
        : <div className="play-postcard-cut">{inner}</div>}</li>
    })}</ol>
  </div>
}

/** 엽서에 적어 온 낱말 — 내 기억 낱말(흐려진 낱말은 「다시 만난 낱말」 표시)과 장소 기본 낱말. 누르면 한 낱말씩 들려준다. */
function PostcardWords({ card, canSpeak }: { card: AlbumCard; canSpeak: boolean }) {
  const line = postcardWordLine(card)
  const words = card.words ?? []
  if (!line || !words.length) return null
  const mine = card.mine ?? 0
  const faded = card.faded ?? 0
  return <div className="play-postcard-words" role="group" aria-label={`엽서에 적어 온 낱말: ${words.join(', ')}`}>
    <p className="play-postcard-words-title break-keep">{line.ko}
      {canSpeak && <button type="button" className="play-postcard-say" onClick={() => speakEnglish(line.en, 0.8)} aria-label={`낱말 모두 듣기: ${line.en}`}><Volume2 size={16} aria-hidden="true" /> 모두</button>}
    </p>
    <ul>{words.map((word, index) => {
      const tag = index < faded ? '다시 만난 낱말' : index < mine ? '내 낱말' : '이 곳 낱말'
      const inner = <><span lang="en">{word}</span><small className="break-keep">{tag}</small></>
      return <li key={word} data-mine={index < mine || undefined} data-faded={index < faded || undefined}>
        {canSpeak
          ? <button type="button" className="play-postcard-word" onClick={() => speakEnglish(word, 0.8)} aria-label={`${word} 듣기, ${tag}`}>{inner}</button>
          : <span className="play-postcard-word">{inner}</span>}
      </li>
    })}</ul>
  </div>
}

/** 사진 엽서 — 앞: 장소 장면 + 풍경 + 동료(자리·기분·소품) + 시간대 색조, 뒤: 영어 문장·듣기·따라 읽기·장면 컷·소리 내어 읽기 녹음 */
function PostcardView({ card, album, fresh, canSpeak, voice }: { card: AlbumCard; album: readonly AlbumCard[]; fresh?: boolean; canSpeak: boolean; voice?: { voices: PostcardVoices; compare: boolean } }) {
  const place = placeOf(card.place)
  const scene = PLACE_SCENES[card.place]
  const shot = postcardShot(card, album)
  const souvenir = cardSouvenir(card)
  const buddy = cardBuddyArt(card)
  const [heard, setHeard] = useState(false)
  const pack = postcardPackLine(card)
  const guest = cardGuest(card)
  const english = [card.en, card.pathEn, pack?.en].filter(Boolean).join(' ')
  const listen = (rate: number) => { speakEnglish(english, rate); setHeard(true) }
  return <article className="play-postcard" data-fresh={fresh || undefined} style={{ ['--trip-color' as string]: place.color }}>
    <figure className="play-postcard-photo" data-fit={scene.fit} data-time={shot.time} data-pose={shot.pose} data-dark={scene.dark || undefined} data-art={scene.art || undefined}
      aria-label={`${place.name} ${TIME_NAME[shot.time]} 사진`}>
      <span className="play-postcard-scene" style={{ backgroundColor: scene.sky, backgroundImage: `url(${scene.src})` }}>
        {!scene.art && <PlaceScenery place={card.place} time={shot.time} color={place.color} />}
      </span>
      {!scene.art && <span className="play-postcard-landmark"><PlaceLandmark place={card.place} color={place.color} /></span>}
      <span className="play-postcard-buddy-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {buddy && <img className="play-postcard-buddy" src={buddy} alt="" width={120} height={120} draggable={false} />}
        <span className="play-postcard-mood" data-mood={shot.mood}><ShotMoodArt mood={shot.mood} /></span>
        <span className="play-postcard-prop" data-prop={shot.prop} data-packed={shot.packed || undefined}><ShotPropArt prop={shot.prop} /></span>
      </span>
      <figcaption className="play-postcard-stamp break-keep"><MapPin size={14} aria-hidden="true" /> {place.name}</figcaption>
    </figure>
    <div className="play-postcard-body">
      <p className="play-postcard-place break-keep">
        {canSpeak
          ? <button type="button" className="play-postcard-souvenir" onClick={() => speakEnglish(souvenir.en)} aria-label={`기념품 ${souvenir.name}, 영어로 ${souvenir.en} 듣기`}><SouvenirArt id={souvenir.id} /></button>
          : <span className="play-postcard-souvenir"><SouvenirArt id={souvenir.id} /></span>}
        <span>기념품 <b>{souvenir.name}</b> <span lang="en" className="play-postcard-souvenir-en">{souvenir.en}</span>
          {card.skill && <small className="play-postcard-skill break-keep">{SKILL_NAME[card.skill]}를 가장 많이 한 여행</small>}</span>
      </p>
      <p className="play-postcard-en" lang="en">{card.en}</p>
      <p className="play-postcard-ko break-keep">{card.ko}</p>
      {card.pathEn && <>
        <p className="play-postcard-en play-postcard-path" lang="en">{card.pathEn}</p>
        <p className="play-postcard-ko break-keep">{card.pathKo}</p>
      </>}
      {pack && <>
        <p className="play-postcard-en play-postcard-pack" lang="en">{pack.en}</p>
        <p className="play-postcard-ko break-keep">{pack.ko}</p>
      </>}
      {canSpeak && <div className="play-postcard-listen" role="group" aria-label="영어 엽서 듣기">
        <button type="button" className="play-postcard-say" onClick={() => listen(0.85)} aria-label={`영어 엽서 듣기: ${english}`}>
          <Volume2 size={18} aria-hidden="true" /> 듣기
        </button>
        <button type="button" className="play-postcard-say" data-slow onClick={() => listen(0.6)} aria-label={`천천히 듣기: ${english}`}>
          <Volume2 size={16} aria-hidden="true" /> 천천히
        </button>
      </div>}
      <p className="play-postcard-echo break-keep" data-heard={heard || undefined} aria-live="polite">
        {canSpeak ? (heard ? '이제 소리 내어 따라 읽어 봐요!' : '듣기를 누르고, 소리 내어 따라 읽어 봐요') : '영어 문장을 소리 내어 읽어 봐요'}
      </p>
      <PostcardWords card={card} canSpeak={canSpeak} />
      {voice && <PostcardVoice card={card} english={english} voices={voice.voices} compare={voice.compare} />}
      <TripCutStrip card={card} color={place.color} canSpeak={canSpeak} />
      {card.stickers && card.stickers.length > 0 && <ul className="play-postcard-stickers" aria-label="길 스티커">
        {card.stickers.map((sticker, index) => <li key={index} className="break-keep">{sticker}</li>)}
      </ul>}
      {guest && <PostcardGuest guest={guest} canSpeak={canSpeak} />}
    </div>
  </article>
}

/** 섬 지도 위 장소 자리(%) — 위·아래 줄은 처음 여섯 곳, 가운데 줄은 먼 곳 네 곳(동료 양옆). 원본 도형으로 그린 표지. */
const SPOTS: Record<PlaceId, { x: number; y: number }> = {
  'word-forest': { x: 21, y: 17 },
  'story-castle': { x: 50, y: 17 },
  'letter-mountain': { x: 79, y: 17 },
  'sound-beach': { x: 21, y: 83 },
  'song-village': { x: 50, y: 83 },
  'star-sky': { x: 79, y: 83 },
  'rainbow-garden': { x: 11, y: 50 },
  'echo-cave': { x: 30.5, y: 50 },
  'dino-valley': { x: 69.5, y: 50 },
  'moon-library': { x: 89, y: 50 },
}
/** 섬 길(지도 좌표 100×62) — 가운데 동료 자리에서 열 곳으로 */
const ISLE_ROADS = Object.values(SPOTS).map(({ x, y }) => `M50 31 Q ${(50 + x) / 2} 31 ${x} ${(y * 0.62).toFixed(1)}`).join(' ')

/** 작은 장소 표지 — 그림·이름·보내기(잠김이면 조건 진행)만. 소개는 누르거나 올려 두면 말풍선으로. */
function IslandMap({ growth, canGo, onGo, art, name, album, opened }: { growth: PlayGrowth; canGo: boolean; onGo: (place: PlaceId) => void; art: string | null; name: string; album: AlbumCard[]; opened: readonly PlaceId[] }) {
  const shelf = souvenirShelf(album)
  const badges = expeditionBadges(album)
  return <div className="play-isle">
    <svg className="play-isle-sea" viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="play-isle-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cdeefa" /><stop offset="1" stopColor="#9fd6ee" /></linearGradient>
        <radialGradient id="play-isle-grass" cx="42%" cy="34%" r="70%"><stop offset="0" stopColor="#c4ea9f" /><stop offset="0.7" stopColor="#a8d98a" /><stop offset="1" stopColor="#8cc673" /></radialGradient>
        <linearGradient id="play-isle-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbecc6" /><stop offset="1" stopColor="#ecd29a" /></linearGradient>
      </defs>
      <rect width="100" height="62" fill="url(#play-isle-water)" />
      <path d="M6 6 q3 -2 6 0 M84 5 q3 -2 6 0 M92 56 q3 -2 6 0 M2 58 q3 -2 6 0" stroke="#fff" strokeWidth="0.6" fill="none" />
      <path d="M5 31.5 C 3 11.5, 30 4.5, 50 6.5 S 97 7.5, 95 31.5 S 88 61.5, 60 59.5 S 7 61.5, 5 31.5 Z" fill="#6fb6d4" opacity="0.45" />
      <path d="M5 30 C 3 10, 30 3, 50 5 S 97 6, 95 30 S 88 60, 60 58 S 7 60, 5 30 Z" fill="url(#play-isle-sand)" />
      <path d="M9 30 C 8 14, 32 8, 50 9 S 92 12, 91 30 S 84 54, 60 53 S 11 55, 9 30 Z" fill="url(#play-isle-grass)" />
      <path d={ISLE_ROADS} stroke="#e8cf94" strokeWidth="1.4" strokeDasharray="1.6 1.6" fill="none" />
    </svg>
    {PLACES.map(place => {
      const lock = placeUnlock(place.id, growth, opened)
      const usable = lock.open && canGo
      const spot = SPOTS[place.id]
      const got = shelf.find(item => item.place === place.id)
      const tip = lock.open ? place.intro : `열리는 조건: ${lock.label}`
      const badge = badges.places.find(item => item.place === place.id)
      const medal = badge?.earned ? `, 배지 ${badge.name} 받음` : ''
      return <button key={place.id} type="button" className="play-isle-spot" data-locked={!lock.open || undefined} data-row={spot.y > 50 ? 'low' : 'high'} data-far={!WORLD_PLACES.includes(place.id) || undefined}
        style={{ left: `${spot.x}%`, top: `${spot.y}%`, ['--trip-color' as string]: place.color }}
        aria-disabled={!usable} aria-label={lock.open ? `${place.name} 열림, ${canGo ? '보내기' : '첫 놀이 뒤 보낼 수 있어요'}: ${place.intro}. 기념품 ${got?.found ?? 0}/${got?.total ?? 0}종${medal}` : `${place.name} 잠김, ${lock.label} (${lock.have}/${lock.need})`}
        onClick={() => { if (usable) onGo(place.id) }}>
        <span className="play-isle-pic"><PlaceLandmark place={place.id} color={lock.open ? place.color : '#b9b0a2'} flat={!lock.open} />{!lock.open && <Lock className="play-isle-lock" size={16} aria-hidden="true" />}</span>
        <strong className="break-keep">{place.name}</strong>
        {badge?.earned && <span className="play-isle-medal" aria-hidden="true" title={badge.name}><BadgeArt kind={place.id} color={place.color} /></span>}
        {lock.open && got && <span className="play-isle-got" data-full={badge?.earned || undefined} aria-hidden="true">{badge?.earned ? badge.name : `기념품 ${got.found}/${got.total}`}</span>}
        {lock.open
          ? <span className="play-isle-send" data-off={!canGo || undefined} aria-hidden="true">{canGo ? '보내기' : '첫 놀이 뒤'}</span>
          : <span className="play-isle-badge" data-state="locked" aria-hidden="true"><Lock size={12} /> {lock.short} {lock.have}/{lock.need}</span>}
        {!lock.open && <span className="play-isle-meter" aria-hidden="true"><i style={{ width: `${Math.round(lock.have / Math.max(1, lock.need) * 100)}%` }} /></span>}
        <small className="play-isle-tip break-keep" aria-hidden="true">{tip}</small>
      </button>
    })}
    <div className="play-isle-buddy" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="play-isle-buddy-pic">{art ? <img src={art} alt="" width={56} height={56} /> : <MapPin size={26} />}</span>
      <span className="play-isle-buddy-name break-keep">{name}</span>
      {badges.grand
        ? <span className="play-isle-world break-keep"><BadgeArt kind="grand" /> {GRAND_BADGE.name}</span>
        : badges.world && <span className="play-isle-world break-keep"><BadgeArt kind="world" /> {WORLD_BADGE.name}</span>}
    </div>
  </div>
}

/** 기념품 진열장 — 곳마다 다섯 칸(듣기·말하기·읽기·쓰기·반짝). 찾은 것은 그림·영어 이름(누르면 들려준다), 빈 칸은 실루엣 + 찾는 법. */
function SouvenirShelf({ album, canSpeak }: { album: AlbumCard[]; canSpeak: boolean }) {
  const shelf = souvenirShelf(album)
  const found = shelf.reduce((sum, row) => sum + row.found, 0)
  const total = shelf.reduce((sum, row) => sum + row.total, 0)
  const badges = expeditionBadges(album)
  return <div className="play-trip-souvenirs">
    <p className="play-trip-shelf-title break-keep">기념품 진열장 <em>{found}/{total}종</em></p>
    <p className="play-trip-souvenir-rule break-keep">여행 동안 가장 많이 한 놀이(듣기·말하기·읽기·쓰기)에 따라 기념품이 달라져요. 반짝 기념품은 {SOUVENIR_RULE_HINT.special}</p>
    <div className="play-trip-shelf-rows">{shelf.map(row => {
      const place = placeOf(row.place)
      const badge = badges.places.find(item => item.place === row.place)
      return <section key={row.place} className="play-trip-shelf-row" data-full={badge?.earned || undefined} aria-label={`${row.name} 기념품 ${row.found}/${row.total}종${badge?.earned ? `, 배지 ${badge.name} 받음` : ''}`} style={{ ['--trip-color' as string]: place.color }}>
        <p className="play-trip-shelf-row-title break-keep">
          {badge?.earned && <span className="play-trip-shelf-medal" aria-hidden="true"><BadgeArt kind={row.place} color={place.color} /></span>}
          <span className="play-trip-shelf-row-name">{row.name}</span>
          <span className="play-trip-shelf-meter" aria-hidden="true"><i style={{ width: `${Math.round(row.found / Math.max(1, row.total) * 100)}%` }} /></span>
          <b>{row.found}/{row.total}종</b>
        </p>
        <ul>{row.items.map(item => {
          const has = item.count > 0
          const inner = <>
            <span className="play-trip-souvenir-pic"><SouvenirArt id={item.id} found={has} /></span>
            <span className="play-trip-souvenir-tag break-keep" data-rule={item.rule}>{SOUVENIR_RULE_SHORT[item.rule]}</span>
            {has ? <span className="play-trip-souvenir-en" lang="en">{item.en}</span> : <span className="play-trip-souvenir-wait break-keep">빈 자리</span>}
            {item.count > 1 && <span className="play-trip-souvenir-count">{`${item.count}개`}</span>}
          </>
          const label = has ? `${item.name} ${item.count}개, 영어로 ${item.en}` : `빈 자리 — ${SOUVENIR_RULE_HINT[item.rule]}에서 찾아요`
          return <li key={item.id} data-empty={!has || undefined}>
            {has && canSpeak
              ? <button type="button" className="play-trip-souvenir" onClick={() => speakEnglish(item.en)} aria-label={`${label} 듣기`} title={item.name}>{inner}</button>
              : <div className="play-trip-souvenir" role="img" aria-label={label} title={has ? item.name : SOUVENIR_RULE_HINT[item.rule]}>{inner}</div>}
          </li>
        })}</ul>
      </section>
    })}</div>
  </div>
}

/** 배지 판 — 곳 배지(받은 것은 색, 아직은 실루엣 + 남은 종 수)와 「세계 탐험가」(처음 여섯 곳)·「온 세상 탐험가」(모든 곳) */
function BadgeBoard({ places, world, grand, earned }: { places: readonly PlaceBadge[]; world: boolean; grand: boolean; earned: number }) {
  const first = places.filter(badge => WORLD_PLACES.includes(badge.place) && badge.earned).length
  const labels = [world && `${WORLD_BADGE.name} 받음`, grand && `${GRAND_BADGE.name} 받음`].filter(Boolean).join(', ')
  return <div className="play-trip-badges" role="group" aria-label={`탐험 배지 ${earned}/${places.length}개${labels ? `, ${labels}` : ''}`}>
    <div className="play-trip-badge-world" data-earned={world || undefined}>
      <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind="world" earned={world} /></span>
      <span className="break-keep"><b>{WORLD_BADGE.name}</b> <span lang="en" className="play-trip-badge-en">{WORLD_BADGE.en}</span>
        <small className="break-keep">{world ? '처음 여섯 곳 배지를 모두 모았어요!' : `처음 여섯 곳 배지 ${first}/${WORLD_PLACES.length} — 모두 모으면 받아요`}</small></span>
    </div>
    <div className="play-trip-badge-world" data-earned={grand || undefined} data-grand>
      <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind="grand" earned={grand} /></span>
      <span className="break-keep"><b>{GRAND_BADGE.name}</b> <span lang="en" className="play-trip-badge-en">{GRAND_BADGE.en}</span>
        <small className="break-keep">{grand ? `${places.length}곳 배지를 모두 모았어요!` : `먼 곳까지 ${places.length}곳 배지를 모두 모으면 받아요`}</small></span>
    </div>
    <ul className="play-trip-badge-list">{places.map(badge => {
      const place = placeOf(badge.place)
      return <li key={badge.place} data-earned={badge.earned || undefined} style={{ ['--trip-color' as string]: place.color }}
        aria-label={badge.earned ? `${badge.name} 배지 받음(${place.name} 기념품 다섯 종)` : `${badge.name} 배지 — ${place.name} 기념품 ${badge.total - badge.found}종 더 모으면 받아요`}>
        <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind={badge.place} color={place.color} earned={badge.earned} /></span>
        <span className="play-trip-badge-name break-keep" aria-hidden="true">{badge.name}</span>
        <span className="play-trip-badge-left break-keep" aria-hidden="true">{badge.earned ? '받음' : `${badge.found}/${badge.total}종`}</span>
      </li>
    })}</ul>
  </div>
}

/**
 * 엽서 도착 듣기 문제 — 영어 한 문장을 듣고 그림 셋 중 하나를 고른다. 틀리면 그 그림만 표시하고 다시 고르면 된다(벌 없음).
 * 결과는 어디에도 저장하지 않는다(숙달·성장 기록에 넣지 않는다). 영어 음성이 없으면 문장을 글로 보여 주고 읽고 고른다.
 * 「그냥 열어 보기」로 언제든 엽서를 열 수 있다(엽서는 이미 앨범에 들어 있다 — 잃는 것 없음).
 */
function ArrivalQuizView({ card, canSpeak, onSolved }: { card: AlbumCard; canSpeak: boolean; onSolved: (correct: boolean) => void }) {
  const quiz = arrivalQuiz(card)
  const place = placeOf(card.place)
  const [wrong, setWrong] = useState<readonly string[]>([])
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  const choose = (id: string) => {
    if (id === quiz.answer) { sfx('correct'); onSolved(true); return }
    if (!wrong.includes(id)) setWrong(list => [...list, id])
    sfx('retry')
  }
  const say = (rate: number) => speakEnglish(quiz.say, rate)
  return <div className="play-trip-quiz" role="group" aria-labelledby="play-trip-quiz-title" style={{ ['--trip-color' as string]: place.color }}>
    <span className="play-trip-envelope" aria-hidden="true"><Mail size={28} /></span>
    <p id="play-trip-quiz-title" className="play-trip-quiz-title break-keep">
      <span lang="en" className="play-trip-quiz-en">{quiz.question}</span>
      <span className="break-keep">{quiz.ko}</span>
    </p>
    {canSpeak
      ? <div className="play-postcard-listen" role="group" aria-label="문제 듣기">
        <button ref={first} type="button" className="play-postcard-say" onClick={() => say(0.85)} aria-label={`문제 듣기: ${quiz.question}`}><Volume2 size={18} aria-hidden="true" /> 듣기</button>
        <button type="button" className="play-postcard-say" data-slow onClick={() => say(0.6)} aria-label={`문제 천천히 듣기: ${quiz.question}`}><Volume2 size={16} aria-hidden="true" /> 천천히</button>
      </div>
      : <p className="play-trip-quiz-clue" lang="en">{quiz.clue}</p>}
    <ul className="play-trip-quiz-options" aria-label="그림 고르기">{quiz.options.map((option, index) => {
      const missed = wrong.includes(option.id)
      const tint = quiz.kind === 'place' ? placeOf(option.id as PlaceId).color : place.color
      return <li key={option.id}>
        <button ref={!canSpeak && index === 0 ? first : undefined} type="button" className="play-trip-quiz-option" data-missed={missed || undefined}
          style={{ ['--trip-color' as string]: tint }} onClick={() => choose(option.id)} aria-label={`${index + 1}번 그림: ${option.name}${missed ? ' — 다시 골라 봐요' : ''}`}>
          <span className="play-trip-quiz-pic" aria-hidden="true">{quiz.kind === 'place' ? <PlaceLandmark place={option.id as PlaceId} color={tint} /> : <SouvenirArt id={option.id} />}</span>
          {missed && <RotateCcw className="play-trip-quiz-mark" size={18} aria-hidden="true" />}
        </button>
      </li>
    })}</ul>
    <p className="play-trip-quiz-feedback break-keep" aria-live="polite">{wrong.length > 0 ? '아쉬워요! 다시 듣고 다른 그림을 골라 봐요' : canSpeak ? '잘 듣고 그림을 눌러요' : '문장을 읽고 그림을 눌러요'}</p>
    <button type="button" className="play-trip-quiz-skip" onClick={() => onSolved(false)}>그냥 열어 보기</button>
  </div>
}

/**
 * 엽서 낱말 확인 — 동료가 적어 온 내 기억 낱말(흐려진 낱말이 먼저)을 듣고 셋 중 고른다. 한 엽서에 한 번.
 * 첫 답만 「다시 떠올리기」 입구로 보낸다(shown = 보기 수). 다시 고른 답은 보내지 않는다. 틀리면 그 낱말만 표시하고 다시(벌 없음).
 * 「그냥 열어 보기」로 언제든 엽서를 연다(보내지 않는다).
 */
function PostcardWordCheckView({ card, onAnswered, onDone }: { card: AlbumCard; onAnswered: (n: number, result: boolean | null) => void; onDone: () => void }) {
  const check = postcardWordCheck(card)
  const recall = usePlayRecall()
  const place = placeOf(card.place)
  const [wrong, setWrong] = useState<readonly string[]>([])
  const sent = useRef(false)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  if (!check) return null
  const choose = (word: string) => {
    if (!sent.current) {
      sent.current = true
      if (recall) void recall(check.target, word, check.options).then(result => onAnswered(card.n, result))
    }
    if (word === check.target) { sfx('correct'); onDone(); return }
    if (!wrong.includes(word)) setWrong(list => [...list, word])
    sfx('retry')
  }
  return <div className="play-trip-quiz play-trip-wordcheck" role="group" aria-labelledby="play-trip-word-title" style={{ ['--trip-color' as string]: place.color }}>
    <span className="play-trip-envelope" aria-hidden="true"><Mail size={28} /></span>
    <p id="play-trip-word-title" className="play-trip-quiz-title break-keep">
      <span lang="en" className="play-trip-quiz-en">Which word did I bring?</span>
      <span className="break-keep">동료가 엽서에 내 낱말을 적어 왔어요. 듣고 골라요</span>
    </p>
    <div className="play-postcard-listen" role="group" aria-label="낱말 듣기">
      <button ref={first} type="button" className="play-postcard-say" onClick={() => speakEnglish(check.target, 0.8)} aria-label="낱말 듣기"><Volume2 size={18} aria-hidden="true" /> 듣기</button>
      <button type="button" className="play-postcard-say" data-slow onClick={() => speakEnglish(check.target, 0.55)} aria-label="낱말 천천히 듣기"><Volume2 size={16} aria-hidden="true" /> 천천히</button>
    </div>
    <ul className="play-trip-word-options" aria-label="낱말 고르기">{check.options.map((word, index) => {
      const missed = wrong.includes(word)
      return <li key={word}>
        <button type="button" className="play-trip-word-option" data-missed={missed || undefined} onClick={() => choose(word)}
          aria-label={`${index + 1}번 낱말: ${word}${missed ? ' — 다시 골라 봐요' : ''}`}>
          <span lang="en">{word}</span>
          {missed && <RotateCcw className="play-trip-quiz-mark" size={18} aria-hidden="true" />}
        </button>
      </li>
    })}</ul>
    <p className="play-trip-quiz-feedback break-keep" aria-live="polite">{wrong.length > 0 ? '아쉬워요! 다시 듣고 다른 낱말을 골라 봐요' : '잘 듣고 낱말을 눌러요'}</p>
    <button type="button" className="play-trip-quiz-skip" onClick={onDone}>그냥 열어 보기</button>
  </div>
}

/** 접어 둔 지난 여행 — 곳·받은 날·기념품·낱말 두 개만. 장수·기념품 수는 위 앨범·진열장에 그대로 센다. */
function FoldedTrips({ cards, canSpeak }: { cards: readonly AlbumCard[]; canSpeak: boolean }) {
  if (!cards.length) return null
  return <details className="play-trip-folded">
    <summary className="break-keep">지난 여행 {cards.length}번 <small>접어 둔 엽서</small></summary>
    <ol>{[...cards].reverse().map(card => {
      const place = placeOf(card.place)
      const when = Number.isInteger(card.day) ? dayDate(Number(card.day)) : null
      const date = when ? `${when.month}월 ${when.date}일` : ''
      const souvenir = cardSouvenir(card)
      const guest = cardGuest(card)
      return <li key={card.n} style={{ ['--trip-color' as string]: place.color }} aria-label={`${card.n}번째 엽서, ${place.name}${date ? `, ${date}` : ''}, 기념품 ${souvenir.name}${card.words?.length ? `, 낱말 ${card.words.join(', ')}` : ''}${guest ? `, 손님 ${guest.sticker.name}` : ''}`}>
        <span className="play-trip-folded-stamp" aria-hidden="true">{card.n}</span>
        <span className="play-trip-folded-place break-keep" aria-hidden="true">{place.name}{date && <time>{date}</time>}</span>
        <span className="play-trip-folded-souvenir break-keep" aria-hidden="true">{souvenir.name}</span>
        {guest && <span className="play-trip-folded-sticker" aria-hidden="true"><ShotMoodArt mood={guest.sticker.id} /></span>}
        {card.words?.map(word => canSpeak
          ? <button key={word} type="button" className="play-trip-folded-word" lang="en" onClick={() => speakEnglish(word, 0.8)} aria-label={`${word} 듣기`}>{word}</button>
          : <span key={word} className="play-trip-folded-word" lang="en">{word}</span>)}
      </li>
    })}</ol>
  </details>
}

/** 엽서로 새로 받은 배지 — 축하 한 줄 */
function NewBadgeNote({ places, world, grand }: { places: readonly PlaceBadge[]; world: boolean; grand: boolean }) {
  if (places.length === 0 && !world && !grand) return null
  return <div className="play-trip-newbadge" role="status">
    {places.map(badge => <p key={badge.place} className="break-keep" style={{ ['--trip-color' as string]: placeOf(badge.place).color }}>
      <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind={badge.place} color={placeOf(badge.place).color} /></span>
      <span>새 배지! <b>{badge.name}</b> — {placeOf(badge.place).name} 기념품 다섯 종을 모두 모았어요</span>
    </p>)}
    {world && <p className="break-keep" data-world>
      <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind="world" /></span>
      <span>새 배지! <b>{WORLD_BADGE.name}</b> — 처음 여섯 곳 배지를 모두 모았어요</span>
    </p>}
    {grand && <p className="break-keep" data-world>
      <span className="play-trip-badge-pic" aria-hidden="true"><BadgeArt kind="grand" /></span>
      <span>새 배지! <b>{GRAND_BADGE.name}</b> — 모든 곳 배지를 모았어요</span>
    </p>}
  </div>
}

function AlbumPreview({ album, canSpeak }: { album: AlbumCard[]; canSpeak: boolean }) {
  const filled = PLACES.filter(place => album.some(card => card.place === place.id)).length
  return <div className="play-trip-shelf">
    <p className="play-trip-shelf-title break-keep"><Mail size={16} aria-hidden="true" /> 엽서 앨범 <em>{filled}/{PLACES.length}곳</em></p>
    <ul aria-label="장소별 엽서 자리">{PLACES.map(place => {
      const last = [...album].reverse().find(card => card.place === place.id && !card.folded) ?? [...album].reverse().find(card => card.place === place.id)
      const count = album.filter(card => card.place === place.id).length
      return <li key={place.id} data-empty={!last || undefined} style={{ ['--trip-color' as string]: place.color }}>
        <span className="play-trip-thumb" aria-hidden="true"><PlaceLandmark place={place.id} color={last ? place.color : '#cfc6b6'} flat={!last} /></span>
        <span className="break-keep">{place.name}</span>
        {last ? <span className="play-trip-shelf-en" lang="en">{last.en || place.name}{count > 1 ? ` · ${count}장` : ''}</span>
          : <span className="play-trip-shelf-wait break-keep">빈 자리</span>}
      </li>
    })}</ul>
    <GuestBook album={album} />
    <BadgeBoard {...expeditionBadges(album)} />
    <SouvenirShelf album={album} canSpeak={canSpeak} />
  </div>
}

/** 지금 여행에서 기능별로 한 놀이 — 어떤 기념품을 가져올지 미리 보인다(정해지는 규칙 그대로). */
function TripSouvenirHint({ state, growth }: { state: TripState; growth: PlayGrowth }) {
  const trip = state.trip
  if (!trip) return null
  const counts = tripSkillCounts(trip, growth)
  if (!counts) return null
  const lead = tripLeadSkill(trip, growth, state.album)
  const next = souvenirFor(trip, growth, state.album)
  const max = Math.max(1, ...Object.values(counts))
  return <div className="play-trip-hint-card" aria-live="polite">
    <span className="play-trip-hint-pic" aria-hidden="true"><SouvenirArt id={next.id} found={!!lead} /></span>
    <div className="play-trip-hint-body">
      <p className="break-keep">{lead ? <>지금은 <b>{SKILL_NAME[lead]}</b>를 가장 많이 했어요 — 기념품 예고: <b>{next.name}</b></> : '놀이를 하면 어떤 기념품을 가져올지 정해져요'}</p>
      <ul className="play-trip-skill-bars" aria-label="이번 여행에서 한 놀이">
        {(Object.keys(counts) as Skill[]).map(skill => <li key={skill} data-lead={skill === lead || undefined}>
          <span className="break-keep">{SKILL_NAME[skill]}</span>
          <span className="play-trip-skill-bar" aria-hidden="true"><i style={{ width: `${Math.round(counts[skill] / max * 100)}%` }} /></span>
          <b>{counts[skill]}</b>
        </li>)}
      </ul>
    </div>
  </div>
}

/** 동료 그림(2단계) — 손님 그림에 쓴다 */
function companionArt(id: string): string | null {
  const companion = COMPANIONS.find(item => item.id === id)
  return companion?.hasArt ? `/kids/${companion.art}-2.webp` : null
}

/**
 * 짐 꾸리기 — 동료가 영어로 준비물 둘을 말하고(듣기·천천히, 음성이 없으면 글), 아이는 그림 여섯 중 골라 가방 두 칸에 담는다.
 * 다시 누르면 꺼낸다. 무엇을 담았든 「출발!」(틀려도 벌 없음 — 엽서 소품만 기본값). 맞았는지는 떠난 뒤 가방 쪽지에서 맞대어 본다.
 */
function PackingView({ place, list, bag, canSpeak, art, name, onToggle, onDepart, onBack }: {
  place: PlaceId; list: ReturnType<typeof packList>; bag: readonly PackItem[]; canSpeak: boolean; art: string | null; name: string
  onToggle: (id: PackItem) => void; onDepart: () => void; onBack: () => void
}) {
  const spot = placeOf(place)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  const full = bag.length >= PACK_SLOTS
  return <div className="play-trip-pack" role="group" aria-labelledby="play-trip-pack-title" style={{ ['--trip-color' as string]: spot.color }}>
    <p id="play-trip-pack-title" className="play-trip-pack-title break-keep">{euro(spot.name)} 떠나기 전에 짐을 꾸려요</p>
    <div className="play-trip-pack-talk">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="play-trip-pack-buddy" aria-hidden="true">{art ? <img src={art} alt="" width={72} height={72} draggable={false} /> : <MapPin size={28} />}</span>
      <div className="play-trip-pack-bubble">
        <p className="break-keep">{iga(name)} 영어로 준비물을 말해요. 잘 듣고 가방에 담아요</p>
        {canSpeak
          ? <div className="play-postcard-listen" role="group" aria-label="준비물 듣기">
            <button ref={first} type="button" className="play-postcard-say" onClick={() => speakEnglish(list.en, 0.85)} aria-label="준비물 듣기"><Volume2 size={18} aria-hidden="true" /> 듣기</button>
            <button type="button" className="play-postcard-say" data-slow onClick={() => speakEnglish(list.en, 0.6)} aria-label="준비물 천천히 듣기"><Volume2 size={16} aria-hidden="true" /> 천천히</button>
          </div>
          : <p className="play-trip-pack-say" lang="en">{list.en}</p>}
      </div>
    </div>
    <ul className="play-trip-pack-options" aria-label={`물건 고르기 — ${PACK_SLOTS}개까지 담아요`}>{list.options.map((id, index) => {
      const thing = packThing(id)
      const inBag = bag.includes(id)
      const blocked = full && !inBag
      return <li key={id}>
        <button ref={!canSpeak && index === 0 ? first : undefined} type="button" className="play-trip-pack-option" aria-pressed={inBag} aria-disabled={blocked || undefined}
          onClick={() => onToggle(id)} aria-label={`${thing.name}${inBag ? ', 가방에 담음 — 누르면 꺼내요' : blocked ? ', 가방이 꽉 찼어요' : ''}`}>
          <span className="play-trip-pack-pic" aria-hidden="true"><ShotPropArt prop={id} /></span>
          {inBag && <Check className="play-trip-pack-mark" size={18} aria-hidden="true" />}
        </button>
      </li>
    })}</ul>
    <div className="play-trip-bag" role="group" aria-label={`가방 ${bag.length}/${PACK_SLOTS}칸${bag.length ? `: ${bag.map(id => packThing(id).en).join(', ')}` : ''}`}>
      <span className="play-trip-bag-pic" aria-hidden="true"><ShotPropArt prop="backpack" /></span>
      <ol aria-hidden="true">{Array.from({ length: PACK_SLOTS }, (_, i) => {
        const id = bag[i]
        return <li key={id ?? `empty-${i}`} data-filled={id ? true : undefined}>
          {id ? <><span className="play-trip-bag-item"><ShotPropArt prop={id} /></span><span lang="en">{packThing(id).en}</span></> : <span className="break-keep">빈 칸</span>}
        </li>
      })}</ol>
    </div>
    <p className="play-trip-pack-note break-keep" aria-live="polite">{bag.length === 0 ? '들은 물건 그림을 눌러 담아요. 다시 누르면 꺼내요' : full ? '가방이 꽉 찼어요! 이제 떠나 볼까요?' : '하나 더 담을 수 있어요'}</p>
    <div className="play-trip-pack-actions">
      <button type="button" className="play-trip-button" onClick={onDepart}><MapPin size={18} aria-hidden="true" /> 출발!</button>
      <button type="button" className="play-trip-quiz-skip" onClick={onBack}>다른 곳 고르기</button>
    </div>
  </div>
}

/** 떠난 뒤 가방 쪽지 — 동료가 말한 준비물과 챙긴 것을 맞대어 보인다(글자·표시로, 색만이 아니게). 짐 꾸리기 전 옛 여행에는 없다. */
function TripBag({ trip, album, canSpeak }: { trip: Trip; album: readonly AlbumCard[]; canSpeak: boolean }) {
  if (!Array.isArray(trip.packed)) return null
  const list = packList(trip.place, placeVisits(album, trip.place))
  const packed = trip.packed
  const right = list.need.filter(id => packed.includes(id)).length
  return <div className="play-trip-bagnote" role="group" aria-label={`가방 쪽지: 준비물 ${list.need.length}개 중 ${right}개 챙김`}>
    <p className="play-trip-bagnote-title">
      <span lang="en" className="play-trip-bagnote-en">{list.en}</span>
      {canSpeak && <button type="button" className="play-postcard-say" onClick={() => speakEnglish(list.en, 0.85)} aria-label={`준비물 다시 듣기: ${list.en}`}><Volume2 size={16} aria-hidden="true" /></button>}
    </p>
    <ul>{list.need.map(id => {
      const got = packed.includes(id)
      return <li key={id} data-got={got || undefined}>
        <span className="play-trip-bagnote-pic" aria-hidden="true"><ShotPropArt prop={id} /></span>
        <span lang="en">{packThing(id).en}</span>
        <small className="break-keep">{got ? <><Check size={14} aria-hidden="true" /> 챙겼어요</> : '다음에 챙겨요'}</small>
      </li>
    })}</ul>
    <small className="play-trip-bagnote-tip break-keep">{right > 0 ? '챙긴 물건이 엽서 사진에 나와요' : '이번 엽서는 기본 사진으로 와요. 잃는 건 없어요'}</small>
  </div>
}

/** 집에 들른 손님 — 영어 쪽지 한 줄(듣기)과 작은 선물(엽서 스티커). 엽서를 받으면 그 엽서에 붙어 앨범에 쌓인다. */
function GuestVisit({ guest, art, canSpeak }: { guest: TripGuest; art: string | null; canSpeak: boolean }) {
  return <div className="play-trip-guest-card" role="group" aria-label={`집에 들른 손님 ${guest.name}의 쪽지와 선물`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <span className="play-trip-guest-pic" aria-hidden="true">{art ? <img src={art} alt="" width={64} height={64} draggable={false} /> : <Mail size={26} />}</span>
    <div className="play-trip-guest-text">
      <p className="break-keep"><b>{iga(guest.name)}</b> 집에 들러 쪽지를 두고 갔어요</p>
      <p className="play-trip-guest-note" lang="en">{guest.note.en}</p>
      <p className="play-trip-guest-ko break-keep">{guest.note.ko}</p>
      {canSpeak && <button type="button" className="play-postcard-say" onClick={() => speakEnglish(guest.note.en, 0.85)} aria-label={`쪽지 듣기: ${guest.note.en}`}><Volume2 size={16} aria-hidden="true" /> 듣기</button>}
    </div>
    <span className="play-trip-guest-gift" role="img" aria-label={`선물 ${guest.sticker.name} — 엽서에 붙여 둘게요`}>
      <span className="play-trip-guest-sticker"><ShotMoodArt mood={guest.sticker.id} /></span>
      <small className="break-keep">{guest.sticker.name}</small>
    </span>
  </div>
}

/** 엽서에 붙은 손님 스티커·쪽지 */
function PostcardGuest({ guest, canSpeak }: { guest: TripGuest; canSpeak: boolean }) {
  return <div className="play-postcard-guest" role="group" aria-label={`손님 ${guest.name}의 ${guest.sticker.name}와 쪽지`}>
    <span className="play-postcard-guest-sticker" aria-hidden="true"><ShotMoodArt mood={guest.sticker.id} /></span>
    <span className="play-postcard-guest-text"><small className="break-keep">{guest.name}의 쪽지</small><span lang="en">{guest.note.en}</span></span>
    {canSpeak && <button type="button" className="play-postcard-say" onClick={() => speakEnglish(guest.note.en, 0.85)} aria-label={`손님 쪽지 듣기: ${guest.note.en}`}><Volume2 size={16} aria-hidden="true" /></button>}
  </div>
}

/** 손님 스티커 모음 — 앨범에서 바로 센다(접힌 엽서 포함, 쌓이기만 한다) */
function GuestBook({ album }: { album: readonly AlbumCard[] }) {
  const book = guestBook(album)
  return <div className="play-trip-guestbook" role="group" aria-label={`손님 스티커 ${book.total}장`}>
    <p className="play-trip-shelf-title break-keep">손님 스티커 <em>{book.total}장</em></p>
    {book.total > 0
      ? <ul>{book.stickers.map(sticker => <li key={sticker.id} data-empty={sticker.count === 0 || undefined} aria-label={`${sticker.name} ${sticker.count}장`}>
        <span className="play-trip-guestbook-pic" aria-hidden="true"><ShotMoodArt mood={sticker.id} /></span>
        <b aria-hidden="true">{sticker.count}</b>
      </li>)}</ul>
      : <small className="break-keep">여행 떠난 동안 손님이 집에 들르면 스티커가 쌓여요</small>}
  </div>
}

export function PlayExpedition({ growth, childId, companion, today: injectedToday, voiceStore = playLocalRecordingStore, now = Date.now }: {
  growth: PlayGrowth; childId?: string; companion: CompanionState | null; today?: number
  /** 엽서 녹음 기기 저장소(기본: 보호자 목소리 보관과 같은 기기 저장소) — 테스트에서 주입 */
  voiceStore?: PlayLocalRecordingStore
  /** 녹음 시각을 읽는 경계(기본 Date.now) — 계산 로직은 이 값만 받는다 */
  now?: () => number
}) {
  const [state, save] = useTrip(childId)
  const [fresh, setFresh] = useState<AlbumCard | null>(null)
  /** 받은 엽서의 듣기 문제 — null: 아직 풀지 않음, true: 맞힘, false: 그냥 열어 봄 */
  const [solved, setSolved] = useState<boolean | null>(null)
  /** 받은 엽서의 낱말 확인 — 끝났는가, 그리고 첫 답 기록 결과(엽서 번호별, 기록되지 않으면 null) */
  const [wordDone, setWordDone] = useState(false)
  const [wordRecord, setWordRecord] = useState<{ n: number; result: boolean } | null>(null)
  const [badgeNews, setBadgeNews] = useState<{ places: PlaceBadge[]; world: boolean; grand: boolean }>({ places: [], world: false, grand: false })
  const freshRef = useRef<HTMLDivElement>(null)
  const [walk, setWalk] = useState(0)
  /** 짐 꾸리는 곳(아직 떠나지 않음)과 가방에 담은 물건 */
  const [packing, setPacking] = useState<PlaceId | null>(null)
  const [bag, setBag] = useState<PackItem[]>([])
  const canSpeak = useCanSpeak()
  const today = useToday(injectedToday)
  const voices = usePostcardVoices(childId, voiceStore, now)
  // 새로 열린 곳을 기억한다 — 다음에 성장 기록이 낮게 와도 다시 잠기지 않는다
  useEffect(() => {
    if (!childId) return
    const next = rememberOpened(state, growth)
    if (next !== state) save(next)
  }, [childId, state, growth, save])
  if (!childId) return null
  const opened = state.opened ?? []
  const trip = state.trip
  const progress = trip ? tripProgress(trip, growth) : 0
  const done = trip ? tripDone(trip, growth, today) : false
  const arrived = progress >= TRIP_LENGTH
  const canLeave = (place: PlaceId) => !!companion && companion.stage >= 1 && placeUnlock(place, growth, opened).open && today !== null
  /** 곳 고르기 → 짐 꾸리기 — 누른 그 순간(사용자 동작 안)에 동료가 준비물을 영어로 말한다 */
  const go = (place: PlaceId) => {
    if (!canLeave(place)) return
    setPacking(place); setBag([]); sfx('flip')
    if (canSpeak) speakEnglish(packList(place, placeVisits(state.album, place)).en, 0.85)
  }
  const toggleItem = (id: PackItem) => {
    if (bag.includes(id)) { setBag(bag.filter(item => item !== id)); sfx('flip'); return }
    if (bag.length >= PACK_SLOTS) return
    setBag([...bag, id]); sfx('correct')
  }
  /** 출발 — 무엇을 담았든(비어 있어도) 떠난다. 벌 없음 */
  const depart = () => {
    if (!packing || !companion || !canLeave(packing) || today === null) { setPacking(null); return }
    save(startTrip(state, packing, companion.companion.id, companion.stage, growth, today, bag)); setPacking(null); setBag([]); setWalk(n => n + 1); sfx('start')
  }
  const welcome = () => {
    const result = collectTrip(state, growth, today)
    if (!result.card) return
    save(result.state); setFresh(result.card); setSolved(null); setWordDone(false); setWordRecord(null); setBadgeNews(newBadges(state.album, result.state.album)); sfx('mail')
    // 누른 그 순간(사용자 동작 안)에 문제 문장을 들려준다 — 다시 듣기는 문제 칸의 버튼으로
    if (canSpeak) speakEnglish(arrivalQuiz(result.card).say, 0.85)
  }
  /** 엽서 낱말 확인 — 영어 음성이 있고 아이 기억 낱말이 적힌 엽서만(만난 적 없는 낱말은 묻지 않는다) */
  const wordCheck = fresh && canSpeak ? postcardWordCheck(fresh) : null
  const solve = (correct: boolean) => {
    setSolved(correct); sfx('flip')
    // 누른 그 순간(사용자 동작 안)에 낱말을 들려준다 — 다시 듣기는 낱말 칸의 버튼으로
    if (wordCheck) { speakEnglish(wordCheck.target, 0.8); return }
    window.setTimeout(() => freshRef.current?.focus(), 0)
  }
  const finishWords = () => {
    setWordDone(true); sfx('flip')
    window.setTimeout(() => freshRef.current?.focus(), 0)
  }
  const answered = (n: number, result: boolean | null) => { if (result !== null) setWordRecord({ n, result }) }
  const pick = (step: number, choice: 0 | 1) => { save(chooseFork(state, step, choice)); sfx('flip') }
  /** 안내 띠·지도 말풍선이 같은 계산을 쓴다 — 「놀이 N번 더」와 「남은 N걸음」이 서로 어긋나지 않게 */
  const note = trip ? tripReturnNote(trip, growth, today) : null
  const fork = trip ? pendingFork(trip, progress) : null
  const name = companion?.companion.name ?? '동료'
  const buddyArt = companion && companion.companion.hasArt ? `/kids/${companion.companion.art}-${Math.max(1, companion.stage)}.webp` : null
  const art = trip && companion?.companion.id === trip.companionId ? buddyArt : null
  const placeName = trip ? placeOf(trip.place).name : ''
  const far = nextFarPlace(growth, opened)
  const visitor = trip && progress >= GUEST_STEP ? tripVisitor(trip, state.album, metCompanionIds(growth)) : null
  const visitorArt = visitor ? companionArt(visitor.id) : null
  /** 곳마다 가장 최근 엽서 — 앨범에서는 이 엽서에만 녹음·「그때 vs 지금」을 둔다(같은 곳 비교가 여러 번 반복되지 않게) */
  const latest = new Set(PLACES.map(place => [...state.album].reverse().find(card => card.place === place.id && !card.folded)?.n).filter((n): n is number => n !== undefined))
  const fullCards = state.album.filter(card => !card.folded)
  const foldedCards = state.album.filter(card => card.folded)
  const headline = !trip ? '' : done ? `${iga(name)} ${placeName}에서 돌아왔어요`
    : arrived ? `${iga(name)} ${placeName}에 도착했어요! 하룻밤 자고 돌아와요` : `${iga(name)} ${placeName}에 가는 중이에요`

  return <section className="play-trip" aria-labelledby="play-trip-title">
    <h3 id="play-trip-title" className="break-keep">탐험 <em>엽서 {state.album.length}장</em></h3>
    {fresh && (solved === null
      ? <ArrivalQuizView key={fresh.n} card={fresh} canSpeak={canSpeak} onSolved={solve} />
      : wordCheck && !wordDone ? <PostcardWordCheckView key={`w${fresh.n}`} card={fresh} onAnswered={answered} onDone={finishWords} />
      : <div ref={freshRef} className="play-trip-fresh" role="status" tabIndex={-1} aria-label="새 사진 엽서">
        {solved && <p className="play-trip-quiz-right break-keep"><Check size={18} aria-hidden="true" /> 맞았어요! <span lang="en">{arrivalQuiz(fresh).clue}</span></p>}
        {wordRecord?.n === fresh.n && <p className="play-trip-word-recorded break-keep"><span className="play-trip-word-recorded-tag">{wordRecord.result ? '기억 기록' : '기록됨'}</span>
          {wordRecord.result ? '낱말 첫 답이 다시 만나기 기록에 남았어요.' : '낱말 첫 답을 다시 만나기 기록에 남겼어요. 틀려도 잃는 건 없어요.'}</p>}
        <NewBadgeNote places={badgeNews.places} world={badgeNews.world} grand={badgeNews.grand} />
        <PostcardView key={fresh.n} card={fresh} album={state.album} fresh canSpeak={canSpeak} voice={{ voices, compare: true }} />
      </div>)}
    {trip ? <div className="play-trip-now">
      <p className="break-keep">{headline}</p>
      {!done && note && <p className="play-trip-eta break-keep" role="status"><CalendarClock size={18} aria-hidden="true" /> {note.label}</p>}
      <p className="play-trip-story break-keep" aria-live="polite">{storyLine(trip.place, progress, name, trip.packed)}</p>
      <TripMap color={placeOf(trip.place).color} progress={progress} art={art} name={placeName} choices={Array.from({ length: TRIP_LENGTH }, (_, i) => trip.choices?.[i] ?? null)} remain={note?.steps ?? 0} walk={walk} camping={arrived && !done}
        guest={visitor ? { name: visitor.name, art: visitorArt } : null} />
      {visitor && <GuestVisit guest={visitor} art={visitorArt} canSpeak={canSpeak} />}
      <TripBag trip={trip} album={state.album} canSpeak={canSpeak} />
      {fork !== null && <div className="play-trip-fork" role="group" aria-labelledby="play-trip-fork-title">
        <p id="play-trip-fork-title" className="break-keep">갈림길이에요! 어느 길로 갈까요? <small>어느 길도 좋아요</small></p>
        <div className="play-trip-fork-options">
          {forkAt(trip.place, fork).map((trail, index) => <button key={trail.id} type="button" className="play-trip-fork-option" onClick={() => pick(fork, index === 0 ? 0 : 1)}>
            <strong className="break-keep">{trail.name}</strong>
            <span className="break-keep">{trail.sticker}</span>
          </button>)}
        </div>
      </div>}
      <ol className="play-trip-dots" aria-label={`여행 ${progress}/${TRIP_LENGTH}`}>
        {Array.from({ length: TRIP_LENGTH }, (_, index) => <li key={index} data-on={index < progress || undefined} />)}
      </ol>
      <TripSouvenirHint state={state} growth={growth} />
      {done && <div className="play-trip-arrive" role="status"><span className="play-trip-envelope" aria-hidden="true"><Mail size={28} /></span><p className="break-keep">사진 엽서가 도착했어요! 열어 볼까요?</p></div>}
      {done && <button type="button" className="play-trip-button" onClick={welcome}><Mail size={18} aria-hidden="true" /> 엽서 받기</button>}
    </div> : packing ? <PackingView key={packing} place={packing} list={packList(packing, placeVisits(state.album, packing))} bag={bag} canSpeak={canSpeak} art={buddyArt} name={name}
      onToggle={toggleItem} onDepart={depart} onBack={() => { setPacking(null); setBag([]) }} />
    : <div className="play-trip-pick">
      <p className="break-keep">{companion && companion.stage > 0 ? `${eul(name)} 어디로 보내 볼까요? 공부할수록 새 장소가 열려요` : '첫 놀이를 하면 동료가 탐험을 떠날 수 있어요'}</p>
      <IslandMap growth={growth} canGo={!!companion && companion.stage >= 1 && today !== null} onGo={go} art={buddyArt} name={name} album={state.album} opened={opened} />
      {far && <p className="play-trip-next break-keep">
        <span className="play-trip-next-pic" aria-hidden="true"><PlaceLandmark place={far.place} color="#b9b0a2" flat /></span>
        <span>다음 먼 곳 <b>{placeOf(far.place).name}</b> — 기억 낱말 <b>{Math.min(far.have, far.need)}/{far.need}</b></span>
        <span className="play-trip-next-meter" aria-hidden="true"><i style={{ width: `${Math.round(Math.min(far.have, far.need) / far.need * 100)}%` }} /></span>
      </p>}
    </div>}
    <AlbumPreview album={state.album} canSpeak={canSpeak} />
    {state.album.length > 0 && <details className="play-trip-album">
      <summary className="break-keep">엽서 앨범 ({state.album.length})</summary>
      <div className="play-trip-album-grid">{[...fullCards].reverse().map(card => <PostcardView key={card.n} card={card} album={state.album} canSpeak={canSpeak}
        voice={latest.has(card.n) ? { voices, compare: true } : undefined} />)}</div>
      <FoldedTrips cards={foldedCards} canSpeak={canSpeak} />
    </details>}
  </section>
}
