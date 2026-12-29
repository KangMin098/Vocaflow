// apps/web/src/components/kids/PlaySeasonTrack.tsx
'use client'
// 계절·명절 이벤트(성장 허브 「이벤트」 탭): 시즌 안에서 주마다 새 보상 길(5단 + 보너스 단)이 열리고,
// 지난 주에 닿았지만 못 받은 단은 시즌 안에서 언제든 받는다(소멸·벌칙 없음 · 뽑기·구매·유료 가속 없음).
// 1·2단은 그 주 실제 놀이 횟수, 3·4·5단은 그 주에 논 날 수로 열린다(lib/play-content/seasons.ts) — 여러 날에 나눠 오게 한다.
// 모은 시즌 도장은 도장 교환소에서 시즌 한정 칭호·액자·꾸미기로 바꾸고, 모은 수가 닿으면 시즌 끝 큰 선물을 받는다.
// 2주부터 보상 길 1·3단은 시즌 스티커(아이콘 스티커 · 누르면 영어 이름)를 주고, 시즌 스티커 앨범에 모인다(앨범을 다 채우면 그 단은 금화로 돌아간다).
// 시즌 영어 미션(이번 주 시즌 낱말 3개 · 주마다 바뀜)의 듣고 그림 고르기와 챈트 뒤 「방금 노래한 낱말 고르기」는 금화에 넣지 않고,
// 낱말마다 처음 고른 답만 다시 떠올리기 입구(usePlayRecall)로 서버 낱말 기록에 남긴다. 기억 상태는 실제 기록(learnedWords 우선, 없으면 knownWords)이 있을 때만 보인다.
// 시즌 공연 무대(상위 등급 셋)는 시즌 시작 스냅샷 대비 새로 기억한 낱말 수로만 열리고(놀이 횟수·들른 날로는 열리지 않는다) 시즌 도장을 준다.
// 축제 주간(시즌 마지막 주)에는 시즌 회고로 붙인 스티커 · 모은 도장 · 공연 등급 · 새로 기억한 낱말 수를 돌아본다.
// 단 문턱은 그 주 앞 4주 실제 평균에 맞춰 오른다(기본값 아래로 내려가지 않고 상한이 있다). 시즌 낱말을 기억하면 낱말마다 스티커 한 장,
// 축제 주간(시즌 마지막 주) 4단은 도장과 함께 시즌 낱말 챈트를 연다. 지난 시즌 기록은 요약 누계로 접는다(허브 동기화 상한).
// 「받기」를 누르면 보상 그림이 카드 머리의 보관함(지갑 · 옷장 · 도장 · 스티커 앨범)으로 날아가 닿는 순간 숫자가 오른다(움직임 줄이기는 페이드).
// 시각은 now 로 주입한다(없으면 처음 그릴 때 한 번 읽는다).
import {
  Anchor, Apple, Backpack, Bell, Bird, BookOpen, Candy, CandyCane, Carrot, Cat, Check, Cherry, CloudRain, CloudSnow, Coffee, Cookie, Drama, Drum, Egg, Feather, Fish, Flower, Flower2,
  Ghost, Gift, Glasses, Grape, Headphones, House, IceCreamCone, Leaf, Lock, Moon, MoonStar, MountainSnow, Music2, Nut, Pencil, Popsicle, Rabbit, Rainbow, RotateCcw, Sailboat, Scroll, Shell, Shirt, Shrimp,
  Snowflake, Sparkles, Sprout, Squirrel, Stamp, Star, Sticker, Store, Sun, Sunrise, Tent, TreeDeciduous, TreePalm, TreePine, Trophy, Turtle, Umbrella, Volume2, Waves, Wheat, Wind,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { chantLyric } from '@/lib/play-content/chant-lines'
import { DECORATION_EN, DECORATIONS, decorationStates, type DecorationId, type DecorPlace } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import {
  activeEvents, cleanSeasonStarts, cleanShopLog, cleanStageLog, cleanStickerLog, cleanWeekLog, foldEventStore, foldShopLog, foldStageLog, foldStickerLog, nextSeasonStarts, nextTierGap, nextWeekLog,
  practiceChoices, SEASON_STICKERS, seasonView, SHOP_TITLE,
  seasonWordRecord, seasonWordsForWeek, STAMP_VALUE, stampShop, stampValue, stickerTotal, tierPhases,
  type SeasonChant, type SeasonEvent, type SeasonEventId, type SeasonStage, type SeasonStarts, type SeasonSticker, type SeasonWeekView, type StageTierState, type SeasonWordHarvest, type ShopOffer, type StampShop, type StickerAlbum, type StickerIcon, type TrackReward,
  type TrackTierState, type WeekLog,
} from '@/lib/play-content/seasons'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { PLAY_WORDS } from '@/lib/play-content/words'
import type { KidsWord } from './contracts'
import { KidsFigure } from './KidsFigure'
import { CoinMark, DecorArt, useGranted, useTrackClaims, useWallet } from './PlayCompanions'
import { HUB_WALLET_SELECTOR, useHubWallet } from './HubWalletContext'
import { ChantSingAlong } from './PlayChantLibrary'
import { usePlayRecall } from './PlayRecall'
import { useKidsAudio } from './useKidsAudio'
import './play-season-track.css'

const DECOR_BY_ID = Object.fromEntries(DECORATIONS.map(item => [item.id, item])) as Record<DecorationId, (typeof DECORATIONS)[number]>
/** 아이 화면은 영어만 — 꾸미기 · 이벤트 · 도장 · 칭호 · 공연 등급의 영어 이름(놀이 자료의 name 은 보호자 화면용 한국어) */
const decorName = (id: DecorationId) => DECORATION_EN[id] ?? 'Decor'
/** 받은 꾸미기를 어디서 쓰는지 */
const USE_WHERE: Record<DecorPlace, string> = { wear: 'Try it on your buddy', home: 'Put it in the buddy house', garden: 'Put it in my garden' }
const EVENT_EN: Record<SeasonEventId, string> = {
  spring: 'Spring Flower Trip', summer: 'Summer Beach Trip', autumn: 'Autumn Leaf Trip', winter: 'Winter Snow Trip',
  chuseok: 'Full Moon Festival', seollal: 'New Year Kite Day', holiday: 'Winter Star Festival', pumpkin: 'Pumpkin Lantern Festival',
}
const STAMP_EN: Record<SeasonEventId, string> = {
  spring: 'Blossom', summer: 'Shell', autumn: 'Maple', winter: 'Snowflake', chuseok: 'Full Moon', seollal: 'Kite', holiday: 'Starlight', pumpkin: 'Pumpkin',
}
const TITLE_EN: Record<SeasonEventId, { title: string; grand: string; frame: string }> = {
  winter: { title: 'Snow Explorer', grand: 'Snow Legend', frame: 'Ice Frame' },
  holiday: { title: 'Star Keeper', grand: 'Galaxy Star Keeper', frame: 'Twinkle Frame' },
  spring: { title: 'Flower Explorer', grand: 'Spring Flower Captain', frame: 'Blossom Frame' },
  summer: { title: 'Wave Explorer', grand: 'Ocean Legend', frame: 'Shell Wave Frame' },
  autumn: { title: 'Leaf Walker', grand: 'Golden Field Captain', frame: 'Maple Frame' },
  chuseok: { title: 'Moon Friend', grand: 'Full Moon Captain', frame: 'Moon Cloud Frame' },
  seollal: { title: 'Kite Flyer', grand: 'New Year Sky Captain', frame: 'Rainbow Frame' },
  pumpkin: { title: 'Pumpkin Friend', grand: 'Pumpkin Festival Captain', frame: 'Starry Night Frame' },
}
const STAGE_EN = ['First Stage', 'Clap Stage', 'Star Stage'] as const
const STAGE_LABEL = (grade: number) => STAGE_EN[grade - 1] ?? ''
/** 보상 이름(영어) */
function rewardLabel(event: SeasonEvent, reward: TrackReward): string {
  if (reward.kind === 'coins') return `${reward.amount} coins`
  if (reward.kind === 'stamp') return `${STAMP_EN[event.id]} ${reward.big ? 'big stamp' : 'stamp'}${reward.chant ? ' + chant' : ''}`
  if (reward.kind === 'sticker') {
    const sticker = reward.index === null ? null : SEASON_STICKERS[event.id][reward.index]
    return sticker ? `${sticker.en} sticker` : 'Season sticker'
  }
  return decorName(reward.id)
}
/** 교환소 칸 이름(영어) */
function offerName(event: SeasonEvent, offer: ShopOffer): string {
  if (offer.slot === 'title') return TITLE_EN[event.id].title
  if (offer.slot === 'frame') return TITLE_EN[event.id].frame
  if (offer.slot === 'grand') return TITLE_EN[event.id].grand
  return offer.decor ? decorName(offer.decor) : 'Decor gift'
}
const MISSION_EN = (mission: { id: string; goal: number }) => mission.id === 'speak' ? `Speak ${mission.goal} times` : mission.id === 'read' ? `Read ${mission.goal} times` : `Play on ${mission.goal} days`

/**
 * 이 기기에 남기는 시즌 기록(everyen-play-event-weeks:<아이>): 주별 실제 기록(지난 주 미수령 단을 시즌 안에서 지키는 데만 쓴다)과
 * 시즌 시작 스냅샷(`start:<이벤트>:<해>` — 그 시즌에 새로 기억한 낱말을 세는 기준 · 한 번 정하면 바꾸지 않는다).
 * 스냅샷은 그때 이미 기억하던 낱말 목록이라, 두 패드가 따로 만들어도 허브 동기화가 합집합으로 합쳐 같은 수·등급을 본다.
 */
function useSeasonLog(childId: string | undefined, growth: PlayGrowth, now: Date): { log: WeekLog; starts: SeasonStarts } {
  const [raw, setRaw] = useState('{}')
  useEffect(() => {
    if (!childId) return
    const key = `everyen-play-event-weeks:${childId}`
    let parsed: unknown = {}
    try { parsed = JSON.parse(localStorage.getItem(key) ?? '{}') } catch { /* 깨진 값 */ }
    const saved = cleanWeekLog(parsed)
    const savedStarts = cleanSeasonStarts(parsed)
    const next = nextWeekLog(saved, growth, now)
    const nextStarts = nextSeasonStarts(savedStarts, growth, next, now)
    const text = JSON.stringify({ ...next, ...nextStarts })
    if (next !== saved || nextStarts !== savedStarts) { try { localStorage.setItem(key, text) } catch { /* 저장소 없음 */ } }
    setRaw(text)
  }, [childId, growth, now])
  return useMemo(() => {
    let parsed: unknown = {}
    try { parsed = JSON.parse(raw) } catch { /* 깨진 값 */ }
    return { log: cleanWeekLog(parsed), starts: cleanSeasonStarts(parsed) }
  }, [raw])
}

/**
 * 늘기만 하는 기록 목록(everyen-play-<이름>:<아이>) — 넣은 것은 지워지지 않는다. 허브 서버 동기화가 같은 키를 맞춘다.
 * 도장 교환 기록(stamp-shop) · 시즌 스티커 기록(season-stickers) · 공연 등급 기록(season-stage)이 쓴다.
 */
const listListeners = new Set<() => void>()
const listCache = new Map<string, { raw: string | null; list: string[] }>()
const NO_LIST: string[] = []
function readList(name: string, clean: (saved: unknown) => string[], childId: string | undefined): string[] {
  if (!childId) return NO_LIST
  const key = `everyen-play-${name}:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = listCache.get(key)
  if (hit && hit.raw === raw) return hit.list
  let list: string[] = []
  try { list = clean(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  listCache.set(key, { raw, list })
  return list
}
function useGrowOnlyList(name: string, clean: (saved: unknown) => string[], childId: string | undefined): [string[], (key: string) => void] {
  const list = useSyncExternalStore(listener => {
    listListeners.add(listener)
    window.addEventListener('storage', listener)
    return () => { listListeners.delete(listener); window.removeEventListener('storage', listener) }
  }, () => readList(name, clean, childId), () => NO_LIST)
  const add = (key: string) => {
    if (!childId) return
    const now = readList(name, clean, childId)
    const next = clean([...now, key])
    if (next.length === now.length) return
    try { localStorage.setItem(`everyen-play-${name}:${childId}`, JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of listListeners) listener()
  }
  return [list, add]
}

/** 지난 시즌 기록(보상 길 · 스티커 · 교환)을 시즌마다 요약 한 줄로 접는다 — 허브 동기화 상한 안에 머물고, 금화·도장·스티커 누계는 그대로 */
const FOLDS: readonly (readonly [string, (saved: unknown, now: Date) => unknown])[] = [['events', foldEventStore], ['season-stickers', foldStickerLog], ['stamp-shop', foldShopLog], ['season-stage', foldStageLog]]
function useFoldPastSeasons(childId: string | undefined, now: Date) {
  useEffect(() => {
    if (!childId) return
    let changed = false
    for (const [name, fold] of FOLDS) {
      const key = `everyen-play-${name}:${childId}`
      try {
        const raw = localStorage.getItem(key)
        if (!raw) continue
        const saved: unknown = JSON.parse(raw)
        const next = fold(saved, now)
        if (next !== saved) { localStorage.setItem(key, JSON.stringify(next)); changed = true }
      } catch { /* 깨진 값 · 저장소 없음 */ }
    }
    if (changed) for (const listener of listListeners) listener()
  }, [childId, now])
}

/** 계절 무늬(입자와 같은 모양의 아이콘) — 칭호 띠 · 액자 · 스티커 앨범에 쓴다 */
const MOTIF: Record<SeasonEventId, LucideIcon> = {
  winter: Snowflake, spring: Flower2, summer: Shell, autumn: Leaf, chuseok: Moon, seollal: Sunrise, holiday: Star, pumpkin: Candy,
}
const STICKER_ICON: Record<StickerIcon, LucideIcon> = {
  snowflake: Snowflake, 'cloud-snow': CloudSnow, 'tree-pine': TreePine, 'mountain-snow': MountainSnow, star: Star, 'moon-star': MoonStar, bell: Bell, cookie: Cookie, coffee: Coffee,
  house: House, wind: Wind, sparkles: Sparkles, flower: Flower, 'flower-2': Flower2, sprout: Sprout, leaf: Leaf, bird: Bird, rabbit: Rabbit, 'cloud-rain': CloudRain, umbrella: Umbrella,
  rainbow: Rainbow, sun: Sun, cherry: Cherry, egg: Egg, waves: Waves, shell: Shell, fish: Fish, sailboat: Sailboat, 'ice-cream-cone': IceCreamCone, 'tree-palm': TreePalm, turtle: Turtle,
  anchor: Anchor, glasses: Glasses, tent: Tent, shrimp: Shrimp, popsicle: Popsicle, apple: Apple, squirrel: Squirrel, nut: Nut, wheat: Wheat, grape: Grape, feather: Feather,
  carrot: Carrot, 'tree-deciduous': TreeDeciduous, 'book-open': BookOpen, pencil: Pencil, backpack: Backpack, moon: Moon, sunrise: Sunrise, drum: Drum, scroll: Scroll, gift: Gift,
  'candy-cane': CandyCane, cat: Cat, ghost: Ghost, candy: Candy,
}

/** 계절 무늬 점(입자와 같은 모양) — 자리는 정해진 값 */
function MotifDots({ count = 4 }: { count?: number }) {
  return <>{Array.from({ length: count }, (_, index) => <i key={index} className="play-st-dot" aria-hidden="true" />)}</>
}

/** 시즌 스티커: 아이콘을 흰 테두리 스티커로(새 원화 없음). 번호마다 색조·기울기가 정해져 있다 */
function StickerArt({ sticker, index, size = 30 }: { sticker: SeasonSticker | null; index: number; size?: number }) {
  const Icon = sticker ? STICKER_ICON[sticker.icon] : Sticker
  return <span className="play-st-sticker" data-tone={index % 4} data-blank={sticker ? undefined : true} aria-hidden="true">
    <Icon size={size} strokeWidth={2.2} />
  </span>
}

/**
 * 계절 입자(눈·꽃잎·단풍·물방울·별빛) — 자리·속도는 정해진 값(무작위 없음). 움직임 줄이기에서는 멈추고 은은한 페이드만.
 * 가로 자리는 4~91% — 옆으로 흩날려도 카드 가장자리 밖으로 그려지지 않게(CSS 에서도 카드·하늘 층이 잘라 낸다).
 */
const PARTICLES = Array.from({ length: 16 }, (_, index) => ({
  x: 4 + ((index * 37 + 11) % 88),
  y: (index * 53 + 17) % 230,
  delay: -((index * 1.7) % 14),
  duration: 11 + ((index * 7) % 8),
  size: 7 + ((index * 5) % 7),
  drift: (index % 2 ? 1 : -1) * (14 + ((index * 11) % 30)),
  spin: ((index % 3) - 1) * 220,
}))
function SeasonSky({ count = PARTICLES.length }: { count?: number }) {
  return <div className="play-st-sky" aria-hidden="true">
    {PARTICLES.slice(0, count).map((particle, index) => <i key={index} style={{
      '--x': `${particle.x}%`, '--y': `${particle.y}px`, '--delay': `${particle.delay}s`, '--dur': `${particle.duration}s`,
      '--size': `${particle.size}px`, '--drift': `${particle.drift}px`, '--spin': `${particle.spin}deg`,
    } as CSSProperties} />)}
  </div>
}

function RewardArt({ event, reward }: { event: SeasonEvent; reward: TrackReward }) {
  if (reward.kind === 'coins') return <CoinMark size={30} />
  if (reward.kind === 'decor') return <DecorArt id={reward.id} />
  if (reward.kind === 'sticker') return <StickerArt sticker={reward.index === null ? null : SEASON_STICKERS[event.id][reward.index] ?? null} index={reward.index ?? 0} />
  return <span className="play-st-stamp" data-event={event.id} data-big={reward.big || undefined}>
    <Stamp size={reward.big ? 26 : 20} aria-hidden="true" />
    {reward.big && <em>×{STAMP_VALUE.big}</em>}
    {reward.chant && <em className="play-st-stamp-chant"><Music2 size={12} aria-hidden="true" /></em>}
  </span>
}

/**
 * 받는 순간 손맛: 「받기」를 누르면 보상 그림이 그 칸에서 튀어나와 이벤트 카드 머리의 보관함(지갑 · 옷장 · 도장 수 · 스티커 앨범)으로 날아가고,
 * 닿는 순간 보관함 숫자가 오른다(날아가는 동안은 받기 전 숫자를 보인다). 움직임 줄이기에서는 이동 없이 보관함 자리에서 페이드만.
 * 기록은 누른 순간 이미 저장된다 — 연출은 보이는 숫자만 잠깐 늦춘다(금화·도장을 줄이거나 바꾸지 않는다).
 * 성장 허브 안(useHubWallet)에서는 카드에 지갑 칸이 없다 — 금화는 허브 머리 지갑(HUB_WALLET_SELECTOR)으로 날아가고(dest 'hub' · 화면 좌표),
 * 그 지갑을 찾지 못하면 받은 칸 자리에서 페이드만 한다. 「+N」은 허브 지갑 옆(못 찾으면 비행이 끝난 자리)에 잠깐 뜬다.
 */
type VaultId = 'wallet' | 'wardrobe' | 'stamp' | 'album'
type FlightDest = 'card' | 'hub'
interface Point { x: number; y: number }
interface RewardFlightState { id: number; eventId: SeasonEventId; key: string; reward: TrackReward; to: VaultId; delta: number; motion: 'fly' | 'fade'; dest: FlightDest }
interface VaultBump { id: number; eventId: SeasonEventId; to: VaultId; delta: number; dest: FlightDest; at: Point | null }
/** 날아가는 시간(ms) — CSS 의 play-st-fly 와 같다. 애니메이션 끝 신호가 오지 않아도 이 시간 + 여유 뒤에 닿는다 */
const FLY_MS = 720
const LAND_FALLBACK_MS = FLY_MS + 380
/** 닿은 보관함이 튀고 「+N」이 떠 있는 시간(ms) — CSS play-st-plus 와 같다 */
const BUMP_MS = 1100

function vaultOf(reward: TrackReward): VaultId {
  if (reward.kind === 'coins') return 'wallet'
  if (reward.kind === 'decor') return 'wardrobe'
  if (reward.kind === 'sticker') return 'album'
  return 'stamp'
}

function prefersReducedMotion(): boolean {
  try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/** 보관함 칸의 보이는 숫자: 그 보관함으로 날아가는 중이면 받기 전 숫자 */
function shownCount(count: number, vault: VaultId, eventId: SeasonEventId, flight: RewardFlightState | null): number {
  return flight && flight.eventId === eventId && flight.to === vault ? Math.max(0, count - flight.delta) : count
}

/** 보관함 칸 속성: 날아오는 중(data-incoming) · 막 닿음(data-bump — 숫자가 톡 오른다) */
function vaultAttrs(vault: VaultId, eventId: SeasonEventId, flight: RewardFlightState | null, bump: VaultBump | null) {
  return {
    'data-vault': vault,
    'data-incoming': (flight && flight.eventId === eventId && flight.to === vault) || undefined,
    'data-bump': (bump && bump.eventId === eventId && bump.to === vault) || undefined,
  }
}

/** 닿은 보관함 옆에 잠깐 떠오르는 「+N」(같은 수는 role=status 안내 문구에 이미 있어 읽지 않는다) */
function VaultPlus({ vault, eventId, bump }: { vault: VaultId; eventId: SeasonEventId; bump: VaultBump | null }) {
  if (!bump || bump.eventId !== eventId || bump.to !== vault || bump.delta <= 0) return null
  return <em key={bump.id} className="play-st-plus" aria-hidden="true">+{bump.delta}</em>
}

/** 허브 쪽 금화의 「+N」: 허브 머리 지갑 오른쪽 위(못 찾으면 비행이 끝난 자리)에 화면 좌표로 잠깐 띄운다 — 스스로 스크롤하는 패널 밖이라 문서 맨 위 층에 그린다 */
function HubPlus({ bump }: { bump: VaultBump }) {
  const [at, setAt] = useState<Point | null>(null)
  useLayoutEffect(() => {
    const hub = document.querySelector(HUB_WALLET_SELECTOR)?.getBoundingClientRect()
    setAt(hub ? { x: hub.right, y: hub.top } : bump.at)
  }, [bump])
  if (!at || bump.delta <= 0) return null
  return createPortal(<em className="play-st-plus" data-dest="hub" aria-hidden="true"
    style={{ '--plus-x': `${Math.round(at.x)}px`, '--plus-y': `${Math.round(at.y)}px` } as CSSProperties}>+{bump.delta}</em>, document.body)
}

/**
 * 날아가는 보상 그림: 카드 안에서 받은 칸의 그림 자리(data-reward-key)에서 보관함 칸(data-vault)까지.
 * 자리는 그리기 직전(useLayoutEffect)에 재서 CSS 변수로 넘긴다 — 시각·무작위 없음.
 */
function RewardFlight({ flight, event, onLand, onAim }: { flight: RewardFlightState; event: SeasonEvent; onLand: (id: number) => void; onAim: (id: number, at: Point) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  // 허브로 날 때 그림은 문서 맨 위 층에 있으므로, 카드는 카드 안에 남긴 표식(anchor)으로 찾는다
  const anchor = useRef<HTMLSpanElement>(null)
  const hub = flight.dest === 'hub'
  useLayoutEffect(() => {
    const self = ref.current
    const card = (hub ? anchor.current : self)?.closest('.play-st-event')
    if (!self || !card) return
    // 카드 안 비행은 카드 기준 좌표, 허브 비행은 화면(fixed) 좌표
    const box = hub ? { left: 0, top: 0 } : card.getBoundingClientRect()
    const source = [...card.querySelectorAll('[data-reward-key]')].find(node => node.getAttribute('data-reward-key') === flight.key)
    const from = (source?.querySelector('.play-st-node') ?? source)?.getBoundingClientRect() ?? null
    const target = (hub ? document.querySelector(HUB_WALLET_SELECTOR) : card.querySelector(`[data-vault="${flight.to}"]`))?.getBoundingClientRect() ?? null
    const center = (rect: DOMRect | null) => (rect ? { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 } : null)
    // 도착 칸이 없으면(허브 안인데 허브 지갑을 못 찾음) 받은 칸 자리에서 페이드
    const end = center(target) ?? center(from)
    const start = flight.motion === 'fade' ? end : center(from) ?? end
    if (!start) return
    if (end) onAim(flight.id, { x: end.x + box.left, y: end.y + box.top })
    self.style.setProperty('--fly-x', `${Math.round(start.x)}px`)
    self.style.setProperty('--fly-y', `${Math.round(start.y)}px`)
    self.style.setProperty('--fly-dx', `${end ? Math.round(end.x - start.x) : 0}px`)
    self.style.setProperty('--fly-dy', `${end ? Math.round(end.y - start.y) : 0}px`)
  }, [flight, hub, onAim])
  useEffect(() => {
    const timer = setTimeout(() => onLand(flight.id), LAND_FALLBACK_MS)
    return () => clearTimeout(timer)
  }, [flight.id, onLand])
  const art = <span ref={ref} className="play-st-fly" data-to={flight.to} data-motion={flight.motion} data-dest={flight.dest} aria-hidden="true"
    onAnimationEnd={eventArg => { if (eventArg.target === eventArg.currentTarget) onLand(flight.id) }}>
    <RewardArt event={event} reward={flight.reward} />
  </span>
  if (!hub) return art
  return <>
    <span ref={anchor} className="play-st-fly-anchor" hidden />
    {createPortal(art, document.body)}
  </>
}

/** 계절·명절 이벤트: 주간 보상 길 + 도장 교환소 + 시즌 영어 미션 */
export function SeasonQuest({ growth, childId, now }: { growth: PlayGrowth; childId?: string; now?: Date }) {
  const [owned, grantEvent] = useGranted(childId, 'events')
  const [gifts] = useGranted(childId, 'gifts')
  const [bought] = useGranted(childId, 'bought')
  const [track, claimTier] = useTrackClaims(childId)
  const [shopLog, addShop] = useGrowOnlyList('stamp-shop', cleanShopLog, childId)
  const [stickerLog, addSticker] = useGrowOnlyList('season-stickers', cleanStickerLog, childId)
  const [stageLog, addStage] = useGrowOnlyList('season-stage', cleanStageLog, childId)
  const [today] = useState(() => now ?? new Date())
  const { log, starts } = useSeasonLog(childId, growth, today)
  useFoldPastSeasons(childId, today)
  const [picked, setPicked] = useState<Partial<Record<string, number>>>({})
  const [justGot, setJustGot] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const unlocked = useMemo(() => decorationStates(growth, [...gifts, ...owned, ...bought]).filter(state => state.unlocked).map(state => state.decoration.id), [growth, gifts, owned, bought])
  const wallet = useWallet(growth, childId)
  // 성장 허브 안이면 허브 머리 지갑이 금화를 보인다 — 카드 보관함에는 지갑 칸을 두지 않는다
  const hubWallet = useHubWallet()
  const [flight, setFlight] = useState<RewardFlightState | null>(null)
  /** 비행 도착 자리(화면 좌표) — 허브 지갑을 못 찾았을 때 「+N」을 띄울 자리 */
  const aimRef = useRef<{ id: number; at: Point } | null>(null)
  const aim = useCallback((id: number, at: Point) => { aimRef.current = { id, at } }, [])
  const [bump, setBump] = useState<VaultBump | null>(null)
  const flightRef = useRef<RewardFlightState | null>(null)
  const flightSeq = useRef(0)
  /** 날던 보상이 보관함에 닿았다 — 숫자를 올리고 보관함을 톡 튀긴다(같은 비행은 한 번만) */
  const land = useCallback((id: number) => {
    const current = flightRef.current
    if (!current || current.id !== id) return
    flightRef.current = null
    setFlight(null)
    const at = aimRef.current && aimRef.current.id === current.id ? aimRef.current.at : null
    setBump({ id: current.id, eventId: current.eventId, to: current.to, delta: current.delta, dest: current.dest, at })
  }, [])
  // 보관함의 톡 튀기·「+N」은 잠깐만(다음에 같은 칸으로 와도 다시 튄다)
  useEffect(() => {
    if (!bump) return
    const timer = setTimeout(() => setBump(current => (current && current.id === bump.id ? null : current)), BUMP_MS)
    return () => clearTimeout(timer)
  }, [bump])
  const events = activeEvents(growth, owned, today)
  if (!childId || events.length === 0) return null
  /** 받은 보상을 보관함으로 날린다 — 앞서 날던 것은 바로 닿게 한다 */
  const launch = (event: SeasonEvent, key: string, reward: TrackReward) => {
    const to = vaultOf(reward)
    const delta = reward.kind === 'coins' ? reward.amount : reward.kind === 'decor' ? (owned.includes(reward.id) ? 0 : 1) : reward.kind === 'sticker' ? 1 : stampValue(reward)
    if (flightRef.current) land(flightRef.current.id)
    flightSeq.current += 1
    // 허브 안의 금화: 허브 지갑으로 날린다 — 그 지갑을 못 찾으면 카드 안 받은 칸 자리에서 페이드
    const toHub = to === 'wallet' && hubWallet
    const hubNode = toHub ? document.querySelector(HUB_WALLET_SELECTOR) : null
    const motion = prefersReducedMotion() || (toHub && !hubNode) ? 'fade' : 'fly'
    const next: RewardFlightState = { id: flightSeq.current, eventId: event.id, key, reward, to, delta, motion, dest: hubNode ? 'hub' : 'card' }
    flightRef.current = next
    setFlight(next)
  }
  const take = (event: SeasonEvent, key: string, reward: TrackReward) => {
    const sticker = reward.kind === 'sticker' && reward.index !== null ? SEASON_STICKERS[event.id][reward.index] : null
    // 스티커는 스티커 기록에만 남긴다(금화 기록 track 키를 만들지 않는다 — 그 단 금화는 없다)
    if (sticker) addSticker(key)
    else claimTier(key, reward.kind === 'decor' ? reward.id : null)
    setJustGot(key)
    setNote(sticker ? `New sticker: ${sticker.en}!`
      : reward.kind === 'stamp' && reward.chant ? 'Festival gift! The season chant is open' : 'You got it!')
    if (sticker) speakEnglish(sticker.en)
    sfx(reward.kind === 'stamp' || sticker ? 'stamp' : 'gift')
    launch(event, key, reward)
  }
  /** 공연 등급: 새로 기억한 낱말로 닿은 등급의 도장을 공연 기록에 남긴다(금화 없음 · 받은 것은 사라지지 않는다) */
  const takeStage = (event: SeasonEvent, tier: StageTierState) => {
    addStage(tier.key)
    setJustGot(tier.key)
    launch(event, tier.key, tier.reward)
    setNote(`${STAGE_LABEL(tier.grade)}! You got a ${STAMP_EN[event.id]} ${tier.reward.kind === 'stamp' && tier.reward.big ? 'big stamp' : 'stamp'}`)
    sfx('stamp')
  }
  const exchange = (event: SeasonEvent, offer: ShopOffer) => {
    // 꾸미기는 기존 이벤트 보관함으로 열어 동료 꾸미기·집·정원에서 그대로 쓴다
    if (offer.decor) grantEvent(offer.decor)
    addShop(offer.key)
    setJustGot(null)
    const item = offer.decor ? DECOR_BY_ID[offer.decor] : null
    setNote(offer.slot === 'grand'
      ? `Big gift! You are a ${TITLE_EN[event.id].grand}${item ? ` · ${decorName(item.id)} — ${USE_WHERE[item.place]}` : ''}`
      : item ? `You got ${decorName(item.id)}! ${USE_WHERE[item.place]}`
        : offer.slot === 'frame' ? `New frame: ${TITLE_EN[event.id].frame}` : `New title: ${TITLE_EN[event.id].title}`)
    sfx('gift')
  }
  return <section className="play-season play-st" aria-labelledby="play-season-title">
    <h3 id="play-season-title" className="break-keep" lang="en">Event</h3>
    <ul className="play-st-events">
      {events.map(({ event }) => {
        const view = seasonView(event, growth, track, owned, log, today, stickerLog, { starts, stageLog })
        if (!view) return null
        const { calendar, weeks, stamps, album, words, chant, stage } = view
        const Motif = MOTIF[event.id]
        const shop = stampShop(event, calendar.year, stamps, shopLog, unlocked, decorName)
        const selected = weeks.find(week => week.week === (picked[event.id] ?? calendar.week)) ?? weeks[calendar.week - 1]
        const pastWaiting = weeks.filter(week => !week.current && week.open && week.waiting > 0)
        const pick = (week: number) => setPicked(current => ({ ...current, [event.id]: week }))
        return <li key={event.id} className="play-st-event" data-event={event.id} data-frame={shop.frame || undefined}>
          <SeasonSky count={10} />
          {shop.frame && <span className="play-st-frame-corners" aria-hidden="true">{[0, 1, 2, 3].map(corner => <span key={corner}><Motif size={16} strokeWidth={2.4} /></span>)}</span>}
          <div className="play-st-head">
            <SeasonSky count={12} />
            <span className="play-st-head-art" aria-hidden="true"><DecorArt id={event.item} /></span>
            <div className="play-st-head-text">
              <b lang="en">{EVENT_EN[event.id]}</b>
              {shop.title && <span className="play-st-title-ribbon" lang="en"><MotifDots count={2} /><Motif size={16} strokeWidth={2.4} aria-hidden="true" /> {shop.title === SHOP_TITLE[event.id].grand ? TITLE_EN[event.id].grand : TITLE_EN[event.id].title}</span>}
              <small lang="en">Week {calendar.week} · New gifts every week</small>
              <span className="play-st-badges" lang="en">
                {!hubWallet && <span className="play-st-badge break-keep" data-tone="coin" {...vaultAttrs('wallet', event.id, flight, bump)}><CoinMark size={14} /> Coins {shownCount(wallet, 'wallet', event.id, flight)}<VaultPlus vault="wallet" eventId={event.id} bump={bump} /></span>}
                <span className="play-st-badge break-keep" data-tone="wardrobe" {...vaultAttrs('wardrobe', event.id, flight, bump)}><Shirt size={14} aria-hidden="true" /> Closet {shownCount(owned.length, 'wardrobe', event.id, flight)}<VaultPlus vault="wardrobe" eventId={event.id} bump={bump} /></span>
                <span className="play-st-badge break-keep" data-tone="stamp" {...vaultAttrs('stamp', event.id, flight, bump)}><Stamp size={14} aria-hidden="true" /> {STAMP_EN[event.id]} stamps {shownCount(stamps, 'stamp', event.id, flight)}<VaultPlus vault="stamp" eventId={event.id} bump={bump} /></span>
                {album.size > 0 && <span className="play-st-badge break-keep" data-tone="stamp" {...vaultAttrs('album', event.id, flight, bump)}><Sticker size={14} aria-hidden="true" /> Stickers {shownCount(album.collected.length, 'album', event.id, flight)}<VaultPlus vault="album" eventId={event.id} bump={bump} /></span>}
                {stage.grade > 0 && <span className="play-st-badge break-keep" data-tone="stage"><Drama size={14} aria-hidden="true" /> {STAGE_LABEL(stage.grade)}</span>}
              </span>
            </div>
          </div>
          {pastWaiting.length > 0 && selected.week !== pastWaiting[0].week && <button type="button" className="play-st-waiting" lang="en" onClick={() => pick(pastWaiting[0].week)}>
            Gifts are waiting! See week {pastWaiting[0].week}
          </button>}
          <div className="play-st-weeks" role="group" lang="en" aria-label={`${EVENT_EN[event.id]}: pick a week`}>
            {weeks.map(week => <button key={week.week} type="button" aria-pressed={week.week === selected.week} data-current={week.current || undefined} data-waiting={week.waiting > 0 || undefined} onClick={() => pick(week.week)}
              aria-label={`${week.current ? 'This week' : `Week ${week.week}`}${!week.open ? ', coming soon' : week.waiting > 0 ? `, ${week.waiting} waiting` : ''}`}>
              <b>{week.current ? 'This week' : `Week ${week.week}`}</b>
              <small aria-hidden="true">{weekChipNote(week)}</small>
            </button>)}
          </div>
          <div className="play-st-body">
            <WeekPanel event={event} week={selected} justGot={justGot} onTake={(key, reward) => take(event, key, reward)} />
            <StampShopPanel event={event} shop={shop} onExchange={offer => exchange(event, offer)} />
          </div>
          <SeasonStagePanel event={event} stage={stage} justGot={justGot} onTake={tier => takeStage(event, tier)} />
          {words && <SeasonWordHarvestPanel event={event} harvest={words} justGot={justGot} onTake={(key, index) => take(event, key, { kind: 'sticker', index })} />}
          {album.size > 0 && <StickerAlbumPanel event={event} album={album} justGot={justGot} total={stickerTotal(stickerLog)} />}
          {calendar.week === calendar.weeks && <SeasonRecap event={event} album={album} stamps={stamps} stage={stage} />}
          <SeasonChantCard key={`chant:${event.id}`} event={event} chant={chant} week={calendar.week} />
          <SeasonWords key={`${event.id}:${calendar.week}`} event={event} week={calendar.week} learnedWords={growth.learnedWords} knownWords={growth.knownWords} />
          {flight && flight.eventId === event.id && <RewardFlight key={flight.id} flight={flight} event={event} onLand={land} onAim={aim} />}
          {bump && bump.eventId === event.id && bump.to === 'wallet' && hubWallet && <HubPlus key={bump.id} bump={bump} />}
        </li>
      })}
    </ul>
    {note && <p className="play-st-note" role="status" lang="en">{note}</p>}
  </section>
}

/** 주 칩 아래 줄: 다음 주 · 받을 수 · 다 받음 · 이번 주 진행 · 지난 주에 받은 수 */
function weekChipNote(week: SeasonWeekView): string {
  if (!week.open) return 'Soon'
  if (week.waiting > 0) return 'Gift!'
  const got = week.tiers.filter(tier => tier.claimed).length + (week.bonus.claimed ? 1 : 0)
  if (got === week.tiers.length + 1) return 'All done'
  if (week.current) return got > 0 ? `Got ${got}` : 'Now'
  return got > 0 ? `Got ${got}` : 'Past'
}

const unitWord = (unit: TrackTierState['unit'], at: number) => (unit === 'days' ? `Play on ${at} day${at === 1 ? '' : 's'}` : `Play ${at} time${at === 1 ? '' : 's'}`)

function WeekPanel({ event, week, justGot, onTake }: { event: SeasonEvent; week: SeasonWeekView; justGot: string | null; onTake: (key: string, reward: TrackReward) => void }) {
  const counts = { plays: week.plays ?? 0, days: week.days ?? 0 }
  const phases = tierPhases(week.tiers)
  const past = week.open && !week.current
  const reached = week.tiers.filter(tier => tier.reached).length
  const dayTiers = week.tiers.filter(tier => tier.unit === 'days')
  const dayGoal = dayTiers.length > 0 ? dayTiers[dayTiers.length - 1].at : 0
  // 다음 단까지 남은 수는 보이지 않는다(검수 07) — 논 날 · 놀이 수와 끝 단 도착만
  const gapText = nextTierGap(week.tiers, counts) ? '' : ' · You reached the top!'
  const title = week.current ? 'Gift road' : week.open ? `Week ${week.week} gift road` : `Week ${week.week} sneak peek`
  const status = !week.open ? 'Opens next Monday'
    : week.plays === null ? 'No plays saved on this device'
      : week.current ? `Played ${counts.plays} times on ${counts.days} days${gapText}` : `Played ${counts.plays} times on ${counts.days} days · Take your gifts now`
  return <div className="play-st-week" lang="en" data-open={week.open || undefined} data-finale={week.finale || undefined}>
    <p className="play-st-week-title"><b>{title}</b><span>{status}</span></p>
    {(week.personal || week.finale) && <p className="play-st-week-tags">
      {week.finale && <span className="play-st-tag" data-tone="finale"><Music2 size={14} aria-hidden="true" /> Festival week · Step 4 opens the chant</span>}
      {week.personal && <span className="play-st-tag">Made for how I play</span>}
    </p>}
    {week.open && <div className="play-st-meter">
      <div className="play-st-bar" role="progressbar" aria-valuemin={0} aria-valuemax={week.tiers.length} aria-valuenow={reached} aria-label={`${title}: step ${reached}`}>
        <i style={{ width: `${(reached / week.tiers.length) * 100}%` }} />
      </div>
      {dayGoal > 0 && <span className="play-st-days" role="img" aria-label={`Play days: ${Math.min(counts.days, dayGoal)}`}>
        <span aria-hidden="true">Days</span>
        {Array.from({ length: dayGoal }, (_, index) => <i key={index} aria-hidden="true" data-on={index < counts.days || undefined} />)}
      </span>}
    </div>}
    <ol className="play-st-tiers">
      {week.tiers.map((tier, index) => {
        const phase = week.open ? phases[index] : 'locked'
        const label = rewardLabel(event, tier.reward)
        const ready = week.open && tier.reached && !tier.claimed
        return <li key={tier.tier} data-phase={phase} data-kind={tier.reward.kind} data-unit={tier.unit} data-reward-key={tier.key}>
          <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={tier.reward} /></span>
          <span className="play-st-tier-text">
            <b className="play-st-name">{label}</b>
            <small className="play-st-at">{unitWord(tier.unit, tier.at)}</small>
          </span>
          {tier.claimed
            ? <span className="play-st-got" data-pop={justGot === tier.key || undefined}><Check size={16} aria-hidden="true" /> Got it</span>
            : ready
              ? <button type="button" className="play-st-take" onClick={() => onTake(tier.key, tier.reward)} aria-label={`Take step ${tier.tier}: ${label}`}>Take</button>
              : <span className="play-st-wait" data-next={phase === 'next' && week.current ? true : undefined}>
                {phase === 'next' && week.current ? <Lock size={14} aria-hidden="true" /> : past ? 'Past' : <><Lock size={14} aria-hidden="true" /><span className="play-st-sr">Locked</span></>}
              </span>}
        </li>
      })}
    </ol>
    <div className="play-st-bonus" data-ready={(week.open && week.bonus.reached && !week.bonus.claimed) || undefined} data-claimed={week.bonus.claimed || undefined} data-reward-key={week.bonus.key}>
      <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={week.bonus.reward} /></span>
      <span className="play-st-bonus-text">
        <b>Bonus · {rewardLabel(event, week.bonus.reward)}</b>
        <small>{!week.open ? 'Do all three missions' : week.bonus.reached ? 'All three missions done!' : week.current ? 'Do all three missions' : 'Missions are over'}</small>
      </span>
      {week.bonus.claimed
        ? <span className="play-st-got" data-pop={justGot === week.bonus.key || undefined}><Check size={16} aria-hidden="true" /> Got it</span>
        : week.open && week.bonus.reached
          ? <button type="button" className="play-st-take" onClick={() => onTake(week.bonus.key, week.bonus.reward)} aria-label={`Take bonus: ${rewardLabel(event, week.bonus.reward)}`}>Take</button>
          : <span className="play-st-wait"><Lock size={14} aria-hidden="true" /><span className="play-st-sr">Locked</span></span>}
    </div>
    {week.current && <ul className="play-st-missions" aria-label={`${EVENT_EN[event.id]} missions`}>
      {week.missions.map(mission => <li key={mission.id} data-done={mission.complete || undefined}>
        <span className="play-st-check" aria-hidden="true">{mission.complete && <Check size={16} />}</span>
        <span>{MISSION_EN(mission)}</span>
        {mission.complete && <small>Done</small>}
      </li>)}
    </ul>}
  </div>
}

const SLOT_NOTE: Record<'title' | 'frame', string> = { title: 'A title ribbon under the event name', frame: 'A season frame around this card' }

/** 교환소 그림: 칭호는 시즌 색 띠 + 계절 무늬, 액자는 시즌 색 테두리 + 네 귀퉁이 계절 무늬(실제로 붙는 모양과 같다) */
function OfferArt({ event, offer }: { event: SeasonEvent; offer: ShopOffer }) {
  const Motif = MOTIF[event.id]
  if (offer.decor) return <DecorArt id={offer.decor} />
  if (offer.slot === 'title') return <span className="play-st-ribbon-swatch"><MotifDots /><Motif size={22} strokeWidth={2.4} aria-hidden="true" /></span>
  if (offer.slot === 'frame') return <span className="play-st-frame-swatch"><MotifDots /><Motif size={18} strokeWidth={2.4} aria-hidden="true" /></span>
  return <span className="play-st-shop-icon" data-slot="grand"><Trophy size={30} aria-hidden="true" /></span>
}

/** 도장 교환소: 시즌 도장을 정해진 가격으로 바꾼다(두 번 눌러 확인 — 실수로 쓰지 않게). 시즌 끝 큰 선물은 모은 수로 받는다 */
function StampShopPanel({ event, shop, onExchange }: { event: SeasonEvent; shop: StampShop; onExchange: (offer: ShopOffer) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null)
  const stamp = STAMP_EN[event.id]
  const titleId = `play-st-shop-${event.id}`
  const { grand } = shop
  const grandItem = grand.decor ? DECOR_BY_ID[grand.decor] : null
  return <section className="play-st-shop" lang="en" aria-labelledby={titleId}>
    <p className="play-st-shop-head" id={titleId}>
      <Store size={20} aria-hidden="true" /><b>{stamp} stamp shop</b>
      <small>Stamps to spend <strong>{shop.balance}</strong> · A big stamp counts as {STAMP_VALUE.big}</small>
    </p>
    <ul className="play-st-shop-items">
      {shop.offers.map(offer => {
        const item = offer.decor ? DECOR_BY_ID[offer.decor] : null
        const soldOut = offer.slot === 'decor' && !offer.decor
        const note = item ? USE_WHERE[item.place] : soldOut ? 'You have them all!' : SLOT_NOTE[offer.slot as 'title' | 'frame']
        const name = offerName(event, offer)
        return <li key={offer.slot} data-slot={offer.slot} data-owned={offer.owned || undefined} data-ready={offer.ready || undefined}>
          <span className="play-st-shop-art" aria-hidden="true"><OfferArt event={event} offer={offer} /></span>
          <span className="play-st-shop-text">
            <b>{name}</b>
            <small>{note}</small>
            <span className="play-st-price"><Stamp size={14} aria-hidden="true" /> {offer.price}</span>
          </span>
          <span className="play-st-shop-act">
            {offer.owned
              ? <span className="play-st-got"><Check size={16} aria-hidden="true" /> Got it</span>
              : soldOut
                ? <span className="play-st-wait">All yours</span>
                : offer.ready
                  ? confirm === offer.key
                    ? <>
                      <button type="button" className="play-st-take" onClick={() => { setConfirm(null); onExchange(offer) }} aria-label={`Use ${offer.price} stamps for ${name}`}>Yes</button>
                      <button type="button" className="play-st-cancel" onClick={() => setConfirm(null)}>No</button>
                    </>
                    : <button type="button" className="play-st-swap" onClick={() => setConfirm(offer.key)} aria-label={`Trade ${offer.price} stamps for ${name}`}>Trade</button>
                  : <span className="play-st-wait"><Lock size={14} aria-hidden="true" /><span className="play-st-sr">Locked</span></span>}
          </span>
          {confirm === offer.key && !offer.owned && <small className="play-st-confirm" role="status">Use {offer.price} stamps? You keep it forever</small>}
        </li>
      })}
    </ul>
    <div className="play-st-grand" data-ready={grand.ready || undefined} data-owned={grand.owned || undefined}>
      <span className="play-st-shop-art" aria-hidden="true"><OfferArt event={event} offer={grand} /></span>
      <span className="play-st-shop-text">
        <b>Big season gift</b>
        <span className="play-st-grand-prize">{TITLE_EN[event.id].grand}{grandItem ? ` + ${decorName(grandItem.id)}` : ''}</span>
        <small>Collect {stamp} stamps · Trading does not lower it</small>
      </span>
      <span className="play-st-shop-act">
        {grand.owned
          ? <span className="play-st-got"><Check size={16} aria-hidden="true" /> Got it</span>
          : grand.ready
            ? <button type="button" className="play-st-take" onClick={() => onExchange(grand)} aria-label={`Take big gift: ${TITLE_EN[event.id].grand}`}>Take</button>
            : <span className="play-st-wait"><Lock size={14} aria-hidden="true" /><span className="play-st-sr">Locked</span></span>}
      </span>
    </div>
  </section>
}

/**
 * 시즌 스티커 앨범: 붙인 스티커는 누르면 영어 이름을 들려주고, 아직 없는 칸은 흐린 모양만 보인다(무엇이 올지 알 수 있다).
 * 스티커는 2주부터 보상 길 1·3단에서 정해진 순서로 받는다(뽑기 없음). 앨범을 다 채우면 그 단은 금화로 돌아간다.
 */
function StickerAlbumPanel({ event, album, justGot, total }: { event: SeasonEvent; album: StickerAlbum; justGot: string | null; total: number }) {
  const titleId = `play-st-album-${event.id}`
  const got = album.collected.filter(index => index < album.size).length
  const fresh = justGot?.startsWith(`sticker:${event.id}:`) ? Number(justGot.split(':').pop()) : null
  return <section className="play-st-album" lang="en" aria-labelledby={titleId}>
    <p className="play-st-album-head" id={titleId}>
      <Sticker size={20} aria-hidden="true" /><b>{STAMP_EN[event.id]} sticker album</b><strong>{got}</strong>
      <small>{album.complete ? 'Album full! Steps 1 and 3 now give coins' : 'Tap a sticker to hear it'}</small>
      <small className="play-st-album-total">All my season stickers: {total}</small>
    </p>
    <ul className="play-st-album-grid">
      {album.stickers.map((sticker, index) => <li key={index}>
        {album.collected.includes(index)
          ? <button type="button" className="play-st-album-card" data-pop={fresh === index || undefined} onClick={() => speakEnglish(sticker.en)} aria-label={`Play ${sticker.en} sticker`}>
            <StickerArt sticker={sticker} index={index} size={34} />
            <b>{sticker.en}</b>
          </button>
          : <span className="play-st-album-card" data-empty role="img" aria-label={`Spot ${index + 1}, empty`}>
            <StickerArt sticker={sticker} index={index} size={34} />
          </span>}
      </li>)}
    </ul>
  </section>
}

/**
 * 시즌 낱말 결산: 이번 시즌 낱말 풀 중 실제 낱말 기록(learnedWords 우선)에 있는 낱말 수와, 기억한 낱말마다 스티커 한 장.
 * 스티커는 앨범의 아직 없는 스티커를 정해진 순서로 준다(뽑기 없음). 앨범이 다 찼으면 기억한 것만 보인다. 기록이 없으면 이 칸은 없다.
 */
function SeasonWordHarvestPanel({ event, harvest, justGot, onTake }: { event: SeasonEvent; harvest: SeasonWordHarvest; justGot: string | null; onTake: (key: string, index: number) => void }) {
  const titleId = `play-st-harvest-${event.id}`
  return <section className="play-st-harvest" lang="en" aria-labelledby={titleId}>
    <p className="play-st-harvest-head" id={titleId}>
      <BookOpen size={20} aria-hidden="true" /><b>Season words I know</b><strong>{harvest.learned}</strong>
      <small>One sticker for each word I know</small>
    </p>
    <ul className="play-st-harvest-grid">
      {harvest.words.map(entry => {
        const word = PLAY_WORDS[entry.word] as KidsWord | undefined
        const sticker = entry.index === null ? null : SEASON_STICKERS[event.id][entry.index] ?? null
        return <li key={entry.word} data-learned={entry.learned || undefined} data-claimed={entry.claimed || undefined} data-reward-key={entry.key ?? undefined}>
          {word?.picture ? <KidsFigure word={word} size={48} /> : <span className="play-st-harvest-blank" aria-hidden="true" />}
          <b lang="en">{entry.word}</b>
          {entry.claimed && sticker
            ? <span className="play-st-got" data-pop={justGot === entry.key || undefined}><StickerArt sticker={sticker} index={entry.index ?? 0} size={18} /><span>{sticker.en}</span></span>
            : entry.learned && sticker && entry.key
              ? <button type="button" className="play-st-take play-st-harvest-take" onClick={() => onTake(entry.key!, entry.index!)} aria-label={`I know ${entry.word}! Take the ${sticker.en} sticker`}>Take sticker</button>
              : <small>{entry.learned ? <><Check size={14} aria-hidden="true" /> I know it</> : 'Practicing'}</small>}
        </li>
      })}
    </ul>
  </section>
}


/**
 * 시즌 공연 무대: 이번 시즌에 새로 기억한 낱말(시즌 시작 스냅샷 대비 learnedWords 증가)로만 오르는 상위 등급 셋.
 * 놀이 횟수·들른 날·시간으로는 열리지 않는다. 낱말 기록이 없으면 등급은 잠긴 채 「기록이 생기면」만 보인다(0으로 꾸미지 않는다).
 * 무대 그림: 막이 열린 무대 위 조명이 흔들리고, 오른 등급만큼 계단에 불이 켜진다.
 */
function SeasonStagePanel({ event, stage, justGot, onTake }: { event: SeasonEvent; stage: SeasonStage; justGot: string | null; onTake: (tier: StageTierState) => void }) {
  const titleId = `play-st-stage-${event.id}`
  const top = stage.tiers[stage.tiers.length - 1]?.at ?? 1
  const count = stage.newWords ?? 0
  const next = stage.tiers.find(tier => !tier.reached && !tier.claimed)
  const lit = stage.tiers.filter(tier => tier.reached || tier.claimed).length
  return <section className="play-st-stage" lang="en" aria-labelledby={titleId} data-lit={lit}>
    <div className="play-st-stage-scene" aria-hidden="true">
      <span className="play-st-spot" />
      <span className="play-st-curtain" data-side="left" />
      <span className="play-st-curtain" data-side="right" />
      <span className="play-st-stage-steps">{stage.tiers.map(tier => <i key={tier.grade} data-on={tier.reached || tier.claimed || undefined} />)}</span>
    </div>
    <p className="play-st-stage-head" id={titleId}>
      <Drama size={20} aria-hidden="true" /><b>Season stage</b>
      {stage.newWords !== null && <strong>New words {stage.newWords}</strong>}
      <small>
        {stage.newWords === null ? 'Learn new words to open the stage' : 'New words you remember take you up'}
        {stage.personal ? ' · Made for me' : ''}
      </small>
    </p>
    {stage.newWords !== null && <span className="play-st-bar" role="progressbar" aria-valuemin={0} aria-valuemax={top} aria-valuenow={Math.min(count, top)} aria-label="Stage: new words">
      <i style={{ width: `${Math.min(1, count / Math.max(1, top)) * 100}%` }} />
    </span>}
    <ol className="play-st-stage-tiers">
      {stage.tiers.map(tier => {
        const label = rewardLabel(event, tier.reward)
        const ready = tier.reached && !tier.claimed
        return <li key={tier.grade} data-phase={tier.claimed ? 'claimed' : ready ? 'ready' : tier === next && stage.newWords !== null ? 'next' : 'locked'} data-reward-key={tier.key}>
          <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={tier.reward} /></span>
          <span className="play-st-tier-text">
            <b className="play-st-name">{STAGE_LABEL(tier.grade)}</b>
            <small className="play-st-at">{tier.at} new words · {label}</small>
          </span>
          {tier.claimed
            ? <span className="play-st-got" data-pop={justGot === tier.key || undefined}><Check size={16} aria-hidden="true" /> Got it</span>
            : ready
              ? <button type="button" className="play-st-take" onClick={() => onTake(tier)} aria-label={`Take ${STAGE_LABEL(tier.grade)}: ${label}`}>Take</button>
              : <span className="play-st-wait" data-next={tier === next && stage.newWords !== null ? true : undefined}>
                <><Lock size={14} aria-hidden="true" /><span className="play-st-sr">Locked</span></>
              </span>}
        </li>
      })}
    </ol>
  </section>
}

/**
 * 시즌 회고(축제 주간 = 시즌 마지막 주): 이번 시즌에 붙인 스티커를 눌러 다시 듣고, 모은 도장 · 공연 등급 · 새로 기억한 낱말 수를 돌아본다.
 * 새로 기억한 낱말이 0이거나 기록이 없으면 수를 말하지 않고 다음 시즌을 부드럽게 권한다.
 */
function SeasonRecap({ event, album, stamps, stage }: { event: SeasonEvent; album: StickerAlbum; stamps: number; stage: SeasonStage }) {
  const titleId = `play-st-recap-${event.id}`
  const stickers = album.collected.map(index => ({ index, sticker: SEASON_STICKERS[event.id][index] })).filter((entry): entry is { index: number; sticker: SeasonSticker } => Boolean(entry.sticker))
  const grown = stage.newWords !== null && stage.newWords > 0
  return <section className="play-st-recap" lang="en" aria-labelledby={titleId}>
    <p className="play-st-recap-head" id={titleId}>
      <Sparkles size={20} aria-hidden="true" /><b>{EVENT_EN[event.id]}: look back</b>
      <small>Tap a sticker to hear it</small>
    </p>
    <p className="play-st-recap-words" data-grown={grown || undefined}>
      {grown ? <><BookOpen size={20} aria-hidden="true" /> New words this season <strong>{stage.newWords}</strong></> : <><Sprout size={20} aria-hidden="true" /> More new words next season!</>}
    </p>
    {stickers.length > 0
      ? <ul className="play-st-recap-stickers" aria-label="My stickers this season">
        {stickers.map(({ index, sticker }) => <li key={index}>
          <button type="button" onClick={() => speakEnglish(sticker.en)} aria-label={`Play ${sticker.en}`}>
            <StickerArt sticker={sticker} index={index} size={26} />
          </button>
        </li>)}
      </ul>
      : <small className="play-st-recap-empty">More stickers next season!</small>}
    <ul className="play-st-recap-facts">
      <li><Sticker size={16} aria-hidden="true" /><span>Stickers {stickers.length}</span></li>
      <li><Stamp size={16} aria-hidden="true" /><span>{STAMP_EN[event.id]} stamps {stamps}</span></li>
      <li><Drama size={16} aria-hidden="true" /><span>{stage.grade > 0 ? STAGE_LABEL(stage.grade) : 'Next stage soon'}</span></li>
    </ul>
  </section>
}

/** 축제 주간 챈트의 박자: 낱말마다 세 번, 끝에 셋을 이어서 한 번(chantLyric 과 같은 차례) */
const chantBeats = (count: number) => [...Array.from({ length: count }, (_, index) => [index, index, index]).flat(), ...Array.from({ length: count }, (_, index) => index)]
const BEAT_MS = 950

/** 챈트 뒤 「방금 노래한 낱말 고르기」의 낱말과 그림 보기(그림 있는 낱말만 · 정해진 순서) */
function chantQuizOf(words: readonly KidsWord[], group: number): { target: KidsWord; choices: KidsWord[] } | null {
  const choices = words.filter(word => word.picture)
  if (choices.length < 2) return null
  return { target: choices[(group * 2 + 1) % choices.length], choices: practiceChoices(choices, group) }
}

interface ChantQuiz { group: number; miss: string | null; done: boolean; recorded: boolean | null }

/**
 * 축제 주간 챈트: 시즌 마지막 주 4단을 받으면 그 시즌 낱말로 따라 말하기 챈트가 열린다(챈트 자체는 연습 — 금화·숙달에 넣지 않는다).
 * 박자 맞춰 듣기는 검토된 낱말 소리를 박자마다 하나씩 들려주고 그 낱말을 밝힌다. 구운 챈트 노래가 있는 묶음은 챈트 선반의 함께 부르기를 그대로 쓴다.
 * 노래한 묶음마다 한 번 「방금 노래한 낱말 고르기」가 열린다(박자 듣기가 끝나면 바로 · 함께 부르기 뒤에는 버튼으로).
 * 처음 고른 답만 다시 떠올리기 입구(usePlayRecall)로 낱말 기록에 남긴다 — 입구가 없거나 기록되지 않으면 문구를 보이지 않는다.
 */
function SeasonChantCard({ event, chant, week }: { event: SeasonEvent; chant: SeasonChant; week: number }) {
  const groups = useMemo(() => chant.groups.map(group => group.map(word => PLAY_WORDS[word]).filter((word): word is KidsWord => Boolean(word?.audio))).filter(group => group.length >= 2), [chant.groups])
  const audio = useKidsAudio()
  const recall = usePlayRecall()
  const [beat, setBeat] = useState<{ group: number; step: number } | null>(null)
  const [sung, setSung] = useState<readonly number[]>([])
  const [quiz, setQuiz] = useState<ChantQuiz | null>(null)
  const [asked, setAsked] = useState<readonly number[]>([])
  const answered = useRef(new Set<number>())
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const titleId = `play-st-chant-${event.id}`
  if (groups.length === 0) return null
  const stopBeat = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; setBeat(null) }
  const markSung = (group: number) => setSung(current => (current.includes(group) ? current : [...current, group]))
  const openQuiz = (group: number) => {
    const made = chantQuizOf(groups[group], group)
    if (!made || asked.includes(group)) return
    setAsked(current => (current.includes(group) ? current : [...current, group]))
    stopBeat()
    setQuiz({ group, miss: null, done: false, recorded: null })
    void audio.play(made.target.audio)
  }
  const pickQuiz = (group: number, word: KidsWord) => {
    const made = chantQuizOf(groups[group], group)
    if (!made || !quiz || quiz.group !== group || quiz.done) return
    // 첫 응답만 보낸다(다시 고른 답은 보내지 않는다)
    if (recall && !answered.current.has(group)) {
      answered.current.add(group)
      void recall(made.target.word, word.word, made.choices).then(result => {
        if (result !== null) setQuiz(current => (current && current.group === group ? { ...current, recorded: result } : current))
      })
    }
    if (word.word !== made.target.word) { setQuiz(current => (current ? { ...current, miss: word.word } : current)); sfx('retry'); return }
    sfx('correct')
    setQuiz(current => (current ? { ...current, miss: null, done: true } : current))
  }
  const sing = (group: number) => {
    stopBeat()
    markSung(group)
    const words = groups[group]
    const beats = chantBeats(words.length)
    const step = (at: number) => {
      if (at >= beats.length) { timer.current = null; setBeat(null); openQuiz(group); return }
      setBeat({ group, step: at })
      void audio.play(words[beats[at]].audio)
      timer.current = setTimeout(() => step(at + 1), BEAT_MS)
    }
    step(0)
  }
  if (!chant.unlocked) {
    return <section className="play-st-chant" lang="en" data-locked aria-labelledby={titleId}>
      <p className="play-st-chant-head" id={titleId}>
        <Lock size={18} aria-hidden="true" /><b>Season chant</b>
        <small>{week >= chant.week ? 'Festival week! Take step 4 to open it' : 'Opens in festival week'}</small>
      </p>
    </section>
  }
  return <section className="play-st-chant" lang="en" aria-labelledby={titleId}>
    <p className="play-st-chant-head" id={titleId}>
      <Music2 size={20} aria-hidden="true" /><b>Season chant</b>
      <small>Listen to the beat and say it. Then pick the word</small>
    </p>
    <ul className="play-st-chant-list">
      {groups.map((words, index) => {
        const lit = beat && beat.group === index ? chantBeats(words.length)[beat.step] : null
        const made = chantQuizOf(words, index)
        const open = quiz?.group === index && made ? quiz : null
        return <li key={words.map(word => word.word).join('-')}>
          <p className="play-st-chant-lyric" lang="en">{chantLyric(words.map(word => word.word))}</p>
          <div className="play-st-chant-words" aria-hidden="true">
            {words.map((word, at) => <span key={word.word} data-lit={lit === at || undefined}>{word.picture && <KidsFigure word={word} size={44} />}<b>{word.word}</b></span>)}
          </div>
          <div className="play-st-chant-tools">
            {beat?.group === index
              ? <button type="button" className="play-st-replay" onClick={() => { stopBeat(); audio.stop() }}>Stop</button>
              : <button type="button" className="play-st-primary" onClick={() => sing(index)} aria-label={`Chant to the beat: ${words.map(word => word.word).join(', ')}`}><Volume2 size={20} aria-hidden="true" /> Beat</button>}
            <ChantSingAlong words={words} play={src => { stopBeat(); markSung(index); void audio.play(src) }} stop={audio.stop} playingAudio={audio.activeSrc} audioPosition={audio.position} />
          </div>
          {beat?.group === index && <p className="play-st-chant-now" role="status">Say: <b lang="en">{words[chantBeats(words.length)[beat.step]].word}</b></p>}
          {made && sung.includes(index) && !open && !asked.includes(index) && beat?.group !== index
            && <button type="button" className="play-st-primary play-st-chant-ask" onClick={() => openQuiz(index)}><Headphones size={20} aria-hidden="true" /> Pick the word</button>}
          {open && made && <div className="play-st-chant-quiz" data-done={open.done || undefined}>
            <p className="play-st-words-step" role="status">
              {open.done ? <><Check size={18} aria-hidden="true" /> Right! <b lang="en">{made.target.word}</b></> : open.miss ? 'Listen again. Try another picture' : 'Listen and pick the picture'}
            </p>
            {!open.done && <div className="play-st-words-tools">
              <button type="button" className="play-st-replay" onClick={() => { void audio.play(made.target.audio) }}><Volume2 size={20} aria-hidden="true" /> Again</button>
            </div>}
            <div className="play-st-choices" role="group" aria-label="Pick the picture">
              {made.choices.map((word, at) => <button key={word.word} type="button" disabled={open.done} data-miss={open.miss === word.word || undefined} data-hit={open.done && word.word === made.target.word ? true : undefined} data-word={word.word} onClick={() => pickQuiz(index, word)} aria-label={`Picture ${at + 1}`}>
                <KidsFigure word={word} size={84} />
              </button>)}
            </div>
            {open.recorded !== null && <small className="play-st-recorded"><Check size={14} aria-hidden="true" /> Saved to my words</small>}
          </div>}
        </li>
      })}
    </ul>
  </section>
}

/**
 * 시즌 영어 미션: 이번 주 시즌 낱말 3개(주마다 바뀐다)를 하나씩 듣고 그림을 고른다(금화·숙달에는 넣지 않는다).
 * 낱말마다 처음 고른 답만 다시 떠올리기 입구(usePlayRecall · shown = 보기 수)로 서버가 판정해 낱말 기록에 남긴다 — 다시 고른 답은 보내지 않고,
 * 입구가 없거나 기록되지 않으면(null) 「기록」 문구를 보이지 않는다.
 * 실제 낱말 기록(learnedWords 우선, 없으면 knownWords)이 있으면 낱말마다 「기억해요」를 그 기록으로만 보인다. 기록이 없으면 상태를 꾸미지 않는다.
 */
function SeasonWords({ event, week, learnedWords, knownWords }: { event: SeasonEvent; week: number; learnedWords?: readonly string[]; knownWords?: readonly string[] }) {
  const words = useMemo(() => seasonWordsForWeek(event.id, week).map(word => PLAY_WORDS[word]).filter((word): word is KidsWord => Boolean(word?.picture)), [event.id, week])
  const record = useMemo(() => seasonWordRecord(words.map(word => word.word), learnedWords, knownWords), [words, learnedWords, knownWords])
  const audio = useKidsAudio()
  const [step, setStep] = useState<number | null>(null)
  const [miss, setMiss] = useState<string | null>(null)
  const recall = usePlayRecall()
  const answered = useRef(new Set<string>())
  const [recorded, setRecorded] = useState<readonly string[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  if (words.length < 3) return null
  const target = step !== null && step < words.length ? words[step] : null
  const titleId = `play-st-words-${event.id}`
  const knownCount = record ? record.filter(entry => entry.known).length : 0
  const start = () => { setStep(0); setMiss(null); void audio.play(words[0].audio) }
  const pick = (word: KidsWord) => {
    if (!target || step === null) return
    // 낱말마다 첫 응답만 보낸다(틀린 뒤 다시 고른 답 · 「한 번 더」의 답은 보내지 않는다)
    if (recall && !answered.current.has(target.word)) {
      answered.current.add(target.word)
      const asked = target.word
      void recall(asked, word.word, words).then(result => {
        if (result !== null) setRecorded(current => (current.includes(asked) ? current : [...current, asked]))
      })
    }
    if (word.word !== target.word) { setMiss(word.word); sfx('retry'); return }
    sfx('correct')
    setMiss(null)
    const next = step + 1
    setStep(next)
    if (next < words.length) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => { void audio.play(words[next].audio) }, 650)
    }
  }
  return <section className="play-st-words" lang="en" aria-labelledby={titleId}>
    <p className="play-st-words-head" id={titleId}>
      <Headphones size={20} aria-hidden="true" /><b>Week {week} words</b>
      {record && <strong className="play-st-words-known">I know {knownCount}</strong>}
      <small>Listen and pick the picture{recall ? ' · Your first pick is saved' : ' · Just practice'} · New words next week</small>
    </p>
    {record && <ul className="play-st-words-record" aria-label="My season words this week">
      {words.map(word => {
        const known = record.find(entry => entry.word === word.word)?.known ?? false
        return <li key={word.word} data-known={known || undefined}>
          <b lang="en">{word.word}</b>
          <small>{known ? <><Check size={14} aria-hidden="true" /> I know it</> : 'Practicing'}</small>
        </li>
      })}
    </ul>}
    {step === null && <button type="button" className="play-st-primary" onClick={start}><Volume2 size={20} aria-hidden="true" /> Listen and start</button>}
    {target && step !== null && <>
      <p className="play-st-words-step" role="status">Word {step + 1} · {miss ? 'Listen again. Try another picture' : 'Listen and pick the picture'}</p>
      <div className="play-st-words-tools">
        <button type="button" className="play-st-replay" onClick={() => { void audio.play(target.audio) }}><Volume2 size={20} aria-hidden="true" /> Again</button>
        {audio.failed && <span className="play-st-words-fail">No sound. Tap Again</span>}
      </div>
      <div className="play-st-choices" role="group" aria-label="Pick the picture">
        {practiceChoices(words, step).map((word, at) => <button key={word.word} type="button" data-miss={miss === word.word || undefined} data-word={word.word} onClick={() => pick(word)} aria-label={`Picture ${at + 1}`}>
          <KidsFigure word={word} size={92} />
        </button>)}
      </div>
    </>}
    {step !== null && step >= words.length && <div className="play-st-words-done" role="status">
      <p><Check size={18} aria-hidden="true" /> All done! This week&apos;s words</p>
      <ul>{words.map(word => <li key={word.word} data-recorded={recorded.includes(word.word) || undefined}><KidsFigure word={word} size={56} /><b lang="en">{word.word}</b>
        {recorded.includes(word.word) && <small className="play-st-recorded"><Check size={14} aria-hidden="true" /> Saved</small>}
      </li>)}</ul>
      <button type="button" className="play-st-replay" onClick={start}><RotateCcw size={18} aria-hidden="true" /> Once more</button>
    </div>}
  </section>
}
