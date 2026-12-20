// apps/web/src/components/kids/PlayCompanions.tsx
'use client'
// 애니풍 동료들: 고른 동료가 나무 옆 둥지에 살고(쓰다듬기·변신), 아래 도감에서 동료 고르기·훈련 현황·둥지 꾸미기.
// 단계·해금은 실제 기록에서만 계산한다(lib/play-content/companions.ts · decorations.ts). 쓰다듬기·꾸미기는 성장에 산입하지 않는다.
// 설계: docs/vocaflow-2.0/PLAY_GROWTH_EVENTS.md §4
import { BookOpen, Check, Gift, Heart, Lock, PawPrint, Stamp } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AGE_LABEL, COMPANIONS, companionState, type CompanionId, type CompanionState } from '@/lib/play-content/companions'
import { cleanEquipped, DECORATION_EN, DECORATIONS, decorationStates, MAX_EQUIPPED, PLACE_LABEL, ruleText, ruleTextEn, TIER_NAMES, TIER_NAMES_EN, toggleEquipped, type DecorationId, type DecorPlace } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx, sfxVoice } from '@/lib/play-content/sfx'
import { CHEER_CARDS, cleanOpened, weeklyBox } from '@/lib/play-content/weekly-box'
import { dayStamps } from '@/lib/play-content/play-days'
import { cleanGranted, giftPick } from '@/lib/play-content/gift-pick'
import { cleanTrackClaims, trackCoins } from '@/lib/play-content/seasons'
import { cleanDiary, diaryEntries, recordDiaryDay, sameDiary } from '@/lib/play-content/pet-diary'
import { careMoodLine, cleanPetName, COMPANION_PHRASES, favouriteSnack, isRecallTurn, PET_NAME_MAX, phraseFor, todayLine, type Phrase } from '@/lib/play-content/companion-phrases'
import { COIN_RULES, COINS_SEEN_KEY, coinBalance, coinGainToShow, coinsEarned, decorSpent, shopItems } from '@/lib/play-content/coins'
import { cleanPaid, saleDaysLeft, weeklySale, weekOfDay } from '@/lib/play-content/shop-rotation'
import { isNight } from '@/lib/play-content/companion-mood'
import './play-companion-mood.css'
import './play-companion-extra.css'
import { cleanGarden, EMPTY_GARDEN, gardenEarned, gardenSpent, type GardenState } from '@/lib/play-content/garden'
import { cleanMarket, EMPTY_MARKET, marketEarned, type MarketState } from '@/lib/play-content/market'
import { cleanHome, EMPTY_HOME, homeSpent, type HomeState } from '@/lib/play-content/home'
import { appendCare, CARE_HEARTS, CARE_ITEMS, careHeartsLabel, careToSave, careTotalSpent, cleanCareStore, dayNumber, EMPTY_CARE, moodToday, ownedToys as toysOwned, type CareId, type CareRecord, type CareStore } from '@/lib/play-content/pet-care'
import { finish as finishCelebration, useCelebrationTurn } from '@/lib/play-content/celebrate-queue'
import { PlayBurst } from './PlayBurst'
import { ACTION_MS, commandsFor, IDLE_ACT_MS, idleAct, idleDelay, isSnack, isToy, keyStrokeReaction, snackPhrase, STROKE_HOLD_MS, STROKE_PHRASES, strokeAxis, strokeReaction, TOY_GAMES, type IdleAct, type PetAction, type Point, type StrokeLevel, type StrokePart, type StrokeReaction, type ToyId } from '@/lib/play-content/pet-play'
import { speakEnglish } from '@/lib/play-content/speak'
import { josa } from '@/lib/play-content/josa'
import { PetCommandPlay, PetRecallPlay, PetToyPlay } from './PetPlay'
import { PetWishCard, usePetWish } from './PetWish'
import { useHubWallet } from './HubWalletContext'


const DECORATIONS_BY_ID = Object.fromEntries(DECORATIONS.map(decoration => [decoration.id, decoration])) as Record<DecorationId, (typeof DECORATIONS)[number]>
/** 받거나 산 뒤 어디서 쓰는지 안내 */
const PLACE_EN: Record<DecorPlace, string> = { wear: 'Wear', home: 'Home', garden: 'Garden' }
const USE_WHERE_EN: Record<DecorPlace, string> = { wear: 'Try it on in Dress up.', home: 'Put it in the buddy home.', garden: 'Put it in your garden.' }
const USE_WHERE: Record<DecorPlace, string> = { wear: '동료 꾸미기에서 입혀 보세요', home: '동료의 집에 놓아 보세요', garden: '나의 정원에 놓아 보세요' }

/** 도장 선물로 고른 아이템 — 기기 저장, 도감·장착·선물 칸이 같은 값을 본다 */
const grantListeners = new Set<() => void>()
const grantCache = new Map<string, { raw: string | null; list: DecorationId[] }>()
const NO_GRANTS: DecorationId[] = []
/** store: gifts = 도장 선물로 고른 것 · events = 계절 이벤트에서 받은 것 */
type GrantStore = 'gifts' | 'events' | 'bought'
function readGranted(childId: string | undefined, store: GrantStore = 'gifts'): DecorationId[] {
  if (!childId) return NO_GRANTS
  const key = `everyen-play-${store}:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = grantCache.get(key)
  if (hit && hit.raw === raw) return hit.list
  let list: DecorationId[] = []
  try { list = cleanGranted(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  grantCache.set(key, { raw, list })
  return list
}
/** 도장 선물 + 계절 이벤트로 열린 아이템 전부 */
function readAllGranted(childId: string | undefined): DecorationId[] { return [...readGranted(childId, 'gifts'), ...readGranted(childId, 'events'), ...readGranted(childId, 'bought')] }
export function useGranted(childId: string | undefined, store: GrantStore = 'gifts'): [DecorationId[], (id: DecorationId) => void] {
  const list = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readGranted(childId, store), () => NO_GRANTS)
  const grant = (id: DecorationId) => {
    if (!childId || list.includes(id)) return
    // events 보관함에는 보상 길 기록(track:…)도 함께 있다 — 덮어쓰지 않게 보존한다
    const keep = store === 'events' ? readTrackClaims(childId) : []
    try { localStorage.setItem(`everyen-play-${store}:${childId}`, JSON.stringify([...keep, ...list, id])) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [list, grant]
}

/** 이벤트 보상 길에서 받은 단 기록 — 이벤트 보관함(everyen-play-events)에 아이템 id 와 함께 저장된다 */
const trackCache = new Map<string, { raw: string | null; list: string[] }>()
const NO_TRACK: string[] = []
function readTrackClaims(childId: string | undefined): string[] {
  if (!childId) return NO_TRACK
  const key = `everyen-play-events:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = trackCache.get(key)
  if (hit && hit.raw === raw) return hit.list
  let list: string[] = []
  try { list = cleanTrackClaims(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  trackCache.set(key, { raw, list })
  return list
}
/** 보상 길 한 단 받기: 기록 + (꾸미기면) 아이템을 한 번에 저장. 받은 것은 지워지지 않는다. 시즌 보상 길(PlaySeasonTrack)도 이 훅을 쓴다 */
export function useTrackClaims(childId: string | undefined): [string[], (key: string, decor: DecorationId | null) => void] {
  const list = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readTrackClaims(childId), () => NO_TRACK)
  const claim = (key: string, decor: DecorationId | null) => {
    if (!childId || list.includes(key)) return
    const items = readGranted(childId, 'events')
    const nextItems = decor && !items.includes(decor) ? [...items, decor] : items
    try { localStorage.setItem(`everyen-play-events:${childId}`, JSON.stringify([...list, key, ...nextItems])) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [list, claim]
}

/** 동료 이름(아이·동료별, 기기 저장). 비면 기본 이름 */
function readPetName(childId: string | undefined, id: CompanionId): string | null {
  if (!childId) return null
  let raw: string | null = null
  try { raw = localStorage.getItem(`everyen-play-petname:${childId}:${id}`) } catch { /* 저장소 없음 */ }
  return cleanPetName(raw)
}
export function usePetName(childId: string | undefined, id: CompanionId): [string | null, (name: string) => void] {
  const name = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readPetName(childId, id), () => null)
  const save = (input: string) => {
    if (!childId) return
    const clean = cleanPetName(input)
    try {
      const key = `everyen-play-petname:${childId}:${id}`
      if (clean) localStorage.setItem(key, clean); else localStorage.removeItem(key)
    } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [name, save]
}

/** 꾸미기를 살 때 실제로 낸 금화(특가 반영) — 기록이 없으면 정가로 계산한다 */
const paidCache = new Map<string, { raw: string | null; map: Partial<Record<DecorationId, number>> }>()
const NO_PAID: Partial<Record<DecorationId, number>> = {}
function readPaid(childId: string | undefined): Partial<Record<DecorationId, number>> {
  if (!childId) return NO_PAID
  const key = `everyen-play-paid:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = paidCache.get(key)
  if (hit && hit.raw === raw) return hit.map
  let map: Partial<Record<DecorationId, number>> = {}
  try { map = cleanPaid(JSON.parse(raw ?? '{}')) } catch { /* 깨진 값 */ }
  paidCache.set(key, { raw, map })
  return map
}
function usePaid(childId: string | undefined): [Partial<Record<DecorationId, number>>, (id: DecorationId, price: number) => void] {
  const map = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readPaid(childId), () => NO_PAID)
  const record = (id: DecorationId, price: number) => {
    if (!childId) return
    try { localStorage.setItem(`everyen-play-paid:${childId}`, JSON.stringify({ ...readPaid(childId), [id]: price })) } catch { /* 저장소 없음 */ }
  }
  return [map, record]
}

/**
 * 돌봄 기록 — 기기 저장, 지갑·돌봄 칸이 같은 값을 본다. 오래된 기록은 덜어 내되 그 금화는 foldedCoins 로 남겨
 * 쓴 금화 합이 줄지 않는다(201번째 돌봄부터 금화가 되살아나던 문제 — lib/play-content/pet-care.ts appendCare).
 */
const careCache = new Map<string, { raw: string | null; store: CareStore }>()
function readCare(childId: string | undefined): CareStore {
  if (!childId) return EMPTY_CARE
  const key = `everyen-play-care:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = careCache.get(key)
  if (hit && hit.raw === raw) return hit.store
  let store = EMPTY_CARE
  try { store = cleanCareStore(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  careCache.set(key, { raw, store })
  return store
}
function useCare(childId: string | undefined): [CareStore, (record: CareRecord) => void] {
  const store = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readCare(childId), () => EMPTY_CARE)
  const add = (record: CareRecord) => {
    if (!childId) return
    // 다른 기기에서 맞춰 온 값이 있을 수 있어 저장소의 최신 값 위에 더한다
    try { localStorage.setItem(`everyen-play-care:${childId}`, JSON.stringify(careToSave(appendCare(readCare(childId), record)))) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [store, add]
}

/** 집 상태 — 기기 저장 */
const homeCache = new Map<string, { raw: string | null; home: HomeState }>()
function readHome(childId: string | undefined): HomeState {
  if (!childId) return EMPTY_HOME
  const key = `everyen-play-home:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = homeCache.get(key)
  if (hit && hit.raw === raw) return hit.home
  let home = EMPTY_HOME
  try { home = cleanHome(JSON.parse(raw ?? 'null')) } catch { /* 깨진 값 */ }
  homeCache.set(key, { raw, home })
  return home
}
export function useHome(childId: string | undefined): [HomeState, (next: HomeState) => void] {
  const home = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readHome(childId), () => EMPTY_HOME)
  const save = (next: HomeState) => {
    if (!childId) return
    try { localStorage.setItem(`everyen-play-home:${childId}`, JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [home, save]
}

const gardenCache = new Map<string, { raw: string | null; garden: GardenState }>()
const keyOf = (childId: string) => `everyen-play-garden:${childId}`

function readGarden(childId: string | undefined): GardenState {
  if (!childId) return EMPTY_GARDEN
  const key = keyOf(childId)
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = gardenCache.get(key)
  if (hit && hit.raw === raw) return hit.garden
  let garden = EMPTY_GARDEN
  try { garden = cleanGarden(JSON.parse(raw ?? 'null')) } catch { /* 깨진 값 */ }
  gardenCache.set(key, { raw, garden })
  return garden
}

/** 정원 저장소 — 지갑이 gardenSpent 를 빼려면 같은 훅을 쓴다 */
export function useGarden(childId: string | undefined): [GardenState, (next: GardenState) => void] {
  const garden = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readGarden(childId), () => EMPTY_GARDEN)
  const save = (next: GardenState) => {
    if (!childId) return
    try { localStorage.setItem(keyOf(childId), JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [garden, save]
}

/** 장터 상태(everyen-play-market:<childId>) — 판 꽃·기념품 금화는 지갑 수입이 된다. PlayMarket 도 이 훅을 쓴다 */
const marketCache = new Map<string, { raw: string | null; state: MarketState }>()
function readMarket(childId: string | undefined): MarketState {
  if (!childId) return EMPTY_MARKET
  const key = `everyen-play-market:${childId}`
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = marketCache.get(key)
  if (hit && hit.raw === raw) return hit.state
  let state = EMPTY_MARKET
  try { state = cleanMarket(JSON.parse(raw ?? 'null')) } catch { /* 깨진 값 */ }
  marketCache.set(key, { raw, state })
  return state
}
export function useMarket(childId: string | undefined): [MarketState, (next: MarketState) => void] {
  const state = useSyncExternalStore(listener => { grantListeners.add(listener); return () => { grantListeners.delete(listener) } }, () => readMarket(childId), () => EMPTY_MARKET)
  const save = (next: MarketState) => {
    if (!childId) return
    try { localStorage.setItem(`everyen-play-market:${childId}`, JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of grantListeners) listener()
  }
  return [state, save]
}

/** 꾸미기 구매 외에 쓴 금화(돌봄 + 집 + 정원) − 장터·보상 길 수입 */
function useOtherSpent(childId: string | undefined): number {
  const [care] = useCare(childId)
  const [home] = useHome(childId)
  const [garden] = useGarden(childId)
  const [track] = useTrackClaims(childId)
  const [market] = useMarket(childId)
  // 보상 길 금화는 번 금화로 더해진다(지출에서 뺀다)
  // 정원: 씨앗 순지출은 지출, 별 3 꽃으로 씨앗값보다 더 받은 금화는 수입
  return careTotalSpent(care) + homeSpent(home) + gardenSpent(garden) - gardenEarned(garden) - trackCoins(track) - marketEarned(market, garden)
}

/** 지갑: 남은 금화(꾸미기·돌봄·집 지출 반영) */
export function useWallet(growth: PlayGrowth, childId: string | undefined): number {
  const [bought] = useGranted(childId, 'bought')
  const [paid] = usePaid(childId)
  return coinBalance(growth, bought, useOtherSpent(childId), paid)
}

/** 돌봄 반응 신호 — 돌봄 칸에서 주면 둥지의 동료가 받아서 먹기·놀기 반응을 한다 */
const careListeners = new Set<(item: CareId) => void>()
function emitCare(item: CareId) { for (const listener of careListeners) listener(item) }
/** 둥지와 큰 무대의 동료가 같은 돌봄 신호를 함께 받으므로, 같은 순간의 영어 한 마디는 한 번만 소리 낸다 */
let careSpeechQueued = false
function speakCareOnce(text: string) {
  if (careSpeechQueued) return
  careSpeechQueued = true
  queueMicrotask(() => { careSpeechQueued = false })
  speakEnglish(text)
}

/** 꾸미기 아이템 3D 원화(/kids/decor-<id>.webp) — 등급이 높을수록 재질·빛이 화려하다 */
export function DecorArt({ id }: { id: DecorationId }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-decor-art" src={`/kids/decor-${id}.webp`} alt="" aria-hidden="true" draggable={false} />
}

/** 지금 함께하는 동료(동료 탭 큰 무대가 본다) — useCompanions 가 알린다 */
type ActiveBuddy = { state: CompanionState; equipped: readonly DecorationId[] } | null
let activeBuddy: ActiveBuddy = null
const buddyListeners = new Set<() => void>()
function publishBuddy(next: ActiveBuddy) {
  if (activeBuddy?.state === next?.state && activeBuddy?.equipped === next?.equipped) return
  activeBuddy = next
  for (const listener of buddyListeners) listener()
}
function useActiveBuddy(): ActiveBuddy {
  return useSyncExternalStore(listener => { buddyListeners.add(listener); return () => { buddyListeners.delete(listener) } }, () => activeBuddy, () => null)
}

/** 동료 선택·꾸미기 상태(이 기기에 저장) */
export function useCompanions(growth: PlayGrowth, childId: string | undefined, levelOrder: number | null | undefined) {
  const states = COMPANIONS.map(companion => companionState(companion, growth, levelOrder))
  const ready = states.filter(state => state.companion.hasArt && state.stage > 0)
  const [picked, setPicked] = useState<CompanionId | null>(null)
  const [equipped, setEquipped] = useState<DecorationId[]>([])
  useEffect(() => {
    if (!childId) return
    try {
      setPicked((localStorage.getItem(`everyen-play-companion:${childId}`) as CompanionId | null) ?? null)
      setEquipped(cleanEquipped(JSON.parse(localStorage.getItem(`everyen-play-decor:${childId}`) ?? '[]') as string[], growth, readAllGranted(childId)))
    } catch { /* 저장소 없음 */ }
  }, [childId]) // eslint-disable-line react-hooks/exhaustive-deps
  const active = ready.find(state => state.companion.id === picked) ?? ready[0] ?? null
  const pick = (id: CompanionId) => {
    setPicked(id)
    if (childId) { try { localStorage.setItem(`everyen-play-companion:${childId}`, id) } catch { /* 저장소 없음 */ } }
  }
  const [cheer, setCheer] = useState<{ id: DecorationId; n: number } | null>(null)
  const toggle = (id: DecorationId) => {
    const next = toggleEquipped(equipped, id)
    setEquipped(next)
    if (next.includes(id)) setCheer(prev => ({ id, n: (prev?.n ?? 0) + 1 }))
    if (childId) { try { localStorage.setItem(`everyen-play-decor:${childId}`, JSON.stringify(next)) } catch { /* 저장소 없음 */ } }
  }
  const activeKey = active ? `${active.companion.id}:${active.stage}:${active.trained}:${active.today}` : ''
  const activeRef = useRef(active)
  activeRef.current = active
  useEffect(() => { publishBuddy(activeRef.current ? { state: activeRef.current, equipped } : null) }, [activeKey, equipped])
  return { states, active, pick, equipped, toggle, cheer }
}

/**
 * 둥지의 동료: 누르면 한 번 반응, 문지르면 쓰다듬기(머리·몸 · 눈 감기 → 하트 → 뒹굴기), 단계가 오르면 이 기기에서 한 번 변신 연출.
 * idle 이면 조용할 때 혼자 논다(가진 장난감 · 배운 재주 연습 · 영어 혼잣말 — lib/play-content/pet-play.ts idleAct). 모두 반응만, 성장·금화 미산입.
 */
export function CompanionPet({ state, childId, equipped, tapped, cheer, growth, idle = false }: { state: CompanionState; childId?: string; equipped: readonly DecorationId[]; tapped?: number; cheer?: { id: DecorationId; n: number } | null; growth?: PlayGrowth; idle?: boolean }) {
  const { companion, stage } = state
  const [careStore] = useCare(childId)
  const care = careStore.log
  const [clock, setClock] = useState<{ day: number; hour: number } | null>(null)
  useEffect(() => {
    const read = () => { const now = new Date(); setClock({ day: dayNumber(now), hour: now.getHours() }) }
    read()
    const timer = setInterval(read, 10 * 60_000)
    return () => clearInterval(timer)
  }, [])
  const [pet, setPet] = useState(0)
  const [evolved, setEvolved] = useState(false)
  useEffect(() => {
    setEvolved(false)
    if (!childId) return
    const key = companion.id === 'dragon' ? `everyen-play-dragon:${childId}` : `everyen-play-${companion.id}:${childId}`
    try {
      const seen = Number(localStorage.getItem(key) ?? 0)
      if (stage > seen) {
        localStorage.setItem(key, String(stage))
        if (seen > 0) setEvolved(true)
      }
    } catch { /* 저장소 없음 */ }
  }, [childId, companion.id, stage]) // eslint-disable-line react-hooks/exhaustive-deps
  const evolveTurn = useCelebrationTurn(`evolve-${companion.id}`, evolved, 1)
  useEffect(() => { if (evolveTurn) sfx(stage === companion.stageNames.length ? 'roar' : 'evolve') }, [evolveTurn]) // eslint-disable-line react-hooks/exhaustive-deps
  // 말풍선: 한국어 한 줄(꾸미기 응원·장난감) 또는 영어 한 마디(간식 — 소리로도 들려준다)
  const [said, setSaid] = useState<string | Phrase | null>(null)
  const [eating, setEating] = useState<{ item: CareId; n: number } | null>(null)
  const [favourite, setFavourite] = useState(false)
  const [petName] = usePetName(childId, companion.id)
  useEffect(() => {
    const onCare = (item: CareId) => {
      setEating(prev => ({ item, n: (prev?.n ?? 0) + 1 }))
      const fav = item === favouriteSnack(companion.id)
      setFavourite(fav)
      if (isSnack(item)) { const phrase = snackPhrase(item, fav); setSaid(phrase); speakCareOnce(phrase.en) }
      else setSaid(CARE_ITEMS.find(entry => entry.id === item)!.line)
      setPet(count => count + (fav ? 3 : 1))
    }
    careListeners.add(onCare)
    return () => { careListeners.delete(onCare) }
  }, [companion.id])
  useEffect(() => {
    if (!eating) return
    const timer = setTimeout(() => { setEating(null); setSaid(null); setFavourite(false) }, 2200)
    return () => clearTimeout(timer)
  }, [eating?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  // 쓰다듬으면 지금 단계까지 배운 영어 한 마디를 차례로 말한다
  const [spoken, setSpoken] = useState<{ phrase: Phrase; n: number; shown: boolean } | null>(null)
  const speak = () => {
    const n = (spoken?.n ?? 0) + 1
    // 세 번에 한 번은 오늘 실제로 한 놀이를 기억해 말한다(기록에 없는 말은 하지 않는다)
    if (growth && isRecallTurn(n)) { setSpoken({ phrase: { en: '', ko: todayLine(growth) }, n, shown: true }); return }
    const phrase = phraseFor(companion.id, stage, n)
    if (phrase) { setSpoken({ phrase, n, shown: true }); speakEnglish(phrase.en) }
  }
  useEffect(() => {
    if (!spoken) return
    const timer = setTimeout(() => setSpoken(prev => prev && prev.n === spoken.n ? { ...prev, shown: false } : prev), 2600)
    return () => clearTimeout(timer)
  }, [spoken?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!cheer || !equipped.includes(cheer.id)) return
    setSaid(DECORATIONS_BY_ID[cheer.id].cheer); setPet(count => count + 1)
    const timer = setTimeout(() => setSaid(null), 2200)
    return () => clearTimeout(timer)
  }, [cheer?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pet) return
    const timer = setTimeout(() => setPet(0), 1200)
    return () => clearTimeout(timer)
  }, [pet])
  // 문질러 쓰다듬기: 끈 거리로 탭과 쓰다듬기를 가르고(끈 뒤의 click 은 탭으로 세지 않는다), 계속 문지르면 단계가 오른다.
  // 키보드는 Enter(Space)를 잇따라 누르면 같은 단계를 밟는다(첫 번은 지금처럼 탭 반응)
  const [stroke, setStroke] = useState<{ part: StrokePart; level: StrokeLevel; n: number } | null>(null)
  const [rubbing, setRubbing] = useState(false)
  const [keyBeat, setKeyBeat] = useState(0)
  const strokePath = useRef<Point[] | null>(null)
  const stroked = useRef(false)
  const strokeAcross = useRef(false)
  const keyPresses = useRef(0)
  const keyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (keyTimer.current) clearTimeout(keyTimer.current) }, [])
  const showStroke = (reaction: StrokeReaction) => {
    if (reaction.kind !== 'stroke' || reaction.level === 0) return
    const level = reaction.level
    setSpoken(prev => (prev?.shown ? { ...prev, shown: false } : prev))
    setStroke(prev => (prev && prev.part === reaction.part && prev.level === level ? prev : { part: reaction.part, level, n: (prev?.n ?? 0) + 1 }))
  }
  // 단계가 오를 때: 하트 단계는 동료 목소리, 뒹굴기는 영어 한 마디를 소리로
  useEffect(() => {
    if (!stroke) return
    if (stroke.level === 2) sfxVoice(companion.voice, stage)
    if (stroke.level === 3) speakEnglish(STROKE_PHRASES[stroke.part][3].en)
  }, [stroke?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!stroke || rubbing) return
    const timer = setTimeout(() => setStroke(null), STROKE_HOLD_MS)
    return () => clearTimeout(timer)
  }, [stroke, rubbing, keyBeat])
  // 혼자 사는 동료: 조용히 8~12초가 지나면 차례대로 자발 행동. 만지거나 다른 반응이 시작되면 바로 멈추고 처음부터 다시 기다린다
  const [idleShow, setIdleShow] = useState<{ act: IdleAct; turn: number } | null>(null)
  const [poke, setPoke] = useState(0)
  const idleTurn = useRef(0)
  const idleInputs = useRef({ owned: toysOwned(careStore), speakTotal: growth?.skills.speak.total ?? 0 })
  idleInputs.current = { owned: toysOwned(careStore), speakTotal: growth?.skills.speak.total ?? 0 }
  const touchPet = () => { setIdleShow(null); setPoke(count => count + 1) }
  const busy = !!said || !!spoken?.shown || !!eating || !!stroke || pet > 0 || !!tapped
  const idleOn = idle && !busy
  useEffect(() => {
    if (!idleOn) { setIdleShow(null); return }
    if (idleShow) {
      const timer = setTimeout(() => setIdleShow(null), IDLE_ACT_MS)
      return () => clearTimeout(timer)
    }
    const turn = idleTurn.current
    const timer = setTimeout(() => {
      idleTurn.current = turn + 1
      setIdleShow({ act: idleAct(turn, idleInputs.current.owned, commandsFor(companion.id, idleInputs.current.speakTotal)), turn })
    }, idleDelay(turn))
    return () => clearTimeout(timer)
  }, [idleOn, idleShow, poke, companion.id])
  const relPoint = (event: React.PointerEvent<HTMLButtonElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (!(rect.width > 0) || !(rect.height > 0)) return { x: 0.5, y: 0.5 }
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }
  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    touchPet()
    stroked.current = false
    if (event.pointerType === 'mouse' && event.button !== 0) return
    strokePath.current = [relPoint(event)]
    strokeAcross.current = false
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* 포인터 잡기 없음 */ }
  }
  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const path = strokePath.current
    if (!path) return
    if (path.length < 2_000) path.push(relPoint(event))
    // 방향은 처음 한 번만 정한다: 주로 위아래로 끌면 쓰다듬기가 아니라 화면 스크롤(손을 뗀 click 도 탭으로 치지 않는다)
    if (!strokeAcross.current) {
      const axis = strokeAxis(path)
      if (axis === 'pending') return
      if (axis === 'scroll') { strokePath.current = null; stroked.current = true; setRubbing(false); return }
      strokeAcross.current = true
    }
    const reaction = strokeReaction(path)
    if (reaction.kind !== 'stroke') return
    if (!stroked.current) { stroked.current = true; setRubbing(true) }
    showStroke(reaction)
  }
  const endStroke = () => { strokePath.current = null; setRubbing(false) }
  const onPetClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    touchPet()
    // 문지른 뒤 손을 떼며 생긴 click 은 탭이 아니다
    if (stroked.current) { stroked.current = false; if (event.detail !== 0) return }
    if (event.detail === 0) {
      keyPresses.current += 1
      if (keyTimer.current) clearTimeout(keyTimer.current)
      keyTimer.current = setTimeout(() => { keyPresses.current = 0 }, STROKE_HOLD_MS)
      const reaction = keyStrokeReaction(keyPresses.current)
      if (reaction.kind === 'stroke') { setKeyBeat(count => count + 1); showStroke(reaction); return }
    }
    setPet(count => count + 1); sfxVoice(companion.voice, stage); speak()
  }
  const playedToday = growth ? (growth.skills.listen.today + growth.skills.speak.today + growth.skills.read.today + growth.skills.write.today) > 0 : state.today > 0
  // 기분은 돌봄 칸 하트(오늘 받은 돌봄 n/4)와 같은 근거 하나로만 정한다 — 하트 0이면 「같이 놀자!」 초대만(배고픔·탓 없음)
  const { mood, bubble, en: bubbleEn } = careMoodLine({
    hearts: clock ? moodToday(care, clock.day) : 0,
    recent: eating ? CARE_ITEMS.find(entry => entry.id === eating.item)!.kind : null,
    levelledUp: !!evolveTurn,
    sleepy: clock ? isNight(clock.hour) && !playedToday : false,
  })
  return <>
  <button type="button" className="play-dragon-pet play-companion-pet" data-mood={mood} data-companion={companion.id} data-stage={stage} data-pet={pet || tapped || undefined} data-evolved={evolved || undefined} data-eating={eating ? CARE_ITEMS.find(entry => entry.id === eating.item)!.kind : undefined} data-favourite={favourite || undefined} data-stroke={stroke?.part} data-stroke-level={stroke?.level} data-rubbing={rubbing || undefined} data-idle={idleShow?.act.kind} data-idle-act={idleShow?.act.action} style={{ '--cp-color': companion.color } as React.CSSProperties} aria-label={`${petName ?? companion.stageNames[stage - 1]} 쓰다듬기`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endStroke} onPointerCancel={endStroke} onClick={onPetClick}>
    <span className="play-dragon-glow" aria-hidden="true" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img key={`${companion.id}-${stage}`} src={`/kids/${companion.art}-${stage}.webp`} alt="" draggable={false} />
    {equipped.filter(id => DECORATIONS_BY_ID[id].wear).map(id => <span key={id} className="play-companion-wear" data-wear={DECORATIONS_BY_ID[id].wear} aria-hidden="true"><DecorArt id={id} /></span>)}
    {mood === 'sleepy' && !stroke && <span className="play-mood-sleep" aria-hidden="true"><i /><i /><b>z</b><b>z</b></span>}
    {stroke && <span className="play-stroke-eyes" data-part={stroke.part} aria-hidden="true"><i /><i /></span>}
    {stroke && stroke.level >= 2 && <span className="play-dragon-hearts play-stroke-hearts" key={`stroke-${stroke.n}`} aria-hidden="true">{Array.from({ length: stroke.level === 3 ? 7 : 5 }, (_, index) => <Heart key={index} size={20} style={{ '--ht-x': `${6 + index * (stroke.level === 3 ? 13 : 18)}%`, '--ht-d': `${index * 70}ms` } as React.CSSProperties} />)}</span>}
    {idleShow?.act.toy && <span className="play-idle-toy" key={`idle-${idleShow.turn}`} data-toy={idleShow.act.toy} aria-hidden="true"><CareArt id={idleShow.act.toy} /></span>}
    {!said && !spoken?.shown && !stroke && !idleShow && <span className="play-mood-bubble break-keep" data-mood={mood}><span lang="en" aria-hidden="true">{bubbleEn}</span><span className="kids-sr">{bubble}</span></span>}
    {eating && <span className="play-care-fly" key={eating.n} data-kind={CARE_ITEMS.find(entry => entry.id === eating.item)!.kind} aria-hidden="true"><CareArt id={eating.item} /></span>}
    {said
      ? typeof said === 'string'
        ? <span className="play-companion-say break-keep" role="status">{said}</span>
        : <span className="play-companion-say play-companion-say-en break-keep" role="status" lang="en"><b>{said.en}</b><small lang="ko">{said.ko}</small></span>
      : stroke
        ? <span className="play-companion-say play-companion-say-en play-stroke-say break-keep" role="status" lang="en" data-part={stroke.part}><b>{STROKE_PHRASES[stroke.part][stroke.level].en}</b><small lang="ko">{STROKE_PHRASES[stroke.part][stroke.level].ko}</small></span>
        : spoken?.shown
          ? (spoken.phrase.en
            ? <span className="play-companion-say play-companion-say-en break-keep" role="status" lang="en"><b>{spoken.phrase.en}</b><small lang="ko">{spoken.phrase.ko}</small></span>
            : <span className="play-companion-say play-companion-recall break-keep" role="status">{spoken.phrase.ko}</span>)
          // 혼잣말·혼자 놀기는 저절로 생기므로 화면 읽기 알림(role=status)을 내지 않는다
          : idleShow && <span className="play-companion-say play-companion-say-en play-idle-say break-keep" data-idle={idleShow.act.kind} lang="en"><b>{idleShow.act.phrase.en}</b><small lang="ko">{idleShow.act.phrase.ko}</small></span>}
    {favourite && <span className="play-fav-burst" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <Heart key={index} size={18} style={{ '--fv-a': `${index * 60}deg` } as React.CSSProperties} />)}</span>}
    {pet > 0 && <span className="play-dragon-hearts" key={pet} aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Heart key={index} size={20} style={{ '--ht-x': `${10 + index * 18}%`, '--ht-d': `${index * 80}ms` } as React.CSSProperties} />)}</span>}
    {evolveTurn && <PlayBurst big pieces={20} />}
    {evolveTurn && <span className="play-dragon-evolved break-keep" role="status">변신했어요!</span>}
  </button>
  {evolveTurn && <EvolveScene state={state} onDone={() => setEvolved(false)} />}
  </>
}

/** 진화 연출(약 3.4초): 어두워짐 → 이전 모습 흔들림 → 번쩍 → 새 모습 등장 → 이름 카드. 건너뛰기 가능, 동작 줄이기에서는 페이드만. */
export function EvolveScene({ state, onDone }: { state: CompanionState; onDone: () => void }) {
  const { companion, stage } = state
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const timer = setTimeout(() => done.current(), 3600)
    return () => clearTimeout(timer)
  }, [])
  return <div className="play-evolve" role="dialog" aria-modal="false" aria-label={`${companion.name} 진화`} style={{ '--cp-color': companion.color } as React.CSSProperties}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {stage > 1 && <img className="play-evolve-old" src={`/kids/${companion.art}-${stage - 1}.webp`} alt="" aria-hidden="true" draggable={false} />}
    <span className="play-evolve-flash" aria-hidden="true" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="play-evolve-new" src={`/kids/${companion.art}-${stage}.webp`} alt="" aria-hidden="true" draggable={false} />
    <p className="play-evolve-card break-keep" role="status"><small>{stage}단계</small><b>{companion.stageNames[stage - 1]}</b>{COMPANION_PHRASES[companion.id][stage - 1] && <span className="play-evolve-phrase break-keep">새로 배운 말 <q lang="en">{COMPANION_PHRASES[companion.id][stage - 1].en}</q></span>}{state.next ? <span className="play-evolve-next">다음: {state.next}</span> : <span className="play-evolve-next">마지막 단계까지 자랐어요!</span>}</p>
    <button type="button" className="play-evolve-skip" onClick={onDone}>건너뛰기</button>
  </div>
}

/** 동료 도감 + 고르기 + 훈련 현황 + 둥지 꾸미기 */
export function CompanionBook({ growth, states, active, onPick, equipped, onToggle, childId }: { growth: PlayGrowth; states: CompanionState[]; active: CompanionState | null; onPick: (id: CompanionId) => void; equipped: readonly DecorationId[]; onToggle: (id: DecorationId) => void; childId?: string }) {
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought] = useGranted(childId, 'bought')
  const decor = decorationStates(growth, [...gifts, ...events, ...bought])
  const wearable = decor.filter(state => state.decoration.place === 'wear')
  const open = wearable.filter(state => state.unlocked).length
  const met = states.filter(state => state.stage > 0).length
  const [bookOpen, setBookOpen] = useState(false)
  return <section className="play-companions" aria-labelledby="play-companions-title">
    <h3 id="play-companions-title" className="break-keep"><EnKo en="Buddy book" ko="동료 도감" /> <em>{met}/{states.length}</em></h3>
    <button type="button" className="play-book-toggle break-keep" aria-expanded={bookOpen} aria-controls="play-companion-book" onClick={() => setBookOpen(open => !open)}>
      <BookOpen size={20} aria-hidden="true" />{bookOpen ? <EnKo en="Close buddy book" ko="동료 도감 닫기" /> : <EnKo en="Open buddy book" ko="동료 도감 열기" />}{active && !bookOpen && <small><EnKo en={`Now with ${COMPANION_EN[active.companion.id] ?? active.companion.name}`} ko={`지금 ${active.companion.name}${josa(active.companion.name, '과', '와')} 함께해요`} /></small>}
    </button>
    <ul className="play-companion-list" id="play-companion-book" hidden={!bookOpen}>
      {states.map(state => {
        const { companion, stage } = state
        const ready = companion.hasArt && stage > 0
        const chosen = active?.companion.id === companion.id
        return <li key={companion.id} data-companion={companion.id} data-tier={ready ? stage : undefined} data-ready={ready || undefined} data-chosen={chosen || undefined} style={{ '--cp-color': companion.color } as React.CSSProperties}>
          <button type="button" disabled={!ready} aria-pressed={ready ? chosen : undefined} onClick={() => { if (!chosen) onPick(companion.id); sfx(companion.voice) }} aria-label={ready ? `${companion.name} ${stage}단계 ${companion.stageNames[stage - 1]}${chosen ? ' — 함께하는 중' : ' — 함께하기'}` : `${companion.name} — ${companion.hasArt ? state.next : '곧 만나요'}`}>
            <span className="play-companion-face">
              {ready
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={`/kids/${companion.art}-${stage}.webp`} alt="" aria-hidden="true" draggable={false} />
                : companion.hasArt
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img className="play-companion-shadow" src={`/kids/${companion.art}-1.webp`} alt="" aria-hidden="true" draggable={false} />
                  : <Lock size={30} aria-hidden="true" />}
            </span>
            <b className="break-keep">{companion.name} <span className="play-companion-age" data-age={companion.age}>{AGE_LABEL[companion.age]}</span></b>
            <small className="break-keep">{ready ? companion.stageNames[stage - 1] : companion.hasArt ? '알을 기다려요' : '곧 만나요'}</small>
            {ready && <span className="play-companion-steps" aria-hidden="true">{companion.stageNames.map((name, index) => <i key={name} data-done={index < stage || undefined} />)}</span>}
            <span className="play-companion-train break-keep">{companion.training} <em>{state.trained}</em>{companion.measure === 'words' ? '개' : '번'}{state.today > 0 && <> · 오늘 +{state.today}</>}</span>
            {state.next && stage > 0 && companion.id !== 'dragon' && <span className="play-companion-meter" role="progressbar" aria-label={`${companion.name} 다음 단계까지`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}><span style={{ width: `${Math.round(state.progress * 100)}%` }} /></span>}
            {state.next && <span className="play-companion-next break-keep">{state.next}</span>}
            {chosen && <span className="play-companion-badge"><Check size={16} aria-hidden="true" />함께하는 중</span>}
          </button>
        </li>
      })}
    </ul>
    <h4 className="break-keep"><EnKo en="Dress up" ko="동료 꾸미기" /> <em>{open}/{wearable.length}</em> <small><EnKo en={`Up to ${MAX_EQUIPPED}`} ko={`최대 ${MAX_EQUIPPED}개`} /></small></h4>
    <p className="play-decor-where break-keep"><EnKo en="Home items go in the buddy home, garden items in your garden" ko="집 아이템은 동료의 집, 정원 아이템은 나의 정원에 놓아요" /></p>
    <ul className="play-decor-list">
      {wearable.map(({ decoration, unlocked, left }) => {
        const on = equipped.includes(decoration.id)
        return <li key={decoration.id} data-tier={decoration.tier} data-unlocked={unlocked || undefined}>
          <button type="button" data-on={on || undefined} disabled={!unlocked} aria-pressed={unlocked ? on : undefined} onClick={() => { onToggle(decoration.id); sfx(on ? 'unwear' : `wear-${decoration.tier}`) }} aria-label={unlocked ? `${TIER_NAMES[decoration.tier]} 등급 ${decoration.name} ${on ? '벗기' : '입히기'}` : `${TIER_NAMES[decoration.tier]} 등급 ${decoration.name} — ${decoration.rule.kind === 'event' ? ruleText(decoration.rule) : `${ruleText(decoration.rule)}, ${left} 남음`}`}>
            <span className="play-decor-icon">{unlocked ? <DecorArt id={decoration.id} /> : <Lock size={18} aria-hidden="true" />}</span>
            <b className="break-keep" lang="en">{DECORATION_EN[decoration.id]}</b>
            <span className="play-decor-tier" lang="en">{TIER_NAMES_EN[decoration.tier]}</span>
            <small className="break-keep" lang="en">{unlocked ? on ? 'Wearing' : 'Wear' : (decoration.rule.kind === 'event' ? ruleTextEn(decoration.rule) : `${ruleTextEn(decoration.rule)} · ${left} left`)}</small>
          </button>
        </li>
      })}
    </ul>
    <p className="play-companions-note break-keep"><BookOpen size={16} aria-hidden="true" /> <EnKo en="Buddies grow when you play their games. Pet and dress them up anytime." ko="동료는 담당 놀이를 할 때만 자라요. 쓰다듬기와 꾸미기는 언제든 할 수 있어요." /></p>
  </section>
}

/** 주간 응원 상자: 한 주 3일 놀면 한 번 열린다. 내용은 앨범의 다음 카드(정해진 순서 — 뽑기 아님). */
export function WeeklyBox({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const key = childId ? `everyen-play-box:${childId}` : null
  const [opened, setOpened] = useState<number[]>([])
  const [justOpened, setJustOpened] = useState(false)
  useEffect(() => {
    if (!key) return
    try { setOpened(cleanOpened(JSON.parse(localStorage.getItem(key) ?? '[]'))) } catch { /* 저장소 없음 */ }
  }, [key])
  const box = weeklyBox(growth, opened)
  // 상자 열기 축하는 차례표 3순위 — 진화·도장 연출이 진행 중이면 그 뒤에 터진다
  const boxTurn = useCelebrationTurn('weekly-box', justOpened, 3)
  useEffect(() => {
    if (!boxTurn) return
    const timer = setTimeout(() => finishCelebration('weekly-box'), 1800)
    return () => clearTimeout(timer)
  }, [boxTurn])
  if (box.weekId === null) return null
  const open = () => {
    if (!box.ready || box.weekId === null) return
    const next = [...opened, box.weekId]
    setOpened(next); setJustOpened(true); sfx('gift')
    if (key) { try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* 저장소 없음 */ } }
  }
  const art = COMPANIONS.find(companion => companion.id === box.card.companion)!
  return <section className="play-weekly-box" aria-labelledby="play-weekly-box-title" data-ready={box.ready || undefined} data-opened={box.openedThisWeek || undefined}>
    <h3 id="play-weekly-box-title" className="break-keep">주간 응원 상자 <em>카드 {box.collected}/{CHEER_CARDS.length}</em></h3>
    {box.openedThisWeek
      ? <div className="play-cheer-card" data-new={justOpened || undefined} style={{ '--cp-color': art.color } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/kids/${art.art}-${box.card.season === 2 ? 5 : 3}.webp`} alt="" aria-hidden="true" draggable={false} />
          <p className="break-keep" role={justOpened ? 'status' : undefined}><b>{art.name}{box.card.season === 2 && <small> · 두 번째 앨범</small>}</b>{box.card.line}{box.albumDone && <em className="play-cheer-done">첫 앨범 완성! 다음 주부터 두 번째 앨범이 시작돼요</em>}</p>
          {boxTurn && <PlayBurst pieces={16} />}
        </div>
      : <button type="button" className="play-weekly-box-btn" disabled={!box.ready} onClick={open} aria-label={box.ready ? '주간 응원 상자 열기' : `주간 응원 상자 — 이번 주 ${box.daysLeft}일 더 놀면 열려요`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kids/decor-treasure.webp" alt="" aria-hidden="true" draggable={false} />
          <span className="break-keep">{box.ready ? <><Gift size={18} aria-hidden="true" /> 열어 보기</> : <><Lock size={16} aria-hidden="true" /> 이번 주 {box.daysLeft}일 더 놀면 열려요</>}</span>
        </button>}
  </section>
}

/** 모험 일지 도장: 누적 논 날(연속 아님)이 문턱에 닿으면 확정 도장. 새 도장은 이 기기에서 한 번 쾅 찍힌다. */
export function DayStampBook({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const days = growth.playDays ?? 0
  const { stamps, next, left } = dayStamps(days)
  const got = stamps.filter(item => item.got).length
  const [fresh, setFresh] = useState(0)
  useEffect(() => {
    if (!childId) return
    const key = `everyen-play-stamps:${childId}`
    try {
      const seen = Number(localStorage.getItem(key) ?? 0)
      if (got > seen) { localStorage.setItem(key, String(got)); if (seen > 0) setFresh(got) }
    } catch { /* 저장소 없음 */ }
  }, [childId, got])
  const stampTurn = useCelebrationTurn('stamps', fresh > 0, 2)
  useEffect(() => {
    if (!stampTurn) return
    sfx('stamp')
    const tier = stamps[fresh - 1]?.tier ?? 1
    if (tier >= 2) sfxVoice('chime', tier >= 4 ? 5 : tier >= 3 ? 3 : 1)
    const timer = setTimeout(() => setFresh(0), 1600)
    return () => clearTimeout(timer)
  }, [stampTurn]) // eslint-disable-line react-hooks/exhaustive-deps
  if (days === 0) return null
  return <section className="play-stamps" aria-labelledby="play-stamps-title">
    <h3 id="play-stamps-title" className="break-keep">모험 일지 <em>논 날 {days}일</em></h3>
    <ol className="play-stamp-list">
      {stamps.map(({ stamp, got: on, tier }, index) => <li key={stamp.at} data-got={on || undefined} data-tier={tier} data-fresh={(stampTurn && fresh === index + 1) || undefined} aria-label={on ? `${stamp.name} 도장 — ${stamp.at}일` : `${stamp.name} — 논 날 ${stamp.at}일이면 찍혀요`}>
        <span className="play-stamp-mark" aria-hidden="true">{on ? <Stamp size={20} /> : <Lock size={14} />}</span>
        <small className="break-keep">{stamp.at}일</small>
      </li>)}
    </ol>
    <p className="play-stamps-note break-keep">{next ? `「${next.name}」까지 ${left}일 — 쉬어도 줄지 않아요` : '모든 도장을 모았어요!'}</p>
    {stampTurn && <PlayBurst pieces={14} />}
    <GiftPick growth={growth} childId={childId} />
  </section>
}

/** 도장 선물 고르기: 도장마다 곧 열릴 꾸미기 둘 중 하나를 직접 고른다(정해진 후보 · 뽑기 없음) */
function GiftPick({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const [granted, grant] = useGranted(childId)
  const [last, setLast] = useState<DecorationId | null>(null)
  const { pending, offer } = giftPick(growth, granted)
  if (!childId) return null
  if (pending === 0 || offer.length === 0) return last
    ? <p className="play-gift-done break-keep" role="status"><DecorArt id={last} /> {DECORATIONS_BY_ID[last].name}{josa(DECORATIONS_BY_ID[last].name, '을', '를')} 받았어요! {USE_WHERE[DECORATIONS_BY_ID[last].place]}</p>
    : null
  return <div className="play-gift-pick" role="group" aria-labelledby="play-gift-pick-title">
    <p id="play-gift-pick-title" className="break-keep"><Gift size={18} aria-hidden="true" /> <EnKo en="Pick a stamp gift" ko="도장 선물 고르기" />{pending > 1 && <small> {pending}</small>}</p>
    <div className="play-gift-options">
      {offer.map(id => <button key={id} type="button" data-tier={DECORATIONS_BY_ID[id].tier} onClick={() => { grant(id); setLast(id); sfx(`wear-${DECORATIONS_BY_ID[id].tier}`) }} aria-label={`${TIER_NAMES[DECORATIONS_BY_ID[id].tier]} 등급 ${DECORATIONS_BY_ID[id].name} 고르기`}>
        <DecorArt id={id} />
        <b className="break-keep" lang="en">{DECORATION_EN[id]}</b>
        <small className="break-keep" lang="en">{TIER_NAMES_EN[DECORATIONS_BY_ID[id].tier]}</small>
      </button>)}
    </div>
  </div>
}

/* 계절·명절 이벤트(주간 보상 길 · 영어 미션)는 PlaySeasonTrack.tsx 로 옮겼다 */

/** 동료 이름 짓기: 보이는 레이블 · 최대 10자 · 비우면 기본 이름 */
function PetNamer({ id, fallback, name, onSave }: { id: CompanionId; fallback: string; name: string | null; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState(name ?? '')
  const inputId = `play-petname-${id}`
  return <form className="play-petname" onSubmit={event => { event.preventDefault(); onSave(draft) }}>
    <label htmlFor={inputId} className="break-keep"><EnKo en="My buddy’s name" ko="내 동료 이름" /> <small><EnKo en={`(now: ${COMPANION_EN[id] ?? fallback})`} ko={`(기본: ${fallback})`} /></small></label>
    <div>
      <input id={inputId} type="text" value={draft} maxLength={PET_NAME_MAX} onChange={event => setDraft(event.target.value)} autoComplete="off" />
      <button type="submit" className="break-keep"><EnKo en="Save name" ko="이름 짓기" /></button>
    </div>
  </form>
}

/** 금화 숫자를 from → to 로 굴린다(약 0.9초). 움직임 줄이기에서는 바로 바뀐다(페이드만). */
function useCountUp(to: number, from: number | null): number {
  const [shown, setShown] = useState(to)
  useEffect(() => {
    if (from === null || from >= to || typeof window === 'undefined') { setShown(to); return }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(to); return }
    let frame = 0
    const start = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900)
      setShown(Math.round(from + (to - from) * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [to, from])
  return shown
}

/** 금화 한 닢(그림 대신 CSS 원형 — 이모지 없음) */
export function CoinMark({ size = 22 }: { size?: number }) {
  return <i className="play-coin" style={{ width: size, height: size }} aria-hidden="true" />
}

/** 금화 지갑 + 상점: 실제 놀이로 번 금화가 날아 들어오고(+N), 고정가로 꾸미기를 산다. 산 아이템은 상자에서 튀어나온다.
 * 성장 허브 안(useHubWallet)이면 잔액은 허브 머리 지갑 하나만 보인다 — 여기는 「+N」·「-N」 변화만 남기고 잔액 숫자는 그리지 않는다. */
export function CoinShop({ growth, childId }: { growth: PlayGrowth; childId?: string }) {
  const inHub = useHubWallet()
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [bought, buy] = useGranted(childId, 'bought')
  const [paid, recordPaid] = usePaid(childId)
  const cared = useOtherSpent(childId)
  const earned = coinsEarned(growth)
  const balance = coinBalance(growth, bought, cared, paid)
  const [day, setDay] = useState<number | null>(null)
  useEffect(() => { setDay(dayNumber(new Date())) }, [])
  const [seen, setSeen] = useState<number | null>(null)
  const [gain, setGain] = useState(0)
  const [justBought, setJustBought] = useState<DecorationId | null>(null)
  const [spend, setSpend] = useState(0)
  useEffect(() => {
    if (!childId) return
    const key = COINS_SEEN_KEY(childId)
    try {
      // 이미 보여 준 최고치 위로 늘어난 만큼만 연출한다 — 동기화·재방문·서버 재계산으로 같은 +N 이 다시 날아오지 않게(최고치는 낮추지 않는다)
      const show = coinGainToShow(localStorage.getItem(key), earned.total)
      if (show.write) localStorage.setItem(key, String(show.seen))
      if (show.gain > 0) { setSeen(Math.max(0, earned.total - show.gain - decorSpent(bought, paid) - cared)); setGain(show.gain); sfx('coin') }
    } catch { /* 저장소 없음 */ }
  }, [childId, earned.total]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!gain) return
    const timer = setTimeout(() => setGain(0), 1800)
    return () => clearTimeout(timer)
  }, [gain])
  useEffect(() => {
    if (!justBought) return
    const timer = setTimeout(() => { setJustBought(null); setSpend(0) }, 2200)
    return () => clearTimeout(timer)
  }, [justBought])
  const shown = useCountUp(balance, seen)
  if (!childId) return null
  const owned = decorationStates(growth, [...gifts, ...events, ...bought]).filter(entry => entry.unlocked).map(entry => entry.decoration.id)
  const sale = day === null ? [] : weeklySale(weekOfDay(day)).filter(entry => !owned.includes(entry.id))
  const items = shopItems(growth, [...gifts, ...events], bought, cared, paid).filter(entry => !sale.some(onSale => onSale.id === entry.id)).slice(0, 6)
  const purchase = (id: DecorationId, price: number) => { recordPaid(id, price); buy(id); setJustBought(id); setSpend(price); sfx(`wear-${DECORATIONS_BY_ID[id].tier}`) }
  return <section className="play-shop" aria-labelledby="play-shop-title">
    <div className="play-wallet" data-gain={gain > 0 || undefined} data-spend={spend > 0 || undefined} data-hub={inHub || undefined}>
      <h3 id="play-shop-title" className="break-keep"><EnKo en="Coin shop" ko="금화 상점" /></h3>
      {!inHub && <p className="play-wallet-count" aria-live="polite"><CoinMark size={28} /><b>{shown}</b><span className="sr-only">금화</span></p>}
      {gain > 0 && <span className="play-wallet-gain" aria-hidden="true">+{gain}{Array.from({ length: Math.min(8, gain) }, (_, index) => <CoinMark key={index} size={18} />)}</span>}
      {spend > 0 && <span className="play-wallet-spend" aria-hidden="true">-{spend}</span>}
      <small className="play-wallet-how break-keep"><EnKo en={`1 play +${COIN_RULES.play} · New word +${COIN_RULES.word} · Play day +${COIN_RULES.day}`} ko={`놀이 1번 +${COIN_RULES.play} · 기억한 낱말 +${COIN_RULES.word} · 논 날 +${COIN_RULES.day} — 쉬어도 줄지 않아요`} /></small>
    </div>
    {sale.length > 0 && day !== null && <div className="play-sale" role="group" aria-labelledby="play-sale-title">
      <p id="play-sale-title" className="play-sale-title break-keep"><b><EnKo en="Weekly deal" ko="이번 주 특가" /></b><span className="play-sale-left"><EnKo en={`${saleDaysLeft(day)} days left`} ko={`${saleDaysLeft(day)}일 남음`} /></span></p>
      <ul className="play-sale-list">
        {sale.map(({ id, price, salePrice }) => { const affordable = balance >= salePrice; return <li key={id} data-tier={DECORATIONS_BY_ID[id].tier}>
          <button type="button" disabled={!affordable} onClick={() => purchase(id, salePrice)} aria-label={affordable ? `이번 주 특가 ${DECORATIONS_BY_ID[id].name} 금화 ${salePrice}개로 사기(원래 ${price}개)` : `이번 주 특가 ${DECORATIONS_BY_ID[id].name} — 금화 ${salePrice - balance}개 더 모으면 살 수 있어요`}>
            <span className="play-shop-art"><DecorArt id={id} /></span>
            <b className="break-keep" lang="en">{DECORATION_EN[id]}</b>
            <span className="play-sale-price"><s>{price}</s><CoinMark size={16} />{salePrice}</span>
          </button>
        </li> })}
      </ul>
    </div>}
    {items.length > 0
      ? <ul className="play-shop-list">
          {items.map(({ id, price, affordable }) => <li key={id} data-tier={DECORATIONS_BY_ID[id].tier}>
            <button type="button" disabled={!affordable} onClick={() => purchase(id, price)} aria-label={affordable ? `${PLACE_LABEL[DECORATIONS_BY_ID[id].place]} 아이템 ${DECORATIONS_BY_ID[id].name} 금화 ${price}개로 사기` : `${PLACE_LABEL[DECORATIONS_BY_ID[id].place]} 아이템 ${DECORATIONS_BY_ID[id].name} — 금화 ${price - balance}개 더 모으면 살 수 있어요`}>
              <span className="play-shop-art"><DecorArt id={id} /></span>
              <b className="break-keep" lang="en">{DECORATION_EN[id]}</b>
              <span className="play-shop-place break-keep" data-place={DECORATIONS_BY_ID[id].place} lang="en">{PLACE_EN[DECORATIONS_BY_ID[id].place]}</span>
              <span className="play-shop-price"><CoinMark size={16} />{price}</span>
            </button>
          </li>)}
        </ul>
      : <p className="play-shop-empty break-keep"><EnKo en="You got every item in the shop!" ko="상점의 아이템을 모두 모았어요!" /></p>}
    {justBought && <div className="play-shop-got" role="status">
      <span className="play-shop-got-art"><DecorArt id={justBought} /></span>
      <p className="break-keep"><EnKo en={<>You got <b>{DECORATION_EN[justBought]}</b>! {USE_WHERE_EN[DECORATIONS_BY_ID[justBought].place]}</>} ko={`${DECORATIONS_BY_ID[justBought].name}${josa(DECORATIONS_BY_ID[justBought].name, '을', '를')} 샀어요! ${USE_WHERE[DECORATIONS_BY_ID[justBought].place]}`} /></p>
      <PlayBurst pieces={12} />
    </div>}
  </section>
}


/** 일기: 오늘 실제 놀이 횟수를 날짜별로 남긴다(기기 저장 · 최근 14일) */
function useDiary(childId: string | undefined, growth: PlayGrowth, today: number) {
  const [log, setLog] = useState(() => cleanDiary(null))
  const counts = SKILL_LIST.map(skill => growth.skills[skill].today).join(',')
  useEffect(() => {
    if (!childId) return
    const key = `everyen-play-diary:${childId}`
    let saved = cleanDiary(null)
    try { saved = cleanDiary(JSON.parse(localStorage.getItem(key) ?? '{}')) } catch { /* 저장소 없음 */ }
    const next = recordDiaryDay(saved, today, growth)
    if (!sameDiary(saved, next)) { try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* 저장소 없음 */ } }
    setLog(next)
  }, [childId, today, counts]) // eslint-disable-line react-hooks/exhaustive-deps
  return log
}
const SKILL_LIST = ['listen', 'speak', 'read', 'write'] as const

/** 보이는 글은 영어, 화면 읽기는 한국어 — 섬 1~3 아이 화면 언어 규칙(가로 패드) */
const EnKo = ({ en, ko }: { en: React.ReactNode; ko: React.ReactNode }) => <><span lang="en" aria-hidden="true">{en}</span><span className="kids-sr">{ko}</span></>
const COMPANION_EN: Record<string, string> = { dragon: 'English Dragon', lumi: 'Lumi', momo: 'Momo', kiko: 'Kiko', nova: 'Nova', sera: 'Sera', mina: 'Mina', doha: 'Doha', jun: 'Jun', ara: 'Ara', rio: 'Rio' }
const CARE_EN: Record<string, string> = { cookie: 'Star cookie', berries: 'Sparkle berries', milk: 'Ribbon milk', cake: 'Rainbow cake', ball: 'Bouncy ball', yarn: 'Jingle yarn', duck: 'Crown duck', wand: 'Star wand' }
const TOY_EN: Record<string, string> = { ball: 'Fetch', yarn: 'Yarn roll', duck: 'Duck bath', wand: 'Star magic' }

/** 돌봄 독 단추(무대 바로 아래, 이 순서) */
type CareDockId = 'snack' | 'toy' | 'trick' | 'wish'
const CARE_DOCK: readonly { id: CareDockId; label: string; en: string }[] = [
  { id: 'snack', label: '간식', en: 'Snacks' },
  { id: 'toy', label: '장난감', en: 'Toys' },
  { id: 'trick', label: '재주', en: 'Tricks' },
  { id: 'wish', label: '부탁', en: 'Wish' },
]

function CareArt({ id }: { id: CareId }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-care-art" src={`/kids/care-${id}.webp`} alt="" aria-hidden="true" draggable={false} />
}

/** 동료 돌보기: 금화로 간식·장난감을 주면 둥지의 동료가 받아 먹고 논다. 기분은 오늘 돌봄으로만 오르고 떨어지지 않는다. */
export function PetCare({ growth, childId, companionName }: { growth: PlayGrowth; childId?: string; companionName?: string }) {
  // 성장 허브 안이면 금화 잔액은 허브 머리 지갑 하나만 보인다(제목 옆 금액을 겹쳐 그리지 않는다)
  const inHub = useHubWallet()
  const [careStore, add] = useCare(childId)
  const care = careStore.log
  const balance = useWallet(growth, childId)
  const [today] = useState(() => dayNumber(new Date()))
  const [given, setGiven] = useState<{ id: CareId; n: number } | null>(null)
  const companion = COMPANIONS.find(entry => entry.name === companionName) ?? null
  const [petName, savePetName] = usePetName(childId, companion?.id ?? 'dragon')
  const diary = useDiary(childId, growth, today)
  const buddy = useActiveBuddy()
  // 오늘의 부탁(금화·성장 미산입) — 「이거예요!」로 맞히거나, 돌봄 칸에서 그 물건을 주어도 들어준 것이 된다
  const wish = usePetWish(childId, companion?.id ?? null, today)
  // 장난감 놀이(10초 이내, 성장·기분·금화 미산입) — 한 번 준 장난감은 언제든 다시 논다
  const [toyPlay, setToyPlay] = useState<ToyId | null>(null)
  // 키보드·스위치(Enter·Space — 클릭 횟수 0)로 열었으면 시간 제한 없이 논다(PetToyPlay)
  const [toyKeyboard, setToyKeyboard] = useState(false)
  const openToy = (id: ToyId, keyboard: boolean) => { setToyKeyboard(keyboard); setToyPlay(id) }
  const lastToy = useRef<ToyId | null>(null)
  useEffect(() => {
    if (toyPlay) { lastToy.current = toyPlay; return }
    const back = lastToy.current
    if (!back) return
    lastToy.current = null
    const timer = setTimeout(() => document.getElementById(`play-toy-shelf-${back}`)?.focus(), 0)
    return () => clearTimeout(timer)
  }, [toyPlay])
  // 「영어로 부르기」 명령에 맞춘 큰 무대 동작
  const [act, setAct] = useState<{ action: PetAction; n: number } | null>(null)
  const actTurn = useRef(0)
  useEffect(() => {
    if (!act) return
    const timer = setTimeout(() => setAct(null), ACTION_MS)
    return () => clearTimeout(timer)
  }, [act])
  const doAct = (action: PetAction) => {
    setToyPlay(null); setAct(null)
    const n = ++actTurn.current
    requestAnimationFrame(() => setAct({ action, n }))
  }
  // 돌봄 독: 무대 바로 아래 큰 단추 넷(간식 · 장난감 · 재주 · 부탁) — 누른 칸 하나만 그 아래에 열린다. 처음에는 오늘의 부탁
  const [pane, setPane] = useState<CareDockId | null>('wish')
  if (!childId || !companionName) return null
  // 하트는 「오늘 받은 돌봄」 수 — 큰 무대·둥지의 표정 말풍선도 이 값 하나로 정한다(companion-phrases careMoodLine)
  const hearts = moodToday(care, today)
  const ownedToys = toysOwned(careStore)
  const give = (id: CareId, price: number, keyboard = false) => {
    if (balance < price) return
    add({ item: id, day: today })
    setGiven(prev => ({ id, n: (prev?.n ?? 0) + 1 }))
    emitCare(id)
    sfx(CARE_ITEMS.find(item => item.id === id)!.kind === 'snack' ? 'feed' : 'flip')
    if (wish.wish?.want === id) wish.grant()
    if (isToy(id)) openToy(id, keyboard)
  }
  const onStage = buddy && buddy.state.companion.name === companionName ? buddy : null
  const toyArt = onStage ? { art: `/kids/${onStage.state.companion.art}-${onStage.state.stage}.webp`, color: onStage.state.companion.color } : companion ? { art: `/kids/${companion.art}-1.webp`, color: companion.color } : null
  const toyGame = toyPlay && toyArt
    ? <PetToyPlay
        key={toyPlay}
        toy={toyPlay}
        petArt={toyArt.art}
        petName={petName ?? companionName}
        color={toyArt.color}
        onClose={() => setToyPlay(null)}
        keyboard={toyKeyboard}
      />
    : null
  const careButton = (item: (typeof CARE_ITEMS)[number]) => <li key={item.id} data-kind={item.kind}>
    <button type="button" disabled={balance < item.price} onClick={event => give(item.id, item.price, event.detail === 0)} data-given={(given?.id === item.id) || undefined} key={given?.id === item.id ? given.n : 0} aria-label={balance >= item.price ? `${item.name} 주기 — 금화 ${item.price}개` : `${item.name} — 금화 ${item.price - balance}개 더 모으면 줄 수 있어요`}>
      <span className="play-care-item"><CareArt id={item.id} /></span>
      <b className="break-keep" lang="en">{CARE_EN[item.id] ?? item.name}</b>
      <span className="play-shop-price"><CoinMark size={14} />{item.price}</span>
    </button>
  </li>
  const hasWish = !!toyArt && !!wish.wish
  const openPane = pane === 'wish' && !hasWish ? 'snack' : pane
  const dockHint: Record<CareDockId, string> = {
    snack: `${CARE_ITEMS.filter(item => item.kind === 'snack').length}가지`,
    toy: `${CARE_ITEMS.filter(item => isToy(item.id) && ownedToys.has(item.id)).length}/${Object.keys(TOY_GAMES).length} 가짐`,
    trick: `${companion ? commandsFor(companion.id, growth.skills.speak.total).length : 0}개 배움`,
    wish: wish.done ? '들어줬어요' : '오늘 하나',
  }
  const dockHintEn: Record<CareDockId, string> = {
    snack: `${CARE_ITEMS.filter(item => item.kind === 'snack').length} kinds`,
    toy: `${CARE_ITEMS.filter(item => isToy(item.id) && ownedToys.has(item.id)).length}/${Object.keys(TOY_GAMES).length} owned`,
    trick: `${companion ? commandsFor(companion.id, growth.skills.speak.total).length : 0} learned`,
    wish: wish.done ? 'Done!' : 'One today',
  }
  const nameEn = petName ?? (companion ? COMPANION_EN[companion.id] ?? companionName : companionName)
  return <section className="play-care" aria-labelledby="play-care-title">
    <h3 id="play-care-title" className="break-keep"><EnKo en={`Care for ${companion ? COMPANION_EN[companion.id] ?? companionName : companionName}`} ko={`${companionName} 돌보기`} />{!inHub && <> <em><EnKo en={`Coins ${balance}`} ko={`금화 ${balance}`} /></em></>}</h3>
    <div className="play-care-mood" role="meter" aria-valuemin={0} aria-valuemax={CARE_HEARTS} aria-valuenow={hearts} aria-label={careHeartsLabel(hearts)}>
      {Array.from({ length: CARE_HEARTS }, (_, index) => <Heart key={index} size={22} data-on={index < hearts || undefined} data-pop={(given && index === hearts - 1) || undefined} aria-hidden="true" />)}
      <b className="break-keep" lang="en" aria-hidden="true">Care today {hearts}/{CARE_HEARTS}</b>
    </div>
    {onStage && <div className="play-buddy-stage" data-playing={toyGame ? true : undefined} style={{ '--cp-color': onStage.state.companion.color } as React.CSSProperties}>
      {toyGame ?? <div className="play-pet-act" data-act={act?.action} data-wish={wish.joy !== null || undefined}>
        <CompanionPet state={onStage.state} childId={childId} equipped={onStage.equipped} growth={growth} idle={!act && wish.joy === null} />
        {wish.joy !== null && <span key={wish.joy} className="play-wish-stage-hearts" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <Heart key={index} size={26} style={{ '--wh-x': `${8 + index * 12}%`, '--wh-d': `${index * 70}ms` } as React.CSSProperties} />)}</span>}
      </div>}
      <p className="play-buddy-stage-name break-keep"><b>{nameEn}</b> <small><EnKo en={`Stage ${onStage.state.stage}`} ko={`${onStage.state.stage}단계 ${onStage.state.companion.stageNames[onStage.state.stage - 1]}`} /></small></p>
    </div>}
    <div className="play-care-dock" role="group" aria-label={`${petName ?? companionName}${josa(petName ?? companionName, '과', '와')} 할 일`}>
      {CARE_DOCK.map(entry => <button key={entry.id} type="button" className="play-care-dock-btn" data-dock={entry.id} data-open={openPane === entry.id || undefined} data-done={(entry.id === 'wish' && wish.done) || undefined} aria-expanded={openPane === entry.id} aria-controls={`play-care-pane-${entry.id}`} disabled={entry.id === 'wish' && !hasWish} onClick={() => { setPane(openPane === entry.id ? null : entry.id); sfx('flip') }}>
        <span className="play-care-dock-art" aria-hidden="true">{entry.id === 'snack' ? <CareArt id="cookie" /> : entry.id === 'toy' ? <CareArt id="ball" /> : entry.id === 'trick' ? <PawPrint size={34} /> : <Gift size={34} />}</span>
        <b className="break-keep"><EnKo en={entry.en} ko={entry.label} /></b>
        <small className="break-keep"><EnKo en={dockHintEn[entry.id]} ko={dockHint[entry.id]} /></small>
      </button>)}
    </div>
    {given && CARE_ITEMS.find(item => item.id === given.id)?.kind === 'snack' && <div key={given.n} className="play-care-react" role="status">
      <b className="break-keep"><EnKo en={`Yum! ${nameEn} loved the ${CARE_EN[given.id] ?? 'snack'}!`} ko={`${petName ?? companionName}${josa(petName ?? companionName, '이', '가')} ${CARE_ITEMS.find(item => item.id === given.id)!.name}${josa(CARE_ITEMS.find(item => item.id === given.id)!.name, '을', '를')} 냠냠 맛있게 먹었어요!`} /></b>
    </div>}
    <div id="play-care-pane-wish" className="play-care-pane" data-pane="wish" hidden={openPane !== 'wish'}>
      {toyArt && <PetWishCard state={wish} petName={petName ?? companionName} petArt={toyArt.art} color={toyArt.color} />}
    </div>
    <div id="play-care-pane-snack" className="play-care-pane" data-pane="snack" hidden={openPane !== 'snack'}>
      <ul className="play-care-list">{CARE_ITEMS.filter(item => item.kind === 'snack').map(careButton)}</ul>
    </div>
    <div id="play-care-pane-trick" className="play-care-pane" data-pane="trick" hidden={openPane !== 'trick'}>
      {/* 새 재주 축하가 시작되면 재주 칸을 연다 — 닫힌(hidden) 칸 안에서 축하해 아이가 못 보는 일이 없게 */}
      {companion && <PetCommandPlay companionId={companion.id} petName={petName ?? companionName} onAct={doAct} speakTotal={growth.skills.speak.total} childId={childId} onCheer={() => setPane('trick')} />}
    </div>
    <div id="play-care-pane-toy" className="play-care-pane" data-pane="toy" hidden={openPane !== 'toy'}>
      <ul className="play-care-list">{CARE_ITEMS.filter(item => item.kind !== 'snack').map(careButton)}</ul>
      {!onStage && toyGame}
      <div className="play-toy-shelf" role="group" aria-labelledby="play-toy-shelf-title">
        <p id="play-toy-shelf-title" className="break-keep"><EnKo en="Toy play" ko="장난감 놀이" /><small><EnKo en="Toys you gave are free to play anytime" ko="한 번 준 장난감은 금화 없이 언제든 같이 놀 수 있어요" /></small></p>
        <ul>
          {CARE_ITEMS.filter(item => isToy(item.id)).map(item => {
            const id = item.id as ToyId
            const owned = ownedToys.has(id)
            return <li key={id}>
              <button id={`play-toy-shelf-${id}`} type="button" disabled={!owned || toyPlay === id} onClick={event => openToy(id, event.detail === 0)} aria-label={owned ? `${TOY_GAMES[id].title} 놀기 — ${item.name}` : `${TOY_GAMES[id].title} — ${item.name}${josa(item.name, '을', '를')} 한 번 주면 놀 수 있어요`}>
                <span className="play-toy-shelf-art"><CareArt id={id} /></span>
                <b className="break-keep" lang="en">{TOY_EN[id] ?? TOY_GAMES[id].title}</b>
                <small className="break-keep" lang="en">{toyPlay === id ? 'Playing' : owned ? 'Play' : 'Give once to open'}</small>
              </button>
            </li>
          })}
        </ul>
      </div>
    </div>
    <PetRecallPlay growth={growth} petName={petName ?? companionName} petArt={toyArt?.art} color={toyArt?.color} companionId={companion?.id} onAct={doAct} />
    {companion && <PetNamer key={`${companion.id}-${petName ?? ''}`} id={companion.id} fallback={companionName} name={petName} onSave={savePetName} />}
    <section className="play-diary" aria-labelledby="play-diary-title">
      <h4 id="play-diary-title" className="break-keep"><EnKo en="Our diary" ko="함께한 일기" /></h4>
      {(() => {
        const entries = diaryEntries(diary, care, today)
        return entries.length === 0
          ? <p className="break-keep"><EnKo en="Play or give a snack, and a day is written here." ko="놀이를 하거나 간식을 주면 여기에 하루씩 적혀요." /></p>
          : <ol>{entries.map(entry => <li key={entry.day} className="break-keep"><b><EnKo en={entry.dateEn} ko={entry.date} /></b> <q className="play-diary-voice"><EnKo en={entry.voiceEn} ko={entry.voice} /></q><small className="kids-sr">{entry.sentence}</small></li>)}</ol>
      })()}
    </section>
    <p className="play-care-note break-keep"><EnKo en={`Care makes ${nameEn} happy. Playing in English makes ${nameEn} grow.`} ko={`돌봄은 기분만 올려요. ${companionName}${josa(companionName, '이', '가')} 자라는 건 영어 놀이를 할 때예요.`} /></p>
  </section>
}
