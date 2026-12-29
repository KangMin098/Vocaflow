// apps/web/src/lib/play-content/phonics-island.ts
// 파닉스 섬(섬 3 · 레벨 11~15) 유닛 생성기 — curriculum-plan.ts 의 phonics-island 유닛 데이터만 읽어 5일 활동과 5문항 확인을 만든다.
// 글자 섬(letter-island.ts)과 같은 공장 경로(assemblePlayUnit → appendFactoryUnit)를 지나 활동 계약·유일 정답 검사를 그대로 받는다.
// 섬 3은 두 글자 소리·이어진 자음·마법의 e·모음 짝·r 모음을 「읽기」로 익힌다: 글자 바꾸기·바른 철자·소리 무리 나누기·문장 그림 고르기.
// 순수·결정적: 시계·난수를 읽지 않는다.
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { activityWords, isKidsWordReady, rime, sentenceTokens, type KidsActivity, type KidsLetter, type KidsWord } from '@/components/kids/contracts'
import { appendFactoryUnit, assemblePlayUnit, factoryAssets, type FactoryManifest, type PlayUnitSpec } from '@/lib/play-factory/model'
import { CURRICULUM_UNITS, type CurriculumUnitPlan } from './curriculum-plan'
import { FREQUENT_EXCLUDED, FREQUENT_KO, FREQUENT_SENTENCES, frequentFromSlug, frequentSlug, frequentWordsByUnit, type FrequentWord } from './frequent-words'
import { josa } from './josa'
import { letterTilesActivity, missingLetterActivity, oddOneOutActivity, readMatchActivity, readPickActivity, rhymeMatchActivity, sentencePictureActivity, spellPickActivity, wordChangeActivity } from './letter-frames'
import { LETTERS } from './letters'
import { LETTER_ISLAND_ART_ORDER, letterIslandWord } from './letter-island'
import { EXPANSION_MEDIA, PLAY_WORDS } from './words'

export const PHONICS_ISLAND_ID = 'phonics-island'
export const PHONICS_ISLAND_MEDIA = '/kids/media/phonics-island'
const LETTER_ISLAND_MEDIA = '/kids/media/letter-island'
const CURRICULUM_MEDIA = '/kids/media/curriculum'
/** 섬 3 레벨(교육과정 레벨 11~15)을 섬 안 순서 1~5로. */
const FIRST_LEVEL = 11
const LEVEL_TITLES = ['두 글자 한 소리 항구 sh ch th ck', '이어진 자음 다리 bl cr st nd', '마법의 e 등대 a_e i_e o_e', '모음 짝꿍 시장 ai ee oa oo ou', 'r 모음 축제 ar or er oi y'] as const
/** 유닛에 쓰이는 낱말 상한 — 교육과정 낱말 20 + 5일째 자주 쓰는 낱말 넷(되짚기 유닛은 레벨 낱말 + 되짚는 자주 쓰는 낱말). 공장(model.ts)도 24에서 멈춘다. */
const SPEC_CAP = 24

/**
 * 아이 화면용 짧은 뜻(띄어쓰기는 _)과 문장 틀(n 물건·장소 → Look at the _. · v 동작 → I can _. · a 모양·상태 → It is _. · x 문장 없음).
 * 뜻은 2022 교육과정 사전 뜻의 첫 조각을 그림으로 보일 뜻으로 다듬었다. 새 낱말이 들어오면 여기에 한 줄 더한다.
 */
const TABLE = `push:밀다:v wash:씻다:v finish:끝내다:x wish:소원을_빌다:v short:짧은:a shy:수줍은:a fresh:신선한:a show:보여_주다:v shop:가게:n ship:배:n cash:현금:n
chocolate:초콜릿:n catch:잡다:v watch:보다:v teach:가르치다:v touch:만지다:v choose:고르다:v change:바꾸다:x rich:부자인:a cheap:값싼:a chance:기회:x chair:의자:n lunch:점심:n
grandfather:할아버지:n think:생각하다:v thing:물건:x month:달(한_달):x weather:날씨:x south:남쪽:x north:북쪽:x earth:지구:n birth:태어남:x mathematics:수학:x thirst:목마름:x marathon:마라톤:n
sing:노래하다:v sandwich:샌드위치:n bring:가져오다:x hang:걸다:x long:긴:a bath:목욕:n strong:힘센:a child:아이:n wrong:틀린:x morning:아침:x clothes:옷:x
track:달리기_길:n kick:차다:v pick:고르다:x sick:아픈:a check:확인하다:x ticket:표:n chicken:닭:n collect:모으다:x call:부르다:x congratulate:축하하다:x come:오다:x college:대학:x
drink:마시다:v evening:저녁:x song:노래:x spring:봄:x wedding:결혼식:x thank:고마워하다:x
fly:날다:v climb:오르다:v close:닫다:x play:놀다:v slow:느린:a clean:깨끗한:a glad:기쁜:a clever:영리한:a place:장소:x plan:계획:x class:수업:x clear:맑은:a
draw:그리다:v cry:울다:v drive:운전하다:v print:인쇄하다:x grow:자라다:v try:해_보다:x cross:건너다:x travel:여행하다:x pretty:예쁜:a dry:마른:a bright:밝은:a brave:용감한:a
spaghetti:스파게티:n swim:헤엄치다:v stand:서다:v smile:방긋_웃다:v speak:말하다:x study:공부하다:x start:시작하다:x stop:멈추다:x stay:머무르다:x story:이야기:x staff:직원:x score:점수:x
pants:바지:x walk:걷다:v talk:이야기하다:x hunt:사냥하다:x send:보내다:x find:찾다:x want:원하다:x friend:친구:x fast:빠른:a soft:부드러운:a kind:친절한:a honest:정직한:x
bake:굽다:v take:가져가다:x wake:깨다:x save:구하다:x make:만들다:x hate:싫어하다:x safe:안전한:a late:늦은:a same:같은:x case:케이스:x name:이름:x age:나이:x
write:쓰다:v knife:칼:n like:좋아하다:x ice:얼음:n arrive:도착하다:x decide:정하다:x hike:산을_걷다:v nice:좋은:a fine:괜찮은:x time:시간:x life:삶:x
telephone:전화기:n hope:바라다:x alone:혼자인:a home:집:x note:쪽지:n phone:전화기:n
use:사용하다:x believe:믿다:x future:미래:x introduce:소개하다:x compute:계산하다:x
line:줄:x side:옆:x base:바탕:x game:게임:x sale:팔기:x date:날짜:x space:우주:x skate:스케이트를_타다:v
say:말하다:x wait:기다리다:v pay:돈을_내다:x gray:회색:a afraid:무서워하는:a way:길:x day:날:x airplane:비행기:n paint:칠하다:v fail:실패하다:x holiday:휴일:x
cheese:치즈:n see:보다:x cream:크림:n meet:만나다:x feel:느끼다:x need:필요하다:x street:거리:n beef:소고기:n free:자유로운:x beach:바닷가:n deep:깊은:a
know:알다:x borrow:빌리다:x low:낮은:a goal:골대:n old:오래된:a go:가다:x tomato:토마토:n open:열다:x hold:잡다:x
textbook:교과서:n cook:요리하다:v look:보다:x good:좋은:a cool:시원한:a poor:가난한:a afternoon:오후:x fool:바보:x tooth:이:n school:학교:n new:새것인:a fruit:과일:n
cloud:구름:n hour:시간(한_시간):x power:힘:x town:마을:n sound:소리:x flower:꽃:n
hard:단단한:a dark:어두운:a large:큰:a far:멀리:x apartment:아파트:n part:부분:x market:시장:n
forest:숲:n form:모양:x floor:바닥:n store:가게:n sport:운동:x board:판자:n corner:모퉁이:n course:경주_길:x warm:따뜻한:a
watermelon:수박:n hurry:서두르다:v turn:돌다:v remember:기억하다:x skirt:치마:n first:첫_번째의:a number:숫자:x center:가운데:x return:돌아오다:x shirt:셔츠:n cover:덮개:n customer:손님:x
oil:기름:n point:가리키다:v autumn:가을:x fall:떨어지다:v tall:키가_큰:a football:축구공:n baseball:야구공:n voice:목소리:x
library:도서관:n busy:바쁜:a lazy:게으른:a ready:준비된:a party:파티:n money:돈:n city:도시:n company:회사:x thirty:서른:x twenty:스물:x history:역사:x buy:사다:v`
type Entry = { ko: string; pos: 'n' | 'v' | 'a' | 'x' }
const KO: Readonly<Record<string, Entry>> = Object.fromEntries(TABLE.split(/\s+/).filter(Boolean).map(cell => { const [word, ko, pos] = cell.split(':'); return [word, { ko: ko.replace(/_/g, ' '), pos: pos as Entry['pos'] }] }))

/** 섬 3 유닛 계획(교육과정 순서). */
export function phonicsIslandUnits(units: readonly CurriculumUnitPlan[] = CURRICULUM_UNITS): CurriculumUnitPlan[] {
  return units.filter(unit => unit.islandId === PHONICS_ISLAND_ID)
}

/** 그림 시트 순서: 섬 3 유닛 순서 → newWords 순서. 16개씩 4×4 시트 words-01.webp … · 같은 그림을 낱말별 webp(pics/<낱말>.webp)로도 자른다(문장 그림 고르기). */
export const PHONICS_ISLAND_ART_ORDER: readonly string[] = [...new Set(phonicsIslandUnits().flatMap(unit => unit.newWords))]
export type PhonicsIslandPicture = { src: string; x: number; y: number; columns: 4; rows: 4 }
export function phonicsIslandWordArt(order: readonly string[] = PHONICS_ISLAND_ART_ORDER): Record<string, PhonicsIslandPicture> {
  return Object.fromEntries(order.map((word, index) => [word, { src: `${PHONICS_ISLAND_MEDIA}/words-${String(Math.floor(index / 16) + 1).padStart(2, '0')}.webp`, x: index % 4, y: Math.floor((index % 16) / 4), columns: 4, rows: 4 } satisfies PhonicsIslandPicture]))
}
const ART = phonicsIslandWordArt()
export const phonicsPictureFile = (word: string) => `${PHONICS_ISLAND_MEDIA}/pics/${word}.webp`

/* ── 자주 쓰는 낱말(섬 3 몫 100 · 5일째) ─────────────────────────────────────── */
/** 섬 3 가르치는 유닛별 자주 쓰는 낱말 넷(frequent-words.json). */
export const PHONICS_ISLAND_FREQUENT = frequentWordsByUnit(3)
/** 자주 쓰는 낱말 그림 칸 — P(그림 카드) 낱말만, 유닛 순. 기존 251칸(words-01~16) 뒤 새 시트 words-17 부터 놓아 기존 칸 번호를 건드리지 않는다. */
export const PHONICS_ISLAND_FREQUENT_ART_ORDER: readonly string[] = [...PHONICS_ISLAND_FREQUENT.values()].flat().filter(entry => entry.kind === 'P').map(entry => entry.word)
const FREQUENT_FIRST_SHEET = Math.ceil(PHONICS_ISLAND_ART_ORDER.length / 16) + 1
export function phonicsIslandFrequentArt(order: readonly string[] = PHONICS_ISLAND_FREQUENT_ART_ORDER): Record<string, PhonicsIslandPicture> {
  return Object.fromEntries(order.map((word, index) => [word, { src: `${PHONICS_ISLAND_MEDIA}/words-${String(Math.floor(index / 16) + FREQUENT_FIRST_SHEET).padStart(2, '0')}.webp`, x: index % 4, y: Math.floor((index % 16) / 4), columns: 4, rows: 4 } satisfies PhonicsIslandPicture]))
}
const FREQUENT_ART = phonicsIslandFrequentArt()
/** 자주 쓰는 낱말 하나 — 그림은 P 낱말만, 소리 파일 이름은 ' 를 _ 로(don_t.wav). */
export function phonicsFrequentWord(word: string): KidsWord {
  const ko = FREQUENT_KO[word]
  if (!ko) throw new Error(`자주 쓰는 낱말 「${word}」의 뜻이 frequent-words.ts KO_TABLE 에 없습니다.`)
  const picture = FREQUENT_ART[word]
  return { word, ko, kind: 'shape', value: 'box', audio: `${PHONICS_ISLAND_MEDIA}/words/${frequentSlug(word)}.wav`, ...(picture ? { picture: { ...picture } } : {}) }
}
const frequentSentenceAudio = (word: string) => `${PHONICS_ISLAND_MEDIA}/fsent-${frequentSlug(word)}.wav`

/** 섬 3 낱말 하나(소리·그림은 섬 3 경로). 뜻이 없으면 조용히 비우지 않고 멈춘다. */
export function phonicsIslandWord(word: string): KidsWord {
  const entry = KO[word], picture = ART[word]
  if (!entry) throw new Error(`파닉스 섬 낱말 「${word}」의 뜻이 phonics-island.ts TABLE 에 없습니다.`)
  if (!picture) throw new Error(`파닉스 섬 낱말 「${word}」이 그림 순서(PHONICS_ISLAND_ART_ORDER)에 없습니다.`)
  return { word, ko: entry.ko, kind: 'shape', value: 'box', audio: `${PHONICS_ISLAND_MEDIA}/words/${word}.wav`, picture: { ...picture } }
}
/** 문장 그림 고르기용 짧은 문장(문장 틀이 없는 낱말은 null). */
export function phonicsSentence(word: string): string | null {
  const pos = KO[word]?.pos
  if (pos === 'n') return `Look at the ${word}.`
  if (pos === 'v') return `I can ${word}.`
  if (pos === 'a') return `It is ${word}.`
  return null
}

/* ── 소리 무리(철자 패턴) ──────────────────────────────────────────────────── */
/** 유닛 하나의 철자 패턴: 낱말 분류 묶음 id(소문자)·한국어 이름·그 패턴의 철자 검사. 섞기 유닛은 묶음으로 쓰지 않는다. */
type Pattern = { id: string; ko: string; spelled: RegExp }
const PATTERNS: Readonly<Record<string, Pattern | null>> = {
  'i3-l11-u1': { id: 'sh', ko: 'sh 소리', spelled: /sh/ }, 'i3-l11-u2': { id: 'ch', ko: 'ch 소리', spelled: /ch/ }, 'i3-l11-u3': { id: 'th', ko: 'th 소리', spelled: /th/ },
  'i3-l11-u4': null, 'i3-l11-u5': { id: 'k', ko: 'k 소리', spelled: /(ck|^c[aou]|^k)/ },
  'i3-l12-u1': { id: 'ng', ko: 'ng·nk 소리', spelled: /n[gk]/ }, 'i3-l12-u2': { id: 'l', ko: 'l 이어 소리', spelled: /^(bl|cl|fl|gl|pl|sl)/ }, 'i3-l12-u3': { id: 'r', ko: 'r 이어 소리', spelled: /^(br|cr|dr|fr|gr|pr|tr)/ },
  'i3-l12-u4': { id: 's', ko: 's 이어 소리', spelled: /^(sk|sc|sm|sn|sp|st|sw)/ }, 'i3-l12-u5': { id: 'end', ko: '끝 이어 소리', spelled: /(nd|nt|mp|st|lk|ft)s?$/ },
  'i3-l13-u1': { id: 'ae', ko: 'a_e 소리', spelled: /a[^aeiouy]e$/ }, 'i3-l13-u2': { id: 'ie', ko: 'i_e 소리', spelled: /i[^aeiouy]e$/ }, 'i3-l13-u3': { id: 'oe', ko: 'o_e 소리', spelled: /o[^aeiouy]e$/ },
  'i3-l13-u4': { id: 'ue', ko: 'u_e·e_e 소리', spelled: /[ue][^aeiouy]e$/ }, 'i3-l13-u5': null,
  'i3-l14-u1': { id: 'ai', ko: 'ai·ay 소리', spelled: /(ai|ay)/ }, 'i3-l14-u2': { id: 'ee', ko: 'ee·ea 소리', spelled: /(ee|ea)/ }, 'i3-l14-u3': { id: 'oa', ko: '긴 o 소리', spelled: /(oa|ow|o$|old|o[^aeiouy]e)/ },
  'i3-l14-u4': { id: 'oo', ko: 'oo·ew 소리', spelled: /(oo|ew|ui)/ }, 'i3-l14-u5': { id: 'ou', ko: 'ou·ow 소리', spelled: /(ou|ow)/ },
  'i3-l15-u1': { id: 'ar', ko: 'ar 소리', spelled: /ar/ }, 'i3-l15-u2': { id: 'or', ko: 'or 소리', spelled: /(or|oar|our)/ }, 'i3-l15-u3': { id: 'er', ko: 'er·ir·ur 소리', spelled: /(er|ir|ur)/ },
  'i3-l15-u4': { id: 'oi', ko: 'oi·aw·al 소리', spelled: /(oi|oy|aw|au|al)/ }, 'i3-l15-u5': { id: 'y', ko: '끝 y 소리', spelled: /y$/ },
}
/** 두 패턴을 다 가진 낱말(chicken = ch·ck)은 나누기 보기에서 뺀다 — 정답이 하나여야 한다. */
function soundSort(a: { pattern: Pattern; words: KidsWord[] }, b: { pattern: Pattern; words: KidsWord[] }, key: string, id: string, instructionAudio: string, instruction: string): Extract<KidsActivity, { kind: 'word-sort' }> | null {
  const only = (side: typeof a, other: typeof b) => side.words.filter(w => side.pattern.spelled.test(w.word) && !other.pattern.spelled.test(w.word))
  const [wa, wb] = [only(a, b), only(b, a)]
  if (wa.length < 3 || wb.length < 3) return null
  // 묶음 낱말은 주어진 순서(연습 묶음 먼저) 그대로 — 돌리면 날마다 다른 낱말이 끼어 유닛 낱말 수가 는다.
  const [ra, rb] = [wa, wb]
  const items = [...ra.slice(1, 3).map(word => ({ word, group: a.pattern.id })), ...rb.slice(1, 3).map(word => ({ word, group: b.pattern.id }))].sort((x, y) => seed(x.word.word + key) % 7 - seed(y.word.word + key) % 7 || x.word.word.localeCompare(y.word.word))
  return { id, kind: 'word-sort', instruction, instructionAudio, groups: [{ id: a.pattern.id, ko: a.pattern.ko, example: ra[0] }, { id: b.pattern.id, ko: b.pattern.ko, example: rb[0] }], words: items.map(item => item.word), answer: items.map(item => item.group) }
}

/* ── 안내 음성 ─────────────────────────────────────────────────────────────── */
type Kind = KidsActivity['kind']
type Guide = { audio: string; text: string; lang: 'ko' }
const expansionGuide = (kind: string, text: string): Guide => ({ audio: `${EXPANSION_MEDIA}/guide-${kind}.wav`, text, lang: 'ko' })
const letterGuide = (id: string, text: string): Guide => ({ audio: `${LETTER_ISLAND_MEDIA}/guide-${id}.wav`, text, lang: 'ko' })
const newGuide = (id: string, text: string): Guide => ({ audio: `${PHONICS_ISLAND_MEDIA}/guide-${id}.wav`, text, lang: 'ko' })
/** 이미 있는 안내 음성(섬 1·글자 섬)은 그대로 쓰고 문구는 그 녹음의 전사다. 섬 3에서 처음 나오는 종류만 새 안내. */
const GUIDES: Partial<Record<Kind, Guide>> = {
  listen: expansionGuide('listen', '소리를 듣고 맞는 그림을 골라요.'),
  'listen-order': expansionGuide('listen-order', '첫 번째 소리, 두 번째 소리를 차례대로 들어요. 들은 순서대로 그림을 눌러요.'),
  'sound-compare': expansionGuide('sound-compare', '귀 단추 두 개를 차례로 눌러요. 소리가 같으면 같은 그림, 다르면 다른 그림을 눌러요.'),
  'picture-card': expansionGuide('picture-card', '그림을 눌러 소리를 듣고 카드를 뒤집어 봐요. 화살표로 다음에 가요.'),
  'picture-match': expansionGuide('picture-match', '소리를 듣고 어울리는 그림을 차례로 연결해요.'),
  'word-bingo': expansionGuide('word-bingo', '소리를 차례로 듣고 맞는 그림을 찾아요.'),
  repeat: expansionGuide('repeat', '귀 단추로 소리를 듣고 따라 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.'),
  chant: expansionGuide('chant', '그림을 하나씩 눌러 소리를 듣고 손뼉 치며 따라 말해요.'),
  book: expansionGuide('book', '그림을 누르면 소리가 나요. 귀 단추로 두 낱말을 듣고 화살표로 넘겨요.'),
  initial: { audio: `${CURRICULUM_MEDIA}/initial.wav`, text: '그림을 눌러 영어 소리를 듣고, 그 낱말의 첫 글자를 골라요. 찾으면 오른쪽 화살표를 눌러요.', lang: 'ko' },
  final: letterGuide('final', '그림을 눌러 낱말을 끝까지 들어요. 마지막 글자를 골라요.'),
  'missing-letter': letterGuide('missing-letter', '그림을 보고 빈칸에 들어갈 글자를 골라요.'),
  'letter-tiles': letterGuide('letter-tiles', '그림을 보고 글자를 차례로 놓아 낱말을 만들어요.'),
  'read-pick': letterGuide('read-pick', '낱말을 읽고 맞는 그림을 골라요.'),
  'read-match': letterGuide('read-match', '빛나는 낱말을 읽고 그림을 골라 이어요.'),
  'rhyme-match': letterGuide('rhyme-match', '들은 낱말과 끝소리가 같은 그림을 골라요.'),
  'word-change': newGuide('word-change', '한 글자를 바꿔 그림 낱말을 만들어요.'),
  'spell-pick': newGuide('spell-pick', '그림을 보고 바르게 쓴 낱말을 골라요.'),
  'sentence-picture': newGuide('sentence-picture', '문장을 읽고 들어 보고 맞는 그림을 골라요.'),
  'word-sort': newGuide('word-sort', '낱말을 읽고 같은 소리 글자 바구니에 넣어요.'),
  'sentence-blank': newGuide('sentence-blank', '문장을 듣고 빈칸에 들어갈 낱말을 골라요.'),
}
const ODD_GUIDES = {
  initial: letterGuide('odd-one-out-initial', '그림 이름을 말해 보고 첫소리가 다른 하나를 골라요.'),
  rime: letterGuide('odd-one-out-rime', '그림 이름을 말해 보고 끝소리가 다른 하나를 골라요.'),
} as const
function guideFor(kind: Kind): Guide {
  const guide = GUIDES[kind]
  if (!guide) throw new Error(`파닉스 섬 생성기가 아직 만들지 않는 활동 종류입니다: ${kind}`)
  return guide
}

/* ── 공통 ─────────────────────────────────────────────────────────────────── */
const LETTER_AUDIO: Readonly<Record<string, string>> = Object.fromEntries(LETTERS.map(entry => [entry.letter, entry.nameAudio]))
const ALPHABET = LETTERS.map(entry => entry.letter as string)
const letterAudio = (value: string) => LETTER_AUDIO[value.toLowerCase()]
const withLetterAudio = (item: KidsLetter): KidsLetter => ({ letter: item.letter, audio: letterAudio(item.letter) })
const LOOK_ALIKE: Readonly<Record<string, string>> = { a: 'o', b: 'd', c: 'e', d: 'b', e: 'c', f: 't', g: 'q', h: 'n', i: 'l', j: 'i', k: 'x', l: 'i', m: 'n', n: 'm', o: 'a', p: 'q', q: 'p', r: 'n', s: 'z', t: 'f', u: 'n', v: 'w', w: 'v', x: 'k', y: 'v', z: 's' }
const seed = (value: string) => [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0)
const rotate = <T,>(items: readonly T[], by: number) => { const n = items.length; if (!n) return []; const k = ((by % n) + n) % n; return [...items.slice(k), ...items.slice(0, k)] }
const uniqueByWord = (words: readonly KidsWord[]) => [...new Map(words.map(w => [w.word, w])).values()]
const DIGRAPH_START = /^(sh|ch|th|wh|ph|kn|wr)/
const CLEAN_END = /[bdfgklmnprtxz]$/
const fitsTiles = (w: string) => /^[a-z]{3,5}$/.test(w) && new Set(w).size > 1
const fitsFrame = (w: string) => /^[a-z]{3,6}$/.test(w)

/** 섬 1·2에서 이미 배운 낱말(글자 바꾸기 짝 후보). */
const EARLIER: readonly KidsWord[] = uniqueByWord([...Object.values(PLAY_WORDS).filter(w => isKidsWordReady(w, new Set([w.word]))), ...LETTER_ISLAND_ART_ORDER.map(letterIslandWord)])

type UnitContext = { unit: CurriculumUnitPlan; index: number; core: KidsWord[]; pool: KidsWord[]; letters: string[]; sorts: { pattern: Pattern; words: KidsWord[] }[] }

function unitContexts(): UnitContext[] {
  const units = phonicsIslandUnits()
  const seen: KidsWord[] = []
  const teachOf = (level: number) => units.filter(u => u.levelOrder === level && u.kind === 'teach')
  return units.map((unit, index) => {
    const levelTeach = teachOf(unit.levelOrder)
    // 되짚기 유닛: 같은 레벨 가르침 유닛마다 2개씩(연습 묶음이 같은 레벨 낱말로 채운다)
    const core = unit.kind === 'review' ? levelTeach.flatMap(u => u.newWords.slice(0, 2)).map(phonicsIslandWord) : unit.newWords.map(phonicsIslandWord)
    // 연습 낱말: 앞 유닛에서 배운 섬 3 낱말(같은 레벨 먼저) — 보기·라임·글자 바꾸기 짝을 넓힌다.
    const sameLevel = seen.filter(w => levelTeach.some(u => u.newWords.includes(w.word)))
    const support = rotate(uniqueByWord([...sameLevel, ...seen.slice().reverse()]).filter(w => !core.some(c => c.word === w.word)), index)
    const pool = uniqueByWord([...core, ...support]).slice(0, Math.max(13, core.length + 1))
    // 소리 무리 나누기: 이 유닛 패턴(섞기 유닛은 없음) + 같은 레벨 패턴 중 연습 묶음에 낱말이 많은 것.
    // 묶음 낱말은 연습 묶음(pool) 것을 먼저 써서 유닛에 쓰이는 낱말 수(상한 20)를 아낀다.
    const ranked = levelTeach.filter(u => PATTERNS[u.id]).map(u => ({ u, pattern: PATTERNS[u.id]!, inPool: pool.filter(w => PATTERNS[u.id]!.spelled.test(w.word) && (u.id === unit.id || !PATTERNS[unit.id]?.spelled.test(w.word))).length }))
      .sort((x, y) => Number(y.u.id === unit.id) - Number(x.u.id === unit.id) || y.inPool - x.inPool || x.u.id.localeCompare(y.u.id))
    const sorts = ranked.slice(0, 2).map(({ u, pattern }) => ({ pattern, words: uniqueByWord([...pool.filter(w => pattern.spelled.test(w.word)), ...u.newWords.map(phonicsIslandWord)]) }))
    const letters = [...new Set(core.map(w => w.word[0]))]
    if (unit.kind === 'teach') seen.push(...unit.newWords.map(phonicsIslandWord))
    return { unit, index, core, pool, letters, sorts }
  })
}

/** 목표 + 다른 낱말, 정답 자리는 칸마다 돈다. */
function choicesFor(target: KidsWord, pool: readonly KidsWord[], turn: number, count = 3): KidsWord[] {
  const others = rotate(pool.filter(w => w.word !== target.word), turn * 2 + seed(target.word))
  const picked = [target, ...others.slice(0, count - 1)]
  return rotate(picked, turn % picked.length)
}
function letterChoices(answer: string, near: readonly string[], turn: number): string[] {
  const a = answer.toLowerCase()
  const candidates = [...rotate(near.filter(l => l !== a), turn), LOOK_ALIKE[a], ...rotate(ALPHABET, seed(a) + turn)]
  const distractors = [...new Set(candidates.filter(l => l && l !== a))].slice(0, 2)
  return rotate([a, ...distractors], turn)
}
const pairAudio = (x: string, y: string) => `${PHONICS_ISLAND_MEDIA}/pair-${x}-${y}.wav`
const sentenceAudio = (word: string) => `${PHONICS_ISLAND_MEDIA}/sent-${word}.wav`

function activityFor(kind: Kind, ctx: UnitContext, day: number, slot: number): KidsActivity {
  const { core, pool, letters } = ctx
  const turn = day * 5 + slot + ctx.index
  const pick = (offset = 0) => core[(day * 3 + slot + offset) % core.length]
  const a = pick(0), b = pick(1), c = pick(2)
  const guide = kind === 'odd-one-out' ? ODD_GUIDES.initial : guideFor(kind)
  const base = { id: `draft-${day}-${slot}`, instruction: guide.text, instructionAudio: guide.audio }
  const spin = day * 4 + slot
  const ordered = [...rotate(core, spin), ...rotate(pool, spin)]
  const rotateAll = ordered
  const focusWord = (test: (w: string) => boolean) => ordered.find(w => test(w.word))
  switch (kind) {
    case 'picture-card': case 'chant': return { ...base, kind, words: [a, b, c] }
    case 'listen': return { ...base, kind, target: a, choices: choicesFor(a, pool, turn) }
    case 'repeat': return { ...base, kind, target: b }
    case 'listen-order': { const choices = choicesFor(a, pool, turn); return { ...base, kind, sequence: [choices[(turn + 1) % 3], choices[turn % 3]], choices } }
    case 'picture-match': case 'word-bingo': { const choices = choicesFor(a, pool, turn, 4); return { ...base, kind, sequence: rotate(choices, turn + 1).slice(0, 3), choices } }
    case 'sound-compare': {
      const same = (ctx.index + day) % 2 === 0
      const other = pool.find(w => w.word !== a.word && w.word[0] !== a.word[0]) ?? pool.find(w => w.word !== a.word)!
      return { ...base, kind, pair: same ? [a, a] : [a, other] }
    }
    case 'initial': {
      const target = focusWord(w => !DIGRAPH_START.test(w) && !/^c[eiy]|^g[eiy]|^kn|^wr/.test(w)) ?? a
      const answer = target.word[0].toUpperCase()
      return { ...base, kind, target, choices: letterChoices(answer, letters, turn).map(l => ({ letter: l.toUpperCase(), audio: letterAudio(l) })), answer }
    }
    case 'final': {
      const target = focusWord(w => CLEAN_END.test(w) && !/(sh|ch|th|gh|ng|ck|mb|lk)$/.test(w) && !/[aeiou]{2}[^aeiou]?$/.test(w.slice(-3)) || /ck$/.test(w)) ?? a
      const answer = target.word.at(-1)!.toUpperCase()
      return { ...base, kind, target, choices: letterChoices(answer, [...new Set(core.map(w => w.word.at(-1)!))], turn).map(l => ({ letter: l.toUpperCase(), audio: letterAudio(l) })), answer }
    }
    case 'missing-letter': {
      const target = focusWord(fitsFrame)
      const made = target && missingLetterActivity(target, base.id, base.instructionAudio)
      if (!made) break
      return { ...made, instruction: base.instruction, choices: made.choices.map(withLetterAudio) }
    }
    case 'letter-tiles': {
      const target = focusWord(fitsTiles)
      const made = target && letterTilesActivity(target, base.id, base.instructionAudio)
      if (!made) break
      return { ...made, instruction: base.instruction, tiles: made.tiles.map(withLetterAudio) }
    }
    case 'read-pick': { const made = readPickActivity(ordered[0] ?? a, pool, base.id, base.instructionAudio); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'read-match': { const made = readMatchActivity(rotate(pool.filter(w => /^[a-z]{2,8}$/.test(w.word)), turn), base.id, base.instructionAudio, ctx.index + day); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'rhyme-match': {
      // 끝소리 짝은 한 음절 낱말만(orange 의 약한 끝소리는 change 와 라임이 아니다), wa·wha·qua 는 a 소리가 달라(wash ≠ cash) 뺀다.
      const oneSyllable = (w: string) => (w.replace(/([^aeiou])e$/, '$1').match(/[aeiouy]+/g) ?? []).length === 1
      // ow·ou·oo·ea 는 철자 하나가 두 소리라(show ≠ cow, good ≠ food) 끝소리 짝에 쓰지 않는다.
      const rhymable = (w: KidsWord) => oneSyllable(w.word) && !/^(w|wh|qu)a/.test(w.word) && !/^(ow|ou|oo|ea)/.test(rime(w.word) ?? '')
      const pool = ctx.pool.filter(rhymable), ordered = rotateAll.filter(rhymable)
      for (const target of ordered) { const made = fitsFrame(target.word) ? rhymeMatchActivity(target, pool, base.id, base.instructionAudio) : null; if (made) return { ...made, instruction: base.instruction } }
      // 묶음 안에 끝소리 짝이 없으면 섬 1·2에서 배운 낱말 하나를 짝으로 보탠다.
      for (const target of ordered) {
        const key = fitsFrame(target.word) ? rime(target.word) : null
        const partner = key && EARLIER.find(w => w.word !== target.word && rhymable(w) && fitsFrame(w.word) && rime(w.word) === key)
        const made = partner ? rhymeMatchActivity(target, [...pool, partner], base.id, base.instructionAudio) : null
        if (made) return { ...made, instruction: base.instruction }
      }
      // 그래도 없으면(끝 y 유닛처럼 한 음절 낱말이 드문 유닛) 섬 1·2 낱말 끝소리 짝으로 되짚는다 — 오답 보기는 이 유닛 낱말.
      const earlier = rotate(EARLIER.filter(w => rhymable(w) && fitsFrame(w.word)), ctx.index)
      for (const target of earlier) {
        const partner = earlier.find(w => w.word !== target.word && rime(w.word) === rime(target.word))
        const made = partner ? rhymeMatchActivity(target, [partner, ...ctx.core.filter(w => rime(w.word) !== rime(target.word))], base.id, base.instructionAudio) : null
        if (made) return { ...made, instruction: base.instruction }
      }
      break
    }
    case 'odd-one-out': {
      // o·ow 로 끝나는 낱말은 철자가 달라도 끝소리가 같아(go = low) 다른 하나 고르기에 쓰지 않는다.
      const pool = ctx.pool.filter(w => !/(o|ow)$/.test(w.word)), ordered = rotateAll.filter(w => !/(o|ow)$/.test(w.word))
      let made = oddOneOutActivity(pool, `${ctx.unit.id}-${day}-${slot}`, base.id, base.instructionAudio)
      // 첫소리가 같은 낱말 셋이 묶음에 없으면 그 첫 글자로 시작하는 섬 1·2 낱말을 모자란 만큼만 보탠다.
      for (const head of ordered) {
        if (made) break
        const key = head.word[0]
        if (DIGRAPH_START.test(head.word) || 'cg'.includes(key)) continue
        const same = pool.filter(w => w.word[0] === key && !DIGRAPH_START.test(w.word))
        const add = EARLIER.filter(w => w.word[0] === key && !/(o|ow)$/.test(w.word) && !DIGRAPH_START.test(w.word) && /^[a-z]{2,8}$/.test(w.word) && !pool.some(p => p.word === w.word)).slice(0, Math.max(0, 3 - same.length))
        made = oddOneOutActivity([...pool, ...add], `${ctx.unit.id}-${day}-${slot}`, base.id, base.instructionAudio)
      }
      if (!made) break
      const odd = ODD_GUIDES[made.rule]
      return { ...made, instruction: odd.text, instructionAudio: odd.audio }
    }
    case 'word-change': {
      // 짝 낱말(바꾸기 전 낱말)은 섬 3에서 만난 낱말 다음으로 섬 1·2에서 배운 낱말에서 찾는다.
      const known = uniqueByWord([...pool, ...EARLIER])
      for (const target of ordered) { const made = wordChangeActivity(target, known, base.id, base.instructionAudio); if (made) return { ...made, instruction: base.instruction, choices: made.choices.map(withLetterAudio) } }
      break
    }
    case 'spell-pick': {
      const known = new Set(pool.map(w => w.word))
      for (const target of ordered) { const made = spellPickActivity(target, base.id, base.instructionAudio, known); if (made) return { ...made, instruction: base.instruction } }
      break
    }
    case 'sentence-picture': {
      const target = ordered.find(w => phonicsSentence(w.word))
      if (!target) break
      const others = rotate(pool.filter(w => w.word !== target.word), turn).map(w => ({ image: phonicsPictureFile(w.word), imageAlt: `${w.ko} 그림` }))
      const made = sentencePictureActivity({ audio: sentenceAudio(target.word), image: phonicsPictureFile(target.word), imageAlt: `${target.ko} 그림`, line: { text: phonicsSentence(target.word)! } }, others, base.id, base.instructionAudio)
      if (!made) break
      return { ...made, instruction: base.instruction }
    }
    case 'word-sort': {
      const [x, y] = ctx.sorts
      const made = x && y ? soundSort(rotate([x, y], day)[0], rotate([x, y], day)[1], `${ctx.unit.id}-${day}-${slot}`, base.id, base.instructionAudio, base.instruction) : null
      if (!made) break
      return made
    }
    case 'book': {
      const filler = pool.find(w => !core.some(cw => cw.word === w.word))
      const words = core.length % 2 && filler ? [...core, filler] : core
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

/**
 * 5일째(가르치는 유닛만) 자주 쓰는 낱말 넷 — 따라 말하기(4번째 칸) 자리와 새 7번째 칸, 두 활동에 넷을 모두 싣는다.
 * · 그림 카드(P) 낱말 → picture-match(들은 차례로 그림 잇기). 그림 낱말이 하나면 이 유닛에서 이미 쓴 그림 낱말 하나를 짝으로 더한다.
 * · 그 밖(S·R·A·C·F·N) → sentence-blank(문장을 듣고 빈칸 낱말 고르기). 줄임말(R)은 문장 속에서만 뜻이 서고, 소리 흉내(N splash)·동작(A)·비교(C)·부름말(F)도
 *   그림 하나로 고정되지 않아 문장 소리로 듣게 한다. say-frame 은 보기를 그림으로만 보여 그림 없는 낱말끼리 구별되지 않고, sight-pop 은 줄임말을 막고 V0 검사를 건너뛰어 쓰지 않는다.
 * · 문장 과녁은 그림 아닌 낱말 중 빈도 순위가 높은 것(그림 낱말 있는 유닛 1 · 없는 유닛 2) — 나머지 그림 아닌 낱말은 같은 활동의 보기로 실린다.
 * 보기를 채울 낱말은 이 유닛에서 이미 쓴 섬 3 낱말만 써서 유닛 낱말 수는 꼭 넷만 는다(die 는 빼서 셋).
 * 과녁이 되지 못한 그림 아닌 낱말(leftover)은 되짚기 유닛의 과녁으로 넘긴다(reviewFrequent).
 */
const FREQUENT_DAY = 4
const frequentOrder = <T extends { word: string }>(items: T[], key: string) => [...items].sort((a, b) => seed(a.word + key) % 7 - seed(b.word + key) % 7 || a.word.localeCompare(b.word))
const FREQUENT_SWAP_SLOT = 4
function frequentActivities(ctx: UnitContext, frequent: readonly FrequentWord[], known: readonly KidsWord[]): { activities: [KidsActivity, KidsActivity]; leftover: FrequentWord[] } {
  const unitId = ctx.unit.id
  if (frequent.length !== 4) throw new Error(`${unitId}: 자주 쓰는 낱말은 넷이어야 합니다(${frequent.length}).`)
  const pictured = frequent.filter(entry => entry.kind === 'P').map(entry => phonicsFrequentWord(entry.word))
  const plain = frequent.filter(entry => entry.kind !== 'P' && !FREQUENT_EXCLUDED.has(entry.word))
  const targets = [...plain].sort((x, y) => x.rank - y.rank).slice(0, pictured.length ? 1 : 2)
  const rest = plain.filter(entry => !targets.includes(entry)).map(entry => phonicsFrequentWord(entry.word))
  const blank = (entry: FrequentWord, slot: number): KidsActivity => frequentBlank(entry, rest, known, FREQUENT_DAY, slot, unitId)
  const match = (slot: number): KidsActivity => {
    const pads = uniqueByWord([...known.filter(w => KO[w.word]?.pos === 'n'), ...known]).filter(w => w.picture)
    const sequence = pictured.length >= 2 ? pictured : [...pictured, pads[0]]
    const choices = uniqueByWord([...sequence, ...pads]).slice(0, 4)
    const guide = guideFor('picture-match')
    return { id: `draft-${FREQUENT_DAY}-${slot}`, kind: 'picture-match', instruction: guide.text, instructionAudio: guide.audio, sequence: frequentOrder(sequence, `${unitId}-s`), choices: frequentOrder(choices, unitId) }
  }
  const last = ctx.unit.activities[FREQUENT_DAY].length
  const activities: [KidsActivity, KidsActivity] = pictured.length ? [match(FREQUENT_SWAP_SLOT), blank(targets[0], last)] : [blank(targets[0], FREQUENT_SWAP_SLOT), blank(targets[1], last)]
  return { activities, leftover: plain.filter(entry => !targets.includes(entry)) }
}

/** 문장 속 듣고 고르기 하나 — 보기 = 과녁 + others(앞) + pads, 문장 안 낱말은 보기에서 뺀다(정답 하나). */
function frequentBlank(entry: FrequentWord, others: readonly KidsWord[], pads: readonly KidsWord[], day: number, slot: number, key: string): KidsActivity {
  const text = FREQUENT_SENTENCES[entry.word]
  if (!text) throw new Error(`${key}: 과녁 낱말 「${entry.word}」의 문장이 frequent-words.ts FREQUENT_SENTENCES 에 없습니다.`)
  const tokens = sentenceTokens(text)
  const target = phonicsFrequentWord(entry.word)
  const choices = uniqueByWord([target, ...[...others, ...pads].filter(w => !tokens.includes(w.word))]).slice(0, 3)
  const guide = guideFor('sentence-blank')
  return { id: `draft-${day}-${slot}`, kind: 'sentence-blank', instruction: guide.text, instructionAudio: guide.audio, audio: frequentSentenceAudio(entry.word), text, blank: tokens.indexOf(entry.word), target, choices: frequentOrder(choices, key) }
}

/**
 * 되짚기 유닛의 자주 쓰는 낱말 — 앞 가르치는 유닛에서 과녁이 못 된 그림 아닌 낱말(가르친 순)을 문장 속 듣고 고르기 과녁으로 다시 만난다.
 * 자리: 날마다 7번째 칸을 하나 더하고, 낱말이 다섯보다 많으면 따라 말하기(repeat)가 있는 날을 앞 날부터 골라 그날 읽기 활동 한 칸을 바꾼다.
 * 따라 말하기(꺼내 말하기)는 바꾸지 않는다(23차 보정 — 22·23차에 바꾼 되짚기 repeat 11칸을 그날 그 자리로 되돌림).
 * 바꾸는 칸은 유닛 안 다른 날에도 같은 종류가 남는 읽기 활동(reviewDropSlot) — 활동 종류가 유닛에서 사라지지 않는다.
 * 보기는 같은 유닛에 실린 다른 자주 쓰는 낱말(모두 이미 가르친 말)로 채워 유닛 낱말 수는 과녁 수만큼만 는다.
 * 넣을 수 있는 수 = min(자리 9, 낱말 상한 24 − 이미 쓴 낱말) — 못 넣은 낱말은 다음 레벨 되짚기 유닛으로 넘긴다.
 */
const REVIEW_SWAP_SLOT = 4
/** 말하기 활동(아이가 영어를 소리 내 말한다) — 되짚기 자리 바꿈에서 건드리지 않는다. chant·book 은 유닛의 뼈대라 같이 남긴다. */
export const PHONICS_SPEAKING_KINDS: ReadonlySet<Kind> = new Set(['repeat', 'say-picture', 'say-frame'])
const REVIEW_KEEP_KINDS: ReadonlySet<string> = new Set<string>([...PHONICS_SPEAKING_KINDS, 'chant', 'book'])
function reviewFrequentCapacity(unit: CurriculumUnitPlan, usedCount: number): number {
  const swappable = unit.activities.filter(kinds => kinds[REVIEW_SWAP_SLOT] === 'repeat' && kinds.length < 7).length
  return Math.max(0, Math.min(unit.activities.filter(kinds => kinds.length < 7).length + swappable, SPEC_CAP - usedCount))
}
/**
 * 바꿀 칸 고르기(결정적): 그날 칸 중 말하기·chant·book 이 아니고 유닛에 같은 종류가 둘 이상 남은 것 — 남은 수가 많은 것 → 뒤 칸 순.
 * I3_REVIEW 에서는 1일 word-change · 3일 read-pick · 4일 odd-one-out · 5일 spell-pick(모두 다른 날에 하나씩 남는다).
 */
function reviewDropSlot(kinds: readonly string[], remaining: Map<string, number>, unitId: string, day: number): number {
  const candidates = kinds.map((kind, slot) => ({ kind, slot })).filter(({ kind }) => !REVIEW_KEEP_KINDS.has(kind) && (remaining.get(kind) ?? 0) >= 2)
  const best = candidates.sort((x, y) => remaining.get(y.kind)! - remaining.get(x.kind)! || y.slot - x.slot)[0]
  if (!best) throw new Error(`${unitId}: ${day + 1}일에 말하기를 지키며 바꿀 읽기 칸이 없습니다.`)
  remaining.set(best.kind, remaining.get(best.kind)! - 1)
  return best.slot
}
function reviewFrequent(ctx: UnitContext, dayPlans: { objective: string; activities: KidsActivity[] }[], words: readonly FrequentWord[]): void {
  const unit = ctx.unit
  const placed = words.map(entry => phonicsFrequentWord(entry.word))
  const swapDays = unit.activities.flatMap((kinds, day) => (kinds[REVIEW_SWAP_SLOT] === 'repeat' ? [day] : [])).slice(0, Math.max(0, words.length - unit.activities.length))
  const remaining = new Map<string, number>()
  for (const kinds of unit.activities) for (const kind of kinds) remaining.set(kind, (remaining.get(kind) ?? 0) + 1)
  const dropSlot = new Map(swapDays.map(day => [day, reviewDropSlot(unit.activities[day], remaining, unit.id, day)]))
  // 자리 차례: 날 순 · 그날 안에서는 바꾸는 읽기 칸 → 새 7번째 칸.
  const slots = unit.activities.flatMap((kinds, day) => [...(dropSlot.has(day) ? [{ day, slot: dropSlot.get(day)!, swap: true }] : []), { day, slot: kinds.length, swap: false }])
  if (slots.length < words.length) throw new Error(`${unit.id}: 되짚기 자리 ${slots.length}칸에 자주 쓰는 낱말 ${words.length}개를 다 넣지 못합니다.`)
  const touched = new Set<number>()
  words.forEach((entry, i) => {
    const { day, slot, swap } = slots[i]
    const others = rotate(placed.filter(w => w.word !== entry.word), i)
    const activity = frequentBlank(entry, others, [], day, slot, unit.id)
    const list = dayPlans[day].activities
    if (swap) list[slot] = activity
    else list.push(activity)
    touched.add(day)
  })
  for (const day of touched) {
    if (dayPlans[day].activities.length > 7) throw new Error(`${unit.id}: ${day + 1}일 활동이 7개를 넘습니다.`)
    dayPlans[day].objective = `${dayPlans[day].objective} · 자주 쓰는 낱말`
  }
}

const DAY_OBJECTIVES = ['소리 글자 만나기', '끝소리 짝과 다른 소리', '글자 바꿔 새 낱말 읽기', '읽고 잇고 문장 그림 고르기', '책 읽고 소리 무리 나누기'] as const
const REVIEW_OBJECTIVES = ['레벨 낱말 읽고 고르기', '소리 무리 나누기', '바른 철자 고르기', '문장 그림과 글자 바꾸기', '책과 함께 되짚기'] as const

/** 섬 3의 30 유닛 명세 — 활동 종류는 계획(unit.activities)을 그대로 따른다. */
export function phonicsIslandSpecs(): PlayUnitSpec[] {
  // 가르치는 유닛에서 과녁이 못 된 자주 쓰는 낱말 — 되짚기 유닛이 가르친 순으로 받는다.
  let waiting: FrequentWord[] = []
  const contexts = unitContexts()
  const lastReview = contexts.filter(c => c.unit.kind === 'review').at(-1)?.unit.id
  return contexts.map(ctx => {
    const { unit } = ctx
    const label = PATTERNS[unit.id]?.ko ?? unit.title
    const objectives = unit.kind === 'review' ? REVIEW_OBJECTIVES : DAY_OBJECTIVES
    const dayPlans = unit.activities.map((kinds, day) => ({ objective: `${label} ${objectives[day % objectives.length]}`, activities: kinds.map((kind, slot) => activityFor(kind, ctx, day, slot)) }))
    const frequent = PHONICS_ISLAND_FREQUENT.get(unit.id)
    if (unit.kind === 'teach') {
      if (!frequent) throw new Error(`${unit.id}: 가르치는 유닛인데 자주 쓰는 낱말 넷이 frequent-words.json 에 없습니다.`)
      const day = dayPlans[FREQUENT_DAY]
      if (unit.activities[FREQUENT_DAY][FREQUENT_SWAP_SLOT] !== 'repeat') throw new Error(`${unit.id}: 5일째 ${FREQUENT_SWAP_SLOT + 1}번째 칸이 따라 말하기가 아닙니다.`)
      // 보기를 채울 낱말 = 따라 말하기를 뺀 나머지 활동과 퀴즈가 이미 쓰는 섬 3 낱말(묶음 순).
      const kept = dayPlans.flatMap((d, i) => d.activities.filter((_, slot) => !(i === FREQUENT_DAY && slot === FREQUENT_SWAP_SLOT)))
      const usedWords = new Set(kept.flatMap(activityWords).map(w => w.word))
      const known = ctx.pool.filter(w => usedWords.has(w.word))
      const { activities: [swap, added], leftover } = frequentActivities(ctx, frequent, known)
      waiting = [...waiting, ...leftover]
      day.activities = [...day.activities.slice(0, FREQUENT_SWAP_SLOT), swap, ...day.activities.slice(FREQUENT_SWAP_SLOT + 1), added]
      day.objective = `${day.objective} · 자주 쓰는 낱말`
    } else if (frequent) throw new Error(`${unit.id}: 되짚기 유닛은 자주 쓰는 낱말 목록에 없어야 합니다(앞 유닛 낱말을 되짚기만 한다).`)
    const quizQuestions = Array.from({ length: 5 }, (_, q) => {
      const answer = ctx.core[(q * 3 + ctx.index) % ctx.core.length]
      const others = rotate(ctx.pool.filter(w => w.word !== answer.word), q * 2 + ctx.index).slice(0, 2)
      const choices = [...others]
      choices.splice((ctx.index + q) % 3, 0, answer)
      return { id: `${unit.id}-q-${q + 1}`, answer: answer.word, promptAudio: `${PHONICS_ISLAND_MEDIA}/check-${unit.id}-${q + 1}.wav`, choices }
    })
    if (unit.kind === 'review' && waiting.length) {
      const before = new Set([...dayPlans.flatMap(d => d.activities.flatMap(activityWords).map(w => w.word)), ...quizQuestions.flatMap(q => q.choices.map(w => w.word))])
      const take = unit.id === lastReview ? waiting.length : reviewFrequentCapacity(unit, before.size)
      reviewFrequent(ctx, dayPlans, waiting.slice(0, take))
      waiting = waiting.slice(take)
    }
    const order = new Map(ctx.pool.map((w, i) => [w.word, i]))
    const used = [...new Set([...dayPlans.flatMap(d => d.activities.flatMap(activityWords).map(w => w.word)), ...quizQuestions.flatMap(q => q.choices.map(w => w.word))])].sort((x, y) => (order.get(x) ?? 99) - (order.get(y) ?? 99) || x.localeCompare(y))
    if (used.length > SPEC_CAP) throw new Error(`${unit.id}: 쓰인 낱말 ${used.length}개가 유닛 상한 ${SPEC_CAP}을 넘습니다(${used.filter(w => !order.has(w)).join(",")} · 묶음 ${[...order.keys()].join(",")}).`)
    const levelOrder = unit.levelOrder - FIRST_LEVEL + 1
    return { id: unit.id, title: unit.title, islandId: PHONICS_ISLAND_ID, levelId: `phonics-level-${levelOrder}`, levelOrder, vLevel: 0, sourceUnitId: 'sky-things', words: used, dayPlans, quizQuestions }
  })
}

/** 섬 3 꾸러미: 공장 조립·이어 붙이기 검사를 유닛마다 통과해야 만들어진다. */
export function buildPhonicsIsland(): FactoryManifest {
  const specs = phonicsIslandSpecs()
  const levelIds = [...new Set(specs.map(s => s.levelId))]
  let manifest: FactoryManifest = { schemaVersion: 1, id: 'phonics-island-launch', revision: '1', islands: [{ id: PHONICS_ISLAND_ID, title: '파닉스 섬', vLevel: 1, levels: levelIds.map((id, i) => ({ id, title: LEVEL_TITLES[i] ?? `파닉스 레벨 ${i + 1}`, order: i + 1, vLevel: 1, unitIds: [] })) }], units: [], courses: [], quizzes: [] }
  const source = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES }
  for (const spec of specs) manifest = appendFactoryUnit(manifest, assemblePlayUnit(spec, source))
  manifest.id = 'phonics-island-launch'
  return manifest
}

export type PhonicsIslandAudioClip = { id: string; path: string; lang: 'en' | 'ko'; text: string; role: 'word' | 'quiz' | 'book' | 'guide' }
/** 꾸러미가 부르는 파닉스 섬 새 음성 전부(TTS 생성 목록). 퀴즈는 학습 음성과 다른 목소리로. */
export function phonicsIslandAudioManifest(manifest: FactoryManifest = buildPhonicsIsland()): PhonicsIslandAudioClip[] {
  const guides = [...Object.values(GUIDES), ...Object.values(ODD_GUIDES)].filter((g): g is Guide => !!g && g.audio.startsWith(`${PHONICS_ISLAND_MEDIA}/`))
  const guideText = new Map(guides.map(g => [g.audio, g.text]))
  const prefix = `${PHONICS_ISLAND_MEDIA}/`
  return factoryAssets(manifest).filter(path => path.startsWith(prefix) && path.endsWith('.wav')).map((path): PhonicsIslandAudioClip => {
    const name = path.slice(prefix.length, -'.wav'.length)
    const id = `phonics-island-${name.replace(/\//g, '-')}`
    if (name.startsWith('words/')) return { id, path, lang: 'en', text: frequentFromSlug(name.slice('words/'.length)), role: 'word' }
    if (name.startsWith('check-')) {
      const question = manifest.quizzes.flatMap(q => q.questions).find(q => q.promptAudio === path)
      if (!question) throw new Error(`퀴즈 음성 ${path} 의 문항이 없습니다.`)
      return { id, path, lang: 'en', text: question.answer, role: 'quiz' }
    }
    if (name.startsWith('pair-')) {
      const page = manifest.courses.flatMap(c => c.activities).flatMap(a => (a.kind === 'book' ? a.pages : [])).find(p => p.audio === path)
      if (!page) throw new Error(`책 음성 ${path} 의 쪽이 없습니다.`)
      return { id, path, lang: 'en', text: page.words.map(w => `${w.word}.`).join(' '), role: 'book' }
    }
    if (name.startsWith('sent-')) {
      const text = phonicsSentence(name.slice('sent-'.length))
      if (!text) throw new Error(`문장 음성 ${path} 의 문장이 없습니다.`)
      return { id, path, lang: 'en', text, role: 'book' }
    }
    if (name.startsWith('fsent-')) {
      const text = FREQUENT_SENTENCES[frequentFromSlug(name.slice('fsent-'.length))]
      if (!text) throw new Error(`자주 쓰는 낱말 문장 음성 ${path} 의 문장이 없습니다.`)
      return { id, path, lang: 'en', text, role: 'book' }
    }
    const text = guideText.get(path)
    if (!text) throw new Error(`파닉스 섬 음성 ${path} 의 원고가 없습니다.`)
    return { id, path, lang: 'ko', text, role: 'guide' }
  }).sort((x, y) => x.path.localeCompare(y.path))
}
