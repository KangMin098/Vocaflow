// apps/web/src/lib/play-content/expedition.ts
// 「탐험」: 지금 함께하는 동료를 여섯 곳 중 한 곳으로 여행 보낸다(Finch 모험 방식).
// 떠난 뒤 놀이 횟수가 5만큼 늘고, 출발한 다음 날이 되면(둘 중 늦은 쪽) 돌아와 기념품과 영어 엽서 한 장을 가져온다.
// 기념품은 곳마다 다섯 종 — 그 여행 동안 가장 많이 한 기능(듣기·말하기·읽기·쓰기 실제 기록)·동료 단계·고른 갈림길로 정한다(뽑기 없음).
// 원칙: 잃는 것 없음(엽서는 앨범에 쌓이기만 한다) · 금화를 쓰지 않음 · 값은 모두 주입(시계를 읽지 않는다 — 오늘은 today 인자).

import { eul, euro, iga } from './josa'
import { SKILLS, type PlayGrowth, type Skill } from './growth'

export type PlaceId = 'word-forest' | 'sound-beach' | 'story-castle' | 'letter-mountain' | 'star-sky' | 'song-village'

/** 기념품을 정하는 규칙 — 그 여행에서 가장 많이 한 기능, 또는 반짝 기념품(동료 3단계 이상 + 갈림길 모두) */
export type SouvenirRule = Skill | 'special'
export interface Souvenir { id: string; name: string; en: string; rule: SouvenirRule }

export interface Postcard { en: string; ko: string }
export interface Place {
  id: PlaceId
  name: string
  /** 한 줄 소개 — 어떤 곳인지 */
  intro: string
  /** 처음부터 있던 기념품(옛 엽서·기능 기록이 없는 여행이 가져온다) */
  souvenir: string
  /** 처음부터 있던 기념품의 영어 이름 */
  souvenirEn: string
  /** 이 곳의 기념품 다섯 종(듣기·말하기·읽기·쓰기·반짝 순) — 처음 기념품도 그중 하나 */
  souvenirs: readonly Souvenir[]
  color: string
  /** 동료 단계 1–2: 짧고 쉬운 문장 */
  easy: readonly Postcard[]
  /** 동료 단계 3 이상: 조금 긴 문장 */
  hard: readonly Postcard[]
}

/** 돌아오기까지 필요한 놀이 횟수(걸음 수) */
export const TRIP_LENGTH = 5
/** 출발한 날에서 이만큼 날이 바뀌어야 돌아온다 — 「하룻밤 자고 내일」 */
export const TRIP_NIGHTS = 1
/** 반짝 기념품을 부르는 동료 단계 */
export const SPECIAL_STAGE = 3

const S = (id: string, name: string, en: string, rule: SouvenirRule): Souvenir => ({ id, name, en, rule })

export const PLACES: readonly Place[] = [
  { id: 'word-forest', name: '낱말 숲', intro: '나뭇잎마다 낱말이 적힌 숲', souvenir: '낱말 나뭇잎', souvenirEn: 'a word leaf', color: '#5fbf7a',
    souvenirs: [S('bird-nest', '새 둥지', 'a bird nest', 'listen'), S('grass-whistle', '풀피리', 'a grass whistle', 'speak'), S('word-leaf', '낱말 나뭇잎', 'a word leaf', 'read'), S('twig-pencil', '나뭇가지 연필', 'a twig pencil', 'write'), S('golden-pinecone', '황금 솔방울', 'a golden pinecone', 'special')],
    easy: [
      { en: 'I see a big tree.', ko: '큰 나무가 보여.' },
      { en: 'The leaf is green.', ko: '나뭇잎이 초록색이야.' },
      { en: 'I hear a bird.', ko: '새 소리가 들려.' },
      { en: 'A bug is on the leaf.', ko: '나뭇잎 위에 벌레가 있어.' },
      { en: 'I like this forest.', ko: '나는 이 숲이 좋아.' },
    ],
    hard: [
      { en: 'I found a word on every leaf.', ko: '나뭇잎마다 낱말을 찾았어.' },
      { en: 'A little bird sang in the forest.', ko: '작은 새가 숲에서 노래했어.' },
      { en: 'I sat under a tall tree and read words.', ko: '키 큰 나무 아래 앉아서 낱말을 읽었어.' },
      { en: 'A squirrel showed me its favorite word.', ko: '다람쥐가 제일 좋아하는 낱말을 보여 줬어.' },
      { en: 'The leaves danced when the wind blew.', ko: '바람이 불자 나뭇잎들이 춤을 췄어.' },
    ] },
  { id: 'sound-beach', name: '소리 바닷가', intro: '파도가 영어 소리를 들려주는 바닷가', souvenir: '소리 조개껍데기', souvenirEn: 'a sound shell', color: '#4fb3e8',
    souvenirs: [S('sound-shell', '소리 조개껍데기', 'a sound shell', 'listen'), S('conch-horn', '소라 나팔', 'a conch horn', 'speak'), S('message-bottle', '편지 병', 'a message bottle', 'read'), S('gull-feather', '갈매기 깃털 펜', 'a feather pen', 'write'), S('shiny-pearl', '반짝 진주', 'a shiny pearl', 'special')],
    easy: [
      { en: 'I like the sea.', ko: '나는 바다가 좋아.' },
      { en: 'The sand is warm.', ko: '모래가 따뜻해.' },
      { en: 'I see a crab.', ko: '게가 보여.' },
      { en: 'The water is blue.', ko: '물이 파래.' },
      { en: 'I made a sand castle.', ko: '모래성을 만들었어.' },
    ],
    hard: [
      { en: 'I can hear the waves say hello.', ko: '파도가 안녕 하는 소리가 들려.' },
      { en: 'I put a shell to my ear.', ko: '조개껍데기를 귀에 대 봤어.' },
      { en: 'A crab walked sideways next to me.', ko: '게가 내 옆에서 옆으로 걸어갔어.' },
      { en: 'I found a pink shell in the sand.', ko: '모래 속에서 분홍 조개껍데기를 찾았어.' },
      { en: 'The sun went down over the sea.', ko: '해가 바다 너머로 졌어.' },
    ] },
  { id: 'story-castle', name: '이야기 성', intro: '방마다 이야기책이 가득한 성', souvenir: '작은 열쇠', souvenirEn: 'a tiny key', color: '#b08cff',
    souvenirs: [S('music-box', '오르골', 'a music box', 'listen'), S('hand-puppet', '손 인형', 'a hand puppet', 'speak'), S('tiny-key', '작은 열쇠', 'a tiny key', 'read'), S('wax-seal', '편지 도장', 'a wax seal', 'write'), S('dragon-scale', '용의 비늘', 'a dragon scale', 'special')],
    easy: [
      { en: 'The castle is tall.', ko: '성이 높아.' },
      { en: 'I read a book.', ko: '책을 읽었어.' },
      { en: 'I see a big door.', ko: '큰 문이 보여.' },
      { en: 'The room is full of books.', ko: '방에 책이 가득해.' },
      { en: 'The queen is kind.', ko: '여왕님은 친절해.' },
    ],
    hard: [
      { en: 'I opened a door with a tiny key.', ko: '작은 열쇠로 문을 열었어.' },
      { en: 'The king told me a funny story.', ko: '왕이 재미있는 이야기를 해 줬어.' },
      { en: 'Every room had a different story.', ko: '방마다 다른 이야기가 있었어.' },
      { en: 'A friendly dragon lives in the tower.', ko: '친절한 용이 탑에 살아.' },
      { en: 'I read a story about a brave cat.', ko: '용감한 고양이 이야기를 읽었어.' },
    ] },
  { id: 'letter-mountain', name: '글자 산', intro: '돌마다 알파벳이 새겨진 산', souvenir: '알파벳 돌', souvenirEn: 'an alphabet stone', color: '#e0a526',
    souvenirs: [S('wind-chime', '바람 풍경', 'a wind chime', 'listen'), S('summit-flag', '꼭대기 깃발', 'a summit flag', 'speak'), S('trail-map', '산길 지도', 'a trail map', 'read'), S('alphabet-stone', '알파벳 돌', 'an alphabet stone', 'write'), S('snow-crystal', '눈꽃 수정', 'a snow crystal', 'special')],
    easy: [
      { en: 'The hill is high.', ko: '언덕이 높아.' },
      { en: 'I see the letter A.', ko: 'A 글자가 보여.' },
      { en: 'I see a big rock.', ko: '큰 바위가 보여.' },
      { en: 'It is cold up here.', ko: '여기 위는 추워.' },
      { en: 'I can see far away.', ko: '멀리까지 보여.' },
    ],
    hard: [
      { en: 'I climbed to the top today.', ko: '오늘 꼭대기까지 올라갔어.' },
      { en: 'I wrote my name on a stone.', ko: '돌에 내 이름을 썼어.' },
      { en: 'Every stone had a letter on it.', ko: '돌마다 글자가 하나씩 있었어.' },
      { en: 'I made the word CAT with three stones.', ko: '돌 세 개로 CAT이라는 낱말을 만들었어.' },
      { en: 'The clouds were below my feet.', ko: '구름이 내 발아래에 있었어.' },
    ] },
  { id: 'star-sky', name: '별빛 하늘', intro: '밤마다 별이 반짝이는 하늘 섬', souvenir: '별 조각', souvenirEn: 'a star piece', color: '#5b6fe0',
    souvenirs: [S('firefly-jar', '반딧불 병', 'a firefly jar', 'listen'), S('moon-balloon', '달 풍선', 'a moon balloon', 'speak'), S('star-piece', '별 조각', 'a star piece', 'read'), S('star-chart', '별자리 카드', 'a star chart', 'write'), S('rainbow-comet', '무지개 혜성', 'a rainbow comet', 'special')],
    easy: [
      { en: 'The moon is bright.', ko: '달이 밝아.' },
      { en: 'I see a star.', ko: '별이 보여.' },
      { en: 'The sky is dark.', ko: '하늘이 깜깜해.' },
      { en: 'I can fly here.', ko: '여기서는 날 수 있어.' },
      { en: 'Good night, stars!', ko: '잘 자, 별들아!' },
    ],
    hard: [
      { en: 'I made a wish on a falling star.', ko: '별똥별에 소원을 빌었어.' },
      { en: 'The stars look like tiny lights.', ko: '별들이 작은 불빛 같아.' },
      { en: 'I counted ten stars before I fell asleep.', ko: '잠들기 전에 별을 열 개 셌어.' },
      { en: 'A star told me a secret word.', ko: '별이 비밀 낱말 하나를 알려 줬어.' },
      { en: 'I rode a cloud across the night sky.', ko: '구름을 타고 밤하늘을 건넜어.' },
    ] },
  { id: 'song-village', name: '노래 마을', intro: '모두가 영어 노래를 부르는 마을', souvenir: '작은 종', souvenirEn: 'a little bell', color: '#ff8f6b',
    souvenirs: [S('little-bell', '작은 종', 'a little bell', 'listen'), S('little-mic', '작은 마이크', 'a little microphone', 'speak'), S('song-book', '노래책', 'a songbook', 'read'), S('note-stamp', '음표 도장', 'a music note stamp', 'write'), S('golden-trumpet', '황금 트럼펫', 'a golden trumpet', 'special')],
    easy: [
      { en: 'I can sing.', ko: '나는 노래할 수 있어.' },
      { en: 'We clap our hands.', ko: '우리는 손뼉을 쳐.' },
      { en: 'I hear a drum.', ko: '북소리가 들려.' },
      { en: 'The music is fun.', ko: '음악이 재미있어.' },
      { en: 'We sing together.', ko: '우리는 함께 노래해.' },
    ],
    hard: [
      { en: 'Everyone danced to a happy song.', ko: '모두 신나는 노래에 맞춰 춤췄어.' },
      { en: 'I learned a new song with friends.', ko: '친구들과 새 노래를 배웠어.' },
      { en: 'A little bell rang at the end of the song.', ko: '노래 끝에 작은 종이 울렸어.' },
      { en: 'The children sang the ABC song with me.', ko: '아이들이 나와 함께 ABC 노래를 불렀어.' },
      { en: 'I played the drum, and everyone clapped.', ko: '내가 북을 치자 모두 박수를 쳤어.' },
    ] },
]

/**
 * 사진 엽서 바탕 — 이미 있는 장면 원화(public/kids/scene). band는 아래 띠 그림이라 하늘색 위에 깐다.
 * 장소 전용 장면 원화는 아직 없다(2026-12-12 확인) — 그 위에 장소마다 자체 SVG 풍경(나무·파도·성벽·봉우리·구름·지붕)을 겹쳐 그 곳답게 만든다.
 * dark: 바탕 원화가 이미 밤이면 밤 색조를 다시 덧입히지 않는다.
 */
export interface PlaceScene { src: string; sky: string; fit: 'cover' | 'band'; dark?: boolean }
export const PLACE_SCENES: Readonly<Record<PlaceId, PlaceScene>> = {
  'word-forest': { src: '/kids/scene/listen-meadow.svg', sky: '#5ec8f2', fit: 'cover' },
  'sound-beach': { src: '/kids/scene/letter-beach.svg', sky: '#5ec8f2', fit: 'cover' },
  'story-castle': { src: '/kids/scene/band-story.webp', sky: '#cfe4ff', fit: 'band' },
  'letter-mountain': { src: '/kids/scene/meadow-band.svg', sky: '#ffe7ad', fit: 'band' },
  'star-sky': { src: '/kids/scene/night-hills.svg', sky: '#2c2a4a', fit: 'cover', dark: true },
  'song-village': { src: '/kids/scene/band-playground.webp', sky: '#ffd8c2', fit: 'band' },
}

/** 엽서 구도 — 동료 자리·기분 표시·소품·시간대(아침·노을·밤 색조). 같은 곳을 다시 가면 다음 구도로(결정적). */
export type ShotPose = 'left' | 'center' | 'right'
export type ShotMood = 'smile' | 'wow' | 'sing' | 'sleepy' | 'heart'
export type ShotProp = 'backpack' | 'camera' | 'lantern' | 'umbrella' | 'kite' | 'map' | 'flag' | 'balloon'
export type ShotTime = 'morning' | 'sunset' | 'night'
export interface PostcardShot { pose: ShotPose; mood: ShotMood; prop: ShotProp; time: ShotTime }
const shot = (pose: ShotPose, mood: ShotMood, prop: ShotProp, time: ShotTime): PostcardShot => ({ pose, mood, prop, time })
export const PLACE_SHOTS: Readonly<Record<PlaceId, readonly PostcardShot[]>> = {
  'word-forest': [shot('left', 'smile', 'backpack', 'morning'), shot('right', 'wow', 'camera', 'sunset'), shot('center', 'sleepy', 'lantern', 'night')],
  'sound-beach': [shot('left', 'heart', 'umbrella', 'morning'), shot('right', 'wow', 'kite', 'sunset'), shot('center', 'sing', 'lantern', 'night')],
  'story-castle': [shot('center', 'wow', 'map', 'morning'), shot('left', 'smile', 'lantern', 'night'), shot('right', 'heart', 'flag', 'sunset')],
  'letter-mountain': [shot('right', 'wow', 'flag', 'morning'), shot('left', 'smile', 'map', 'sunset'), shot('center', 'sleepy', 'lantern', 'night')],
  'star-sky': [shot('center', 'wow', 'lantern', 'night'), shot('left', 'heart', 'balloon', 'sunset'), shot('right', 'sleepy', 'camera', 'night')],
  'song-village': [shot('left', 'sing', 'balloon', 'morning'), shot('right', 'heart', 'kite', 'sunset'), shot('center', 'sing', 'lantern', 'night')],
}

/** 이 엽서의 구도 — 같은 곳 몇 번째 엽서인지(앨범 순번 n 기준)로 고른다. 앨범에 없는 카드는 첫 구도. */
export function postcardShot(card: Pick<AlbumCard, 'place' | 'n'>, album: readonly Pick<AlbumCard, 'place' | 'n'>[]): PostcardShot & { index: number } {
  const shots = PLACE_SHOTS[card.place] ?? PLACE_SHOTS['word-forest']
  const visit = album.filter(item => item.place === card.place && item.n < card.n).length
  const index = visit % shots.length
  return { ...shots[index], index }
}

/** 갈림길 선택 — 걸음(1~TRIP_LENGTH)마다 0 또는 1. 아직 고르지 않은 걸음은 null. */
export type PathChoice = 0 | 1 | null
export interface Trip {
  place: PlaceId; companionId: string; stage: number; startDays: number; startPlays: number; choices?: PathChoice[]
  /** 출발한 날(일 번호, 주입된 today). 옛 여행에는 없다 — 없으면 날짜 조건 없이 놀이 5번이면 돌아온다. */
  startDay?: number
  /** 출발할 때 기능별 누적 놀이 수 — 여행 동안 가장 많이 한 기능을 센다. 옛 여행에는 없다(처음 기념품). */
  startSkills?: Record<Skill, number>
}
export interface AlbumCard {
  place: PlaceId; companionId: string; souvenir: string; en: string; ko: string; n: number
  /** 가져온 기념품 종류(그 곳 souvenirs 의 id). 옛 카드에는 없다 — 처음 기념품으로 읽는다. */
  souvenirId?: string
  /** 이 여행에서 가장 많이 한 기능(기념품을 정한 기록). 옛 카드·기록 없는 여행에는 없다. */
  skill?: Skill
  /** 고른 길에서 덧붙은 한 문장(없으면 갈림길을 고르지 않은 여행) */
  pathEn?: string; pathKo?: string
  /** 고른 길 스티커(길 이름) */
  stickers?: string[]
  /** 떠날 때 동료 단계(1~5) — 사진 엽서의 동료 그림. 예전 카드에는 없다. */
  stage?: number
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
  (who, place) => `${iga(who)} 가방을 메고 ${euro(place)} 출발했어요`,
  (who) => `${iga(who)} 다리를 건넜어요`,
  (who) => `${iga(who)} 나무 그늘에서 쉬며 물을 마셨어요`,
  (who) => `${iga(who)} 길에서 새 친구를 만났어요`,
  (who, place) => `${iga(who)} 저 멀리 ${eul(place)} 보았어요`,
  (who, place) => `${iga(who)} ${place}에 도착했어요`,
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

/** 돌아오는 날(일 번호) — 출발 다음 날. 옛 여행(출발 날 기록 없음)은 null: 날짜 조건 없이 걸음만 채우면 돌아온다. */
export function tripReturnDay(trip: Trip): number | null {
  return Number.isFinite(trip.startDay) ? Number(trip.startDay) + TRIP_NIGHTS : null
}

/** 돌아오기까지 기다릴 날 수(0이면 날짜 조건 충족). today 를 모르면(시계 전) 하룻밤 남은 것으로 본다. */
export function tripWaitDays(trip: Trip, today: number | null): number {
  const back = tripReturnDay(trip)
  if (back === null) return 0
  if (today === null || !Number.isFinite(today)) return TRIP_NIGHTS
  return Math.max(0, back - Math.floor(today))
}

/** 돌아왔는가 — 놀이 5번과 출발 다음 날 중 늦게 충족되는 쪽 기준. 옛 여행은 놀이(걸음)만 본다. */
export function tripDone(trip: Trip, growth: PlayGrowth, today: number | null): boolean {
  return tripProgress(trip, growth) >= TRIP_LENGTH && tripWaitDays(trip, today) === 0
}

export function placeOf(id: PlaceId): Place { return PLACES.find(place => place.id === id) ?? PLACES[0] }

function skillTotals(growth: PlayGrowth): Record<Skill, number> {
  return Object.fromEntries(SKILLS.map(skill => [skill, growth.skills[skill]?.total ?? 0])) as Record<Skill, number>
}

/** 떠나기 — 이미 여행 중이면 그대로 둔다(덮어써서 잃지 않는다). today 는 주입된 오늘(일 번호). */
export function startTrip(state: TripState, place: PlaceId, companionId: string, stage: number, growth: PlayGrowth, today: number): TripState {
  if (state.trip || !PLACES.some(item => item.id === place) || !Number.isFinite(today)) return state
  return { ...state, trip: { place, companionId, stage, startDays: growth.playDays ?? 0, startPlays: totalPlays(growth), startDay: Math.floor(today), startSkills: skillTotals(growth) } }
}

/** 이 여행 동안 기능별로 늘어난 놀이 수(실제 기록). 옛 여행(출발 기록 없음)은 null. */
export function tripSkillCounts(trip: Trip, growth: PlayGrowth): Record<Skill, number> | null {
  const start = trip.startSkills
  if (!start) return null
  const now = skillTotals(growth)
  return Object.fromEntries(SKILLS.map(skill => [skill, Math.max(0, now[skill] - (start[skill] ?? 0))])) as Record<Skill, number>
}

function foundIds(album: readonly AlbumCard[], place: Place): Set<string> {
  return new Set(album.filter(card => card.place === place.id).map(card => cardSouvenir(card).id))
}

/**
 * 이 여행에서 가장 많이 한 기능 — 같은 수면 이 곳에서 아직 못 찾은 기능 기념품 쪽, 그것도 같으면 듣기·말하기·읽기·쓰기 순.
 * 여행 동안 한 놀이가 없거나 기록이 없으면 null.
 */
export function tripLeadSkill(trip: Trip, growth: PlayGrowth, album: readonly AlbumCard[] = []): Skill | null {
  const counts = tripSkillCounts(trip, growth)
  if (!counts) return null
  const top = Math.max(...SKILLS.map(skill => counts[skill]))
  if (top <= 0) return null
  const tied = SKILLS.filter(skill => counts[skill] === top)
  if (tied.length === 1) return tied[0]
  const place = placeOf(trip.place)
  const found = foundIds(album, place)
  return tied.find(skill => !found.has(place.souvenirs.find(item => item.rule === skill)?.id ?? '')) ?? tied[0]
}

/** 처음부터 있던 기념품(옛 카드·기록 없는 여행) */
export function baseSouvenir(place: Place): Souvenir {
  return place.souvenirs.find(item => item.name === place.souvenir) ?? place.souvenirs[0]
}

/** 카드가 가져온 기념품 종류 — 옛 카드(souvenirId 없음)는 처음 기념품 */
export function cardSouvenir(card: Pick<AlbumCard, 'place' | 'souvenirId'>): Souvenir {
  const place = placeOf(card.place)
  return place.souvenirs.find(item => item.id === card.souvenirId) ?? baseSouvenir(place)
}

/**
 * 이 여행이 가져올 기념품 — 뽑기 없이 결정적으로:
 * 1) 여행 동안 가장 많이 한 기능의 기념품
 * 2) 그 기념품을 이미 찾았고, 동료가 3단계 이상이며 갈림길을 모두 골랐다면 반짝 기념품
 * 3) 기능 기록이 없는 옛 여행은 처음 기념품
 */
export function souvenirFor(trip: Trip, growth: PlayGrowth, album: readonly AlbumCard[]): Souvenir {
  const place = placeOf(trip.place)
  const skill = tripLeadSkill(trip, growth, album)
  if (!skill) return baseSouvenir(place)
  const pick = place.souvenirs.find(item => item.rule === skill) ?? baseSouvenir(place)
  const special = place.souvenirs.find(item => item.rule === 'special')
  const explorer = trip.stage >= SPECIAL_STAGE && chosenTrails(trip).length >= TRIP_LENGTH
  return special && explorer && foundIds(album, place).has(pick.id) ? special : pick
}

/** 이 여행이 가져올 엽서 — 단계로 난이도를, 같은 곳 방문 순번으로 문장을 고른다(결정적). */
export function postcardFor(trip: Trip, n: number): Postcard {
  const place = placeOf(trip.place)
  const list = trip.stage >= 3 ? place.hard : place.easy
  return list[n % list.length]
}

/** 동료 그림 단계는 1~5 */
function cardStage(stage: number): number { return Math.max(1, Math.min(5, Math.floor(stage))) }

/** 돌아온 동료 맞이하기 — 다 돌아왔을 때만(놀이 5번 + 출발 다음 날) 엽서를 앨범 끝에 더한다. */
export function collectTrip(state: TripState, growth: PlayGrowth, today: number | null): { state: TripState; card: AlbumCard | null } {
  const trip = state.trip
  if (!trip || !tripDone(trip, growth, today)) return { state, card: null }
  const visits = state.album.filter(card => card.place === trip.place).length
  const postcard = postcardFor(trip, visits)
  const trails = chosenTrails(trip)
  const last = trails[trails.length - 1]
  const souvenir = souvenirFor(trip, growth, state.album)
  const skill = tripLeadSkill(trip, growth, state.album)
  const card: AlbumCard = { place: trip.place, companionId: trip.companionId, souvenir: souvenir.name, souvenirId: souvenir.id, en: postcard.en, ko: postcard.ko, n: state.album.length + 1, stage: cardStage(trip.stage) }
  if (skill) card.skill = skill
  if (last) { card.pathEn = last.en; card.pathKo = last.ko; card.stickers = trails.map(trail => trail.sticker) }
  return { state: { trip: null, album: [...state.album, card] }, card }
}

function cleanSkills(raw: unknown): Record<Skill, number> | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  return SKILLS.every(skill => Number.isFinite(value[skill])) ? Object.fromEntries(SKILLS.map(skill => [skill, Number(value[skill])])) as Record<Skill, number> : null
}

/** 저장값 정리 — 알 수 없는 모양은 걸러 읽는다. 옛 여행·옛 카드(출발 날·기념품 종류 없음)는 그대로 읽힌다. */
export function cleanTrip(raw: unknown): TripState {
  if (!raw || typeof raw !== 'object') return EMPTY_TRIP
  const value = raw as { trip?: unknown; album?: unknown }
  const ids = new Set<string>(PLACES.map(place => place.id))
  const t = value.trip as Partial<Trip> | null | undefined
  let trip: Trip | null = null
  if (t && typeof t === 'object' && ids.has(String(t.place)) && typeof t.companionId === 'string'
    && Number.isFinite(t.stage) && Number.isFinite(t.startDays) && Number.isFinite(t.startPlays)) {
    trip = { place: t.place as PlaceId, companionId: t.companionId, stage: Number(t.stage), startDays: Number(t.startDays), startPlays: Number(t.startPlays),
      ...(Array.isArray(t.choices) ? { choices: Array.from({ length: TRIP_LENGTH }, (_, i) => { const c = (t.choices as unknown[])[i]; return c === 0 || c === 1 ? c : null }) } : {}) }
    if (Number.isFinite(t.startDay)) trip.startDay = Math.floor(Number(t.startDay))
    const skills = cleanSkills(t.startSkills)
    if (skills) trip.startSkills = skills
  }
  const album = Array.isArray(value.album)
    ? value.album.filter((card): card is AlbumCard => !!card && typeof card === 'object'
      && ids.has(String((card as AlbumCard).place)) && typeof (card as AlbumCard).en === 'string' && typeof (card as AlbumCard).ko === 'string')
      .map(card => {
        const { pathEn, pathKo, stickers, stage, souvenirId, skill, ...rest } = card
        const out: AlbumCard = { ...rest }
        if (Number.isFinite(stage)) out.stage = cardStage(Number(stage))
        if (typeof souvenirId === 'string' && placeOf(card.place).souvenirs.some(item => item.id === souvenirId)) out.souvenirId = souvenirId
        if (typeof skill === 'string' && (SKILLS as readonly string[]).includes(skill)) out.skill = skill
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

/** 진열장 빈 칸 힌트 — 어떤 여행이 이 기념품을 가져오는지 */
export const SOUVENIR_RULE_HINT: Readonly<Record<SouvenirRule, string>> = {
  listen: '듣기를 가장 많이 한 여행',
  speak: '말하기를 가장 많이 한 여행',
  read: '읽기를 가장 많이 한 여행',
  write: '쓰기를 가장 많이 한 여행',
  special: `${SPECIAL_STAGE}단계 동료 · 갈림길 ${TRIP_LENGTH}번 모두`,
}
/** 진열장 칸 위 짧은 이름 */
export const SOUVENIR_RULE_SHORT: Readonly<Record<SouvenirRule, string>> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기', special: '반짝' }

export interface ShelfItem extends Souvenir { count: number }
export interface ShelfPlace { place: PlaceId; name: string; found: number; total: number; items: ShelfItem[] }

/** 기념품 진열장 — 곳마다(장소 순서) 종류별 모은 수와 수집률. 시장에 판 것도 「찾은 기록」으로 남는다. */
export function souvenirShelf(album: readonly AlbumCard[]): ShelfPlace[] {
  return PLACES.map(place => {
    const cards = album.filter(card => card.place === place.id)
    const items = place.souvenirs.map(item => ({ ...item, count: cards.filter(card => cardSouvenir(card).id === item.id).length }))
    return { place: place.id, name: place.name, found: items.filter(item => item.count > 0).length, total: items.length, items }
  })
}

/** 곳마다 기념품 다섯 종을 모두 모으면 받는 배지 이름 */
export const PLACE_BADGES: Readonly<Record<PlaceId, { name: string; en: string }>> = {
  'word-forest': { name: '숲 지킴이', en: 'Forest Keeper' },
  'sound-beach': { name: '바닷가 소리꾼', en: 'Beach Listener' },
  'story-castle': { name: '성 이야기꾼', en: 'Castle Storyteller' },
  'letter-mountain': { name: '산 등반가', en: 'Mountain Climber' },
  'star-sky': { name: '별 관측가', en: 'Star Watcher' },
  'song-village': { name: '마을 가수', en: 'Village Singer' },
}
/** 여섯 곳 배지를 모두 모으면 받는 배지 */
export const WORLD_BADGE = { name: '세계 탐험가', en: 'World Explorer' } as const

export interface PlaceBadge { place: PlaceId; name: string; en: string; found: number; total: number; earned: boolean }
export interface ExpeditionBadges { places: PlaceBadge[]; earned: number; world: boolean }

/**
 * 배지 — 따로 저장하지 않고 앨범(찾은 기록)에서 바로 셈한다. 시장에 판 기념품도 찾은 기록으로 남으므로 배지는 사라지지 않는다.
 * 곳 배지: 그 곳 기념품 다섯 종을 모두 찾음 · 세계 탐험가: 여섯 곳 배지를 모두 받음.
 */
export function expeditionBadges(album: readonly AlbumCard[]): ExpeditionBadges {
  const places = souvenirShelf(album).map(row => ({ place: row.place, ...PLACE_BADGES[row.place], found: row.found, total: row.total, earned: row.total > 0 && row.found >= row.total }))
  const earned = places.filter(badge => badge.earned).length
  return { places, earned, world: earned === places.length }
}

/** 이번 엽서로 새로 받은 배지(받기 전·뒤 앨범 비교) — 엽서를 받는 순간 축하에 쓴다. */
export function newBadges(before: readonly AlbumCard[], after: readonly AlbumCard[]): { places: PlaceBadge[]; world: boolean } {
  const was = expeditionBadges(before)
  const now = expeditionBadges(after)
  const had = new Set(was.places.filter(badge => badge.earned).map(badge => badge.place))
  return { places: now.places.filter(badge => badge.earned && !had.has(badge.place)), world: now.world && !was.world }
}

/** 장소의 영어 이름 — 엽서 도착 듣기 문제에서 들려준다 */
export const PLACE_EN: Readonly<Record<PlaceId, string>> = {
  'word-forest': 'the Word Forest',
  'sound-beach': 'the Sound Beach',
  'story-castle': 'the Story Castle',
  'letter-mountain': 'Letter Mountain',
  'star-sky': 'the Star Sky',
  'song-village': 'Song Village',
}

export type ArrivalQuizKind = 'place' | 'souvenir'
export interface QuizOption { id: string; name: string; en: string }
/**
 * 엽서 도착 듣기 문제 한 개 — 「Where did I go?」(곳 그림 셋) 또는 「What did I find?」(기념품 그림 셋).
 * clue 는 답이 들어 있는 영어 한 문장(듣고 고른다), say 는 들려줄 전체 문장. 틀려도 다시 고르면 되고, 결과는 어디에도 쌓지 않는다(숙달에 넣지 않음).
 */
export interface ArrivalQuiz { kind: ArrivalQuizKind; question: string; clue: string; say: string; ko: string; options: QuizOption[]; answer: string }

/** 정답 하나 + 다른 둘(결정적) — 정답 자리도 여행마다 정해진다 */
function quizOptions(answer: QuizOption, pool: readonly QuizOption[], h: number): QuizOption[] {
  const others = pool.filter(item => item.id !== answer.id)
  const a = (h >>> 4) % others.length
  const b = (a + 1 + ((h >>> 9) % (others.length - 1))) % others.length
  const options = [others[a], others[b]]
  options.splice((h >>> 14) % 3, 0, answer)
  return options
}

/** 이 엽서(여행)의 도착 문제 — 곳·앨범 순번으로 결정적으로 고른다(같은 여행이면 늘 같은 문제). */
export function arrivalQuiz(card: Pick<AlbumCard, 'place' | 'n' | 'souvenirId'>): ArrivalQuiz {
  const h = seed(`quiz:${card.place}:${card.n}`)
  const place = placeOf(card.place)
  if (h % 2 === 0) {
    const pool = PLACES.map(item => ({ id: item.id, name: item.name, en: PLACE_EN[item.id] }))
    const answer = pool.find(item => item.id === place.id)!
    const clue = `I went to ${answer.en}.`
    return { kind: 'place', question: 'Where did I go?', clue, say: `${clue} Where did I go?`, ko: '어디에 다녀왔을까요? 듣고 그림을 골라요', options: quizOptions(answer, pool, h), answer: answer.id }
  }
  const souvenir = cardSouvenir(card)
  const pool = place.souvenirs.map(item => ({ id: item.id, name: item.name, en: item.en }))
  const answer = pool.find(item => item.id === souvenir.id) ?? pool[0]
  const clue = `I found ${answer.en}.`
  return { kind: 'souvenir', question: 'What did I find?', clue, say: `${clue} What did I find?`, ko: '무엇을 찾아 왔을까요? 듣고 그림을 골라요', options: quizOptions(answer, pool, h), answer: answer.id }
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

/** 작은 장소 카드에 쓰는 짧은 조건 이름 */
const METRIC_SHORT: Record<UnlockMetric, string> = { plays: '놀이', days: '논 날', words: '낱말' }

/** 장소 열림 상태 — 조건 문구와 현재 값(have는 need를 넘지 않게 자른다) */
export function placeUnlock(place: PlaceId, growth: PlayGrowth): { open: boolean; have: number; need: number; label: string; short: string } {
  const rule = PLACE_UNLOCKS[place]
  const raw = unlockHave(rule.metric, growth)
  return { open: raw >= rule.need, have: Math.min(raw, rule.need), need: rule.need, label: rule.need === 0 ? '처음부터 열려 있어요' : METRIC_LABEL[rule.metric](rule.need), short: METRIC_SHORT[rule.metric] }
}

/** 남은 길 — steps: 남은 걸음(놀이), plays: 남은 놀이 수, days: 남은 논 날(예전 기준), wait: 돌아오는 날까지 남은 날 */
export function tripRemaining(trip: Trip, growth: PlayGrowth, today: number | null): { steps: number; plays: number; days: number; wait: number } {
  const steps = TRIP_LENGTH - tripProgress(trip, growth)
  const plays = Math.max(0, trip.startPlays + TRIP_LENGTH - totalPlays(growth))
  const days = Math.max(0, trip.startDays + TRIP_LENGTH - (growth.playDays ?? 0))
  return { steps, plays: Math.min(plays, steps), days: Math.min(days, steps), wait: tripWaitDays(trip, today) }
}

/** 돌아오는 때를 아이 말로 — 「내일 돌아와요」 · 「놀이 2번 더 하면 돌아와요」 · 「놀이 2번 더 하고, 내일 돌아와요」 */
export function tripReturnLabel(trip: Trip, growth: PlayGrowth, today: number | null): string {
  const { steps, wait } = tripRemaining(trip, growth, today)
  const when = wait <= 0 ? '' : wait === 1 ? '내일' : `${wait}일 뒤에`
  if (steps <= 0 && !when) return '돌아왔어요'
  if (steps <= 0) return `${when} 돌아와요`
  if (!when) return `놀이 ${steps}번 더 하면 돌아와요`
  return `놀이 ${steps}번 더 하고, ${when} 돌아와요`
}
