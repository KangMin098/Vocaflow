// apps/web/src/lib/play-content/decode-check.ts
// 보완 10.4 — 파닉스에서 책으로 넘어가는 확인(섬 3 끝 「New words!」 · PLAY_METHOD_ALIGNMENT_DESIGN §10.4).
// 섬 1~3 에서 가르치지 않은 짧은 낱말 열 개를 글자로만 보이고 그림 셋에서 고르게 한다. 여덟 이상이면 통과.
// 통과하면 오늘의 책 고르기가 「Read by myself」(solo) 책을 먼저 권한다. 못 넘어도 아무것도 막지 않고 유닛 넷마다 다시 권한다.
// 순수·결정적: 시계·난수를 읽지 않는다(아이 id + 몇 번째 확인으로 씨앗을 만든다). 발음 점수·녹음·걸린 시간은 다루지 않는다.

export const DECODE_CHECK_ID = 'decode-check-island3'
/** 한 번에 보이는 낱말 수 · 통과 하한 · 못 넘었을 때 다시 권할 유닛 간격 · 보호자 「읽었어요」 낱말 수. */
export const DECODE_CHECK_LENGTH = 10
export const DECODE_PASS_MIN = 8
export const DECODE_REOFFER_UNITS = 4
export const GUARDIAN_READ_WORDS = 5
const CHOICES = 3

/* ── 읽을 수 있는가(섬 1~2 글자 소리 + 섬 3 철자 무리) ──────────────────────────── */
// 섬 1~2: 홑글자 소리(자음 · 짧은 모음). 섬 3(phonics-island.ts PATTERNS): sh ch th ck · ng nk · l·r·s 이어 소리 · 끝 이어 소리(nd nt mp st lk ft) ·
// 마법의 e(a_e i_e o_e u_e e_e) · 모음 짝(ai ay ee ea oa ow oo ew ou) · r 모음(ar or er ir ur) · oi oy aw au al · 끝 y.
const SINGLE_ONSET = ['b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'y', 'z']
const DIGRAPH_ONSET = ['sh', 'ch', 'th']
const BLEND_ONSET = ['bl', 'cl', 'fl', 'gl', 'pl', 'sl', 'br', 'cr', 'dr', 'fr', 'gr', 'pr', 'tr', 'sk', 'sc', 'sm', 'sn', 'sp', 'st', 'sw']
const SHORT_VOWEL = ['a', 'e', 'i', 'o', 'u']
const VOWEL_TEAM = ['ai', 'ay', 'ee', 'ea', 'oa', 'ow', 'oo', 'ew', 'ou', 'oi', 'oy', 'aw', 'au', 'al', 'ar', 'or', 'er', 'ir', 'ur']
/** 끝 홑자음 — 섬 2 끝소리(final)에서 다루는 글자만(c·h·j·q·v·w·y 로 끝나는 낱말은 홑소리로 읽히지 않는다). */
const SINGLE_CODA = ['b', 'd', 'f', 'g', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'x', 'z']
const CLUSTER_CODA = ['ck', 'ng', 'nk', 'sh', 'ch', 'th', 'll', 'ss', 'ff', 'zz', 'nd', 'nt', 'mp', 'st', 'lk', 'ft']
const MAGIC_E_CONSONANT = ['b', 'd', 'f', 'g', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'z']
const alt = (items: readonly string[]) => [...items].sort((a, b) => b.length - a.length).join('|')
const ONSET = `(?:${alt([...BLEND_ONSET, ...DIGRAPH_ONSET, ...SINGLE_ONSET])})`
const CODA = `(?:${alt([...CLUSTER_CODA, ...SINGLE_CODA])})`
/** 짧은 모음은 닫힌 음절에서만(cat · chest — the·he 처럼 열린 짧은 모음은 아니다) · 모음 짝·r 모음은 끝자음이 없어도 된다(see · car). */
const CLOSED = new RegExp(`^${ONSET}?(?:(?:${alt(SHORT_VOWEL)})${CODA}|(?:${alt(VOWEL_TEAM)})${CODA}?)$`)
const MAGIC_E = new RegExp(`^${ONSET}?[aeiou](?:${alt(MAGIC_E_CONSONANT)})e$`)
const FINAL_Y = new RegExp(`^(?:${alt([...BLEND_ONSET, ...DIGRAPH_ONSET])})y$`)
/** 철자 모양은 규칙에 맞지만 소리가 규칙대로 나지 않는 낱말(마법의 e 가 아닌 o_e · i_e 등). */
const IRREGULAR: ReadonlySet<string> = new Set(['one', 'come', 'some', 'done', 'gone', 'none', 'give', 'have', 'live', 'love', 'move', 'glove', 'dove', 'were', 'there', 'where', 'shoe', 'lose', 'whose', 'eye', 'said', 'what', 'was', 'want', 'wash', 'wand', 'swan', 'warm', 'word', 'work', 'world', 'worm', 'bull', 'pull', 'full', 'put', 'push',
  // 섬 3 은 ow 를 긴 o(show · grow · low)로 가르친다 — ow 가 /aʊ/ 인 낱말은 규칙대로 읽으면 틀린다.
  'crown', 'brown', 'clown', 'down', 'town', 'gown', 'drown', 'frown', 'cow', 'how', 'now', 'wow', 'bow', 'owl', 'howl', 'growl'])
/** 짧은 낱말(3~5글자) 한 음절이 섬 3까지의 소리 규칙만으로 읽히는가. */
export function isDecodable(word: string): boolean {
  const w = word.trim().toLowerCase()
  if (!/^[a-z]{3,5}$/.test(w) || IRREGULAR.has(w)) return false
  return CLOSED.test(w) || MAGIC_E.test(w) || FINAL_Y.test(w)
}

/* ── 그림 있는 낱말(저장소에 이미 있는 낱장 그림) ─────────────────────────────── */
/**
 * 낱말 하나에 물건 하나가 서는 그림만(판정 통과 소품·장식 그림 · public/kids). 섬 1~3 낱말 그림(시트)은 모두 배운 낱말이라 후보가 되지 못한다.
 * 배운 낱말(snail·duck·map …)과 두 음절 낱말(rainbow)·규칙 밖 낱말(conch)도 일부러 남겨 두었다 — 거르기(buildDecodePool)가 빼는 것을 시험이 본다.
 * 두 그림이 한 낱말로 읽히지 않게 골랐다(실뭉치의 방울은 bell 이 빠져 겹치지 않고, 무지개 깔개는 rainbow 와 겹쳐 넣지 않았다).
 */
export const DECODE_PICTURES: Readonly<Record<string, string>> = {
  crab: '/kids/papercut/prop-crab.webp',
  stamp: '/kids/papercut/prop-stamp.webp',
  tag: '/kids/papercut/prop-tag.webp',
  gull: '/kids/papercut/prop-gull.webp',
  flag: '/kids/papercut/flag-a.webp',
  gate: '/kids/papercut/node-gate.webp',
  yarn: '/kids/care-yarn.webp',
  crown: '/kids/decor-crown.webp',
  chest: '/kids/decor-treasure.webp',
  scarf: '/kids/decor-green-scarf.webp',
  lamp: '/kids/decor-star-lamp.webp',
  rug: '/kids/home-sun-rug.webp',
  pot: '/kids/decor-flower-pot.webp',
  globe: '/kids/home-word-globe.webp',
  cape: '/kids/decor-star-cape.webp',
  // 거르기에서 빠지는 후보(배운 낱말 · 자주 쓰는 낱말 · 규칙 밖)
  snail: '/kids/papercut/prop-snail.webp',
  grass: '/kids/papercut/prop-grass.webp',
  boat: '/kids/papercut/map-boat.webp',
  mail: '/kids/icons/mail.webp',
  map: '/kids/icons/map.webp',
  duck: '/kids/care-duck.webp',
  ball: '/kids/care-ball.webp',
  bell: '/kids/decor-moon-bell.webp',
  desk: '/kids/home-study-desk.webp',
  kite: '/kids/decor-new-year-kite.webp',
  conch: '/kids/papercut/prop-conch.webp',
  rainbow: '/kids/papercut/prop-rainbow.webp',
}

/** 꾸러미(공장 manifest)에서 섬 코스가 쓰는 낱말 전부 — 유닛 낱말 · 활동 낱말 · 확인 문항 보기. */
export type TaughtSource<A> = {
  units: readonly { wordIds?: readonly string[] }[]
  courses: readonly { activities: readonly A[] }[]
  quizzes: readonly { questions: readonly { answer: string; choices: readonly { word: string }[] }[] }[]
}
export function taughtWords<A>(sources: readonly TaughtSource<A>[], activityWords: (activity: A) => readonly { word: string }[], extra: Iterable<string> = []): Set<string> {
  const out = new Set<string>()
  const add = (word: string) => out.add(word.trim().toLowerCase())
  for (const source of sources) {
    for (const unit of source.units) for (const word of unit.wordIds ?? []) add(word)
    for (const course of source.courses) for (const activity of course.activities) for (const word of activityWords(activity)) add(word.word)
    for (const quiz of source.quizzes) for (const question of quiz.questions) { add(question.answer); for (const choice of question.choices) add(choice.word) }
  }
  for (const word of extra) add(word)
  return out
}

/** 확인 낱말 묶음: 읽을 수 있고 · 배우지 않았고 · 그림이 있는 낱말(가나다순). */
export function buildDecodePool(pictures: Readonly<Record<string, string>>, taught: ReadonlySet<string>): string[] {
  return Object.keys(pictures).filter(word => !!pictures[word] && isDecodable(word) && !taught.has(word)).sort()
}

/**
 * 지금 쓰는 묶음 — buildDecodePool(DECODE_PICTURES, 섬 1~3 꾸러미 낱말 + 자주 쓰는 낱말 300 + 섬 1~3 교육과정 새 낱말)과 같아야 한다(시험이 대조).
 * 화면은 꾸러미를 짓지 않고 이 목록만 읽는다.
 */
export const DECODE_POOL: readonly string[] = ['cape', 'chest', 'crab', 'flag', 'gate', 'globe', 'gull', 'lamp', 'pot', 'rug', 'scarf', 'stamp', 'tag', 'yarn']

/* ── 결정적 고르기 ────────────────────────────────────────────────────────── */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
/** 씨앗 하나로 도는 수열(mulberry32) — 같은 씨앗이면 같은 수열. */
function stream(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function shuffle<T>(items: readonly T[], next: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

export type DecodeItem = { word: string; choices: string[]; answer: number }
/**
 * 그 아이의 n번째 확인 낱말 열 개와 그림 보기 셋(같은 묶음의 다른 낱말 둘). 지난번에 틀린 낱말(again)이 묶음에 있으면 먼저 다시 만난다.
 * 묶음이 열 개보다 적으면 있는 만큼만(그림 보기는 셋을 채울 수 있을 때만 만든다).
 */
export function pickDecodeItems(childId: string, attempt: number, pool: readonly string[] = DECODE_POOL, again: readonly string[] = []): DecodeItem[] {
  if (pool.length < CHOICES) return []
  const next = stream(hash(`${DECODE_CHECK_ID}:${childId}:${attempt}`))
  const inPool = new Set(pool)
  const first = [...new Set(again.filter(word => inPool.has(word)))]
  const rest = shuffle(pool.filter(word => !first.includes(word)), next)
  const words = [...first, ...rest].slice(0, DECODE_CHECK_LENGTH)
  return words.map(word => {
    const others = shuffle(pool.filter(other => other !== word), next).slice(0, CHOICES - 1)
    const answer = Math.floor(next() * CHOICES)
    const choices = [...others]
    choices.splice(answer, 0, word)
    return { word, choices, answer }
  })
}

export type DecodeScore = { correct: number; total: number; passed: boolean; wrong: string[] }
/** 첫 고름만 센다(answers[i] = i번째 낱말에서 고른 보기 자리). 고르지 않은 칸은 틀림. */
export function scoreDecodeCheck(items: readonly DecodeItem[], answers: readonly (number | null | undefined)[]): DecodeScore {
  const wrong = items.filter((item, i) => answers[i] !== item.answer).map(item => item.word)
  const correct = items.length - wrong.length
  return { correct, total: items.length, passed: items.length === DECODE_CHECK_LENGTH && correct >= DECODE_PASS_MIN, wrong }
}

/* ── 기록 · 다시 권하기 ──────────────────────────────────────────────────── */
/** 확인 한 번 — 날짜(KST 하루) · 맞은 수/10 · 통과 · 틀린 낱말 · 그때까지 마친 유닛 수(다시 권할 간격을 잰다) · 보인 낱말. */
export type DecodeAttempt = { attempt: number; day: string; correct: number; total: number; passed: boolean; wrong: string[]; unitsDone: number; words: string[] }
/** 보호자 「읽었어요」 — 한 번만(어느 확인의 낱말이었는지와 날짜). */
export type GuardianRead = { day: string; attempt: number; words: string[] }
export type DecodeRecord = { attempts: DecodeAttempt[]; guardianRead: GuardianRead | null }
export const EMPTY_DECODE_RECORD: DecodeRecord = { attempts: [], guardianRead: null }

export type DecodeOffer = { due: boolean; attempt: number; reason: 'island-open' | 'first' | 'again' | 'wait' | 'passed' }
/**
 * 홈에 「New words!」를 둘지. 섬 3 유닛을 모두 마친 뒤 처음 한 번 · 못 넘었으면 그 뒤 유닛 넷을 더 마칠 때마다.
 * 통과했으면 다시 권하지 않는다(보호자가 원하면 다시 열 수 있다 — 막는 것이 아니다). 무엇도 이 값으로 잠그지 않는다.
 */
export function decodeCheckOffer(input: { island3UnitIds: readonly string[]; completedUnitIds: readonly string[]; record: DecodeRecord }): DecodeOffer {
  const done = new Set(input.completedUnitIds)
  const attempt = input.record.attempts.length + 1
  if (!input.island3UnitIds.length || !input.island3UnitIds.every(id => done.has(id))) return { due: false, attempt, reason: 'island-open' }
  if (input.record.attempts.some(item => item.passed)) return { due: false, attempt, reason: 'passed' }
  const last = input.record.attempts.at(-1)
  if (!last) return { due: true, attempt, reason: 'first' }
  return done.size - last.unitsDone >= DECODE_REOFFER_UNITS ? { due: true, attempt, reason: 'again' } : { due: false, attempt, reason: 'wait' }
}

/** 통과한 적이 있는가 — 오늘의 책 고르기가 solo 책을 먼저 권하는 조건. */
export function decodePassed(record: DecodeRecord): boolean {
  return record.attempts.some(item => item.passed)
}

/** 다시 만날 낱말 — 아직 통과하지 못했으면 마지막 확인에서 틀린 낱말(다음 확인에서 먼저 만난다). */
export function decodeAgainWords(record: DecodeRecord): string[] {
  if (decodePassed(record)) return []
  return record.attempts.at(-1)?.wrong ?? []
}

export function appendDecodeAttempt(record: DecodeRecord, items: readonly DecodeItem[], score: DecodeScore, input: { day: string; unitsDone: number }): DecodeRecord {
  const attempt: DecodeAttempt = { attempt: record.attempts.length + 1, day: input.day, correct: score.correct, total: score.total, passed: score.passed, wrong: [...score.wrong], unitsDone: input.unitsDone, words: items.map(item => item.word) }
  return { ...record, attempts: [...record.attempts, attempt] }
}

/** 보호자가 들어 볼 낱말 다섯 — 마지막 확인에서 보인 낱말 앞 다섯(같은 기록이면 같은 다섯). */
export function guardianReadWords(record: DecodeRecord): string[] {
  return record.attempts.at(-1)?.words.slice(0, GUARDIAN_READ_WORDS) ?? []
}
/** 「읽었어요」를 한 번 남긴다 — 이미 남겼으면 그대로. 보인 다섯 안의 낱말만 받는다. */
export function markGuardianRead(record: DecodeRecord, words: readonly string[], day: string): DecodeRecord {
  if (record.guardianRead) return record
  const shown = guardianReadWords(record)
  const marked = [...new Set(words)].filter(word => shown.includes(word))
  const last = record.attempts.at(-1)
  if (!last || !marked.length) return record
  return { ...record, guardianRead: { day, attempt: last.attempt, words: marked } }
}

/* ── 기기 저장(아이별 · 서버 표 없음) ─────────────────────────────────────── */
export const DECODE_STORAGE_PREFIX = 'everyen-play-decode-v1:'
type KeyValue = Pick<Storage, 'getItem' | 'setItem'>
const WORD = /^[a-z]{2,12}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const words = (value: unknown): string[] => (Array.isArray(value) ? value.filter((w): w is string => typeof w === 'string' && WORD.test(w)) : [])
const count = (value: unknown, max: number): number | null => (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max ? (value as number) : null)

/** 저장된 글을 기록으로 — 모양이 틀린 칸은 버린다(못 읽으면 빈 기록). */
export function parseDecodeRecord(raw: string | null | undefined): DecodeRecord {
  try {
    const value = JSON.parse(raw ?? 'null') as { attempts?: unknown; guardianRead?: unknown } | null
    if (!value || typeof value !== 'object') return EMPTY_DECODE_RECORD
    const attempts = (Array.isArray(value.attempts) ? value.attempts : []).flatMap((item: Record<string, unknown>): DecodeAttempt[] => {
      const total = count(item?.total, DECODE_CHECK_LENGTH), correct = count(item?.correct, DECODE_CHECK_LENGTH), unitsDone = count(item?.unitsDone, 10000), attempt = count(item?.attempt, 10000)
      if (total === null || correct === null || correct > total || unitsDone === null || !attempt || typeof item.day !== 'string' || !DAY.test(item.day) || typeof item.passed !== 'boolean') return []
      return [{ attempt, day: item.day, correct, total, passed: item.passed, wrong: words(item.wrong), unitsDone, words: words(item.words) }]
    })
    const g = value.guardianRead as Record<string, unknown> | null | undefined
    const guardianRead = g && typeof g === 'object' && typeof g.day === 'string' && DAY.test(g.day) && count(g.attempt, 10000) ? { day: g.day, attempt: g.attempt as number, words: words(g.words).slice(0, GUARDIAN_READ_WORDS) } : null
    return { attempts, guardianRead }
  } catch { return EMPTY_DECODE_RECORD }
}
export function readDecodeRecord(storage: KeyValue | null | undefined, childId: string): DecodeRecord {
  try { return parseDecodeRecord(storage?.getItem(DECODE_STORAGE_PREFIX + childId)) } catch { return EMPTY_DECODE_RECORD }
}
export function writeDecodeRecord(storage: KeyValue | null | undefined, childId: string, record: DecodeRecord): boolean {
  try { storage?.setItem(DECODE_STORAGE_PREFIX + childId, JSON.stringify(record)); return !!storage } catch { return false }
}

/* ── 통과 표시 쿠키(서버의 오늘의 책 고르기가 읽는다 · 순서만 바꾼다) ─────────────── */
export const DECODE_PASS_COOKIE = 'everyen-play-decode-pass'
const CHILD = /^[0-9a-f-]{8,40}$/
const MAX_CHILDREN = 8
function passIds(raw: string | null | undefined): string[] {
  let text = raw ?? ''
  try { text = decodeURIComponent(text) } catch { /* 그대로 */ }
  return text.split(',').map(id => id.trim().toLowerCase()).filter(id => CHILD.test(id))
}
/** 서버: 이 기기에서 이 아이가 확인을 통과했는가. 쿠키는 권하는 차례만 바꾼다 — 기록·보상·근거에는 쓰지 않는다. */
export function decodePassedIn(raw: string | null | undefined, childId: string): boolean {
  return passIds(raw).includes(childId.toLowerCase())
}
/** 기기: 통과한 아이 id 를 더한 쿠키 값(최근 여덟 명까지). */
export function withDecodePass(raw: string | null | undefined, childId: string): string {
  const id = childId.toLowerCase()
  if (!CHILD.test(id)) return passIds(raw).join(',')
  return [...passIds(raw).filter(item => item !== id), id].slice(-MAX_CHILDREN).join(',')
}

/* ── 홈에서 쓰는 작은 도움 ──────────────────────────────────────────────── */
/** 섬 3 꾸러미의 섬 id(phonics-island.ts PHONICS_ISLAND_ID — 화면이 섬 생성기를 불러오지 않게 값만 둔다 · 시험이 대조). */
export const DECODE_ISLAND_ID = 'phonics-island'
/** 꾸러미 섬 목록에서 섬 3 유닛 id 전부(레벨 순). 섬 3 이 없으면 빈 목록 — 그때는 권하지 않는다. */
export function islandUnitIds(islands: readonly { id: string; levels: readonly { unitIds: readonly string[] }[] }[], islandId: string = DECODE_ISLAND_ID): string[] {
  return islands.find(island => island.id === islandId)?.levels.flatMap(level => [...level.unitIds]) ?? []
}
/** now(주입)가 속한 한국 날짜 YYYY-MM-DD. */
export function kstDay(now: Date): string {
  return new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10)
}
/** 기기: 통과 표시 쿠키를 남긴다(1년). 쿠키를 못 쓰면 아무것도 하지 않는다 — 그때는 오늘의 책이 지금 차례 그대로다. */
export function markDecodePass(childId: string): void {
  try {
    const current = document.cookie.split('; ').find(item => item.startsWith(`${DECODE_PASS_COOKIE}=`))?.slice(DECODE_PASS_COOKIE.length + 1)
    document.cookie = `${DECODE_PASS_COOKIE}=${encodeURIComponent(withDecodePass(current, childId))}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
  } catch { /* 쿠키 없음 */ }
}
/** 기기 저장소(못 쓰면 null). */
export function deviceStorage(): KeyValue | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}
