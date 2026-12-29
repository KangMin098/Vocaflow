// apps/web/src/lib/play-content/museum-specimen.ts
// 낱말 박물관 「표본」 분류: 검토된 낱말 그림(PLAY_WORDS)이 없는 낱말을 어떤 진열품으로 보일지 정한다.
// - picture: 검토된 낱말 그림이 있다(주제 전시실 낱말).
// - color / number: 뜻이 하나로 정해지는 색·수 낱말 — 실제 색 견본·숫자를 그린다(틀릴 수 없는 그림).
// - topic: 아래 표에 있는 낱말 — 대분류 아이콘(동물·음식·장소…) + 철자 라벨의 「주제 표본」. 낱말 그림이 아니라 분류 표시다.
// - card: 분류를 모르는 낱말 — 중립 「낱말 카드」. 틀린 그림을 붙이지 않는다.
// 표는 저작한 표시 분류(사전 승인이 아니다). 한 낱말은 한 분류에만 두고, 뜻이 갈리는 낱말(fly·watch·wave·letter 등)은 넣지 않는다.
import { PLAY_WORDS } from './words'

export const SPECIMEN_TOPICS = [
  { id: 'animal', en: 'Animal', ko: '동물', words: 'animal ant bee bug butterfly camel chicken crab deer dinosaur dolphin duck eagle elephant fox frog giraffe goat hamster hippo insect kangaroo kitten koala ladybug lamb lion monkey octopus owl panda parrot penguin pet pig puppy rabbit seal shark sheep snail snake spider squirrel swan tiger turtle whale wolf zebra' },
  { id: 'food', en: 'Food', ko: '음식', words: 'apple banana bean breakfast butter candy carrot cereal cheese chocolate coffee cookie corn dinner donut food fruit grape hamburger honey ice cream jam juice kimchi lemon lunch meat melon noodle noodles onion pancake peach pear pie pizza popcorn potato salad salt sandwich sausage snack soup strawberry sugar tea tomato vegetable watermelon' },
  { id: 'place', en: 'Place', ko: '장소', words: 'airport bakery bank bathroom bedroom bridge city classroom country farm gym home hospital hotel house kitchen library market museum office park playground pool restaurant room school shop station store street theater town village zoo' },
  { id: 'action', en: 'Action', ko: '움직임', words: 'build buy carry catch clap climb come cook cry dance draw drink drive give go help hop hug jump kick laugh learn listen look make open paint play pull push read ride say see sell shout sing skip smile speak stand stop study swim take talk teach tell think throw walk wash write' },
  { id: 'feeling', en: 'Feeling', ko: '마음', words: 'afraid angry bored excited fun glad hungry lonely love nervous proud scared shy sick sleepy sorry surprised thirsty tired upset worried' },
  { id: 'describe', en: 'Describing', ko: '모습', words: 'bad beautiful cute difficult dirty dry easy empty fast full good great heavy huge little long loud new old pretty quiet round short slow soft strong tall tiny warm weak wet young' },
  { id: 'nature', en: 'Nature', ko: '자연', words: 'cloud cloudy earth fire flower forest grass hill ice island lake leaf mountain ocean plant rainbow rainy river rock sand sea sky snow snowy stone sunny weather wind windy' },
  { id: 'body', en: 'Body', ko: '몸', words: 'body cheek chin elbow face finger knee lip neck nose shoulder stomach teeth toe tongue tooth' },
  { id: 'people', en: 'People', ko: '사람', words: 'aunt boy child cousin daughter doctor driver farmer father firefighter friend girl grandfather grandma grandmother grandpa king kid man mother nurse parent parents people person pilot police prince princess queen singer son student teacher uncle woman' },
  { id: 'clothes', en: 'Clothes', ko: '옷', words: 'boots cap clothes coat dress glove gloves jacket jeans pajamas pants scarf shirt shorts skirt sock socks sweater uniform' },
  { id: 'transport', en: 'Ride', ko: '탈것', words: 'airplane bicycle bike boat bus helicopter motorcycle plane rocket ship subway taxi train truck' },
  { id: 'school', en: 'School', ko: '학교', words: 'alphabet art backpack class crayon desk english eraser glue homework lesson map math music notebook page paper pen pencil ruler science scissors story test word' },
  { id: 'home', en: 'Home', ko: '집 안 물건', words: 'basket blanket bottle bowl camera candle chair computer fork key knife lamp mirror phone picture pillow plate radio soap sofa spoon table toothbrush towel umbrella window' },
  { id: 'toy', en: 'Toy', ko: '놀이', words: 'ball balloon baseball basketball doll drum game gift guitar kite party piano puzzle robot soccer song sport swing team tennis toy violin' },
  { id: 'time', en: 'Time', ko: '때', words: 'afternoon autumn birthday day evening friday holiday hour minute monday month morning night noon saturday season spring summer sunday thursday time today tomorrow tuesday wednesday week weekend winter year yesterday' },
] as const

export type SpecimenTopicId = (typeof SPECIMEN_TOPICS)[number]['id']

/** 색 낱말(주제 전시실 밖) — 실제 색 견본으로 그린다 */
export const SPECIMEN_COLORS: Readonly<Record<string, string>> = { purple: '#7B4BB7', gray: '#8A8A8A', grey: '#8A8A8A', gold: '#D4A017', silver: '#B8BCC2', navy: '#22336B' }
/** 수 낱말(주제 전시실 밖) — 숫자로 그린다 */
export const SPECIMEN_NUMBERS: Readonly<Record<string, number>> = {
  zero: 0, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
}

// 공백으로 나누되 두 낱말 표현(ice cream)은 한 낱말로 묶는다
const PHRASES = ['ice cream']
function splitWords(list: string): string[] {
  let rest = ` ${list} `
  const out: string[] = []
  for (const phrase of PHRASES) if (rest.includes(` ${phrase} `)) { out.push(phrase); rest = rest.replace(` ${phrase} `, ' ') }
  return [...out, ...rest.trim().split(/\s+/).filter(Boolean)]
}

const ENTRIES = SPECIMEN_TOPICS.flatMap(topic => splitWords(topic.words).map(word => [word, topic.id] as const))
/** 표에 적힌 항목 수(중복 검사용 — 분류표 크기와 같아야 한 낱말이 한 분류에만 있다) */
export const TOPIC_ENTRY_COUNT = ENTRIES.length
/** 분류표: 낱말 → 대분류 */
export const TOPIC_OF: ReadonlyMap<string, SpecimenTopicId> = new Map(ENTRIES)
/** 분류별 낱말 목록(검사·안내용) */
export const topicWords = (id: SpecimenTopicId): string[] => [...TOPIC_OF].filter(([, topic]) => topic === id).map(([word]) => word)
export const topicName = (id: SpecimenTopicId): string => SPECIMEN_TOPICS.find(topic => topic.id === id)!.ko
/** 아이 화면에 쓰는 분류 영어 이름 */
export const topicNameEn = (id: SpecimenTopicId): string => SPECIMEN_TOPICS.find(topic => topic.id === id)!.en

export type Specimen =
  | { kind: 'picture'; word: string }
  | { kind: 'color'; word: string; hex: string }
  | { kind: 'number'; word: string; value: number }
  | { kind: 'topic'; word: string; topic: SpecimenTopicId; label: string }
  | { kind: 'card'; word: string }
  | { kind: 'blank' }

/** 이 낱말을 어떤 진열품으로 보일지. 빈 낱말(새 낱말관 빈 칸 · 문턱 방식)은 blank. */
export function specimenOf(raw: string): Specimen {
  const word = raw.trim().toLowerCase()
  if (!word) return { kind: 'blank' }
  if (PLAY_WORDS[word]) return { kind: 'picture', word }
  if (SPECIMEN_COLORS[word]) return { kind: 'color', word, hex: SPECIMEN_COLORS[word] }
  if (word in SPECIMEN_NUMBERS) return { kind: 'number', word, value: SPECIMEN_NUMBERS[word] }
  const topic = TOPIC_OF.get(word)
  if (topic) return { kind: 'topic', word, topic, label: topicName(topic) }
  return { kind: 'card', word }
}

/** 진열품 아래 한국어 설명: 뜻이 있으면 뜻, 주제 표본이면 「동물 표본」, 색·수는 그 분류, 모르면 null */
export function specimenCaption(word: string): string | null {
  const known = PLAY_WORDS[word]
  if (known?.ko) return known.ko
  const specimen = specimenOf(word)
  if (specimen.kind === 'topic') return `${specimen.label} 표본`
  if (specimen.kind === 'color') return '색깔 표본'
  if (specimen.kind === 'number') return String(specimen.value)
  if (specimen.kind === 'card') return '낱말 카드'
  return null
}
