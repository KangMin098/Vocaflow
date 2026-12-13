// apps/web/src/lib/play-content/letter-island.ts
// 글자 섬(섬 2 · 레벨 6~10) 유닛 생성기 — curriculum-plan.ts 의 letter-island 유닛 데이터만 읽어 5일 활동과 5문항 확인을 만든다.
// 섬 1(island-one.ts)과 같은 공장 경로(assemblePlayUnit → appendFactoryUnit)를 지나므로 활동 계약·유일 정답 검사를 그대로 받는다.
// 순수·결정적: 시계·난수를 읽지 않는다. 낱말 목록이 바뀌면 그대로 다시 만든다(뜻 표만 함께 고친다).
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { activityWords, isKidsWordReady, rime, type KidsActivity, type KidsLetter, type KidsWord } from '@/components/kids/contracts'
import { appendFactoryUnit, assemblePlayUnit, factoryAssets, type FactoryManifest, type PlayUnitSpec } from '@/lib/play-factory/model'
import { CURRICULUM_UNITS, type CurriculumUnitPlan } from './curriculum-plan'
import { josa } from './josa'
import { letterTilesActivity, missingLetterActivity, oddOneOutActivity, readMatchActivity, readPickActivity, rhymeMatchActivity } from './letter-frames'
import { LETTERS } from './letters'
import { EXPANSION_MEDIA, PLAY_WORDS } from './words'

export const LETTER_ISLAND_ID = 'letter-island'
export const LETTER_ISLAND_MEDIA = '/kids/media/letter-island'
const CURRICULUM_MEDIA = '/kids/media/curriculum'
/** 섬 2 레벨(교육과정 레벨 6~10)을 섬 안 순서 1~5로. */
const FIRST_LEVEL = 6
const LEVEL_TITLES = ['첫 글자 산책 s a t p i n', '글자 숲 c k e h r m d', '글자 언덕 g o u l f b', '글자 이름 행진 j z w v y x qu', '이어 읽기 마을 CVC'] as const
/** 유닛 낱말 상한(공장 명세 20) 안에서 활동 보강 낱말이 들어갈 자리를 남긴다. */
const POOL_CAP = 16
const SPEC_CAP = 20
const CVC_SUPPORT = 4

/** 아이 화면용 짧은 뜻(2022 교육과정 사전 뜻의 첫 조각을 다듬음). 새 낱말이 들어오면 여기에 한 줄 더한다. */
const KO: Readonly<Record<string, string>> = Object.fromEntries(`son:아들 sea:바다 sky:하늘 ski:스키 shop:가게 ship:배 snow:눈 sand:모래
aunt:이모 album:앨범 apple:사과 animal:동물 airplane:비행기 apartment:아파트 medal:메달 salad:샐러드
toy:장난감 taxi:택시 tire:타이어 tape:테이프 tail:꼬리 tent:텐트 train:기차 table:탁자
pen:펜 pig:돼지 page:쪽 park:공원 paper:종이 phone:전화기 pilot:조종사 piano:피아노
ice:얼음 neck:목 nose:코 nurse:간호사 notebook:공책 newspaper:신문 field:들판 board:판자
kid:아이 key:열쇠 cap:모자 city:도시 card:카드 camp:캠프 cash:현금 coat:외투
elephant:코끼리 parent:부모 letter:편지 ticket:표 forest:숲 tennis:테니스 basket:바구니 pencil:연필
hill:언덕 house:집 heart:하트 helmet:헬멧 husband:남편 hospital:병원 hamburger:햄버거 floor:바닥
man:남자 map:지도 room:방 road:길 ring:반지 rock:바위 mail:우편 meat:고기
desk:책상 duck:오리 drum:북 doll:인형 doctor:의사 daughter:딸 doughnut:도넛 chair:의자
gum:껌 girl:여자아이 gold:금 glass:유리잔 grass:풀 grape:포도 ground:땅 garden:정원
oil:기름 money:돈 robot:로봇 mother:어머니 police:경찰 coffee:커피 bottle:병 button:단추
uncle:삼촌 umbrella:우산 sugar:설탕 puppy:강아지 butter:버터 beach:바닷가 fruit:과일 tooth:이
lip:입술 fox:여우 face:얼굴 food:음식 fire:불 farm:농장 lady:숙녀 lake:호수
boy:남자아이 bus:버스 bat:방망이 bee:벌 body:몸 bank:은행 ball:공 boat:보트
zoo:동물원 jam:잼 juice:주스 jacket:재킷 cloud:구름 cream:크림 spoon:숟가락 steak:스테이크
wife:아내 wall:벽 wind:바람 wood:나무 woman:여자 window:창문 violin:바이올린 vegetable:채소
queen:여왕 school:학교 friend:친구 street:거리 church:교회 flower:꽃 circle:동그라미 cousin:사촌
bone:뼈 king:왕 bike:자전거 bath:목욕 belt:허리띠 bell:종 beef:소고기 lion:사자
salt:소금 rose:장미 soup:수프 sock:양말 store:가게 radio:라디오 river:강 stone:돌
skate:스케이트 candy:사탕 pants:바지 father:아버지 camera:카메라 potato:감자 rabbit:토끼 tomato:토마토
child:아이 shirt:셔츠 skirt:치마 knife:칼 pizza:피자 tiger:호랑이 finger:손가락 bridge:다리
fork:포크 clock:시계 soccer:축구 monkey:원숭이 carrot:당근 crayon:크레용 cheese:치즈 guitar:기타
truck:트럭 brush:붓 prince:왕자 banana:바나나 cookie:쿠키 picture:그림 clothes:옷 library:도서관
kitchen:부엌 chicken:닭 curtain:커튼 biscuit:비스킷 football:축구공 mountain:산 baseball:야구 sandwich:샌드위치
ask:묻다 add:더하다 answer:대답 act:행동하다 inside:안쪽 internet:인터넷 invite:초대하다 image:모습
end:끝 energy:힘 enter:들어가다 exercise:운동 hero:영웅 dance:춤 dress:원피스 dinner:저녁밥
comic:만화 hobby:취미 model:모형 bottom:바닥 ugly:못생긴 understand:알다 jump:뛰다 join:함께하다
year:해 young:어린 fix:고치다 quick:빠른 quiet:조용한 quiz:퀴즈 fan:선풍기 van:승합차 bad:나쁜 mad:화난
hit:치다 win:이기다 kiss:뽀뽀하다 fill:채우다 bill:지폐 top:꼭대기 job:일 cut:자르다 fun:재미 luck:행운
wet:젖은 get:얻다 set:놓다 sell:팔다 tell:말하다`
  .split(/\s+/).filter(Boolean).map(pair => pair.split(':') as [string, string]))

/** 섬 2 유닛 계획(교육과정 순서). */
export function letterIslandUnits(units: readonly CurriculumUnitPlan[] = CURRICULUM_UNITS): CurriculumUnitPlan[] {
  return units.filter(unit => unit.islandId === LETTER_ISLAND_ID)
}

/** 그림 시트 순서: 섬 2 유닛 순서 → newWords 순서로 처음 나온 낱말. 16개씩 4×4 시트 words-01.webp, words-02.webp … */
export const LETTER_ISLAND_ART_ORDER: readonly string[] = [...new Set(letterIslandUnits().flatMap(unit => unit.newWords))]

export type LetterIslandPicture = { src: string; x: number; y: number; columns: 4; rows: 4 }
export function letterIslandWordArt(order: readonly string[] = LETTER_ISLAND_ART_ORDER): Record<string, LetterIslandPicture> {
  return Object.fromEntries(order.map((word, index) => [word, { src: `${LETTER_ISLAND_MEDIA}/words-${String(Math.floor(index / 16) + 1).padStart(2, '0')}.webp`, x: index % 4, y: Math.floor((index % 16) / 4), columns: 4, rows: 4 } satisfies LetterIslandPicture]))
}
const ART = letterIslandWordArt()

/** 섬 2 새 낱말 하나(소리·그림은 섬 2 경로). 뜻이 없으면 조용히 비우지 않고 멈춘다. */
export function letterIslandWord(word: string): KidsWord {
  const ko = KO[word], picture = ART[word]
  if (!ko) throw new Error(`글자 섬 낱말 「${word}」의 뜻이 letter-island.ts KO 표에 없습니다.`)
  if (!picture) throw new Error(`글자 섬 낱말 「${word}」이 그림 순서(LETTER_ISLAND_ART_ORDER)에 없습니다.`)
  return { word, ko, kind: 'shape', value: 'box', audio: `${LETTER_ISLAND_MEDIA}/words/${word}.wav`, picture: { ...picture } }
}
/** 연습 낱말: 섬 1에서 이미 검수된 낱말(PLAY_WORDS) 객체를 그대로, 아니면 섬 2 낱말. */
function resolveWord(word: string): KidsWord {
  if (ART[word]) return letterIslandWord(word)
  const known = PLAY_WORDS[word]
  if (!known) throw new Error(`글자 섬 연습 낱말 「${word}」이 PLAY_WORDS 에도 섬 2 낱말에도 없습니다.`)
  return { ...known, ...(known.picture ? { picture: { ...known.picture } } : {}) }
}

/* ── 안내 음성 ─────────────────────────────────────────────────────────────── */
type Kind = KidsActivity['kind']
type Guide = { audio: string; text: string; lang: 'ko' }
const expansionGuide = (kind: string, text: string): Guide => ({ audio: `${EXPANSION_MEDIA}/guide-${kind}.wav`, text, lang: 'ko' })
const newGuide = (id: string, text: string): Guide => ({ audio: `${LETTER_ISLAND_MEDIA}/guide-${id}.wav`, text, lang: 'ko' })
/** 이미 있는 안내 음성은 그대로 쓰고(문구는 그 녹음의 전사), 없는 종류만 글자 섬 경로의 새 안내로 둔다. */
const GUIDES: Partial<Record<Kind, Guide>> = {
  listen: expansionGuide('listen', '소리를 듣고 맞는 그림을 골라요.'),
  'listen-find': expansionGuide('listen-find', '소리를 듣고 장면 속에서 맞는 그림을 찾아 눌러요.'),
  'listen-move': expansionGuide('listen-move', '소리를 듣고 맞는 그림을 손으로 눌러 집으로 옮겨요.'),
  'listen-order': expansionGuide('listen-order', '첫 번째 소리, 두 번째 소리를 차례대로 들어요. 들은 순서대로 그림을 눌러요.'),
  'sound-compare': expansionGuide('sound-compare', '귀 단추 두 개를 차례로 눌러요. 소리가 같으면 같은 그림, 다르면 다른 그림을 눌러요.'),
  'picture-card': expansionGuide('picture-card', '그림을 눌러 소리를 듣고 카드를 뒤집어 봐요. 화살표로 다음에 가요.'),
  'picture-match': expansionGuide('picture-match', '소리를 듣고 어울리는 그림을 차례로 연결해요.'),
  'word-find': expansionGuide('word-find', '소리를 듣고 어울리는 그림을 찾아요.'),
  'word-bingo': expansionGuide('word-bingo', '소리를 차례로 듣고 맞는 그림을 찾아요.'),
  repeat: expansionGuide('repeat', '귀 단추로 소리를 듣고 따라 말해요. 마이크를 누르면 이 기기에서만 내 목소리를 들어 볼 수 있어요.'),
  chant: expansionGuide('chant', '그림을 하나씩 눌러 소리를 듣고 손뼉 치며 따라 말해요.'),
  book: expansionGuide('book', '그림을 누르면 소리가 나요. 귀 단추로 두 낱말을 듣고 화살표로 넘겨요.'),
  trace: { audio: `${CURRICULUM_MEDIA}/trace.wav`, text: '동그란 점에서 시작해 점선을 따라 큰 글자를 그려요. 손을 떼고 다른 획을 그려도 돼요. 다 그리면 오른쪽 화살표를 눌러요.', lang: 'ko' },
  initial: { audio: `${CURRICULUM_MEDIA}/initial.wav`, text: '그림을 눌러 영어 소리를 듣고, 그 낱말의 첫 글자를 골라요. 찾으면 오른쪽 화살표를 눌러요.', lang: 'ko' },
  'case-match': newGuide('case-match', '큰 글자를 눌러 소리를 들어요. 짝인 작은 글자를 골라요.'),
  final: newGuide('final', '그림을 눌러 낱말을 끝까지 들어요. 마지막 글자를 골라요.'),
  'missing-letter': newGuide('missing-letter', '그림을 보고 빈칸에 들어갈 글자를 골라요.'),
  'letter-tiles': newGuide('letter-tiles', '그림을 보고 글자를 차례로 놓아 낱말을 만들어요.'),
  'read-pick': newGuide('read-pick', '낱말을 읽고 맞는 그림을 골라요.'),
  'read-match': newGuide('read-match', '빛나는 낱말을 읽고 그림을 골라 이어요.'),
  'rhyme-match': newGuide('rhyme-match', '들은 낱말과 끝소리가 같은 그림을 골라요.'),
}
const ODD_GUIDES = {
  initial: newGuide('odd-one-out-initial', '그림 이름을 말해 보고 첫소리가 다른 하나를 골라요.'),
  rime: newGuide('odd-one-out-rime', '그림 이름을 말해 보고 끝소리가 다른 하나를 골라요.'),
} as const
function guideFor(kind: Kind): Guide {
  const guide = GUIDES[kind]
  if (!guide) throw new Error(`글자 섬 생성기가 아직 만들지 않는 활동 종류입니다: ${kind}`)
  return guide
}

/* ── 글자 ─────────────────────────────────────────────────────────────────── */
const LETTER_AUDIO: Readonly<Record<string, string>> = Object.fromEntries(LETTERS.map(entry => [entry.letter, entry.nameAudio]))
const ALPHABET = LETTERS.map(entry => entry.letter as string)
const letterAudio = (value: string) => LETTER_AUDIO[value.toLowerCase()]
const withLetterAudio = (item: KidsLetter): KidsLetter => ({ letter: item.letter, audio: letterAudio(item.letter) })
/** 모양·소리가 헷갈리는 짝(대·소문자 짝과 첫/끝 글자 보기의 첫 오답). */
const LOOK_ALIKE: Readonly<Record<string, string>> = { a: 'o', b: 'd', c: 'e', d: 'b', e: 'c', f: 't', g: 'q', h: 'n', i: 'l', j: 'i', k: 'x', l: 'i', m: 'n', n: 'm', o: 'a', p: 'q', q: 'p', r: 'n', s: 'z', t: 'f', u: 'n', v: 'w', w: 'v', x: 'k', y: 'v', z: 's' }
const seed = (value: string) => [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0)

/** 유닛 초점 글자: 「글자 s」「글자 y·x·qu」「글자 이름 A~M」「짧은 a」. 못 읽으면 새 낱말 첫 글자. */
export function focusLetters(unit: Pick<CurriculumUnitPlan, 'focus' | 'newWords'>): string[] {
  const range = /글자 이름 ([A-Z])\s*~\s*([A-Z])/.exec(unit.focus)
  if (range) { const from = range[1].toLowerCase().charCodeAt(0), to = range[2].toLowerCase().charCodeAt(0); return ALPHABET.filter(l => l.charCodeAt(0) >= from && l.charCodeAt(0) <= to) }
  const vowel = /짧은 ([aeiou])/.exec(unit.focus)
  if (vowel) return [vowel[1]]
  const named = /글자 ([a-z]+(?:·[a-z]+)*)/.exec(unit.focus)
  if (named) return [...new Set(named[1].split('·').map(part => part[0]))]
  return [...new Set(unit.newWords.map(word => word[0]))]
}

/* ── 낱말 묶음 ────────────────────────────────────────────────────────────── */
/** 첫 글자와 첫소리가 다른 시작(두 글자 한 소리·묵음). qu 는 Q 로 시작하는 소리라 뺀다. */
const DIGRAPH_START = /^(sh|ch|th|wh|ph|kn|wr)/
const CLEAN_END = /[bdfgklmnprtxz]$/
const fitsTiles = (w: string) => /^[a-z]{3,5}$/.test(w) && new Set(w).size > 1
const fitsFrame = (w: string) => /^[a-z]{3,6}$/.test(w)
const isCvc = (w: string, vowel?: string) => /^[^aeiou][aeiou][^aeiouy]$/.test(w) && (!vowel || w[1] === vowel)
/** 첫소리가 그 글자 소리인 낱말(두 글자 소리·c/g 의 다른 소리는 첫 글자 문제 대상에서 뒤로). */
const cleanInitial = (w: string, letters: readonly string[]) => letters.includes(w[0]) && !DIGRAPH_START.test(w) && !/^c[eiy]|^g[eiy]/.test(w)
const uniqueByWord = (words: readonly KidsWord[]) => [...new Map(words.map(w => [w.word, w])).values()]
const ready = (word: KidsWord) => isKidsWordReady(word, new Set([word.word]))

type UnitContext = { unit: CurriculumUnitPlan; index: number; levelUnits: CurriculumUnitPlan[]; levelLetters: string[]; letters: string[]; core: KidsWord[]; pool: KidsWord[]; cvc: KidsWord[] }

/** 되짚기 유닛: 같은 레벨 가르침 유닛마다 초점 글자로 시작하는 낱말을 앞세워 3개씩. */
function reviewCore(levelUnits: readonly CurriculumUnitPlan[]): KidsWord[] {
  return levelUnits.filter(u => u.kind === 'teach').flatMap(u => {
    const letters = focusLetters(u)
    const ordered = [...u.newWords.filter(w => cleanInitial(w, letters)), ...u.newWords.filter(w => !cleanInitial(w, letters))]
    return ordered.slice(0, 3).map(letterIslandWord)
  })
}

/** 활동이 요구하는 낱말 모양(글자 타일·빈칸·라임·다른 하나)이 묶음에 없으면 이미 배운 낱말에서 최소한으로 보탠다. */
function extendPool(pool: KidsWord[], kinds: ReadonlySet<Kind>, extras: readonly KidsWord[], vowel: string | undefined): KidsWord[] {
  const out = [...pool]
  const has = (word: string) => out.some(w => w.word === word)
  const add = (word: KidsWord) => { if (!has(word.word)) out.push(word) }
  // 짧은 모음 유닛이면 그 모음의 CVC 낱말(bag·cat …)을 먼저 — 안정 정렬이라 나머지는 원래 순서.
  const ranked = [...extras].filter(w => !has(w.word)).sort((a, b) => Number(!isCvc(a.word, vowel)) - Number(!isCvc(b.word, vowel)))
  if (kinds.has('letter-tiles') && !out.some(w => fitsTiles(w.word))) { const pick = ranked.find(w => fitsTiles(w.word)); if (pick) add(pick) }
  if ((kinds.has('missing-letter')) && !out.some(w => fitsFrame(w.word))) { const pick = ranked.find(w => fitsFrame(w.word)); if (pick) add(pick) }
  if (kinds.has('rhyme-match') && !out.some(w => fitsFrame(w.word) && rhymeMatchActivity(w, out, 'probe', 'probe') !== null)) {
    const groups = new Map<string, KidsWord[]>()
    for (const w of [...out, ...ranked]) { const key = rime(w.word); if (key && fitsFrame(w.word)) groups.set(key, uniqueByWord([...(groups.get(key) ?? []), w])) }
    const best = [...groups.entries()].filter(([, members]) => members.length >= 2).sort(([ka, a], [kb, b]) => b.filter(w => has(w.word)).length - a.filter(w => has(w.word)).length || ka.localeCompare(kb))[0]
    if (best) best[1].slice(0, 2).forEach(add)
  }
  if (kinds.has('odd-one-out') && !oddOneOutActivity(out, 'probe', 'probe', 'probe')) {
    // 첫 글자(c·g 제외)가 같은 낱말 셋 — 이미 묶음에 많은 무리부터, 모자란 만큼만 보탠다.
    const groups = new Map<string, KidsWord[]>()
    for (const w of [...out, ...ranked]) { const key = DIGRAPH_START.exec(w.word)?.[0] ?? w.word[0]; if (!/^[a-z]{2,8}$/.test(w.word) || 'cg'.includes(key)) continue; groups.set(key, uniqueByWord([...(groups.get(key) ?? []), w])) }
    const best = [...groups.entries()].filter(([, members]) => members.length >= 3).sort(([ka, a], [kb, b]) => b.slice(0, 3).filter(w => has(w.word)).length - a.slice(0, 3).filter(w => has(w.word)).length || ka.localeCompare(kb))[0]
    if (best) best[1].slice(0, 3).forEach(add)
  }
  return out
}

/** 짧은 모음 이어 읽기 유닛: 연습 낱말에 그 모음의 CVC(bag·cat …)가 모자라면 이미 배운 낱말에서 라임 무리가 큰 것부터 4개까지 채운다. */
function withCvcSupport(pool: readonly KidsWord[], extras: readonly KidsWord[], vowel: string | undefined): KidsWord[] {
  if (!vowel) return [...pool]
  const have = pool.filter(w => isCvc(w.word, vowel)).length
  const candidates = extras.filter(w => isCvc(w.word, vowel) && !pool.some(p => p.word === w.word))
  const size = (w: KidsWord) => candidates.filter(c => rime(c.word) === rime(w.word)).length + pool.filter(p => rime(p.word) === rime(w.word)).length
  const ranked = candidates.map((w, i) => ({ w, i })).sort((x, y) => size(y.w) - size(x.w) || x.i - y.i).map(item => item.w)
  return [...pool, ...ranked.slice(0, Math.max(0, Math.min(CVC_SUPPORT - have, SPEC_CAP - 4 - pool.length)))]
}

function unitContexts(): UnitContext[] {
  const units = letterIslandUnits()
  const seen: KidsWord[] = []
  return units.map((unit, index) => {
    const levelUnits = units.filter(u => u.levelOrder === unit.levelOrder)
    const levelLetters = [...new Set(levelUnits.filter(u => u.kind === 'teach').flatMap(focusLetters))]
    const letters = unit.kind === 'review' ? levelLetters : focusLetters(unit)
    const core = unit.kind === 'review' ? reviewCore(levelUnits) : unit.newWords.map(letterIslandWord)
    const practice = (unit.practiceWords ?? []).filter(w => !core.some(c => c.word === w)).map(resolveWord)
    const base = uniqueByWord([...core, ...practice]).slice(0, Math.max(POOL_CAP, core.length))
    const vowel = /짧은 ([aeiou])/.exec(unit.focus)?.[1]
    const islandOne = Object.values(PLAY_WORDS).filter(ready)
    const extras = uniqueByWord([...seen, ...islandOne]).filter(ready)
    const kinds = new Set(unit.activities.flat())
    const pool = extendPool(withCvcSupport(base, extras, unit.dayTemplate === 'I2_CVC' ? vowel : undefined), kinds, extras, vowel)
    seen.push(...unit.newWords.map(letterIslandWord))
    return { unit, index, levelUnits, levelLetters, letters, core: core.length ? core : pool, pool, cvc: vowel ? pool.filter(w => isCvc(w.word, vowel)) : [] }
  })
}

/* ── 활동 ─────────────────────────────────────────────────────────────────── */
const rotate = <T,>(items: readonly T[], by: number) => { const n = items.length, k = ((by % n) + n) % n; return [...items.slice(k), ...items.slice(0, k)] }
/** 목표 + 다른 낱말 2개, 정답 자리는 칸마다 돈다. */
function choicesFor(target: KidsWord, pool: readonly KidsWord[], turn: number, count = 3): KidsWord[] {
  const others = rotate(pool.filter(w => w.word !== target.word), turn * 2 + seed(target.word))
  const picked = [target, ...others.slice(0, count - 1)]
  return rotate(picked, turn % picked.length)
}
/** 정답 대문자 + 같은 레벨 다른 초점 글자 + 헷갈리는 짝(모자라면 알파벳 차례). */
function letterChoices(answer: string, levelLetters: readonly string[], turn: number): string[] {
  const a = answer.toLowerCase()
  const candidates = [...rotate(levelLetters.filter(l => l !== a), turn), LOOK_ALIKE[a], ...rotate(ALPHABET, seed(a) + turn)]
  const distractors = [...new Set(candidates.filter(l => l && l !== a))].slice(0, 2)
  return rotate([a, ...distractors], turn)
}

function activityFor(kind: Kind, ctx: UnitContext, day: number, slot: number): KidsActivity {
  const { core, pool, letters, levelLetters } = ctx
  const turn = day * 5 + slot + ctx.index
  const pick = (offset = 0) => core[(day * 3 + slot + offset) % core.length]
  const a = pick(0), b = pick(1), c = pick(2)
  const guide = kind === 'odd-one-out' ? ODD_GUIDES.initial : guideFor(kind)
  const base = { id: `draft-${day}-${slot}`, instruction: guide.text, instructionAudio: guide.audio }
  // 짧은 모음 이어 읽기 유닛의 글자 틀·읽기 활동은 그 모음의 CVC 낱말을 먼저 쓴다.
  const reading = ['missing-letter', 'letter-tiles', 'read-pick', 'rhyme-match'].includes(kind) ? rotate(ctx.cvc, day * 4 + slot) : []
  const spin = day * 4 + slot
  const focusWord = (test: (w: string) => boolean) => [...reading, ...rotate(core, spin), ...rotate(pool, spin)].find(w => test(w.word))
  switch (kind) {
    case 'picture-card': case 'chant': return { ...base, kind, words: [a, b, c] }
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find': return { ...base, kind, target: a, choices: choicesFor(a, pool, turn) }
    case 'repeat': return { ...base, kind, target: b }
    case 'listen-order': { const choices = choicesFor(a, pool, turn); return { ...base, kind, sequence: [choices[(turn + 1) % 3], choices[turn % 3]], choices } }
    case 'picture-match': case 'word-bingo': { const choices = choicesFor(a, pool, turn, 4); return { ...base, kind, sequence: rotate(choices, turn + 1).slice(0, 3), choices } }
    case 'sound-compare': {
      // 같음/다름이 유닛마다 번갈아 나오게 유닛 순서로 정한다. 예전 (turn + index) 는 turn 에 index 가 이미 들어 있어
      // 짝수 배가 되고, 이 활동이 늘 같은 날·칸에 놓여 30개 모두 「다름」이었다(Codex 검수 2026-12-13).
      const same = (ctx.index + day) % 2 === 0
      const other = pool.find(w => w.word !== a.word && w.word[0] !== a.word[0]) ?? pool.find(w => w.word !== a.word)!
      return { ...base, kind, pair: same ? [a, a] : [a, other] }
    }
    case 'trace': case 'case-match': {
      const letter = letters[(day + slot + ctx.index) % letters.length]
      if (kind === 'trace') return { ...base, kind, letter: letter.toUpperCase(), letterAudio: letterAudio(letter) }
      const near = LOOK_ALIKE[letter]
      const third = rotate(ALPHABET.filter(l => l !== letter && l !== near), seed(letter) + turn)[0]
      const order = rotate([letter, near, third], turn)
      return { ...base, kind, letter: letter.toUpperCase(), letterAudio: letterAudio(letter), choices: order.map(l => ({ letter: l, audio: letterAudio(l) })), answer: letter }
    }
    case 'initial': {
      const target = focusWord(w => cleanInitial(w, letters)) ?? focusWord(w => !DIGRAPH_START.test(w)) ?? a
      const answer = target.word[0].toUpperCase()
      return { ...base, kind, target, choices: letterChoices(answer, levelLetters, turn).map(l => ({ letter: l.toUpperCase(), audio: letterAudio(l) })), answer }
    }
    case 'final': {
      const target = focusWord(w => CLEAN_END.test(w) && !/(sh|ch|th|gh|ng|ck)$/.test(w)) ?? a
      const answer = target.word.at(-1)!.toUpperCase()
      return { ...base, kind, target, choices: letterChoices(answer, levelLetters, turn).map(l => ({ letter: l.toUpperCase(), audio: letterAudio(l) })), answer }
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
    case 'read-pick': { const made = readPickActivity(reading[0] ?? a, pool, base.id, base.instructionAudio); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'read-match': { const made = readMatchActivity(rotate(pool.filter(w => /^[a-z]{2,8}$/.test(w.word)), turn), base.id, base.instructionAudio, ctx.index); if (!made) break; return { ...made, instruction: base.instruction } }
    case 'rhyme-match': {
      for (const target of [...reading, ...rotate(core, day + slot), ...pool]) { const made = fitsFrame(target.word) ? rhymeMatchActivity(target, pool, base.id, base.instructionAudio) : null; if (made) return { ...made, instruction: base.instruction } }
      break
    }
    case 'odd-one-out': {
      const made = oddOneOutActivity(pool, `${ctx.unit.id}-${day}-${slot}`, base.id, base.instructionAudio)
      if (!made) break
      const odd = ODD_GUIDES[made.rule]
      return { ...made, instruction: odd.text, instructionAudio: odd.audio }
    }
    case 'book': {
      // 쪽마다 두 낱말 — 새 낱말 수가 홀수면 연습 낱말 하나로 짝을 채워 새 낱말이 모두 책에 나온다.
      const filler = pool.find(w => !core.some(c => c.word === w.word))
      const words = core.length % 2 && filler ? [...core, filler] : core
      const pageCount = Math.min(5, Math.max(1, Math.floor(words.length / 2)))
      const ordered = rotate(words, (day * 2) % words.length)
      return { ...base, kind, ageBand: 'kids', pages: Array.from({ length: pageCount }, (_, p) => {
        const [x, y] = [ordered[p * 2], ordered[p * 2 + 1]]
        return { image: `${EXPANSION_MEDIA}/book-stage.webp`, imageAlt: `${x.ko}${josa(x.ko, '과', '와')} ${y.ko} 그림 낱말`, wordArt: true, audio: pairAudio(x.word, y.word), words: [x, y], hotspots: [{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }] }
      }) }
    }
    default: break
  }
  throw new Error(`${ctx.unit.id} ${day + 1}일 ${slot + 1}번째 ${kind} 활동에 맞는 낱말을 찾지 못했습니다.`)
}
const pairAudio = (x: string, y: string) => `${LETTER_ISLAND_MEDIA}/pair-${x}-${y}.wav`

const DAY_OBJECTIVES = ['글자와 그림 소리 만나기', '첫소리 듣고 글자 고르기', '대·소문자와 낱말 찾기', '순서대로 듣고 다시 쓰기', '함께 말하고 되짚기'] as const
const CVC_OBJECTIVES = ['첫 글자·끝 글자 듣기', '빈칸 글자 채우기', '글자 타일로 낱말 만들기', '끝소리 짝과 읽고 잇기', '읽고 고르며 되짚기'] as const
const REVIEW_OBJECTIVES = ['레벨 낱말 다시 듣기', '끝 글자와 그림 잇기', '빈칸 글자와 순서 듣기', '첫 글자 빙고', '함께 말하고 되짚기'] as const

/** 섬 2의 30 유닛 명세 — 활동 종류는 계획(unit.activities)을 그대로 따른다. */
export function letterIslandSpecs(): PlayUnitSpec[] {
  return unitContexts().map(ctx => {
    const { unit } = ctx
    const label = ctx.letters.map(l => (l === 'q' && /qu/.test(unit.focus) ? 'QU' : l.toUpperCase())).join('·')
    const objectives = unit.kind === 'review' ? REVIEW_OBJECTIVES : unit.dayTemplate === 'I2_CVC' ? CVC_OBJECTIVES : DAY_OBJECTIVES
    const dayPlans = unit.activities.map((kinds, day) => ({ objective: `${label} ${objectives[day % objectives.length]}`, activities: kinds.map((kind, slot) => activityFor(kind, ctx, day, slot)) }))
    const quizQuestions = Array.from({ length: 5 }, (_, q) => {
      const answer = ctx.core[(q * 3 + ctx.index) % ctx.core.length]
      const others = rotate(ctx.pool.filter(w => w.word !== answer.word), q * 2 + ctx.index).slice(0, 2)
      const choices = [...others]
      choices.splice((ctx.index + q) % 3, 0, answer)
      return { id: `${unit.id}-q-${q + 1}`, answer: answer.word, promptAudio: `${LETTER_ISLAND_MEDIA}/check-${unit.id}-${q + 1}.wav`, choices }
    })
    const order = new Map(ctx.pool.map((w, i) => [w.word, i]))
    const used = [...new Set([...dayPlans.flatMap(d => d.activities.flatMap(activityWords).map(w => w.word)), ...quizQuestions.flatMap(q => q.choices.map(w => w.word))])].sort((x, y) => (order.get(x) ?? 99) - (order.get(y) ?? 99) || x.localeCompare(y))
    if (used.length > SPEC_CAP) throw new Error(`${unit.id}: 쓰인 낱말 ${used.length}개가 유닛 상한 ${SPEC_CAP}을 넘습니다.`)
    const levelOrder = unit.levelOrder - FIRST_LEVEL + 1
    return { id: unit.id, title: unit.title, islandId: LETTER_ISLAND_ID, levelId: `letter-level-${levelOrder}`, levelOrder, vLevel: 0, sourceUnitId: 'sky-things', words: used, dayPlans, quizQuestions }
  })
}

/** 섬 2 꾸러미: 공장 조립(assemblePlayUnit)·이어 붙이기(appendFactoryUnit) 검사를 유닛마다 통과해야 만들어진다. */
export function buildLetterIsland(): FactoryManifest {
  const specs = letterIslandSpecs()
  const levelIds = [...new Set(specs.map(s => s.levelId))]
  let manifest: FactoryManifest = { schemaVersion: 1, id: 'letter-island-launch', revision: '1', islands: [{ id: LETTER_ISLAND_ID, title: '글자 섬', vLevel: 0, levels: levelIds.map((id, i) => ({ id, title: LEVEL_TITLES[i] ?? `글자 레벨 ${i + 1}`, order: i + 1, vLevel: 0, unitIds: [] })) }], units: [], courses: [], quizzes: [] }
  const source = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES }
  for (const spec of specs) manifest = appendFactoryUnit(manifest, assemblePlayUnit(spec, source))
  manifest.id = 'letter-island-launch'
  return manifest
}

export type LetterIslandAudioClip = { id: string; path: string; lang: 'en' | 'ko'; text: string; role: 'word' | 'quiz' | 'book' | 'guide' }
/** 꾸러미가 부르는 글자 섬 새 음성 전부(TTS 생성 목록). 이미 있는 섬 1·커리큘럼·글자 음성은 넣지 않는다. 퀴즈는 학습 음성과 다른 목소리로. */
export function letterIslandAudioManifest(manifest: FactoryManifest = buildLetterIsland()): LetterIslandAudioClip[] {
  const guides = [...Object.values(GUIDES), ...Object.values(ODD_GUIDES)].filter((g): g is Guide => !!g && g.audio.startsWith(`${LETTER_ISLAND_MEDIA}/`))
  const guideText = new Map(guides.map(g => [g.audio, g.text]))
  const prefix = `${LETTER_ISLAND_MEDIA}/`
  return factoryAssets(manifest).filter(path => path.startsWith(prefix) && path.endsWith('.wav')).map((path): LetterIslandAudioClip => {
    const name = path.slice(prefix.length, -'.wav'.length)
    const id = `letter-island-${name.replace(/\//g, '-')}`
    if (name.startsWith('words/')) return { id, path, lang: 'en', text: name.slice('words/'.length), role: 'word' }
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
    const text = guideText.get(path)
    if (!text) throw new Error(`글자 섬 음성 ${path} 의 원고가 없습니다.`)
    return { id, path, lang: 'ko', text, role: 'guide' }
  }).sort((x, y) => x.path.localeCompare(y.path))
}
