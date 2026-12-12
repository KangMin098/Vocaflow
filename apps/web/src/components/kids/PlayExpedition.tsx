// apps/web/src/components/kids/PlayExpedition.tsx
'use client'

// 「탐험」: 동료를 여섯 곳 중 한 곳으로 보내고, 실제로 논 만큼 길을 따라 나아간다.
// 놀이 5번 + 출발 다음 날(늦은 쪽)이면 돌아와 기념품과 영어 사진 엽서 한 장 — 엽서는 앨범에 쌓이기만 한다. 금화를 쓰지 않는다.
// 기념품은 곳마다 다섯 종: 여행 동안 가장 많이 한 기능·동료 단계·갈림길로 정해진다(뽑기 없음). 진열장은 곳별·종류별 수집률.
// 사진 엽서: 장소 장면 원화 + 장소 풍경 + 동료(자리·기분·소품) + 시간대 색조. 영어 문장 듣기·따라 읽기.

import { eul, iga } from '@/lib/play-content/josa'
import { CalendarClock, Lock, Mail, MapPin, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import {
  cardSouvenir, chooseFork, cleanTrip, collectTrip, EMPTY_TRIP, forkAt, pendingFork, PLACE_SCENES, PLACES, placeOf, placeUnlock, postcardShot,
  souvenirFor, souvenirShelf, SOUVENIR_RULE_HINT, SOUVENIR_RULE_SHORT, startTrip, storyLine, TRIP_LENGTH, tripDone, tripLeadSkill, tripProgress,
  tripRemaining, tripReturnLabel, tripSkillCounts, type AlbumCard, type PathChoice, type PlaceId, type TripState,
} from '@/lib/play-content/expedition'
import type { PlayGrowth, Skill } from '@/lib/play-content/growth'
import { dayNumber } from '@/lib/play-content/pet-care'
import { sfx } from '@/lib/play-content/sfx'
import { canSpeakEnglish, speakEnglish, subscribeVoices } from '@/lib/play-content/speak'
import { PlaceScenery, ShotMoodArt, ShotPropArt, SouvenirArt } from './PlayExpeditionArt'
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
  const save = (next: TripState) => {
    if (!childId) return
    try { localStorage.setItem(keyOf(childId), JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of listeners) listener()
  }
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

/** 길 위의 점(0~TRIP_LENGTH) — 집에서 목적지까지 구불구불한 길 */
const PATH = 'M 30 150 C 90 150 90 60 160 70 S 230 150 300 120 S 360 40 380 50'
const POINTS: readonly [number, number][] = [[30, 150], [105, 102], [170, 72], [240, 120], [310, 112], [380, 50]]

/** 걸음 사이 고른 갈래 — 위(0) 또는 아래(1)로 휘어 다음 점에 닿는 곁길 */
function branchPath(step: number, choice: 0 | 1): string {
  const [ax, ay] = POINTS[step - 1]
  const [bx, by] = POINTS[step]
  const bend = choice === 0 ? -34 : 34
  return `M ${ax} ${ay} Q ${(ax + bx) / 2} ${(ay + by) / 2 + bend} ${bx} ${by}`
}

function TripMap({ color, progress, art, name, choices, remain, walk, camping }: { color: string; progress: number; art: string | null; name: string; choices: PathChoice[]; remain: number; walk: number; camping: boolean }) {
  const [x, y] = POINTS[Math.min(progress, POINTS.length - 1)]
  const walker = useRef<SVGGElement>(null)
  // 떠나는 순간: 동료가 점선 길을 따라 목적지까지 걸어가 보고, 지금 걸음 자리로 돌아와 선다.
  useEffect(() => {
    const node = walker.current
    if (!walk || !node || typeof node.animate !== 'function') return
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const frames = reduce
      ? [{ opacity: 0.3 }, { opacity: 1 }]
      : [...POINTS, POINTS[Math.min(progress, POINTS.length - 1)]].map(([px, py]) => ({ transform: `translate(${px}px, ${py - 30}px)` }))
    const run = node.animate(frames, { duration: reduce ? 500 : 3200, easing: 'ease-in-out' })
    return () => run.cancel()
  }, [walk]) // eslint-disable-line react-hooks/exhaustive-deps
  return <svg className="play-trip-map" viewBox="0 -20 410 210" role="img" aria-label={`${name} 가는 길 ${progress}/${TRIP_LENGTH}`}>
    <rect x="0" y="-20" width="410" height="210" rx="20" fill="#fff6e3" />
    <path d={PATH} fill="none" stroke="#e5d4b0" strokeWidth="14" strokeLinecap="round" />
    <path d={PATH} fill="none" stroke={color} strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
    <circle cx="30" cy="150" r="14" fill="#ffd27a" />
    <path d="M 22 152 L 30 140 L 38 152 Z M 24 152 h 12 v 8 h -12 Z" fill="#a86b2d" />
    <circle cx="380" cy="50" r="20" fill={color} opacity="0.9" />
    <path d="M 380 38 l 4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#fff" />
    {choices.map((choice, index) => choice === null || index + 1 > progress ? null
      : <g key={`b${index}`} className="play-trip-branch">
        <path d={branchPath(index + 1, choice)} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" opacity="0.35" />
        <path className="play-trip-branch-flow" d={branchPath(index + 1, choice)} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray="6 10" />
      </g>)}
    {POINTS.slice(1, -1).map(([px, py], index) => <circle key={index} cx={px} cy={py} r="5" fill={index < progress ? color : '#fff'} stroke={color} strokeWidth="2" />)}
    {camping && <g className="play-trip-tent" transform="translate(338 66)" aria-hidden="true">
      <path d="M0 34 L22 0 L44 34 Z" fill="#ff8f6b" stroke="#c4553a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M22 0 L22 34 M16 34 L22 18 L28 34" stroke="#fff3e6" strokeWidth="2" fill="none" />
      <path d="M52 -26 a9 9 0 1 0 6 16 a7 7 0 1 1 -6 -16 Z" fill="#ffd84d" />
    </g>}
    <g ref={walker} className="play-trip-traveller" style={{ transform: `translate(${x}px, ${y - 30}px)` }}>
      <g className="play-trip-traveller-body">
        <circle r="24" fill="#fff" stroke={color} strokeWidth="3" />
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

/** 사진 엽서 — 앞: 장소 장면 + 풍경 + 동료(자리·기분·소품) + 시간대 색조, 뒤: 영어 문장·듣기·따라 읽기 */
function PostcardView({ card, album, fresh, canSpeak }: { card: AlbumCard; album: readonly AlbumCard[]; fresh?: boolean; canSpeak: boolean }) {
  const place = placeOf(card.place)
  const scene = PLACE_SCENES[card.place]
  const shot = postcardShot(card, album)
  const souvenir = cardSouvenir(card)
  const buddy = cardBuddyArt(card)
  const [heard, setHeard] = useState(false)
  const english = card.pathEn ? `${card.en} ${card.pathEn}` : card.en
  const listen = (rate: number) => { speakEnglish(english, rate); setHeard(true) }
  return <article className="play-postcard" data-fresh={fresh || undefined} style={{ ['--trip-color' as string]: place.color }}>
    <figure className="play-postcard-photo" data-fit={scene.fit} data-time={shot.time} data-pose={shot.pose} data-dark={scene.dark || undefined}
      aria-label={`${place.name} ${TIME_NAME[shot.time]} 사진`}>
      <span className="play-postcard-scene" style={{ backgroundColor: scene.sky, backgroundImage: `url(${scene.src})` }}>
        <PlaceScenery place={card.place} time={shot.time} color={place.color} />
      </span>
      <span className="play-postcard-landmark"><Landmark place={card.place} color={place.color} /></span>
      <span className="play-postcard-buddy-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {buddy && <img className="play-postcard-buddy" src={buddy} alt="" width={120} height={120} draggable={false} />}
        <span className="play-postcard-mood" data-mood={shot.mood}><ShotMoodArt mood={shot.mood} /></span>
        <span className="play-postcard-prop" data-prop={shot.prop}><ShotPropArt prop={shot.prop} /></span>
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
      {card.stickers && card.stickers.length > 0 && <ul className="play-postcard-stickers" aria-label="길 스티커">
        {card.stickers.map((sticker, index) => <li key={index} className="break-keep">{sticker}</li>)}
      </ul>}
    </div>
  </article>
}

/** 섬 지도 위 장소 자리(%) — 원본 도형으로 그린 표지 */
const SPOTS: Record<PlaceId, { x: number; y: number }> = {
  'word-forest': { x: 21, y: 27 },
  'story-castle': { x: 50, y: 20 },
  'letter-mountain': { x: 79, y: 27 },
  'sound-beach': { x: 21, y: 73 },
  'song-village': { x: 50, y: 80 },
  'star-sky': { x: 79, y: 73 },
}

function Landmark({ place, color }: { place: PlaceId; color: string }) {
  const body = {
    'word-forest': <><rect x="28" y="40" width="8" height="16" rx="2" fill="#8a5a2b" /><circle cx="18" cy="38" r="11" fill={color} opacity="0.8" /><circle cx="46" cy="38" r="11" fill={color} opacity="0.8" /><circle cx="32" cy="26" r="18" fill={color} /><text x="32" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">ABC</text></>,
    'sound-beach': <><path d="M4 46 Q 18 36 32 46 T 60 46 V 58 H 4 Z" fill={color} /><path d="M18 40 Q 32 8 46 40 Z" fill="#ffd9b8" stroke="#d99a6c" strokeWidth="2" /><path d="M24 40 L32 18 M32 40 V18 M40 40 L32 18" stroke="#d99a6c" strokeWidth="2" /></>,
    'story-castle': <><rect x="12" y="24" width="40" height="32" fill={color} /><rect x="8" y="14" width="12" height="16" fill={color} /><rect x="44" y="14" width="12" height="16" fill={color} /><path d="M8 14 L14 4 L20 14 Z M44 14 L50 4 L56 14 Z" fill="#ff8fa3" /><path d="M26 56 V42 a6 6 0 0 1 12 0 V56 Z" fill="#5a3d8a" /></>,
    'letter-mountain': <><path d="M2 56 L24 12 L38 36 L46 24 L62 56 Z" fill={color} /><path d="M18 24 L24 12 L30 24 Z" fill="#fff" /><text x="32" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">A b</text></>,
    'star-sky': <><circle cx="32" cy="32" r="24" fill={color} /><path d="M32 14 l5 11 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 12 -1 Z" fill="#ffe27a" /><circle cx="14" cy="16" r="2" fill="#fff" /><circle cx="50" cy="48" r="2" fill="#fff" /></>,
    'song-village': <><path d="M8 34 L22 20 L36 34 Z" fill="#c4553a" /><rect x="12" y="34" width="20" height="20" fill="#fff1e0" /><path d="M30 30 L44 16 L58 30 Z" fill={color} /><rect x="34" y="30" width="20" height="24" fill="#fff1e0" /><path d="M42 6 v12 a4 4 0 1 1 -2 -3" stroke="#3a2e1c" strokeWidth="2.5" fill="none" /></>,
  }[place]
  return <svg viewBox="0 0 64 60" className="play-isle-art" aria-hidden="true">{body}</svg>
}

/** 작은 장소 표지 — 그림·이름·보내기(잠김이면 조건 진행)만. 소개는 누르거나 올려 두면 말풍선으로. */
function IslandMap({ growth, canGo, onGo, art, name, album }: { growth: PlayGrowth; canGo: boolean; onGo: (place: PlaceId) => void; art: string | null; name: string; album: AlbumCard[] }) {
  const shelf = souvenirShelf(album)
  return <div className="play-isle">
    <svg className="play-isle-sea" viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="62" fill="#bfe6f5" />
      <path d="M6 6 q3 -2 6 0 M84 5 q3 -2 6 0 M92 56 q3 -2 6 0 M2 58 q3 -2 6 0" stroke="#fff" strokeWidth="0.6" fill="none" />
      <path d="M5 30 C 3 10, 30 3, 50 5 S 97 6, 95 30 S 88 60, 60 58 S 7 60, 5 30 Z" fill="#f6e2b3" />
      <path d="M9 30 C 8 14, 32 8, 50 9 S 92 12, 91 30 S 84 54, 60 53 S 11 55, 9 30 Z" fill="#a8d98a" />
      <path d="M21 22 C 32 30, 42 34, 50 38 M50 14 V38 M79 22 C 68 30, 58 34, 50 38 M50 38 V46 M50 38 C 40 46, 30 48, 21 50 M50 38 C 60 46, 70 48, 79 50" stroke="#e8cf94" strokeWidth="1.4" strokeDasharray="1.6 1.6" fill="none" />
    </svg>
    {PLACES.map(place => {
      const lock = placeUnlock(place.id, growth)
      const usable = lock.open && canGo
      const spot = SPOTS[place.id]
      const got = shelf.find(item => item.place === place.id)
      const tip = lock.open ? place.intro : `열리는 조건: ${lock.label}`
      return <button key={place.id} type="button" className="play-isle-spot" data-locked={!lock.open || undefined} data-row={spot.y > 50 ? 'low' : 'high'}
        style={{ left: `${spot.x}%`, top: `${spot.y}%`, ['--trip-color' as string]: place.color }}
        aria-disabled={!usable} aria-label={lock.open ? `${place.name} 열림, ${canGo ? '보내기' : '첫 놀이 뒤 보낼 수 있어요'}: ${place.intro}. 기념품 ${got?.found ?? 0}/${got?.total ?? 0}종` : `${place.name} 잠김, ${lock.label} (${lock.have}/${lock.need})`}
        onClick={() => { if (usable) onGo(place.id) }}>
        <span className="play-isle-pic"><Landmark place={place.id} color={lock.open ? place.color : '#b9b0a2'} />{!lock.open && <Lock className="play-isle-lock" size={16} aria-hidden="true" />}</span>
        <strong className="break-keep">{place.name}</strong>
        {lock.open && got && <span className="play-isle-got" aria-hidden="true">기념품 {got.found}/{got.total}</span>}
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
    </div>
  </div>
}

/** 기념품 진열장 — 곳마다 다섯 칸(듣기·말하기·읽기·쓰기·반짝). 찾은 것은 그림·영어 이름(누르면 들려준다), 빈 칸은 실루엣 + 찾는 법. */
function SouvenirShelf({ album, canSpeak }: { album: AlbumCard[]; canSpeak: boolean }) {
  const shelf = souvenirShelf(album)
  const found = shelf.reduce((sum, row) => sum + row.found, 0)
  const total = shelf.reduce((sum, row) => sum + row.total, 0)
  return <div className="play-trip-souvenirs">
    <p className="play-trip-shelf-title break-keep">기념품 진열장 <em>{found}/{total}종</em></p>
    <p className="play-trip-souvenir-rule break-keep">여행 동안 가장 많이 한 놀이(듣기·말하기·읽기·쓰기)에 따라 기념품이 달라져요. 반짝 기념품은 {SOUVENIR_RULE_HINT.special}</p>
    <div className="play-trip-shelf-rows">{shelf.map(row => {
      const place = placeOf(row.place)
      return <section key={row.place} className="play-trip-shelf-row" aria-label={`${row.name} 기념품 ${row.found}/${row.total}종`} style={{ ['--trip-color' as string]: place.color }}>
        <p className="play-trip-shelf-row-title break-keep">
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

function AlbumPreview({ album, canSpeak }: { album: AlbumCard[]; canSpeak: boolean }) {
  const filled = PLACES.filter(place => album.some(card => card.place === place.id)).length
  return <div className="play-trip-shelf">
    <p className="play-trip-shelf-title break-keep"><Mail size={16} aria-hidden="true" /> 엽서 앨범 <em>{filled}/{PLACES.length}곳</em></p>
    <ul aria-label="장소별 엽서 자리">{PLACES.map(place => {
      const last = [...album].reverse().find(card => card.place === place.id)
      const count = album.filter(card => card.place === place.id).length
      return <li key={place.id} data-empty={!last || undefined} style={{ ['--trip-color' as string]: place.color }}>
        <span className="play-trip-thumb" aria-hidden="true"><Landmark place={place.id} color={last ? place.color : '#cfc6b6'} /></span>
        <span className="break-keep">{place.name}</span>
        {last ? <span className="play-trip-shelf-en" lang="en">{last.en}{count > 1 ? ` · ${count}장` : ''}</span>
          : <span className="play-trip-shelf-wait break-keep">빈 자리</span>}
      </li>
    })}</ul>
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

export function PlayExpedition({ growth, childId, companion, today: injectedToday }: { growth: PlayGrowth; childId?: string; companion: CompanionState | null; today?: number }) {
  const [state, save] = useTrip(childId)
  const [fresh, setFresh] = useState<AlbumCard | null>(null)
  const [walk, setWalk] = useState(0)
  const canSpeak = useCanSpeak()
  const today = useToday(injectedToday)
  if (!childId) return null
  const trip = state.trip
  const progress = trip ? tripProgress(trip, growth) : 0
  const done = trip ? tripDone(trip, growth, today) : false
  const arrived = progress >= TRIP_LENGTH
  const go = (place: PlaceId) => {
    if (!companion || companion.stage < 1 || !placeUnlock(place, growth).open || today === null) return
    save(startTrip(state, place, companion.companion.id, companion.stage, growth, today)); setWalk(n => n + 1); sfx('start')
  }
  const welcome = () => {
    const result = collectTrip(state, growth, today)
    if (!result.card) return
    save(result.state); setFresh(result.card); sfx('mail'); window.setTimeout(() => sfx('flip'), 260)
  }
  const pick = (step: number, choice: 0 | 1) => { save(chooseFork(state, step, choice)); sfx('flip') }
  const remain = trip ? tripRemaining(trip, growth, today) : null
  const fork = trip ? pendingFork(trip, progress) : null
  const name = companion?.companion.name ?? '동료'
  const buddyArt = companion && companion.companion.hasArt ? `/kids/${companion.companion.art}-${Math.max(1, companion.stage)}.webp` : null
  const art = trip && companion?.companion.id === trip.companionId ? buddyArt : null
  const placeName = trip ? placeOf(trip.place).name : ''
  const headline = !trip ? '' : done ? `${iga(name)} ${placeName}에서 돌아왔어요`
    : arrived ? `${iga(name)} ${placeName}에 도착했어요! 하룻밤 자고 돌아와요` : `${iga(name)} ${placeName}에 가는 중이에요`

  return <section className="play-trip" aria-labelledby="play-trip-title">
    <h3 id="play-trip-title" className="break-keep">탐험 <em>엽서 {state.album.length}장</em></h3>
    {trip ? <div className="play-trip-now">
      <p className="break-keep">{headline}</p>
      {!done && <p className="play-trip-eta break-keep" role="status"><CalendarClock size={18} aria-hidden="true" /> {tripReturnLabel(trip, growth, today)}</p>}
      <p className="play-trip-story break-keep" aria-live="polite">{storyLine(trip.place, progress, name)}</p>
      <TripMap color={placeOf(trip.place).color} progress={progress} art={art} name={placeName} choices={Array.from({ length: TRIP_LENGTH }, (_, i) => trip.choices?.[i] ?? null)} remain={remain?.steps ?? 0} walk={walk} camping={arrived && !done} />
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
      {done
        ? <button type="button" className="play-trip-button" onClick={welcome}><Mail size={18} aria-hidden="true" /> 엽서 받기</button>
        : <p className="play-trip-hint break-keep">{trip.startDay === undefined ? `놀이 ${TRIP_LENGTH}번을 하면 돌아와요.` : `놀이 ${TRIP_LENGTH}번을 하고 하룻밤이 지나면 돌아와요.`} 남은 걸음 <b>{remain?.steps}</b></p>}
    </div> : <div className="play-trip-pick">
      <p className="break-keep">{companion && companion.stage > 0 ? `${eul(name)} 어디로 보내 볼까요? 공부할수록 새 장소가 열려요` : '첫 놀이를 하면 동료가 탐험을 떠날 수 있어요'}</p>
      <IslandMap growth={growth} canGo={!!companion && companion.stage >= 1 && today !== null} onGo={go} art={buddyArt} name={name} album={state.album} />
    </div>}
    {fresh && <div className="play-trip-fresh" role="status"><PostcardView key={fresh.n} card={fresh} album={state.album} fresh canSpeak={canSpeak} /></div>}
    <AlbumPreview album={state.album} canSpeak={canSpeak} />
    {state.album.length > 0 && <details className="play-trip-album">
      <summary className="break-keep">엽서 앨범 ({state.album.length})</summary>
      <div className="play-trip-album-grid">{[...state.album].reverse().map(card => <PostcardView key={card.n} card={card} album={state.album} canSpeak={canSpeak} />)}</div>
    </details>}
  </section>
}
