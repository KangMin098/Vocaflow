// apps/web/src/lib/play-content/expedition.ts
// 「탐험」: 지금 함께하는 동료를 여섯 곳 중 한 곳으로 여행 보낸다(Finch 모험 방식).
// 떠난 뒤 실제로 논 날 또는 놀이 횟수가 5만큼 늘면 돌아와 기념품과 영어 엽서 한 장을 가져온다.
// 원칙: 잃는 것 없음(엽서는 앨범에 쌓이기만 한다) · 금화를 쓰지 않음 · 값은 모두 주입(시계를 읽지 않는다).

import type { PlayGrowth } from './growth'

export type PlaceId = 'word-forest' | 'sound-beach' | 'story-castle' | 'letter-mountain' | 'star-sky' | 'song-village'

export interface Postcard { en: string; ko: string }
export interface Place {
  id: PlaceId
  name: string
  /** 한 줄 소개 — 어떤 곳인지 */
  intro: string
  souvenir: string
  color: string
  /** 동료 단계 1–2: 짧고 쉬운 문장 */
  easy: readonly Postcard[]
  /** 동료 단계 3 이상: 조금 긴 문장 */
  hard: readonly Postcard[]
}

/** 돌아오기까지 필요한 실제 논 날 또는 놀이 횟수 */
export const TRIP_LENGTH = 5

export const PLACES: readonly Place[] = [
  { id: 'word-forest', name: '낱말 숲', intro: '나뭇잎마다 낱말이 적힌 숲', souvenir: '낱말 나뭇잎', color: '#5fbf7a',
    easy: [{ en: 'I see a big tree.', ko: '큰 나무가 보여.' }, { en: 'The leaf is green.', ko: '나뭇잎이 초록색이야.' }],
    hard: [{ en: 'I found a word on every leaf.', ko: '나뭇잎마다 낱말을 찾았어.' }, { en: 'A little bird sang in the forest.', ko: '작은 새가 숲에서 노래했어.' }] },
  { id: 'sound-beach', name: '소리 바닷가', intro: '파도가 영어 소리를 들려주는 바닷가', souvenir: '소리 조개껍데기', color: '#4fb3e8',
    easy: [{ en: 'I like the sea.', ko: '나는 바다가 좋아.' }, { en: 'The sand is warm.', ko: '모래가 따뜻해.' }],
    hard: [{ en: 'I can hear the waves say hello.', ko: '파도가 안녕 하는 소리가 들려.' }, { en: 'I put a shell to my ear.', ko: '조개껍데기를 귀에 대 봤어.' }] },
  { id: 'story-castle', name: '이야기 성', intro: '방마다 이야기책이 가득한 성', souvenir: '작은 열쇠', color: '#b08cff',
    easy: [{ en: 'The castle is tall.', ko: '성이 높아.' }, { en: 'I read a book.', ko: '책을 읽었어.' }],
    hard: [{ en: 'I opened a door with a tiny key.', ko: '작은 열쇠로 문을 열었어.' }, { en: 'The king told me a funny story.', ko: '왕이 재미있는 이야기를 해 줬어.' }] },
  { id: 'letter-mountain', name: '글자 산', intro: '돌마다 알파벳이 새겨진 산', souvenir: '알파벳 돌', color: '#e0a526',
    easy: [{ en: 'The hill is high.', ko: '언덕이 높아.' }, { en: 'I see the letter A.', ko: 'A 글자가 보여.' }],
    hard: [{ en: 'I climbed to the top today.', ko: '오늘 꼭대기까지 올라갔어.' }, { en: 'I wrote my name on a stone.', ko: '돌에 내 이름을 썼어.' }] },
  { id: 'star-sky', name: '별빛 하늘', intro: '밤마다 별이 반짝이는 하늘 섬', souvenir: '별 조각', color: '#5b6fe0',
    easy: [{ en: 'The moon is bright.', ko: '달이 밝아.' }, { en: 'I see a star.', ko: '별이 보여.' }],
    hard: [{ en: 'I made a wish on a falling star.', ko: '별똥별에 소원을 빌었어.' }, { en: 'The stars look like tiny lights.', ko: '별들이 작은 불빛 같아.' }] },
  { id: 'song-village', name: '노래 마을', intro: '모두가 영어 노래를 부르는 마을', souvenir: '작은 종', color: '#ff8f6b',
    easy: [{ en: 'I can sing.', ko: '나는 노래할 수 있어.' }, { en: 'We clap our hands.', ko: '우리는 손뼉을 쳐.' }],
    hard: [{ en: 'Everyone danced to a happy song.', ko: '모두 신나는 노래에 맞춰 춤췄어.' }, { en: 'I learned a new song with friends.', ko: '친구들과 새 노래를 배웠어.' }] },
]

/** 갈림길 선택 — 걸음(1~TRIP_LENGTH)마다 0 또는 1. 아직 고르지 않은 걸음은 null. */
export type PathChoice = 0 | 1 | null
export interface Trip { place: PlaceId; companionId: string; stage: number; startDays: number; startPlays: number; choices?: PathChoice[] }
export interface AlbumCard {
  place: PlaceId; companionId: string; souvenir: string; en: string; ko: string; n: number
  /** 고른 길에서 덧붙은 한 문장(없으면 갈림길을 고르지 않은 여행) */
  pathEn?: string; pathKo?: string
  /** 고른 길 스티커(길 이름) */
  stickers?: string[]
}

/** 갈림길에 나오는 길 — 어느 쪽도 손해가 없다(같은 엽서·같은 기념품 + 길마다 다른 한 문장·스티커). */
export interface TrailPath { id: string; name: string; sticker: string; en: string; ko: string }
export const TRAILS: readonly TrailPath[] = [
  { id: 'brook', name: '반짝이는 개울', sticker: '물방울 스티커', en: 'The water was cold and shiny.', ko: '물이 차갑고 반짝였어.' },
  { id: 'hill', name: '바람 부는 언덕', sticker: '바람개비 스티커', en: 'The wind blew my hair.', ko: '바람이 내 머리카락을 날렸어.' },
  { id: 'bridge', name: '흔들 다리', sticker: '다리 스티커', en: 'I walked across a long bridge.', ko: '긴 다리를 건너갔어.' },
  { id: 'meadow', name: '꽃 핀 들판', sticker: '꽃 스티커', en: 'I smelled pretty flowers.', ko: '예쁜 꽃 냄새를 맡았어.' },
  { id: 'cave', name: '반딧불 동굴', sticker: '반딧불 스티커', en: 'Little lights danced in the cave.', ko: '동굴에서 작은 불빛들이 춤췄어.' },
  { id: 'lake', name: '거울 호수', sticker: '오리 스티커', en: 'A duck said hello to me.', ko: '오리가 나에게 인사했어.' },
  { id: 'orchard', name: '사과 과수원', sticker: '사과 스티커', en: 'I picked a red apple.', ko: '빨간 사과를 하나 땄어.' },
  { id: 'rainbow', name: '무지개 길', sticker: '무지개 스티커', en: 'I saw a rainbow after the rain.', ko: '비가 온 뒤 무지개를 봤어.' },
]

/** 작은 결정적 해시 — 같은 곳·같은 걸음이면 늘 같은 값 */
function seed(text: string): number {
  let h = 7
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** 이 곳·이 걸음(1~TRIP_LENGTH)의 갈림길 두 갈래 — 결정적이고 서로 다르다. */
export function forkAt(place: PlaceId, step: number): [TrailPath, TrailPath] {
  const h = seed(`${place}:${step}`)
  const a = h % TRAILS.length
  const b = (a + 1 + ((h >>> 8) % (TRAILS.length - 1))) % TRAILS.length
  return [TRAILS[a], TRAILS[b]]
}

/** 지금 골라야 할 갈림길 걸음(1~progress 중 아직 안 고른 첫 걸음), 없으면 null */
export function pendingFork(trip: Trip, progress: number): number | null {
  for (let step = 1; step <= Math.min(progress, TRIP_LENGTH); step++) {
    const choice = trip.choices?.[step - 1]
    if (choice !== 0 && choice !== 1) return step
  }
  return null
}

/** 길 고르기 — 이미 고른 걸음은 바꾸지 않는다. 고르지 않아도 여행은 그대로 돌아온다(잃는 것 없음). */
export function chooseFork(state: TripState, step: number, choice: 0 | 1): TripState {
  const trip = state.trip
  if (!trip || !Number.isInteger(step) || step < 1 || step > TRIP_LENGTH || (choice !== 0 && choice !== 1)) return state
  const choices: PathChoice[] = Array.from({ length: TRIP_LENGTH }, (_, i) => trip.choices?.[i] ?? null)
  if (choices[step - 1] !== null) return state
  choices[step - 1] = choice
  return { ...state, trip: { ...trip, choices } }
}

/** 고른 길 목록(걸음 순) */
export function chosenTrails(trip: Trip): TrailPath[] {
  const out: TrailPath[] = []
  ;(trip.choices ?? []).forEach((choice, i) => { if (choice === 0 || choice === 1) out.push(forkAt(trip.place, i + 1)[choice]) })
  return out
}

const STORY: readonly ((who: string, place: string) => string)[] = [
  (who, place) => `${who}이(가) 가방을 메고 ${place}(으)로 출발했어요`,
  (who) => `${who}이(가) 다리를 건넜어요`,
  (who) => `${who}이(가) 나무 그늘에서 쉬며 물을 마셨어요`,
  (who) => `${who}이(가) 길에서 새 친구를 만났어요`,
  (who, place) => `${who}이(가) 저 멀리 ${place}을(를) 보았어요`,
  (who, place) => `${who}이(가) ${place}에 도착했어요`,
]

/** 걸음(0~TRIP_LENGTH)마다 짧은 이야기 한 줄 — 곳과 걸음으로 결정적으로 고른다. */
export function storyLine(place: PlaceId, step: number, who: string): string {
  const s = Math.max(0, Math.min(TRIP_LENGTH, Math.floor(step)))
  const name = placeOf(place).name
  if (s === 0) return STORY[0](who, name)
  if (s >= TRIP_LENGTH) return STORY[STORY.length - 1](who, name)
  const middle = STORY.slice(1, -1)
  return middle[(seed(place) + s) % middle.length](who, name)
}
export interface TripState { trip: Trip | null; album: AlbumCard[] }

export const EMPTY_TRIP: TripState = { trip: null, album: [] }

/** 지금까지 논 횟수(네 기능 누적) */
export function totalPlays(growth: PlayGrowth): number {
  return Object.values(growth.skills).reduce((sum, item) => sum + item.total, 0)
}

/** 떠난 뒤 늘어난 논 날·놀이 횟수 중 큰 쪽(0~TRIP_LENGTH). 기록이 줄어도 음수가 되지 않는다. */
export function tripProgress(trip: Trip, growth: PlayGrowth): number {
  const days = (growth.playDays ?? 0) - trip.startDays
  const plays = totalPlays(growth) - trip.startPlays
  return Math.max(0, Math.min(TRIP_LENGTH, Math.max(days, plays)))
}

export function tripDone(trip: Trip, growth: PlayGrowth): boolean { return tripProgress(trip, growth) >= TRIP_LENGTH }

export function placeOf(id: PlaceId): Place { return PLACES.find(place => place.id === id) ?? PLACES[0] }

/** 떠나기 — 이미 여행 중이면 그대로 둔다(덮어써서 잃지 않는다). */
export function startTrip(state: TripState, place: PlaceId, companionId: string, stage: number, growth: PlayGrowth): TripState {
  if (state.trip || !PLACES.some(item => item.id === place)) return state
  return { ...state, trip: { place, companionId, stage, startDays: growth.playDays ?? 0, startPlays: totalPlays(growth) } }
}

/** 이 여행이 가져올 엽서 — 단계로 난이도를, 같은 곳 방문 순번으로 문장을 고른다(결정적). */
export function postcardFor(trip: Trip, n: number): Postcard {
  const place = placeOf(trip.place)
  const list = trip.stage >= 3 ? place.hard : place.easy
  return list[n % list.length]
}

/** 돌아온 동료 맞이하기 — 다 돌아왔을 때만 엽서를 앨범 끝에 더한다. */
export function collectTrip(state: TripState, growth: PlayGrowth): { state: TripState; card: AlbumCard | null } {
  const trip = state.trip
  if (!trip || !tripDone(trip, growth)) return { state, card: null }
  const visits = state.album.filter(card => card.place === trip.place).length
  const postcard = postcardFor(trip, visits)
  const trails = chosenTrails(trip)
  const last = trails[trails.length - 1]
  const card: AlbumCard = { place: trip.place, companionId: trip.companionId, souvenir: placeOf(trip.place).souvenir, en: postcard.en, ko: postcard.ko, n: state.album.length + 1 }
  if (last) { card.pathEn = last.en; card.pathKo = last.ko; card.stickers = trails.map(trail => trail.sticker) }
  return { state: { trip: null, album: [...state.album, card] }, card }
}

/** 저장값 정리 — 알 수 없는 모양은 걸러 읽는다. */
export function cleanTrip(raw: unknown): TripState {
  if (!raw || typeof raw !== 'object') return EMPTY_TRIP
  const value = raw as { trip?: unknown; album?: unknown }
  const ids = new Set<string>(PLACES.map(place => place.id))
  const t = value.trip as Partial<Trip> | null | undefined
  const trip: Trip | null = t && typeof t === 'object' && ids.has(String(t.place)) && typeof t.companionId === 'string'
    && Number.isFinite(t.stage) && Number.isFinite(t.startDays) && Number.isFinite(t.startPlays)
    ? { place: t.place as PlaceId, companionId: t.companionId, stage: Number(t.stage), startDays: Number(t.startDays), startPlays: Number(t.startPlays),
      ...(Array.isArray(t.choices) ? { choices: Array.from({ length: TRIP_LENGTH }, (_, i) => { const c = (t.choices as unknown[])[i]; return c === 0 || c === 1 ? c : null }) } : {}) }
    : null
  const album = Array.isArray(value.album)
    ? value.album.filter((card): card is AlbumCard => !!card && typeof card === 'object'
      && ids.has(String((card as AlbumCard).place)) && typeof (card as AlbumCard).en === 'string' && typeof (card as AlbumCard).ko === 'string')
      .map(card => {
        const { pathEn, pathKo, stickers, ...rest } = card
        const out: AlbumCard = { ...rest }
        if (typeof pathEn === 'string' && typeof pathKo === 'string') { out.pathEn = pathEn; out.pathKo = pathKo }
        if (Array.isArray(stickers)) { const list = stickers.filter((x): x is string => typeof x === 'string'); if (list.length) out.stickers = list }
        return out
      })
    : []
  return { trip, album }
}

/** 기념품 한 개를 시장에서 팔 때 받는 금화(고정가). 팔아도 엽서는 앨범에 남는다. */
export const SOUVENIR_PRICE = 4
/** 앨범 카드마다 기념품 하나 — n(앨범 순번)으로 센다 */
export function souvenirIds(state: TripState): number[] {
  return state.album.map(card => card.n).filter(n => Number.isInteger(n) && n > 0)
}

/** 장소를 여는 학습 조건 — 실제 성장 기록(논 횟수·논 날·기억 낱말)으로만 판정한다. */
export type UnlockMetric = 'plays' | 'days' | 'words'
export interface PlaceUnlock { metric: UnlockMetric; need: number }
export const PLACE_UNLOCKS: Readonly<Record<PlaceId, PlaceUnlock>> = {
  'word-forest': { metric: 'plays', need: 0 },
  'sound-beach': { metric: 'plays', need: 3 },
  'song-village': { metric: 'days', need: 2 },
  'letter-mountain': { metric: 'words', need: 10 },
  'story-castle': { metric: 'days', need: 4 },
  'star-sky': { metric: 'words', need: 30 },
}
const METRIC_LABEL: Record<UnlockMetric, (n: number) => string> = {
  plays: n => `놀이 ${n}번`,
  days: n => `${n}일 놀기`,
  words: n => `기억 낱말 ${n}개`,
}

export function unlockHave(metric: UnlockMetric, growth: PlayGrowth): number {
  if (metric === 'plays') return totalPlays(growth)
  if (metric === 'days') return growth.playDays ?? 0
  return growth.words.known
}

/** 장소 열림 상태 — 조건 문구와 현재 값(have는 need를 넘지 않게 자른다) */
export function placeUnlock(place: PlaceId, growth: PlayGrowth): { open: boolean; have: number; need: number; label: string } {
  const rule = PLACE_UNLOCKS[place]
  const raw = unlockHave(rule.metric, growth)
  return { open: raw >= rule.need, have: Math.min(raw, rule.need), need: rule.need, label: rule.need === 0 ? '처음부터 열려 있어요' : METRIC_LABEL[rule.metric](rule.need) }
}

/** 남은 길 — 놀이 횟수와 논 날 중 먼저 채워지는 쪽 기준 */
export function tripRemaining(trip: Trip, growth: PlayGrowth): { steps: number; plays: number; days: number } {
  const steps = TRIP_LENGTH - tripProgress(trip, growth)
  const plays = Math.max(0, trip.startPlays + TRIP_LENGTH - totalPlays(growth))
  const days = Math.max(0, trip.startDays + TRIP_LENGTH - (growth.playDays ?? 0))
  return { steps, plays: Math.min(plays, steps), days: Math.min(days, steps) }
}
