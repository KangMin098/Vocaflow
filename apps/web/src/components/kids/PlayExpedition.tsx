// apps/web/src/components/kids/PlayExpedition.tsx
'use client'

// 「탐험」: 동료를 여섯 곳 중 한 곳으로 보내고, 실제로 논 만큼 길을 따라 나아간다.
// 돌아오면 기념품과 영어 엽서 한 장 — 엽서는 앨범에 쌓이기만 한다. 금화를 쓰지 않는다.

import { Mail, MapPin } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import type { CompanionState } from '@/lib/play-content/companions'
import { cleanTrip, collectTrip, EMPTY_TRIP, PLACES, placeOf, startTrip, TRIP_LENGTH, tripProgress, type AlbumCard, type PlaceId, type TripState } from '@/lib/play-content/expedition'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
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

/** 길 위의 점(0~TRIP_LENGTH) — 집에서 목적지까지 구불구불한 길 */
const PATH = 'M 30 150 C 90 150 90 60 160 70 S 230 150 300 120 S 360 40 380 50'
const POINTS: readonly [number, number][] = [[30, 150], [105, 102], [170, 72], [240, 120], [310, 112], [380, 50]]

function TripMap({ color, progress, art, name }: { color: string; progress: number; art: string | null; name: string }) {
  const [x, y] = POINTS[Math.min(progress, POINTS.length - 1)]
  return <svg className="play-trip-map" viewBox="0 0 410 190" role="img" aria-label={`${name} 가는 길 ${progress}/${TRIP_LENGTH}`}>
    <rect x="0" y="0" width="410" height="190" rx="20" fill="#fff6e3" />
    <path d={PATH} fill="none" stroke="#e5d4b0" strokeWidth="14" strokeLinecap="round" />
    <path d={PATH} fill="none" stroke={color} strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
    <circle cx="30" cy="150" r="14" fill="#ffd27a" />
    <path d="M 22 152 L 30 140 L 38 152 Z M 24 152 h 12 v 8 h -12 Z" fill="#a86b2d" />
    <circle cx="380" cy="50" r="20" fill={color} opacity="0.9" />
    <path d="M 380 38 l 4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#fff" />
    {POINTS.slice(1, -1).map(([px, py], index) => <circle key={index} cx={px} cy={py} r="5" fill={index < progress ? color : '#fff'} stroke={color} strokeWidth="2" />)}
    <g className="play-trip-traveller" style={{ transform: `translate(${x}px, ${y - 30}px)` }}>
      <circle r="24" fill="#fff" stroke={color} strokeWidth="3" />
      {art ? <image href={art} x="-22" y="-22" width="44" height="44" /> : <circle r="10" fill={color} />}
    </g>
  </svg>
}

function PostcardView({ card, fresh }: { card: AlbumCard; fresh?: boolean }) {
  const place = placeOf(card.place)
  return <article className="play-postcard" data-fresh={fresh || undefined} style={{ ['--trip-color' as string]: place.color }}>
    <p className="play-postcard-place break-keep"><MapPin size={14} aria-hidden="true" /> {place.name} · {card.souvenir}</p>
    <p className="play-postcard-en" lang="en">{card.en}</p>
    <p className="play-postcard-ko break-keep">{card.ko}</p>
  </article>
}

export function PlayExpedition({ growth, childId, companion }: { growth: PlayGrowth; childId?: string; companion: CompanionState | null }) {
  const [state, save] = useTrip(childId)
  const [fresh, setFresh] = useState<AlbumCard | null>(null)
  if (!childId) return null
  const trip = state.trip
  const progress = trip ? tripProgress(trip, growth) : 0
  const done = trip ? progress >= TRIP_LENGTH : false
  const go = (place: PlaceId) => {
    if (!companion || companion.stage < 1) return
    save(startTrip(state, place, companion.companion.id, companion.stage, growth)); sfx('start')
  }
  const welcome = () => {
    const result = collectTrip(state, growth)
    if (!result.card) return
    save(result.state); setFresh(result.card); sfx('mail'); window.setTimeout(() => sfx('flip'), 260)
  }
  const name = companion?.companion.name ?? '동료'
  const art = companion && trip && companion.companion.id === trip.companionId && companion.companion.hasArt ? `/kids/${companion.companion.art}-${Math.max(1, companion.stage)}.webp` : null

  return <section className="play-trip" aria-labelledby="play-trip-title">
    <h3 id="play-trip-title" className="break-keep">탐험 <em>엽서 {state.album.length}장</em></h3>
    {trip ? <div className="play-trip-now">
      <p className="break-keep">{done ? `${name}이(가) ${placeOf(trip.place).name}에서 돌아왔어요` : `${name}이(가) ${placeOf(trip.place).name}에 가는 중이에요`}</p>
      <TripMap color={placeOf(trip.place).color} progress={progress} art={art} name={placeOf(trip.place).name} />
      <ol className="play-trip-dots" aria-label={`여행 ${progress}/${TRIP_LENGTH}`}>
        {Array.from({ length: TRIP_LENGTH }, (_, index) => <li key={index} data-on={index < progress || undefined} />)}
      </ol>
      {done
        ? <button type="button" className="play-trip-button" onClick={welcome}><Mail size={18} aria-hidden="true" /> 엽서 받기</button>
        : <p className="play-trip-hint break-keep">놀이를 {TRIP_LENGTH - progress}번 더 하거나 다른 날 놀면 돌아와요</p>}
    </div> : <div className="play-trip-pick">
      <p className="break-keep">{companion && companion.stage > 0 ? `${name}을(를) 어디로 보내 볼까요?` : '첫 놀이를 하면 동료가 탐험을 떠날 수 있어요'}</p>
      <ul>
        {PLACES.map(place => <li key={place.id}>
          <button type="button" className="play-trip-place" style={{ ['--trip-color' as string]: place.color }} disabled={!companion || companion.stage < 1} onClick={() => go(place.id)}>
            <strong className="break-keep">{place.name}</strong>
            <span className="break-keep">{place.intro}</span>
          </button>
        </li>)}
      </ul>
    </div>}
    {fresh && <div className="play-trip-fresh" role="status"><PostcardView key={fresh.n} card={fresh} fresh /></div>}
    {state.album.length > 0 && <details className="play-trip-album">
      <summary className="break-keep">엽서 앨범 ({state.album.length})</summary>
      <div className="play-trip-album-grid">{[...state.album].reverse().map(card => <PostcardView key={card.n} card={card} />)}</div>
    </details>}
  </section>
}
