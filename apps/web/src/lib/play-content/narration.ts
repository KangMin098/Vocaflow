// apps/web/src/lib/play-content/narration.ts
//
// 책 낭독 계약(PLAY_TTS_DESIGN 2판 B · 계약 판 2). 순수 — 네트워크·DB·파일 없음.
// - 문장 낭독은 두 벌: story(이야기 낭독) · clear(또렷한 낭독). 각각 소리 주소·sha256·길이·모델·목소리·말투.
// - 낭독 연출표(direction): 책의 맛 · 한 줄 연출 · 낭독자 · 빠르기 · 문장별 연출 · 인물(셋까지)과 화자 · 되풀이 구절 · 이렇게 읽기.
// - draftDirection: 쪽 글만으로 연출표 초안(큐레이터 확정 전 B 등급). narrationPlan: 생성 계획(클립·글자·초·금액) — 소리를 만들지 않는다.
// 출발값은 여기와 scripts/kids/voice/cast.json 두 곳에만 둔다.


export const NARRATION_SCHEMA = 'vocaflow/play-narration@2' as const
export const NARRATION_MODEL = 'gemini-3.8-flash-tts' as const
/** 오디오 출력 $9 / 1M 토큰 · 초당 25토큰(2026-12-15 공식 가격표·실측 usage). */
export const NARRATION_PRICE = { dollarsPerMillionAudioTokens: 9, audioTokensPerSecond: 25 } as const
/** 길이 검사 출발값(낱말당 초) · 문장 사이 쉼(초) · 느리게 재생 배속. */
export const SECONDS_PER_WORD = { min: 0.25, max: 0.9 } as const
export const SENTENCE_GAP_SECONDS = 0.35
export const SLOW_RATE = 0.8
/** 계획용 낱말당 예상 초(12-15 실측: 이야기 ≈0.45, 또렷한 0.50~0.77) + 클립 앞뒤 여백. */
export const PLAN_SECONDS = { story: 0.45, clear: 0.6, padding: 0.6 } as const

export type NarrationSet = 'story' | 'clear'
export const NARRATION_SETS: readonly NarrationSet[] = ['story', 'clear']

export const BOOK_FLAVORS = ['bedtime', 'counting', 'call_response', 'funny', 'adventure', 'everyday', 'feelings', 'nature'] as const
export type BookFlavor = (typeof BOOK_FLAVORS)[number]
export const BOOK_FLAVOR_KO: Record<BookFlavor, string> = { bedtime: '잠자리', counting: '세기', call_response: '묻고 답하기', funny: '익살', adventure: '모험', everyday: '하루', feelings: '마음', nature: '자연' }
export const FLAVOR_LINE: Record<BookFlavor, string> = {
  bedtime: 'Calm bedtime picture book read to a 7-year-old: soft, cozy and gently curious, unhurried, every word clear.',
  counting: 'Playful counting picture book for a 7-year-old: bright and steady, enjoying each number, every word clear.',
  call_response: 'Call-and-response picture book for a 7-year-old: curious asking, happy answering, every word clear.',
  funny: 'Silly, giggly picture book for a 7-year-old: light comic timing without shouting, every word clear.',
  adventure: 'Adventure picture book for a 7-year-old: lively and a little suspenseful, every word clear.',
  everyday: 'Warm everyday picture book for a 7-year-old: friendly and natural, every word clear.',
  feelings: 'Gentle picture book about feelings for a 7-year-old: kind and understanding, every word clear.',
  nature: 'Picture book about nature for a 7-year-old: interested and gently amazed, every word clear.',
}

/** 낭독자 무리 넷 → 목소리. warm 은 앱의 원어 모델(Sulafat)과 같다. */
export const NARRATORS = { warm: 'Sulafat', bright: 'Leda', calm: 'Achernar', lively: 'Puck' } as const
export type NarratorGroup = keyof typeof NARRATORS
/** 인물 목소리(셋까지, 차례대로). 12-15 확인 4에서 낭독자→인물 잇기 PASS. */
export const CHARACTER_VOICES = ['Puck', 'Leda', 'Zephyr'] as const
export const MAX_CHARACTERS = 3

export const CLEAR_STYLE = 'Clear model reading for a child to repeat and write down. General American English, a little slower than normal, even and steady, no acting, every word fully pronounced.'
/** 2026-12-16 §17 결정: wh-질문 상승 요구 없음, 예/아니오만 상승(cast.json content_styles 와 같은 문구). */
export const SENTENCE_STYLE = {
  wh: 'Asking a curious question to a child; sound like you are really asking, but the voice does not need to rise at the end.',
  yesno: "Asking a real yes-or-no question to a child; let the voice rise at the end.",
  answer: 'Answering happily in its own voice.',
  exclaim: 'A happy little exclamation, bright but gentle.',
} as const
/** 섬 1~2 책에는 강한 연출(속삭임·큰 소리)을 넣지 않는다(관문). */
export const STRONG_STYLE = /\b(whisper|shout|loud|scream|yell)/i

export type SentenceKind = 'statement' | 'wh' | 'yesno' | 'exclaim'
export type Pace = 'slow' | 'normal'

export interface NarrationClip {
  url: string
  sha256: string
  seconds: number
  model: string
  voice: string
  style: string
  made_at: string
}

export interface DirectionSentence {
  /** p01s1 — 쪽(1부터)·쪽 안 문장(1부터) */
  id: string
  page: number
  text: string
  /** 합성에 넣는 글(이렇게 읽기 적용). 화면에는 text. */
  say_text: string
  kind: SentenceKind
  /** 'narrator' 또는 characters[].id */
  speaker: string
  /** 문장별 연출(있으면 책 한 줄 연출 뒤에 붙는다) */
  style?: string
  /** 되풀이 구절이면 처음 나온 문장 id — 그 클립을 다시 쓴다 */
  refrain_of?: string
}

export interface DirectionCharacter { id: string; name: string; voice: string }
export interface SayAs { word: string; say: string }

export interface NarrationDirection {
  schema: typeof NARRATION_SCHEMA
  book_id: string
  title: string
  flavor: BookFlavor
  line: string
  narrator: NarratorGroup
  pace: Pace
  characters: DirectionCharacter[]
  sentences: DirectionSentence[]
  refrains: string[]
  say_as: SayAs[]
  /** B = 맛·낭독자만 확정 필요 · A = 문장별 연출·인물까지 */
  grade: 'A' | 'B'
  /** 큐레이터 확정 전에는 draft */
  status: 'draft' | 'confirmed'
  drafted_by: 'auto'
}

/** 꾸러미 판 2 문장 낭독: 연출표 문장 + 두 벌 소리(없으면 그 벌이 없는 것). */
export interface NarrationSentenceAudio {
  id: string
  page: number
  text: string
  speaker: string
  story?: NarrationClip
  clear?: NarrationClip
  /** 문장 시작 시각(쪽 이어 붙임 안에서, 초) — 쪽 잇기를 했을 때만 */
  start?: number
}

export interface BookNarrationV2 {
  schema: typeof NARRATION_SCHEMA
  direction: NarrationDirection
  sentences: NarrationSentenceAudio[]
}

// ---------- 초안 ----------

export function splitSentences(page: string): string[] {
  return (page.replace(/\s+/g, ' ').match(/[^.?!]+[.?!]*["'”’]?/g) ?? []).map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s))
}

const WH = /^(what|where|when|why|who|whom|whose|which|how)\b/i
export function sentenceKind(text: string): SentenceKind {
  const t = text.trim().replace(/["'”’]+$/, '')
  if (t.endsWith('?')) return WH.test(t.replace(/^["'“‘(]+/, '')) ? 'wh' : 'yesno'
  if (t.endsWith('!')) return 'exclaim'
  return 'statement'
}

export const sentenceWords = (text: string) => text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w))
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

/** 쪽 글에서 고른 맛 — 제목과 본문 낱말로만(그림 설명 없음). 큐레이터가 바꾼다. */
export function guessFlavor(title: string, text: string): BookFlavor {
  const all = `${title} ${text}`.toLowerCase()
  const has = (re: RegExp) => (all.match(re) ?? []).length
  if (has(/\b(sleep|night|bed|dream|goodnight|moon)\b/g) >= 2) return 'bedtime'
  if (has(/\b(one|two|three|four|five|six|seven|eight|nine|ten|count|many)\b/g) >= 4) return 'counting'
  const q = (text.match(/\?/g) ?? []).length
  if (q >= 3) return 'call_response'
  if (has(/\b(angry|sad|happy|cry|scared|afraid|hug|love)\b/g) >= 2) return 'feelings'
  if (has(/\b(tree|seed|rain|river|bird|flower|forest|mango)\b/g) >= 3) return 'nature'
  if (has(/\b(silly|funny|laugh|giggle)\b/g) >= 1) return 'funny'
  return 'everyday'
}

/**
 * 쪽 글 → 연출표 초안. 규칙(출발값):
 * - 따옴표 안 문장, 또는 낭독자 질문 바로 뒤 「I/We/My …」 대답 = 인물. 인물은 셋까지 차례대로(넘으면 낭독자).
 * - 같은 글(소문자·문장부호 무시)이 두 번 이상 = 되풀이 구절 → refrain_of 로 첫 클립을 다시 쓴다.
 * - 문장별 연출: 질문(wh/예아니오), 인물 대답, 느낌표만. 섬 1~2 는 강한 연출 없음.
 */
export function draftDirection(book: { id: string; title: string; pages: string[]; island?: number | null }): NarrationDirection {
  const flavor = guessFlavor(book.title, book.pages.join(' '))
  const sentences: DirectionSentence[] = []
  const characters: DirectionCharacter[] = []
  const seen = new Map<string, string>()
  let answers = 0
  book.pages.forEach((pageText, p) => {
    const ss = splitSentences(pageText)
    let prevNarratorQuestion = false
    ss.forEach((text, s) => {
      const id = `p${String(p + 1).padStart(2, '0')}s${s + 1}`
      const kind = sentenceKind(text)
      const quoted = /^["“]/.test(text)
      const answer = prevNarratorQuestion && /^(i|we|my|our)\b/i.test(text)
      let speaker = 'narrator'
      if ((quoted || answer) && characters.length < MAX_CHARACTERS) {
        const c: DirectionCharacter = { id: `c${characters.length + 1}`, name: `인물 ${characters.length + 1}`, voice: CHARACTER_VOICES[characters.length] }
        characters.push(c)
        speaker = c.id
      } else if (quoted || answer) {
        speaker = characters[answers % MAX_CHARACTERS].id
      }
      if (quoted || answer) answers++
      const style = speaker !== 'narrator' ? SENTENCE_STYLE.answer : kind === 'wh' || kind === 'yesno' ? SENTENCE_STYLE[kind] : kind === 'exclaim' ? SENTENCE_STYLE.exclaim : undefined
      const key = `${speaker}|${norm(text)}`
      const refrain_of = seen.get(key)
      if (!refrain_of) seen.set(key, id)
      sentences.push({ id, page: p + 1, text, say_text: text, kind, speaker, ...(style ? { style } : {}), ...(refrain_of ? { refrain_of } : {}) })
      prevNarratorQuestion = speaker === 'narrator' && (kind === 'wh' || kind === 'yesno')
    })
  })
  // 인물 대답이 하나뿐이면 인물을 쓰지 않는다(한 번 바꾸는 목소리는 튄다)
  if (characters.length === 1 && sentences.filter((x) => x.speaker === 'c1').length < 2) {
    characters.length = 0
    for (const x of sentences) if (x.speaker !== 'narrator') { x.speaker = 'narrator'; delete x.style }
  }
  const refrains = [...new Set(sentences.filter((x) => x.refrain_of).map((x) => x.refrain_of!))]
  return {
    schema: NARRATION_SCHEMA, book_id: book.id, title: book.title, flavor, line: FLAVOR_LINE[flavor],
    narrator: flavor === 'bedtime' || flavor === 'feelings' ? 'warm' : flavor === 'funny' || flavor === 'adventure' ? 'lively' : 'warm',
    pace: (book.island ?? 3) <= 2 ? 'slow' : 'normal',
    characters, sentences, refrains, say_as: [], grade: 'B', status: 'draft', drafted_by: 'auto',
  }
}

// ---------- 합성 입력 ----------

/** 한 문장·한 벌의 합성 요청 재료(text 는 say_text 만 — 본문 밖 글이 text 로 들어가지 않는다). */
export function synthesisInput(d: NarrationDirection, s: DirectionSentence, set: NarrationSet): { clipId: string; text: string; voice: string; style: string } {
  const src = s.refrain_of ?? s.id
  if (set === 'clear') return { clipId: narrationClipId(d.book_id, src, 'clear'), text: s.say_text, voice: NARRATORS.warm, style: CLEAR_STYLE }
  const ch = d.characters.find((c) => c.id === s.speaker)
  return { clipId: narrationClipId(d.book_id, src, 'story'), text: s.say_text, voice: ch?.voice ?? NARRATORS[d.narrator], style: [d.line, s.style].filter(Boolean).join(' ') }
}

/** 클립 id: `narr/<bookId>/<문장 id>-<벌>`(되풀이는 첫 문장 id). 파일: /kids/media/narr/<bookId>/<문장 id>-<벌>.<ext> */
export const narrationClipId = (bookId: string, sentenceId: string, set: NarrationSet) => `narr/${bookId}/${sentenceId}-${set}`

// ---------- 계획 ----------

export interface NarrationPlan {
  model: typeof NARRATION_MODEL
  books: number
  sentences: number
  clips: { story: number; clear: number; total: number }
  chars: number
  seconds: number
  minutes: number
  audioTokens: number
  dollars: number
}

/** 생성 계획 — 되풀이 구절은 한 번만 센다. 소리를 만들지 않는다. */
export function narrationPlan(directions: NarrationDirection[]): NarrationPlan {
  let sentences = 0, story = 0, clear = 0, chars = 0, seconds = 0
  for (const d of directions) {
    for (const s of d.sentences) {
      sentences++
      if (s.refrain_of) continue
      const w = sentenceWords(s.say_text).length
      story++; clear++
      chars += 2 * s.say_text.length
      seconds += 2 * PLAN_SECONDS.padding + w * (PLAN_SECONDS.story + PLAN_SECONDS.clear)
    }
  }
  const audioTokens = Math.round(seconds * NARRATION_PRICE.audioTokensPerSecond)
  return {
    model: NARRATION_MODEL, books: directions.length, sentences, clips: { story, clear, total: story + clear }, chars,
    seconds: Math.round(seconds), minutes: Math.round((seconds / 60) * 10) / 10, audioTokens,
    dollars: Math.round((audioTokens * NARRATION_PRICE.dollarsPerMillionAudioTokens) / 1e6 * 10000) / 10000,
  }
}

// ---------- 관문 · 읽기 ----------

/** 낭독 관문(B 추가분). 빈 배열이면 통과. transcriptOk = story 벌 받아 적기 통과 여부(문장 id → bool). */
export function narrationGate(n: BookNarrationV2, opts: { island?: number | null; storyTranscriptOk?: Record<string, boolean> } = {}): string[] {
  const out: string[] = []
  const d = n.direction
  if (d.status !== 'confirmed') out.push('direction.unconfirmed')
  if (d.grade === 'A' && d.sentences.some((s) => !s.speaker)) out.push('direction.speaker_missing')
  if (d.characters.length > MAX_CHARACTERS) out.push('direction.too_many_characters')
  if ((opts.island ?? 3) <= 2 && [d.line, ...d.sentences.map((s) => s.style ?? '')].some((t) => STRONG_STYLE.test(t))) out.push('direction.strong_style_island12')
  for (const s of n.sentences) {
    if (!s.clear) out.push(`clear.missing:${s.id}`)
    if (!s.story) out.push(`story.missing:${s.id}`)
    else if (opts.storyTranscriptOk && opts.storyTranscriptOk[s.id] !== true) out.push(`story.transcript:${s.id}`)
  }
  return out
}

const isClip = (c: unknown): c is NarrationClip => {
  const x = c as NarrationClip
  return !!x && typeof x.url === 'string' && /^[0-9a-f]{64}$/.test(x.sha256 ?? '') && typeof x.seconds === 'number' && x.seconds > 0
}

/** 꾸러미 elements.narration_v2 를 너그럽게 읽는다. 없거나 깨졌으면 null(앱은 판 1 그대로). 해시가 없는 클립은 버린다. */
export function readNarrationV2(elements: unknown): BookNarrationV2 | null {
  const n = (elements as { narration_v2?: unknown } | null)?.narration_v2 as Partial<BookNarrationV2> | undefined
  if (!n || n.schema !== NARRATION_SCHEMA || !n.direction || !Array.isArray(n.sentences)) return null
  const sentences = n.sentences.flatMap((s) => {
    if (!s || typeof s.id !== 'string' || typeof s.text !== 'string' || !(Number(s.page) >= 1)) return []
    return [{ id: s.id, page: Number(s.page), text: s.text, speaker: typeof s.speaker === 'string' ? s.speaker : 'narrator', ...(isClip(s.story) ? { story: s.story } : {}), ...(isClip(s.clear) ? { clear: s.clear } : {}), ...(typeof s.start === 'number' ? { start: s.start } : {}) }]
  })
  return { schema: NARRATION_SCHEMA, direction: n.direction as NarrationDirection, sentences }
}

/** 어느 벌을 틀까: 처음 듣기 = story(없으면 clear), 눌러 다시 듣기·따라 읽기·받아쓰기 = clear. */
export function pickClip(s: NarrationSentenceAudio, use: 'first_listen' | 'replay' | 'repeat' | 'dictation'): NarrationClip | null {
  if (use === 'first_listen') return s.story ?? s.clear ?? null
  return s.clear ?? null
}

/**
 * 듣기(처음 듣기·읽어 주기·듣기만)에 쓸 벌 — 계약 판 9 §25 「이야기 벌이 없으면 듣기도 또렷한 벌」.
 * 벌의 완성은 narration_v2 의 문장 클립에서 다시 센다(narrationStateOf — 연출표 문장 전부, 되풀이 문장은 원 문장 클립).
 * - 'story': 이야기 벌이 모든 문장에 있다(narration_sets 칸이 있으면 'story' 를 품을 때만 — 칸 없음은 「모름」이라 다시 센 값을 따른다).
 * - 'clear': 이야기 벌은 모자라고 또렷한 벌이 모든 문장에 있다 → 이야기 클립을 쓰지 않는다(한 책 안에서 두 목소리를 섞지 않는다).
 * - null: 어느 벌도 모든 문장에 있지 않거나 narration_v2 가 없다 → 앞 판 그대로(문장마다 story ?? clear).
 */
export function listenVoiceSet(elements: unknown): 'story' | 'clear' | null {
  const state = narrationStateOf(elements)
  if (!state || state.sentences <= 0) return null
  const declared = (elements as { narration_sets?: unknown } | null)?.narration_sets
  if (state.storyDone === state.sentences && (!Array.isArray(declared) || declared.includes('story'))) return 'story'
  return state.clearDone === state.sentences ? 'clear' : null
}

/** 벌 완성 셈의 결과(play-factory/band-stock 이 다시 내보낸다) */
export interface NarrationState { sentences: number; clearDone: number; storyDone: number }

/** 꾸러미 narration_v2 → 문장 수·두 벌 통과 수. 연출표 문장(direction.sentences)이 있으면 그것이 「모든 문장」이다. */
export function narrationStateOf(elements: unknown): NarrationState | null {
  const n = (elements as { narration_v2?: { direction?: { sentences?: { id?: string; refrain_of?: string }[] }; sentences?: { id?: string; clear?: unknown; story?: unknown }[] } } | null)?.narration_v2
  if (!n || !Array.isArray(n.sentences)) return null
  const ok = (c: unknown) => { const x = c as { url?: unknown; sha256?: unknown; seconds?: unknown } | null; return !!x && typeof x.url === 'string' && /^[0-9a-f]{64}$/.test(String(x.sha256 ?? '')) && typeof x.seconds === 'number' && x.seconds > 0 }
  const byId = new Map(n.sentences.filter((s) => typeof s?.id === 'string').map((s) => [s.id as string, s]))
  const ids = Array.isArray(n.direction?.sentences) && n.direction!.sentences!.length ? n.direction!.sentences!.map((s) => String(s?.id ?? '')) : [...byId.keys()]
  if (!ids.length) return null
  // 되풀이 문장(refrain_of)은 원 문장 클립을 다시 쓴다 — 자기 클립이 없으면 원 문장 클립으로 센다.
  const refrain = new Map((n.direction?.sentences ?? []).filter((d) => typeof d?.refrain_of === 'string').map((d) => [String(d.id), String(d.refrain_of)]))
  const has = (id: string, set: 'clear' | 'story') => { const s = byId.get(id); if (s && ok(s[set])) return true; const src = refrain.get(id); return !!src && !!byId.get(src) && ok(byId.get(src)![set]) }
  let clearDone = 0, storyDone = 0
  for (const id of ids) { if (has(id, 'clear')) clearDone++; if (has(id, 'story')) storyDone++ }
  return { sentences: ids.length, clearDone, storyDone }
}
