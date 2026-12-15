// apps/web/src/lib/play-factory/book-ladder.ts
//
// 책 사다리(PLAY_STORYWEAVER_STEM_DESIGN §3.4) — 순수 함수.
// 한 레벨의 책 묶음을 「앞 책들이 가르친 낱말 위에 새 낱말이 조금씩 얹히는 순서」로 세운다.
// 탐욕 순서: 매번 지금까지 아는 낱말(시작 낱말 + 앞 책 낱말)에 대해 새 낱말이 가장 적은 책을 고른다.
// 새 낱말이 maxNewWords(출발값 8)를 넘는 책은 「앞에 다리 책이 필요」로 표시하고,
// 묶음 안에서 한 권에만 나오는 낱말(복습 대상 아님)을 따로 돌려준다.

export const BOOK_LADDER_DEFAULTS = {
  /** 한 책의 미리 만나기 상한(출발값) */
  maxNewWords: 8,
  /** 복습에 올리는 최소 등장 책 수(출발값) */
  reviewMinBooks: 3,
} as const

export interface LadderBookInput {
  id: string
  title?: string
  /** 본문 낱말(중복 허용, 대소문자 무관) */
  tokens: readonly string[]
}

export interface LadderStep {
  id: string
  title?: string
  order: number
  /** 이 책을 읽기 전에 모르는 낱말(가나다순) */
  newWords: string[]
  /** 이 책까지 읽은 뒤 아는 낱말 수(시작 낱말 포함) */
  cumulativeKnown: number
  /** 이 책까지 읽으며 새로 얹힌 낱말 누계(시작 낱말 제외) */
  cumulativeNew: number
  /** 새 낱말이 maxNewWords 를 넘어 앞에 다리 책이 필요한가 */
  needsBridge: boolean
}

export interface BookLadderResult {
  steps: LadderStep[]
  /** 낱말 → 묶음 안에서 나오는 책 수(시작 낱말 제외) */
  wordBookCounts: Map<string, number>
  /** 묶음 안에서 한 권에만 나오는 새 낱말(가나다순) */
  singleBookWords: string[]
  /** reviewMinBooks 권 이상에 나오는 새 낱말 수 */
  reviewEligibleCount: number
}

export interface BookLadderOptions {
  /** 이미 아는 낱말(배운 뼈대·이야기 낱말 등) */
  known?: Iterable<string>
  /** 수에 넣지 않을 낱말(사람·장소 이름 등) */
  ignore?: Iterable<string>
  maxNewWords?: number
  reviewMinBooks?: number
}

const WORD_RE = /[a-z]+(?:'[a-z]+)*/g

/** 본문을 낱말로 나눈다(소문자, 소유격 's 제거). */
export function tokenizeText(text: string): string[] {
  const out: string[] = []
  const normalized = text.toLowerCase().replace(/[‘’]/g, "'")
  for (const m of normalized.matchAll(WORD_RE)) {
    const w = m[0].replace(/'s$/, '')
    if (w) out.push(w)
  }
  return out
}

/** 불규칙 굴절 → 원형(그림책에 자주 나오는 것만). 뜻이 갈리는 꼴(left·saw 명사 등)은 동사 쪽으로 본다. */
export const IRREGULAR_LEMMAS: Readonly<Record<string, string>> = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', being: 'be',
  has: 'have', had: 'have', having: 'have', does: 'do', did: 'do', done: 'do',
  ran: 'run', went: 'go', gone: 'go', goes: 'go', saw: 'see', seen: 'see', came: 'come', ate: 'eat', eaten: 'eat',
  took: 'take', taken: 'take', made: 'make', said: 'say', says: 'say', got: 'get', gave: 'give', given: 'give',
  found: 'find', told: 'tell', thought: 'think', brought: 'bring', bought: 'buy', caught: 'catch',
  fell: 'fall', fallen: 'fall', felt: 'feel', flew: 'fly', flown: 'fly', grew: 'grow', grown: 'grow',
  knew: 'know', known: 'know', sat: 'sit', slept: 'sleep', stood: 'stand', swam: 'swim', sang: 'sing', sung: 'sing',
  began: 'begin', begun: 'begin', drank: 'drink', drove: 'drive', wrote: 'write', written: 'write', rode: 'ride',
  woke: 'wake', wore: 'wear', threw: 'throw', thrown: 'throw', kept: 'keep', heard: 'hear', held: 'hold', met: 'meet',
  hid: 'hide', hidden: 'hide', built: 'build', sent: 'send', spent: 'spend', lost: 'lose', taught: 'teach', won: 'win',
  shook: 'shake', broke: 'break', broken: 'break', chose: 'choose', forgot: 'forget', became: 'become',
  blew: 'blow', drew: 'draw', dug: 'dig', fed: 'feed', fought: 'fight', paid: 'pay', rang: 'ring', ridden: 'ride',
  understood: 'understand', stole: 'steal', swept: 'sweep', wept: 'weep', bit: 'bite', left: 'leave', spoke: 'speak',
  children: 'child', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose',
  leaves: 'leaf', wolves: 'wolf', knives: 'knife', wives: 'wife', halves: 'half', shelves: 'shelf', loaves: 'loaf', lives: 'life',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad',
}

/** 불규칙 표의 원형도 원형 후보로 인정한다(본문에 runs·ran 만 있어도 run 으로 묶는다). */
const IRREGULAR_BASES = new Set(Object.values(IRREGULAR_LEMMAS))

/** 규칙으로 걷으면 다른 낱말이 되는 꼴 — 그대로 둔다. */
const NO_LEMMA = new Set(['morning', 'evening', 'nothing', 'something', 'anything', 'everything', 'ceiling', 'during', 'news', 'wedding', 'pudding', 'ring', 'thing', 'king', 'wing', 'swing', 'string', 'spring', 'sing', 'bring', 'cling', 'sting', 'seed', 'need', 'speed', 'weed', 'feed', 'bed', 'red', 'shed', 'sled', 'hundred', 'glasses', 'trousers', 'scissors', 'pants', 'clothes', 'always', 'perhaps'])

/**
 * 낱말 → 원형. 불규칙 표 먼저, 그다음 -ies/-es/-s · -ied/-ed · -ing · -er/-est 를 걷은 후보 중
 * `isWord` 가 인정하는 첫 꼴(걷은 꼴 3글자 이상). 없으면 그대로. isWord 는 사전·본문 낱말 집합 등.
 */
export function lemmatize(word: string, isWord: (w: string) => boolean): string {
  const w = word.toLowerCase()
  if (IRREGULAR_LEMMAS[w]) return IRREGULAR_LEMMAS[w]
  const c: string[] = []
  const undouble = (s: string) => (/([b-df-hj-np-tv-z])\1$/.test(s) && !/(ll|ss|ff|zz)$/.test(s) ? s.slice(0, -1) : null)
  if (w.endsWith('ies')) c.push(w.slice(0, -3) + 'y')
  if (/(s|x|z|ch|sh|o)es$/.test(w)) c.push(w.slice(0, -2))
  if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) c.push(w.slice(0, -1))
  if (w.endsWith('ied')) c.push(w.slice(0, -3) + 'y')
  if (w.endsWith('ed')) { const s = w.slice(0, -2); c.push(s, s + 'e'); const u = undouble(s); if (u) c.unshift(u) }
  if (w.endsWith('ing')) { const s = w.slice(0, -3); c.push(s, s + 'e'); const u = undouble(s); if (u) c.unshift(u) }
  // -er/-est 는 걷지 않는다(mother→moth · flower→flow · forest→for 처럼 다른 낱말이 된다).
  if (NO_LEMMA.has(w)) return w
  for (const s of c) if (s.length >= 3 && s !== w && (isWord(s) || IRREGULAR_BASES.has(s))) return s
  return w
}

function norm(w: string): string {
  return w.trim().toLowerCase()
}

export function buildBookLadder(
  books: readonly LadderBookInput[],
  options: BookLadderOptions = {},
): BookLadderResult {
  const maxNew = options.maxNewWords ?? BOOK_LADDER_DEFAULTS.maxNewWords
  const reviewMin = options.reviewMinBooks ?? BOOK_LADDER_DEFAULTS.reviewMinBooks
  const ignore = new Set([...(options.ignore ?? [])].map(norm))
  const start = new Set([...(options.known ?? [])].map(norm))
  const known = new Set(start)

  const sets = books.map((b) => {
    const s = new Set<string>()
    for (const t of b.tokens) {
      const w = norm(t)
      if (w && !ignore.has(w)) s.add(w)
    }
    return s
  })

  const wordBookCounts = new Map<string, number>()
  for (const s of sets) {
    for (const w of s) {
      if (start.has(w)) continue
      wordBookCounts.set(w, (wordBookCounts.get(w) ?? 0) + 1)
    }
  }

  const remaining = new Set(books.map((_, i) => i))
  const steps: LadderStep[] = []
  let cumulativeNew = 0
  while (remaining.size > 0) {
    let best = -1
    let bestCount = Infinity
    for (const i of remaining) {
      let c = 0
      for (const w of sets[i]) if (!known.has(w)) c++
      if (c < bestCount || (c === bestCount && books[i].id < books[best].id)) {
        best = i
        bestCount = c
      }
    }
    remaining.delete(best)
    const newWords = [...sets[best]].filter((w) => !known.has(w)).sort()
    for (const w of newWords) known.add(w)
    cumulativeNew += newWords.length
    steps.push({
      id: books[best].id,
      title: books[best].title,
      order: steps.length + 1,
      newWords,
      cumulativeKnown: known.size,
      cumulativeNew,
      needsBridge: newWords.length > maxNew,
    })
  }

  const singleBookWords = [...wordBookCounts]
    .filter(([, n]) => n === 1)
    .map(([w]) => w)
    .sort()
  let reviewEligibleCount = 0
  for (const n of wordBookCounts.values()) if (n >= reviewMin) reviewEligibleCount++

  return { steps, wordBookCounts, singleBookWords, reviewEligibleCount }
}
