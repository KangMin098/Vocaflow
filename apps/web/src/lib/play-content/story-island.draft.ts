// apps/web/src/lib/play-content/story-island.draft.ts
// 이야기 섬(섬 6 · 레벨 26~30) 코스 생성 초안 — 52차 M6. scripts/kids/story-island/derive-generator.cjs 가 섬 6 생성기에서 만든다(손으로 고치지 않는다).
// 섬 5(sentence-island.draft.ts)와 같은 꼴: curriculum-plan.ts 의 story-island 30 유닛 × 5일 활동 + 5문항 확인을 공장(assemblePlayUnit → appendFactoryUnit)에 지나게 한다.
// 섬 6 와 다른 것:
//  · 낱말 표는 story-island-words.ts(교육과정 375 · 사이트 워드 · 자주 쓰는 낱말 몫 없음).
//  · 다시 말하기 · 다시 쓰기(보완 설계 10.3): 차례 놓기로 끝나는 날은 따라 말하기 칸을 빼고 차례 놓기 → 다시 말하기(장면 셋) → 다시 쓰기(장면 문장 하나) 로 마친다. 채점 없음.
//  · 앞 섬 그림 낱말에 섬 6 를 더하고, 빌린 낱말은 그 섬 문장 · 소리 경로를 쓴다. 안내 음성은 섬 6 녹음을 다시 쓴다.
// 순수·결정적: 시계·난수를 읽지 않는다. 이 파일은 초안이라 꾸러미 목록(KIDS_*)에 넣지 않는다.
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { activityWords, isKidsWordReady, sentenceTokens, type KidsActivity, type KidsWord } from '@/components/kids/contracts'
import { appendFactoryUnit, assemblePlayUnit, factoryAssets, type FactoryManifest, type PlayUnitSpec } from '@/lib/play-factory/model'
import { CURRICULUM_UNITS, type CurriculumUnitPlan } from './curriculum-plan'
import { STORY_ISLAND_FREQUENT_SENTENCES as FREQUENT_SENTENCE_DATA, STORY_ISLAND_FREQUENT_TABLE as FREQUENT_DATA, STORY_ISLAND_SIGHT_TABLE as SIGHT_DATA, STORY_ISLAND_TABLE as TABLE_DATA } from './story-island-words'
import { SENTENCE_ISLAND_ART_ORDER as ISLAND5_ART, SENTENCE_ISLAND_MEDIA as ISLAND5_MEDIA, sentenceIslandPictureFile as island5Picture, sentenceIslandSentence as island5Sentence, sentenceIslandWord as island5Word } from './sentence-island.draft'
import { WORD_ISLAND_ART_ORDER as ISLAND4_ART, wordIslandSentence as island4Sentence, wordIslandWord as island4Word, wordIslandPictureFile as island4Picture, WORD_ISLAND_MEDIA as ISLAND4_MEDIA } from './word-island.draft'
import { frequentFromSlug, frequentSlug, type FrequentWord } from './frequent-words'
import { josa } from './josa'
import { letterTilesActivity, missingLetterActivity, oddOneOutActivity, readMatchActivity, readPickActivity, sentenceBuildActivity, sentencePictureActivity, spellPickActivity, sceneOrderActivity, wordChangeActivity } from './letter-frames'
import { LETTERS } from './letters'
import { LETTER_ISLAND_ART_ORDER, letterIslandWord } from './letter-island'
import { PHONICS_ISLAND_ART_ORDER, phonicsIslandWord, phonicsSentence } from './phonics-island'
import { EXPANSION_MEDIA, PLAY_WORDS } from './words'

export const STORY_ISLAND_ID = 'story-island'
export const STORY_ISLAND_MEDIA = '/kids/media/story-island'
const PHONICS_MEDIA = '/kids/media/phonics-island'
const LETTER_MEDIA = '/kids/media/letter-island'
const FIRST_LEVEL = 26
const LEVEL_TITLES = ['이야기의 뼈대', '마음과 까닭', '설명하는 글', '여러 갈래 글', '나의 글'] as const
/** 공장 상한(model.ts parsePlayUnitSpec: 낱말 2~24). */
const SPEC_CAP = 24

/* ── 낱말 표 ──────────────────────────────────────────────────────────────── */
/**
 * 교육과정 낱말(사이트 워드 뺀 것)의 아이 화면용 뜻과 품사 표시.
 * n 그림 물건 · v 그림 동작 · a 그림 모양/상태 — 그림을 받는다.
 * x 그림으로 뜻이 서지 않는 말(추상·어른 말) — 그림 없이 소리·글자 활동에만.
 * r 관계·동작 말(give·put·front·near) — 그림 없음 · 뜻 판정은 대조 문장 그림에서만(N1).
 */
const TABLE = TABLE_DATA
const SIGHT_TABLE = SIGHT_DATA
const FREQUENT_TABLE = FREQUENT_DATA
/** 그림 아닌 자주 쓰는 낱말의 문장(빈칸 고르기 · 문장 안에 그 낱말이 한 번). */
export const STORY_ISLAND_FREQUENT_SENTENCES: Readonly<Record<string, string>> = FREQUENT_SENTENCE_DATA

type Pos = 'n' | 'v' | 'a' | 'x' | 'r'
type Entry = { ko: string; pos: Pos }
const parse = (table: string, pos?: Pos): Record<string, Entry> => Object.fromEntries(table.split(/\s+/).filter(Boolean).map(cell => {
  const at = cell.indexOf(':'), rest = cell.slice(at + 1), tail = rest.lastIndexOf(':')
  const [ko, p] = pos ? [rest, pos] : [rest.slice(0, tail), rest.slice(tail + 1) as Pos]
  return [cell.slice(0, at), { ko: ko.replace(/_/g, ' '), pos: p }]
}))
const KO = parse(TABLE)
const SIGHT_KO = parse(SIGHT_TABLE, 'x')
const FREQUENT_KO = parse(FREQUENT_TABLE, 'x')

/** 관계·동작 말 — 뜻은 대조 그림으로만 잰다(N1). 사이트 워드의 자리 말과 교육과정 낱말 give·put·front·near. */
export const STORY_ISLAND_RELATION: ReadonlySet<string> = new Set<string>()
/**
 * 대조 장면: 들려주는 문장 하나와, 그 문장에서 관계 말 하나만 바꾼 장면들(그림 파일 contrast/<장면>.webp · 아직 없음 — Codex 그림 몫).
 * at·ahead·by 는 같은 문장에서 그 말만 바꿔 그림으로 가를 짝을 못 찾아 넣지 않았다 — 섬 6 에서는 모양 판정만 한다.
 */
export const STORY_ISLAND_CONTRAST: Readonly<Record<string, { say: string; scene: string; others: readonly string[] }>> = {}
export const contrastImage = (scene: string) => `${STORY_ISLAND_MEDIA}/contrast/${scene}.webp`
const contrastAudio = (word: string) => `${STORY_ISLAND_MEDIA}/csent-${word}.wav`

/* ── 유닛 · 그림 ──────────────────────────────────────────────────────────── */
export function storyIslandUnits(units: readonly CurriculumUnitPlan[] = CURRICULUM_UNITS): CurriculumUnitPlan[] {
  return units.filter(unit => unit.islandId === STORY_ISLAND_ID)
}
const UNITS = storyIslandUnits()
const SIGHT: ReadonlySet<string> = new Set(UNITS.flatMap(unit => unit.sightWords ?? []))
export const STORY_ISLAND_FREQUENT = new Map<string, FrequentWord[]>() // 섬 6 몫 없음(자주 쓰는 낱말 300 은 섬 3~5)
const pictured = (word: string) => ['n', 'v', 'a'].includes(KO[word]?.pos ?? '')
/** 그림 받을 낱말(유닛 순): 교육과정 낱말 n·v·a → 자주 쓰는 낱말 P. 16칸 4×4 시트 words-NN.webp, 낱말별 pics/<낱말>.webp. */
export const STORY_ISLAND_ART_ORDER: readonly string[] = [...new Set([
  ...UNITS.flatMap(unit => unit.newWords.filter(word => !SIGHT.has(word) && pictured(word))),
  ...[...STORY_ISLAND_FREQUENT.values()].flat().filter(entry => entry.kind === 'P').map(entry => entry.word),
])]
const ART = Object.fromEntries(STORY_ISLAND_ART_ORDER.map((word, index) => [word, { src: `${STORY_ISLAND_MEDIA}/words-${String(Math.floor(index / 16) + 1).padStart(2, '0')}.webp`, x: index % 4, y: Math.floor((index % 16) / 4), columns: 4 as const, rows: 4 as const }]))
export const storyIslandPictureFile = (word: string) => `${STORY_ISLAND_MEDIA}/pics/${word}.webp`

/** 섬 6 낱말 하나(교육과정 · 사이트 워드 · 자주 쓰는 낱말). 그림은 그림 받을 낱말만. 뜻이 없으면 멈춘다. */
export function storyIslandWord(word: string): KidsWord {
  const entry = KO[word] ?? SIGHT_KO[word] ?? FREQUENT_KO[word]
  if (!entry) throw new Error(`이야기 섬 낱말 「${word}」의 뜻이 story-island-words.ts 표에 없습니다.`)
  const picture = ART[word]
  return { word, ko: entry.ko, kind: 'shape', value: 'box', audio: `${STORY_ISLAND_MEDIA}/words/${frequentSlug(word)}.wav`, ...(picture ? { picture: { ...picture } } : {}) }
}
/** 낱말이 무엇으로 쓰이는가: 그림 · 그림 없음(x) · 관계(r) · 사이트 워드. */
export function storyIslandRole(word: string): 'picture' | 'plain' | 'relation' | 'sight' {
  if (STORY_ISLAND_RELATION.has(word)) return 'relation'
  if (SIGHT.has(word)) return 'sight'
  if (ART[word]) return 'picture'
  return 'plain'
}
const posOf = (word: string): Pos | null => {
  if (KO[word]) return KO[word].pos
  const frame = phonicsSentence(word)
  return frame?.startsWith('Look') ? 'n' : frame?.startsWith('I can') ? 'v' : frame?.startsWith('It is') ? 'a' : null
}
/** 그림 문장(문장 그림 고르기 · 쓰기): n → Look at the _. · v → I can _. · a → It is _. */
export function storyIslandSentence(word: string): string | null {
  const pos = KO[word]?.pos
  return pos === 'n' ? `Look at the ${word}.` : pos === 'v' ? `I can ${word}.` : pos === 'a' ? `It is ${word}.` : null
}
const sentenceAudio = (word: string) => `${STORY_ISLAND_MEDIA}/sent-${word}.wav`
const frequentSentenceAudio = (word: string) => `${STORY_ISLAND_MEDIA}/fsent-${frequentSlug(word)}.wav`
const pairAudio = (x: string, y: string) => `${STORY_ISLAND_MEDIA}/pair-${x}-${y}.wav`

/* ── 안내 음성 ─────────────────────────────────────────────────────────────── */
type Kind = KidsActivity['kind']
type Guide = { audio: string; text: string }
const g = (audio: string, text: string): Guide => ({ audio, text })
/** 섬 1·2·3 녹음이 있는 종류는 그 녹음을, 섬 6 에서 처음 나오는 종류(sight-pop · sentence-build)만 새 경로. */
const GUIDES: Partial<Record<Kind, Guide>> = {
  listen: g(`${EXPANSION_MEDIA}/guide-listen.wav`, '소리를 듣고 맞는 그림을 골라요.'),
  'listen-order': g(`${EXPANSION_MEDIA}/guide-listen-order.wav`, '첫 번째 소리, 두 번째 소리를 차례대로 들어요. 들은 순서대로 그림을 눌러요.'),
  'picture-card': g(`${EXPANSION_MEDIA}/guide-picture-card.wav`, '그림을 눌러 소리를 듣고 카드를 뒤집어 봐요. 화살표로 다음에 가요.'),
  'picture-match': g(`${EXPANSION_MEDIA}/guide-picture-match.wav`, '소리를 듣고 어울리는 그림을 차례로 연결해요.'),
  'word-bingo': g(`${EXPANSION_MEDIA}/guide-word-bingo.wav`, '소리를 차례로 듣고 맞는 그림을 찾아요.'),
  repeat: g(`${EXPANSION_MEDIA}/guide-repeat.wav`, '귀 단추로 소리를 듣고 따라 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.'),
  chant: g(`${EXPANSION_MEDIA}/guide-chant.wav`, '그림을 하나씩 눌러 소리를 듣고 손뼉 치며 따라 말해요.'),
  book: g(`${EXPANSION_MEDIA}/guide-book.wav`, '그림을 누르면 소리가 나요. 귀 단추로 두 낱말을 듣고 화살표로 넘겨요.'),
  'missing-letter': g(`${LETTER_MEDIA}/guide-missing-letter.wav`, '그림을 보고 빈칸에 들어갈 글자를 골라요.'),
  'letter-tiles': g(`${LETTER_MEDIA}/guide-letter-tiles.wav`, '그림을 보고 글자를 차례로 놓아 낱말을 만들어요.'),
  'read-pick': g(`${LETTER_MEDIA}/guide-read-pick.wav`, '낱말을 읽고 맞는 그림을 골라요.'),
  'read-match': g(`${LETTER_MEDIA}/guide-read-match.wav`, '빛나는 낱말을 읽고 그림을 골라 이어요.'),
  'odd-one-out': g(`${LETTER_MEDIA}/guide-odd-one-out-initial.wav`, '그림 이름을 말해 보고 첫소리가 다른 하나를 골라요.'),
  'word-change': g(`${PHONICS_MEDIA}/guide-word-change.wav`, '한 글자를 바꿔 그림 낱말을 만들어요.'),
  'spell-pick': g(`${PHONICS_MEDIA}/guide-spell-pick.wav`, '그림을 보고 바르게 쓴 낱말을 골라요.'),
  'sentence-picture': g(`${PHONICS_MEDIA}/guide-sentence-picture.wav`, '문장을 읽고 들어 보고 맞는 그림을 골라요.'),
  'sentence-blank': g(`${PHONICS_MEDIA}/guide-sentence-blank.wav`, '문장을 듣고 빈칸에 들어갈 낱말을 골라요.'),
  'sight-pop': g(`${ISLAND5_MEDIA}/guide-sight-pop.wav`, '소리를 듣고 그 낱말 풍선을 터뜨려요.'),
  'sentence-build': g(`${ISLAND5_MEDIA}/guide-sentence-build.wav`, '문장을 듣고 낱말 조각을 차례로 놓아요.'),
  'word-sort': g(`${ISLAND5_MEDIA}/guide-word-sort.wav`, '낱말을 읽고 물건 바구니와 동작 바구니에 나눠 넣어요.'),
  'scene-order': g(`${ISLAND5_MEDIA}/guide-scene-order.wav`, '이야기를 듣고 장면을 차례로 놓아요.'),
  'say-frame': g(`${STORY_ISLAND_MEDIA}/guide-retell.wav`, '장면을 하나씩 보고 한 문장으로 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.'),
  'write-frame': g(`${STORY_ISLAND_MEDIA}/guide-rewrite.wav`, '그림을 보고 낱말 조각을 차례로 놓아 이야기 한 문장을 써요.'),
}
const guideFor = (kind: Kind): Guide => {
  const guide = GUIDES[kind]
  if (!guide) throw new Error(`이야기 섬 초안이 아직 만들지 않는 활동 종류입니다: ${kind}`)
  return guide
}

/** 섬 6 사이트 워드(8글자까지) — 이 유닛 말이 풍선에 못 들어갈 때 다시 터뜨린다. */
const ISLAND4_SIGHT: readonly string[] = [...new Set(CURRICULUM_UNITS.filter(u => u.island === 4).flatMap(u => u.sightWords ?? []))].filter(w => /^[a-z]{1,8}$/.test(w))
/** 섬 6 그림 낱말 — 그림 파일은 섬 6 경로. */
const ISLAND4_ART_SET: ReadonlySet<string> = new Set(ISLAND4_ART)
/** 섬 6 그림 낱말 — 그림 파일은 섬 6 경로. */
const ISLAND5_ART_SET: ReadonlySet<string> = new Set(ISLAND5_ART)
/** 그림 문장과 그 소리: 이 섬 → 섬 6 → 섬 4 → 섬 3(앞 섬에서 빌린 그림 낱말은 그 섬의 문장 · 소리). */
function earlierLine(w: KidsWord): { text: string; audio: string } | null {
  const own = storyIslandSentence(w.word)
  if (own) return { text: own, audio: sentenceAudio(w.word) }
  const five = island5Sentence(w.word)
  if (five) return { text: five, audio: `${ISLAND5_MEDIA}/sent-${w.word}.wav` }
  const four = island4Sentence(w.word)
  if (four) return { text: four, audio: `${ISLAND4_MEDIA}/sent-${w.word}.wav` }
  const three = phonicsSentence(w.word)
  return three ? { text: three, audio: `${PHONICS_MEDIA}/sent-${w.word}.wav` } : null
}
/** 차례 놓기 장면 소리 → 문장(소리 목록이 읽는다). */
const SCENE_TEXT = new Map<string, string>()

/* ── 공통 ─────────────────────────────────────────────────────────────────── */
const LETTER_AUDIO: Readonly<Record<string, string>> = Object.fromEntries(LETTERS.map(entry => [entry.letter, entry.nameAudio]))
const withLetterAudio = <T extends { letter: string }>(item: T) => ({ letter: item.letter, audio: LETTER_AUDIO[item.letter.toLowerCase()] })
const seed = (value: string) => [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0)
const rotate = <T,>(items: readonly T[], by: number) => { const n = items.length; if (!n) return []; const k = ((by % n) + n) % n; return [...items.slice(k), ...items.slice(0, k)] }
const uniqueByWord = (words: readonly KidsWord[]) => [...new Map(words.map(w => [w.word, w])).values()]
const fitsTiles = (w: string) => /^[a-z]{3,5}$/.test(w) && new Set(w).size > 1
const fitsFrame = (w: string) => /^[a-z]{3,6}$/.test(w)
/** 정답을 자리 at 에 놓는다(나머지 차례는 그대로). R16 — 고르는 활동의 정답 자리를 유닛 안에서 돈다. */
function placeAt<T>(items: readonly T[], isAnswer: (item: T) => boolean, at: number): T[] {
  const answer = items.find(isAnswer)
  if (answer === undefined) return [...items]
  const rest = items.filter(item => item !== answer)
  rest.splice(((at % items.length) + items.length) % items.length, 0, answer)
  return rest
}
/** 고르는 활동이면 정답 자리를 at 으로. 고르는 활동이 아니면 그대로. */
export function spinAnswer(activity: KidsActivity, at: number): KidsActivity {
  switch (activity.kind) {
    case 'listen': case 'read-pick': return { ...activity, choices: placeAt(activity.choices, w => w.word === activity.target.word, at) }
    case 'sentence-blank': return { ...activity, choices: placeAt(activity.choices, w => w.word === activity.target.word, at) }
    case 'spell-pick': return { ...activity, choices: placeAt(activity.choices, w => w === activity.answer, at) }
    case 'odd-one-out': return { ...activity, choices: placeAt(activity.choices, w => w.word === activity.answer, at) }
    case 'word-change': case 'missing-letter': return { ...activity, choices: placeAt(activity.choices, l => l.letter === activity.answer, at) }
    case 'sentence-picture': return { ...activity, choices: placeAt(activity.choices, c => c.image === activity.answer, at) }
    case 'sight-pop': return { ...activity, bubbles: placeAt(activity.bubbles, b => b === activity.answer, at) }
    default: return activity
  }
}
/** 정답 자리 0·1·2… (고르는 활동만, 그 밖은 null). 시험·배치표가 쓴다. */
export function answerIndex(activity: KidsActivity): { at: number; of: number } | null {
  switch (activity.kind) {
    case 'listen': case 'read-pick': case 'sentence-blank': return { at: activity.choices.findIndex(w => w.word === activity.target.word), of: activity.choices.length }
    case 'spell-pick': return { at: activity.choices.indexOf(activity.answer), of: activity.choices.length }
    case 'odd-one-out': return { at: activity.choices.findIndex(w => w.word === activity.answer), of: activity.choices.length }
    case 'word-change': case 'missing-letter': return { at: activity.choices.findIndex(l => l.letter === activity.answer), of: activity.choices.length }
    case 'sentence-picture': return { at: activity.choices.findIndex(c => c.image === activity.answer), of: activity.choices.length }
    case 'sight-pop': return { at: activity.bubbles.indexOf(activity.answer), of: activity.bubbles.length }
    default: return null
  }
}

/** 섬 1·2·3에서 배운 그림 낱말(글자 바꾸기 짝 · 모자란 그림 낱말 채우기). */
const EARLIER: readonly KidsWord[] = uniqueByWord([
  ...ISLAND5_ART.filter(w => island5Sentence(w)).map(island5Word),
  ...ISLAND4_ART.filter(w => island4Sentence(w)).map(island4Word),
  ...PHONICS_ISLAND_ART_ORDER.filter(w => phonicsSentence(w)).map(phonicsIslandWord),
  ...Object.values(PLAY_WORDS).filter(w => isKidsWordReady(w, new Set([w.word]))),
  ...LETTER_ISLAND_ART_ORDER.map(letterIslandWord),
])

type UnitContext = { unit: CurriculumUnitPlan; index: number; core: KidsWord[]; pool: KidsWord[]; sight: string[]; sightKnown: string[] }

function unitContexts(): UnitContext[] {
  const seen: KidsWord[] = []
  const sightSeen: string[] = []
  return UNITS.map((unit, index) => {
    const levelTeach = UNITS.filter(u => u.levelOrder === unit.levelOrder && u.kind === 'teach')
    const own = unit.kind === 'review' ? levelTeach.flatMap(u => u.newWords.filter(w => !SIGHT.has(w) && pictured(w)).slice(0, 2)) : unit.newWords.filter(w => !SIGHT.has(w) && pictured(w))
    // 그림 낱말이 넷보다 적은 유닛(추상 낱말이 많은 유닛)은 앞에서 배운 그림 낱말로 채운다 — 배치표에 「채움」으로 적힌다.
    const fill = uniqueByWord([...seen.slice().reverse(), ...rotate(EARLIER, index * 3)]).filter(w => !own.includes(w.word))
    const core = uniqueByWord([...own.map(storyIslandWord), ...fill.slice(0, Math.max(0, 4 - own.length))])
    const support = uniqueByWord([...seen.slice().reverse(), ...rotate(EARLIER, index * 5)]).filter(w => !core.some(c => c.word === w.word))
    const pool = uniqueByWord([...core, ...support]).slice(0, Math.max(8, core.length + 2))
    // 터뜨리기 과녁 차례: 가르치는 유닛은 자기 사이트 워드(+관계 말) 차례로. 터뜨리기 칸(3)보다 말이 많으면 남은 말은
    // 그 레벨 되짚기 유닛이 먼저 받는다(그 뒤 레벨 전체).
    const own4 = (u: CurriculumUnitPlan) => [...(u.sightWords ?? []), ...u.newWords.filter(w => KO[w]?.pos === 'r')]
    const pops = (u: CurriculumUnitPlan) => u.activities.flat().filter(k => k === 'sight-pop').length
    const sight = unit.kind === 'review' ? [...new Set([...levelTeach.flatMap(u => own4(u).slice(pops(u))), ...levelTeach.flatMap(own4)])] : own4(unit)
    if (unit.kind === 'teach') { seen.push(...own.map(storyIslandWord)); sightSeen.push(...sight) }
    return { unit, index, core, pool, sight, sightKnown: [...new Set([...sight, ...sightSeen.slice().reverse()])] }
  })
}

const choicesFor = (target: KidsWord, pool: readonly KidsWord[], turn: number, count = 3) => [target, ...rotate(pool.filter(w => w.word !== target.word), turn * 2 + seed(target.word)).slice(0, count - 1)]
const sightDisplay = (word: string) => (word === 'i' ? 'I' : word)

/** 관계 말 대조 자리 — 유닛마다 하나(가르치는 유닛 4일 · 되짚기 유닛 3일 문장 그림 고르기). 나온 차례로 기다리고, 못 잰 말은 섬 6 로 넘긴다. */
type ContrastQueue = { waiting: string[]; measured: Map<string, string> }

function sentencePictureFor(ctx: UnitContext, contrast: ContrastQueue, id: string, audio: string, text: string, turn: number): KidsActivity {
  const relation = contrast.waiting.shift()
  if (relation) {
    const plan = STORY_ISLAND_CONTRAST[relation]
    contrast.measured.set(relation, ctx.unit.id)
    const choices = [{ image: contrastImage(plan.scene), imageAlt: `${relation} 장면` }, ...plan.others.map(scene => ({ image: contrastImage(scene), imageAlt: `${scene.split('-').join(' ')} 장면` }))]
    return { id, kind: 'sentence-picture', instruction: text, instructionAudio: audio, audio: contrastAudio(relation), text: plan.say, choices, answer: contrastImage(plan.scene) }
  }
  const ordered = rotate(ctx.core, turn)
  const target = ordered.find(w => storyIslandSentence(w.word)) ?? ordered[0]
  const line = earlierLine(target)?.text
  const image = (w: KidsWord) => (ART[w.word] ? storyIslandPictureFile(w.word) : ISLAND5_ART_SET.has(w.word) ? island5Picture(w.word) : ISLAND4_ART_SET.has(w.word) ? island4Picture(w.word) : `${PHONICS_MEDIA}/pics/${w.word}.webp`)
  const others = rotate(ctx.pool.filter(w => w.word !== target.word), turn).map(w => ({ image: image(w), imageAlt: `${w.ko} 그림` }))
  const made = line && sentencePictureActivity({ audio: earlierLine(target)!.audio, image: image(target), imageAlt: `${target.ko} 그림`, line: { text: line } }, others, id, audio)
  if (!made) throw new Error(`${ctx.unit.id}: 문장 그림 고르기 낱말이 없습니다.`)
  return { ...made, instruction: text }
}

/** 쓰기 사다리 칸(write): l16·17 문장 조각 · l18·19 빈칸 · l20 베껴 쓰기(조각 맞추기로 채점). 그림 문장에서. */
function writeFor(ctx: UnitContext, step: 'sentence-build' | 'sentence-blank' | 'sentence-copy', id: string, turn: number): KidsActivity {
  const ordered = rotate(ctx.core.filter(w => storyIslandSentence(w.word)), turn)
  for (const target of ordered) {
    const text = storyIslandSentence(target.word)!
    if (step === 'sentence-blank') {
      const tokens = sentenceTokens(text)
      const choices = uniqueByWord([target, ...rotate(ctx.pool, turn).filter(w => !tokens.includes(w.word))]).slice(0, 3)
      const guide = guideFor('sentence-blank')
      return { id, kind: 'sentence-blank', instruction: guide.text, instructionAudio: guide.audio, audio: sentenceAudio(target.word), text, blank: tokens.indexOf(target.word), target, choices }
    }
    const guide = guideFor('sentence-build')
    const made = sentenceBuildActivity({ audio: sentenceAudio(target.word), line: { text } }, id, guide.audio)
    if (made) return { ...made, instruction: step === 'sentence-copy' ? '문장을 보고 듣고, 낱말 조각을 차례로 놓아 똑같이 만들어요.' : guide.text }
  }
  throw new Error(`${ctx.unit.id}: 쓰기 칸에 쓸 그림 문장이 없습니다.`)
}

function activityFor(kind: Kind | 'write', ctx: UnitContext, day: number, slot: number, contrast: ContrastQueue): KidsActivity {
  const { core, pool } = ctx
  const turn = day * 5 + slot + ctx.index
  const pick = (offset = 0) => core[(day * 3 + slot + offset) % core.length]
  const a = pick(0), b = pick(1), c = pick(2)
  const id = `draft-${day}-${slot}`
  // 계획은 write 칸을 쓰기 사다리 종류(sentence-build · sentence-blank)로 이미 바꿔 둔다 — 베껴 쓰기(sentence-copy)는 sentence-build 로 온다.
  if (kind === 'write' || kind === 'sentence-build' || kind === 'sentence-blank') return writeFor(ctx, ctx.unit.writing ?? 'sentence-build', id, turn)
  const guide = guideFor(kind)
  const base = { id, instruction: guide.text, instructionAudio: guide.audio }
  const ordered = uniqueByWord([...rotate(core, day * 4 + slot), ...rotate(pool, day * 4 + slot)])
  const wider = uniqueByWord([...ordered, ...rotate(EARLIER, ctx.index)])
  switch (kind) {
    case 'picture-card': case 'chant': return { ...base, kind, words: [a, b, c] }
    case 'listen': return { ...base, kind, target: a, choices: choicesFor(a, pool, turn) }
    case 'repeat': return { ...base, kind, target: b }
    case 'listen-order': { const choices = choicesFor(a, pool, turn); return { ...base, kind, sequence: [choices[1], choices[0]], choices } }
    case 'picture-match': case 'word-bingo': { const choices = choicesFor(a, pool, turn, 4); return { ...base, kind, sequence: rotate(choices, turn + 1).slice(0, 3), choices } }
    case 'sight-pop': {
      // 들은 사이트 워드 풍선 + 이 섬에서 만난 다른 사이트 워드 셋 — 모양 판정(관계 말도 여기서는 뜻을 묻지 않는다).
      const popAt = ctx.unit.activities.flatMap((kinds, d) => kinds.map((k, s) => ({ k, d, s }))).filter(x => x.k === 'sight-pop').findIndex(x => x.d === day && x.s === slot)
      const fit = ctx.sight.filter(w => /^[a-z]{1,8}$/.test(w))
      const target = fit.length ? fit[popAt % fit.length] : ISLAND4_SIGHT[(ctx.index * 3 + popAt) % ISLAND4_SIGHT.length]
      const known = fit.length ? ctx.sightKnown : ISLAND4_SIGHT
      const others = rotate(known.filter(w => w !== target && w.length <= 8), seed(target) + turn).slice(0, 3)
      if (others.length < 2) break
      return { ...base, kind, audio: (fit.includes(target) ? storyIslandWord(target) : island4Word(target)).audio, bubbles: [target, ...others].map(sightDisplay), answer: sightDisplay(target) }
    }
    case 'missing-letter': {
      for (const target of wider.filter(w => fitsFrame(w.word))) { const made = missingLetterActivity(target, id, base.instructionAudio); if (made) return { ...made, instruction: base.instruction, choices: made.choices.map(withLetterAudio) } }
      break
    }
    case 'letter-tiles': {
      for (const target of wider.filter(w => fitsTiles(w.word))) { const made = letterTilesActivity(target, id, base.instructionAudio); if (made) return { ...made, instruction: base.instruction, tiles: made.tiles.map(withLetterAudio) } }
      break
    }
    case 'read-pick': { const made = readPickActivity(ordered[0], pool, id, base.instructionAudio); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'read-match': { const made = readMatchActivity(rotate(pool.filter(w => /^[a-z]{2,10}$/.test(w.word)), turn), id, base.instructionAudio, ctx.index + day); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'spell-pick': {
      const known = new Set(pool.map(w => w.word))
      for (const target of wider) { const made = spellPickActivity(target, id, base.instructionAudio, known); if (made) return { ...made, instruction: base.instruction } }
      break
    }
    case 'word-change': {
      const known = uniqueByWord([...pool, ...EARLIER])
      for (const target of wider) { const made = wordChangeActivity(target, known, id, base.instructionAudio); if (made) return { ...made, instruction: base.instruction, choices: made.choices.map(withLetterAudio) } }
      break
    }
    case 'odd-one-out': {
      const safe = (w: KidsWord) => /^[a-z]{2,10}$/.test(w.word) && !/^(th|sh|ch|wh|ph|kn|wr)/.test(w.word) && !'cg'.includes(w.word[0])
      let made = oddOneOutActivity(pool.filter(safe), `${ctx.unit.id}-${day}-${slot}`, id, base.instructionAudio)
      for (const head of ordered.filter(safe)) {
        if (made) break
        const same = pool.filter(w => safe(w) && w.word[0] === head.word[0])
        const add = EARLIER.filter(w => safe(w) && w.word[0] === head.word[0] && !pool.some(p => p.word === w.word)).slice(0, Math.max(0, 3 - same.length))
        made = oddOneOutActivity([...pool.filter(safe), ...add], `${ctx.unit.id}-${day}-${slot}`, id, base.instructionAudio)
      }
      if (!made || made.rule !== 'initial') break
      return { ...made, instruction: base.instruction }
    }
    case 'sentence-picture': return sentencePictureFor(ctx, contrast, id, base.instructionAudio, base.instruction, turn)
    case 'word-sort': {
      // 물건(n) 바구니와 동작(v) 바구니 — 그림 낱말만. 모자라면 섬 1~3 그림 낱말에서 그 품사만 보탠다.
      const of = (pos: Pos) => uniqueByWord([...pool, ...rotate(EARLIER, ctx.index * 7)].filter(w => posOf(w.word) === pos)).slice(0, 3)
      const [things, actions] = [of('n'), of('v')]
      if (things.length < 3 || actions.length < 3) break
      const items = rotate([...things.slice(1).map(word => ({ word, group: 'thing' })), ...actions.slice(1).map(word => ({ word, group: 'action' }))], turn).slice(0, 4)
      return { ...base, kind, groups: [{ id: 'thing', ko: '물건', example: things[0] }, { id: 'action', ko: '동작', example: actions[0] }], words: items.map(item => item.word), answer: items.map(item => item.group) }
    }
    case 'scene-order': {
      // 이 유닛 그림 낱말 문장 세 장면(섬 6 · 섬 6 · 섬 3 문장 틀) — 들은 차례대로 놓는다. 장면 그림 · 소리는 새 파일(요청 목록).
      const line = (w: KidsWord) => earlierLine(w)?.text ?? null
      const picked = uniqueByWord([...rotate(core, day + slot), ...rotate(pool, day)]).filter(w => line(w)).slice(0, 3)
      const scenes = picked.map((w, k) => {
        const name = `${ctx.unit.id}-d${day + 1}-${k + 1}`
        const audio = `${STORY_ISLAND_MEDIA}/scene-${name}.wav`
        SCENE_TEXT.set(audio, line(w)!)
        return { image: `${STORY_ISLAND_MEDIA}/scenes/${name}.webp`, imageAlt: `${w.word} scene`, audio }
      })
      const made = sceneOrderActivity(scenes, id, base.instructionAudio)
      if (!made) break
      return { ...made, instruction: base.instruction }
    }
    case 'book': {
      const words = core.length % 2 ? [...core, pool.find(w => !core.includes(w))!] : core
      const pageCount = Math.min(6, Math.max(1, Math.floor(words.length / 2)))
      const order = rotate(words, (day * 2) % words.length)
      return { ...base, kind, ageBand: 'kids', pages: Array.from({ length: pageCount }, (_, p) => {
        const [x, y] = [order[p * 2], order[p * 2 + 1]]
        return { image: `${EXPANSION_MEDIA}/book-stage.webp`, imageAlt: `${x.ko}${josa(x.ko, '과', '와')} ${y.ko} 그림 낱말`, wordArt: true, audio: pairAudio(x.word, y.word), words: [x, y], hotspots: [{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }] }
      }) }
    }
    default: break
  }
  throw new Error(`${ctx.unit.id} ${day + 1}일 ${slot + 1}번째 ${kind} 활동에 맞는 낱말을 찾지 못했습니다.`)
}

/* ── 자주 쓰는 낱말(섬 6 몫 100) ──────────────────────────────────────────── */
const FREQUENT_DAY = 4
const FREQUENT_SWAP_SLOT = 4
function frequentBlank(entry: FrequentWord, others: readonly KidsWord[], day: number, slot: number, key: string): KidsActivity {
  const text = STORY_ISLAND_FREQUENT_SENTENCES[entry.word]
  if (!text) throw new Error(`${key}: 「${entry.word}」의 문장이 STORY_ISLAND_FREQUENT_SENTENCES 에 없습니다.`)
  const tokens = sentenceTokens(text)
  const target = storyIslandWord(entry.word)
  // 보기에서 관계 말은 뺀다 — 빈칸은 모양(소리) 판정이라 관계 말끼리 겨루면 대조 없는 뜻 판정이 된다(N1).
  const choices = uniqueByWord([target, ...others.filter(w => !tokens.includes(w.word) && !STORY_ISLAND_RELATION.has(w.word))]).slice(0, 3)
  if (choices.length < 2) throw new Error(`${key}: 「${entry.word}」 빈칸의 보기가 모자랍니다.`)
  const guide = guideFor('sentence-blank')
  return { id: `draft-${day}-${slot}`, kind: 'sentence-blank', instruction: guide.text, instructionAudio: guide.audio, audio: frequentSentenceAudio(entry.word), text, blank: tokens.indexOf(entry.word), target, choices }
}
function frequentActivities(ctx: UnitContext, frequent: readonly FrequentWord[], known: readonly KidsWord[]): { activities: [KidsActivity, KidsActivity]; leftover: FrequentWord[] } {
  const unitId = ctx.unit.id
  if (frequent.length < 3 || frequent.length > 4) throw new Error(`${unitId}: 자주 쓰는 낱말은 셋 또는 넷이어야 합니다(${frequent.length}).`)
  const pics = frequent.filter(entry => entry.kind === 'P').map(entry => storyIslandWord(entry.word))
  const plain = frequent.filter(entry => entry.kind !== 'P')
  const targets = [...plain].sort((x, y) => x.rank - y.rank).slice(0, pics.length ? 1 : 2)
  const rest = plain.filter(entry => !targets.includes(entry)).map(entry => storyIslandWord(entry.word))
  const pads = known.filter(w => w.picture)
  const match = (slot: number): KidsActivity => {
    const sequence = pics.length >= 2 ? pics : [...pics, pads[0]]
    const guide = guideFor('picture-match')
    return { id: `draft-${FREQUENT_DAY}-${slot}`, kind: 'picture-match', instruction: guide.text, instructionAudio: guide.audio, sequence, choices: uniqueByWord([...sequence, ...pads]).slice(0, 4) }
  }
  const last = ctx.unit.activities[FREQUENT_DAY].length
  const blank = (entry: FrequentWord, slot: number) => frequentBlank(entry, [...rest, ...pads], FREQUENT_DAY, slot, unitId)
  const activities: [KidsActivity, KidsActivity] = pics.length ? [match(FREQUENT_SWAP_SLOT), targets.length ? blank(targets[0], last) : match(last)] : [blank(targets[0], FREQUENT_SWAP_SLOT), blank(targets[1], last)]
  return { activities, leftover: plain.filter(entry => !targets.includes(entry)) }
}
/** 되짚기 유닛: 날마다 7번째 칸에 하나씩, 그래도 남으면 유닛 안에 같은 종류가 남는 읽기 칸을 바꾼다(말하기·chant·book·문장 그림·쓰기는 지킨다). */
const REVIEW_KEEP: ReadonlySet<string> = new Set(['repeat', 'chant', 'book', 'sentence-picture', 'sentence-build', 'sentence-blank'])
function reviewFrequent(ctx: UnitContext, dayPlans: { objective: string; activities: KidsActivity[] }[], words: readonly FrequentWord[], room: number): FrequentWord[] {
  const placed = words.map(entry => storyIslandWord(entry.word))
  const slots: { day: number; slot: number; swap: boolean }[] = dayPlans.map((d, day) => ({ day, slot: d.activities.length, swap: false }))
  const count = new Map<string, number>()
  for (const d of dayPlans) for (const a of d.activities) count.set(a.kind, (count.get(a.kind) ?? 0) + 1)
  for (const [day, d] of dayPlans.entries()) {
    const slot = d.activities.map((a, i) => ({ a, i })).filter(({ a }) => !REVIEW_KEEP.has(a.kind) && (count.get(a.kind) ?? 0) >= 2).at(-1)
    if (slot) { count.set(slot.a.kind, count.get(slot.a.kind)! - 1); slots.push({ day, slot: slot.i, swap: true }) }
  }
  const take = Math.min(words.length, slots.length, room)
  words.slice(0, take).forEach((entry, i) => {
    const { day, slot, swap } = slots[i]
    const activity = frequentBlank(entry, rotate(placed.filter(w => w.word !== entry.word), i), day, slot, ctx.unit.id)
    if (swap) dayPlans[day].activities[slot] = activity
    else dayPlans[day].activities.push(activity)
    if (!dayPlans[day].objective.endsWith('자주 쓰는 낱말')) dayPlans[day].objective += ' · 자주 쓰는 낱말'
  })
  return words.slice(take)
}

/* ── 다시 말하기 · 다시 쓰기(보완 설계 10.3) ──────────────────────────────── */
/** 차례 놓기 장면 셋으로: 다시 말하기(한 장에 한 문장 · 핵심 낱말이 들렸는지만) → 다시 쓰기(한 장면 문장을 낱말 조각으로). 채점 없음. */
function retellSteps(order: Extract<KidsActivity, { kind: 'scene-order' }>, ctx: UnitContext, day: number, slot: number): [KidsActivity, KidsActivity] {
  const known = uniqueByWord([...ctx.core, ...ctx.pool, ...EARLIER])
  const words = order.scenes.map(scene => scene.imageAlt.replace(/ scene$/, ''))
  const choices = words.map(word => known.find(w => w.word === word)).filter((w): w is KidsWord => !!w)
  if (choices.length !== 3) throw new Error(`${ctx.unit.id} ${day + 1}일: 다시 말하기 장면 낱말이 셋이 아닙니다(${words.join(',')}).`)
  const say = guideFor('say-frame')
  const retell: KidsActivity = { id: `draft-${day}-${slot}`, kind: 'say-frame', instruction: say.text, instructionAudio: say.audio, frame: 'First ___.', choices, retell: order.scenes.map((scene, k) => ({ image: scene.image, imageAlt: scene.imageAlt, keywords: [words[k]] })) }
  const pick = order.scenes[(ctx.index + day) % order.scenes.length]
  const text = SCENE_TEXT.get(pick.audio)
  if (!text) throw new Error(`${ctx.unit.id} ${day + 1}일: 다시 쓰기 장면 문장이 없습니다.`)
  const pieces = text.split(' ')
  const shown = rotate(pieces.map((_, i) => i), 1 + ((ctx.index + day) % (pieces.length - 1)))
  const write = guideFor('write-frame')
  const rewrite: KidsActivity = { id: `draft-${day}-${slot + 1}`, kind: 'write-frame', instruction: write.text, instructionAudio: write.audio, frame: pieces.map(() => '___').join(' '), pieces, shown, allowed: [text], picture: { image: pick.image, imageAlt: pick.imageAlt } }
  return [retell, rewrite]
}
/** 차례 놓기로 끝나는 날을 다시 말하기 · 다시 쓰기로 마친다 — 따라 말하기 칸 하나를 뺀다(코스 상한 7칸). */
function addRetell(ctx: UnitContext, dayPlans: { objective: string; activities: KidsActivity[] }[]): void {
  for (const [day, plan] of dayPlans.entries()) {
    const last = plan.activities.at(-1)
    if (last?.kind !== 'scene-order') continue
    const at = plan.activities.findIndex(a => a.kind === 'repeat')
    if (at < 0) throw new Error(`${ctx.unit.id} ${day + 1}일: 다시 말하기 자리에 뺄 따라 말하기가 없습니다.`)
    const slot = plan.activities.length
    plan.activities = [...plan.activities.slice(0, at), ...plan.activities.slice(at + 1), ...retellSteps(last, ctx, day, slot)]
    plan.objective += ' · 다시 말하기 · 다시 쓰기'
  }
}

const DAY_OBJECTIVES = ['사이트 워드와 그림 낱말 만나기', '철자 고르고 글자 놓기', '글자 바꾸고 빠진 글자 찾기', '문장 그림 고르고 문장 쓰기', '책 읽고 쓰기'] as const
const REVIEW_OBJECTIVES = ['레벨 낱말 다시 읽기', '사이트 워드 다시 터뜨리기', '문장 그림과 쓰기', '글자 바꾸고 순서 듣기', '책과 함께 되짚기'] as const

export type StoryIslandDraft = { specs: PlayUnitSpec[]; contrastMeasured: ReadonlyMap<string, string>; contrastUnmeasured: readonly string[]; frequentCarried: readonly string[] }

/** 섬 6 의 30 유닛 명세(초안). */
export function storyIslandDraft(): StoryIslandDraft {
  const contrast: ContrastQueue = { waiting: [], measured: new Map() }
  let waiting: FrequentWord[] = []
  const contexts = unitContexts()
  const lastReview = contexts.filter(c => c.unit.kind === 'review').at(-1)!.unit.id
  const specs = contexts.map(ctx => {
    const { unit } = ctx
    // 이 유닛에서 처음 나온 관계 말 중 대조 장면이 있는 것을 대조 자리 줄에 세운다.
    if (unit.kind === 'teach') contrast.waiting.push(...unit.newWords.filter(w => STORY_ISLAND_RELATION.has(w) && STORY_ISLAND_CONTRAST[w] && !contrast.measured.has(w)))
    const objectives = unit.kind === 'review' ? REVIEW_OBJECTIVES : DAY_OBJECTIVES
    const dayPlans = unit.activities.map((kinds, day) => ({ objective: `${unit.title} ${objectives[day]}`, activities: kinds.map((kind, slot) => activityFor(kind, ctx, day, slot, contrast)) }))
    addRetell(ctx, dayPlans)
    const frequent = STORY_ISLAND_FREQUENT.get(unit.id)
    if (unit.kind === 'teach' && frequent) {
      if (unit.activities[FREQUENT_DAY][FREQUENT_SWAP_SLOT] !== 'repeat') throw new Error(`${unit.id}: 5일째 ${FREQUENT_SWAP_SLOT + 1}번째 칸이 따라 말하기가 아닙니다.`)
      const kept = dayPlans.flatMap((d, i) => d.activities.filter((_, slot) => !(i === FREQUENT_DAY && slot === FREQUENT_SWAP_SLOT)))
      const usedWords = new Set(kept.flatMap(activityWords).map(w => w.word))
      const { activities: [swap, added], leftover } = frequentActivities(ctx, frequent, ctx.pool.filter(w => usedWords.has(w.word)))
      waiting = [...waiting, ...leftover]
      const day = dayPlans[FREQUENT_DAY]
      day.activities = [...day.activities.slice(0, FREQUENT_SWAP_SLOT), swap, ...day.activities.slice(FREQUENT_SWAP_SLOT + 1), added]
      day.objective += ' · 자주 쓰는 낱말'
    }
    const quizQuestions = Array.from({ length: 5 }, (_, q) => {
      const answer = ctx.core[(q * 3 + ctx.index) % ctx.core.length]
      const choices = rotate(ctx.pool.filter(w => w.word !== answer.word), q * 2 + ctx.index).slice(0, 2)
      choices.splice((ctx.index + q) % 3, 0, answer)
      return { id: `${unit.id}-q-${q + 1}`, answer: answer.word, promptAudio: `${STORY_ISLAND_MEDIA}/check-${unit.id}-${q + 1}.wav`, choices }
    })
    const wordsNow = () => new Set([...dayPlans.flatMap(d => d.activities.flatMap(activityWords).map(w => w.word)), ...quizQuestions.flatMap(q => q.choices.map(w => w.word))])
    if (unit.kind === 'review' && waiting.length) waiting = reviewFrequent(ctx, dayPlans, waiting, unit.id === lastReview ? waiting.length : SPEC_CAP - wordsNow().size)
    // R16 — 고르는 활동의 정답 자리를 유닛 안 차례로 돈다(유닛마다 시작 자리도 민다).
    let turn = ctx.index
    for (const d of dayPlans) d.activities = d.activities.map(a => (answerIndex(a) ? spinAnswer(a, turn++) : a))
    const used = [...wordsNow()].sort()
    if (used.length > SPEC_CAP) throw new Error(`${unit.id}: 쓰인 낱말 ${used.length}개가 유닛 상한 ${SPEC_CAP}을 넘습니다(${used.join(',')}).`)
    const levelOrder = unit.levelOrder - FIRST_LEVEL + 1
    return { id: unit.id, title: unit.title, islandId: STORY_ISLAND_ID, levelId: `story-level-${levelOrder}`, levelOrder, vLevel: 0, sourceUnitId: 'sky-things', words: used, dayPlans, quizQuestions } satisfies PlayUnitSpec
  })
  return { specs, contrastMeasured: contrast.measured, contrastUnmeasured: [...STORY_ISLAND_RELATION].filter(w => !contrast.measured.has(w)), frequentCarried: waiting.map(entry => entry.word) }
}

/** 섬 6 꾸러미(초안): 공장 조립·이어 붙이기 검사를 유닛마다 통과해야 만들어진다. 발행하지 않는다. */
export function buildStoryIslandDraft(draft: StoryIslandDraft = storyIslandDraft()): FactoryManifest {
  const levelIds = [...new Set(draft.specs.map(s => s.levelId))]
  let manifest: FactoryManifest = { schemaVersion: 1, id: 'story-island-draft', revision: '1', islands: [{ id: STORY_ISLAND_ID, title: '이야기 섬', vLevel: 1, levels: levelIds.map((id, i) => ({ id, title: LEVEL_TITLES[i], order: i + 1, vLevel: 1, unitIds: [] })) }], units: [], courses: [], quizzes: [] }
  const source = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES }
  for (const spec of draft.specs) manifest = appendFactoryUnit(manifest, assemblePlayUnit(spec, source))
  manifest.id = 'story-island-draft'
  return manifest
}

/* ── N2: 칸마다 무엇을 재는가 ───────────────────────────────────────────── */
export type StoryIslandMeasure = { unit: string; day: number; slot: number; kind: Kind; judge: 'meaning' | 'form' | 'heard'; tests: string[]; heard: string[]; contrast?: string[] }
const MEANING_KINDS: ReadonlySet<Kind> = new Set(['listen', 'read-pick', 'read-match', 'word-bingo', 'listen-order', 'picture-match', 'sentence-picture', 'word-sort'])
const HEARD_KINDS: ReadonlySet<Kind> = new Set(['picture-card', 'chant', 'repeat', 'book', 'say-frame', 'write-frame'])
const sceneWord = (image: string) => /\/pics\/([a-z']+)\.webp$/.exec(image)?.[1]
/** 칸 하나: 뜻 판정(그림과 잇기) · 모양 판정(글자·소리) · 들려주기만. 대조 문장 그림은 contrast 에 바꾼 장면을 적는다. */
export function measureOf(unit: string, day: number, slot: number, activity: KidsActivity): StoryIslandMeasure {
  const base = { unit, day, slot, kind: activity.kind }
  const words = activityWords(activity).map(w => w.word)
  if (HEARD_KINDS.has(activity.kind)) return { ...base, judge: 'heard', tests: [], heard: [...new Set(words)] }
  switch (activity.kind) {
    case 'sentence-picture': {
      const relation = /\/csent-([a-z]+)\.wav$/.exec(activity.audio)?.[1]
      if (relation) return { ...base, judge: 'meaning', tests: [relation], heard: sentenceTokens(activity.text ?? ''), contrast: activity.choices.filter(c => c.image !== activity.answer).map(c => c.image) }
      const target = sceneWord(activity.answer)
      return { ...base, judge: 'meaning', tests: target ? [target] : [], heard: sentenceTokens(activity.text ?? '') }
    }
    case 'scene-order': return { ...base, judge: 'meaning', tests: activity.scenes.map(s => s.imageAlt.replace(/ scene$/, '')), heard: [] }
    case 'sight-pop': return { ...base, judge: 'form', tests: [activity.answer.toLowerCase()], heard: [activity.answer.toLowerCase()] }
    case 'sentence-build': return { ...base, judge: 'form', tests: sentenceTokens(activity.text), heard: sentenceTokens(activity.text) }
    case 'sentence-blank': return { ...base, judge: 'form', tests: [activity.target.word], heard: sentenceTokens(activity.text) }
    case 'listen': case 'read-pick': return { ...base, judge: 'meaning', tests: [activity.target.word], heard: [] }
    case 'read-match': return { ...base, judge: 'meaning', tests: activity.words.map(w => w.word), heard: [] }
    case 'listen-order': case 'word-bingo': case 'picture-match': return { ...base, judge: 'meaning', tests: activity.sequence.map(w => w.word), heard: [] }
    case 'word-sort': return { ...base, judge: 'meaning', tests: activity.words.map(w => w.word), heard: [] }
    case 'odd-one-out': return { ...base, judge: 'form', tests: [activity.answer], heard: [] }
    case 'spell-pick': case 'letter-tiles': case 'missing-letter': case 'word-change': return { ...base, judge: 'form', tests: [activity.target.word], heard: [] }
    default: return { ...base, judge: MEANING_KINDS.has(activity.kind) ? 'meaning' : 'form', tests: [...new Set(words)], heard: [] }
  }
}
export function storyIslandMeasures(manifest: FactoryManifest = buildStoryIslandDraft()): StoryIslandMeasure[] {
  return manifest.courses.flatMap(course => course.activities.map((activity, slot) => measureOf(course.unitId ?? '', (course.dayInUnit ?? 1) - 1, slot, activity)))
}

/* ── 발행 꾸러미(M4 · 50차) ─────────────────────────────────────────────── */
/** 섬 6 꾸러미: 초안 명세를 그대로 공장 조립한다. 이어 붙이기(build-release)는 이 결과와 본문이 같아야 한다. */
export function buildStoryIsland(): FactoryManifest {
  return { ...buildStoryIslandDraft(), id: 'story-island-launch' }
}

export type StoryIslandAudioClip = { id: string; path: string; lang: 'en' | 'ko'; text: string; role: 'word' | 'quiz' | 'book' | 'guide' }
/** 꾸러미가 부르는 이야기 섬 새 음성 전부(미리 만드는 클립 목록 — 실시간 합성 아님). 섬 1~3 경로의 클립은 그 섬 목록이 맡는다. */
export function storyIslandAudioManifest(manifest: FactoryManifest = buildStoryIsland()): StoryIslandAudioClip[] {
  const prefix = `${STORY_ISLAND_MEDIA}/`
  const guideText = new Map(Object.values(GUIDES).filter((x): x is Guide => !!x && x.audio.startsWith(prefix)).map(x => [x.audio, x.text]))
  const bookPages = manifest.courses.flatMap(c => c.activities).flatMap(a => (a.kind === 'book' ? a.pages : []))
  const contrastSay = new Map(Object.entries(STORY_ISLAND_CONTRAST).map(([word, plan]) => [word, plan.say]))
  return factoryAssets(manifest).filter(path => path.startsWith(prefix) && path.endsWith('.wav')).map((path): StoryIslandAudioClip => {
    const name = path.slice(prefix.length, -'.wav'.length)
    const id = `story-island-${name.replace(/\//g, '-')}`
    const need = (text: string | null | undefined, what: string) => { if (!text) throw new Error(`이야기 섬 음성 ${path} 의 ${what}이 없습니다.`); return text }
    if (name.startsWith('words/')) return { id, path, lang: 'en', text: frequentFromSlug(name.slice('words/'.length)), role: 'word' }
    if (name.startsWith('check-')) return { id, path, lang: 'en', text: need(manifest.quizzes.flatMap(q => q.questions).find(q => q.promptAudio === path)?.answer, '문항'), role: 'quiz' }
    if (name.startsWith('pair-')) return { id, path, lang: 'en', text: need(bookPages.find(p => p.audio === path)?.words.map(w => `${w.word}.`).join(' '), '책 쪽'), role: 'book' }
    if (name.startsWith('csent-')) return { id, path, lang: 'en', text: need(contrastSay.get(name.slice('csent-'.length)), '대조 문장'), role: 'book' }
    if (name.startsWith('fsent-')) return { id, path, lang: 'en', text: need(STORY_ISLAND_FREQUENT_SENTENCES[frequentFromSlug(name.slice('fsent-'.length))], '자주 쓰는 낱말 문장'), role: 'book' }
    if (name.startsWith('scene-')) return { id, path, lang: 'en', text: need(SCENE_TEXT.get(path), '장면 문장'), role: 'book' }
    if (name.startsWith('sent-')) return { id, path, lang: 'en', text: need(storyIslandSentence(name.slice('sent-'.length)), '문장'), role: 'book' }
    return { id, path, lang: 'ko', text: need(guideText.get(path), '원고'), role: 'guide' }
  }).sort((x, y) => x.path.localeCompare(y.path))
}
