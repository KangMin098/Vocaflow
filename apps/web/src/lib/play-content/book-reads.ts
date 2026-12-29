// apps/web/src/lib/play-content/book-reads.ts
/**
 * 오늘의 책(PLAY_MOTTO_DESIGN §5.2·§8.3, PROGRESS R4) — 고르기(순수)와 읽기 기록 포트.
 * 코스 밖 별도 순서라 섬 1~2 코스 revision 을 건드리지 않는다.
 * 기록은 승인 ① 전까지 메모리 구현만 쓴다(표 play_book_reads 승인 뒤 같은 포트로 DB 구현).
 */
import { analyzeTextFit } from '@/lib/textfit/coverage'
import type { KidsWord } from '@/components/kids/contracts'
import { COVERAGE, GRADUATION, type BookMaterials, type BookQuestion, type MottoSkill } from './motto'
import type { ReadSource, ReadWay } from './reading-amount'
import { readAloudChoice } from './read-aloud-fit'
import { stageOf } from './stages'
import { knowledgeWords } from './word-tokens'
import { bookListenRead } from './listen-read'
import { LISTEN_READ_MIN_ISLAND } from '@/lib/play-factory/read-aloud-words'
import { planStoryMeet, type StoryMeetWord } from './story-meet'

/** 읽기 방식 — 쉬운 순: aloud(읽어 주기) < together(같이 읽기: 줄을 누르면 소리) < alone(혼자 읽기). */
export type TodayBookMode = 'alone' | 'together' | 'aloud'
/**
 * 기록(play_book_reads.mode)에 남는 방식. DB CHECK 가 'alone'·'aloud' 만 허용하므로 'together' 는 'aloud' 로 저장한다
 * — 같이 읽기는 혼자 읽은 책 근거가 아니라(§5.2 「도움 받아 함」) 이 둘을 구분할 필요가 없다. DB 는 바꾸지 않는다.
 */
export type StoredBookMode = 'alone' | 'aloud'

const MODE_RANK: Record<TodayBookMode, number> = { aloud: 0, together: 1, alone: 2 }

/** §5.2 섬별 기본 방식: 섬 1~2 읽어 주기 · 3~4 같이 읽기 · 5~6 혼자 읽기. */
export function defaultModeForIsland(level: number): TodayBookMode {
  return level <= 2 ? 'aloud' : level <= 4 ? 'together' : 'alone'
}

/** 아이가 고를 수 있는 방식 — 기본 방식과 그보다 쉬운 방식만(어려운 쪽으로는 못 바꾼다). 쉬운 순. */
export function easierModes(base: TodayBookMode): TodayBookMode[] {
  return (['aloud', 'together', 'alone'] as const).filter(mode => MODE_RANK[mode] <= MODE_RANK[base])
}

/**
 * 끝낸 방식 → 저장 방식. 섬 기본보다 쉬운 방식으로 바꿨으면 「도움 받아 함」(aloud).
 * 섬 기본보다 어려운 방식(클라이언트 조작)도 aloud 로 내려 혼자 읽은 책으로 세지 않는다.
 */
export function storedBookMode(used: TodayBookMode, level: number): StoredBookMode {
  const base = defaultModeForIsland(level)
  return used === 'alone' && base === 'alone' ? 'alone' : 'aloud'
}

/** §5.2 책 끝 질문 수: 섬 1~2 그림 고르기 1개, 섬 3~6 3개. */
export function questionCountForIsland(level: number): number {
  return level <= 2 ? 1 : GRADUATION.questions
}

/** 보여 줄 질문(섬별 개수만큼 앞에서부터). */
export function todayBookQuestions(book: Pick<TodayBook, 'level' | 'questions'>): BookQuestion[] {
  return book.questions.slice(0, questionCountForIsland(book.level))
}

export interface ReaderClip { url: string; sha256: string; seconds: number }
export interface ReaderSentence { text: string; story: ReaderClip | null; clear: ReaderClip | null }

/** 한 권 더 순서에 쓰는 묶음 값(BundleSeries 의 id·order) — 이름·판정 기록은 아이 화면으로 보내지 않는다. */
export interface TodayBookSeries { id: string; order: number }

export interface TodayBook {
  revision?: number
  id: string
  title: string
  /** 섬(1~6) */
  level: number
  cover: string
  /** words: 그 쪽 글의 낱말 그림(코스 책 쪽과 같은 그림) — 배경 장면만으로는 「Bear」 쪽에 곰이 보이지 않는다. */
  pages: { image: string; imageAlt: string; text: string; audio: string; words?: KidsWord[]; voice?: ReaderSentence[] }[]
  questions: BookQuestion[]
  guardian?: BookMaterials['guardian']
  /** 큐레이터 표시: 그림으로 이해되는 책(섬 1~2 의 고르기 기준, §8.3). */
  pictureLed?: boolean
  /**
   * 15차: 질문이 꾸러미 motto_questions 가 아니라 읽어 주기 층(read_aloud.questions)에서 왔다. 서버 기록 함수(play_record_book_read)는
   * motto_questions 로만 응답을 판정해 이 책의 응답을 받지 않는다 — 기록은 응답 없이 보낸다(today-book-actions).
   */
  layerQuestions?: true
  /** 꾸러미 elements.word_count(계약 판 8 §21 본문 낱말 수, 글 없는 책 0) — 없으면 쪽 글에서 센다(reading-amount bookWordCount). */
  wordCount?: number
  /** 꾸러미 elements.series(계약 판 8 §22 — 두 AI 가 일치한 묶음 id·묶음 안 차례) — 한 권 더 순서(§3.3). */
  series?: TodayBookSeries
  /** library_books.author — series 가 없을 때 같은 글쓴이로 대신한다. */
  author?: string
  /** 꾸러미 elements.premeet 의 가르치는 미리 만나기 낱말(소문자) — 구간 가·나 읽어 주기 적합도에서 아는 것으로 본다(보완 2026-12-22 — 첫 걷기 §1). */
  premeet?: string[]
  /** 꾸러미 elements.premeet.names(계약 판 14 §34) — 이 책의 이름(원래 글꼴 · 셈은 소문자로). 모르는 낱말로 세지 않는다(§33). 없으면 이름 없음. */
  names?: string[]
  /** 모든 쪽에 문장 낭독이 있고 모든 문장에 또렷한 벌(clear)이 있다 — 들으며 읽기(§35 hasClear) 조건. */
  clearComplete?: boolean
  /** 56차 §69: 소리 없이 읽는 책(혼자 읽기 관문 개발 발행 · 쪽 소리 '') — 듣기 방식은 열지 않는다. */
  silent?: true
  /**
   * 책 앞 미리 만나기 재료(계약 판 3 §6 · 판 11 §29 point_only) — 낱말·장면 쪽(pages 위치, 0부터)·낱말 소리. sound 가 null 이면 소리 없이 그림만 가리킨다.
   * 아이마다 이미 아는 낱말을 빼는 것은 고를 때(todayMeetWords).
   */
  meetWords?: { word: string; page: number; sound: string | null }[]
  /** 보완 10.3: 다시 말하기 그림 3장과 장면별 핵심 낱말(꾸러미 elements.retell — 들여온 책은 그 책의 그림). 없으면 그 걸음을 뺀다. */
  retell?: { image: string; imageAlt: string; keywords: string[] }[]
  /** 보완 10.3: 문형 1~2개(꾸러미 elements.patterns) — 다시 쓰기 낱말 타일의 틀. */
  patterns?: { frame: string; slot: string[] }[]
  /** 보완 10.3: 허용 문장(꾸러미 elements.allowed_sentences) — 다시 쓰기 타일 문장 판정. */
  allowedSentences?: string[]
}

/** 보완 10.3 다시 말하기 걸음: ① 그림 셋 차례 놓기 → ② 그림 보며 말하기 → ③ 낱말 타일로 한 문장. */
export type RetellStep = 'order' | 'say' | 'write'
export const RETELL_STEPS: readonly RetellStep[] = ['order', 'say', 'write']

/** 다시 말하기 그림 주소 — 들여온 책 그림(http·https)과 앱 그림(/kids/media)만. validSceneOrder 는 앱 그림만 받아 따로 둔다. */
const RETELL_PICTURE = /^(https?:\/\/[^\s]+|\/kids\/media\/[^\s]+)$/
/** 다시 말하기 그림 재료 검사: 서로 다른 그림 3장 · 대체 글 · 장면마다 핵심 낱말(영어 낱말) 하나 이상. */
export function validRetellScenes(retell: unknown): retell is NonNullable<TodayBook['retell']> {
  if (!Array.isArray(retell) || retell.length !== GRADUATION.retellPictures) return false
  const ok = retell.every(scene => !!scene && typeof scene.image === 'string' && RETELL_PICTURE.test(scene.image)
    && typeof scene.imageAlt === 'string' && scene.imageAlt.trim().length > 0 && scene.imageAlt.length <= 160
    && Array.isArray(scene.keywords) && scene.keywords.length > 0 && scene.keywords.every((word: unknown) => typeof word === 'string' && /^[A-Za-z][A-Za-z'’-]{0,30}$/.test(word)))
  return ok && new Set(retell.map(scene => scene.image)).size === retell.length
}

/** 다시 쓰기 낱말 타일(WriteFrame 모양) — 문형 틀에 맞는 허용 문장 하나를 조각으로. 정답 문장을 먼저 들려주지 않는다. */
export interface RetellWriteFrame { frame: string; pieces: string[]; shown: number[]; allowed: string[] }
const clean = (text: string) => text.trim().replace(/\s+/g, ' ')
const bagOf = (sentence: string) => sentence.split(' ').sort().join(' ')
/**
 * 문형(patterns) 순서대로, 그 틀(앞 · ___ · 뒤)에 맞는 첫 허용 문장을 고른다. 조각 3~8개 · 허용 문장은 같은 조각으로 만들 수 있는 것만(최대 12).
 * 보이는 순서는 홀수 자리 먼저 · 짝수 자리 뒤(결정적 · 처음부터 맞춰져 있지 않다). 맞는 문장이 없으면 null — 그 걸음을 뺀다.
 */
export function retellWriteFrame(book: Pick<TodayBook, 'patterns' | 'allowedSentences'>): RetellWriteFrame | null {
  const sentences = [...new Set((book.allowedSentences ?? []).filter((item): item is string => typeof item === 'string').map(clean).filter(item => item.length > 0 && item.length <= 120))]
  for (const pattern of book.patterns ?? []) {
    if (!pattern || typeof pattern.frame !== 'string') continue
    const frame = clean(pattern.frame)
    const parts = frame.split('___')
    if (parts.length !== 2 || frame.length > 80) continue
    const [before, after] = parts
    const sentence = sentences.find(item => item.length > before.length + after.length && item.startsWith(before) && item.endsWith(after))
    if (!sentence) continue
    const pieces = sentence.split(' ')
    if (pieces.length < 3 || pieces.length > 8) continue
    const bag = bagOf(sentence)
    const allowed = sentences.filter(item => bagOf(item) === bag).slice(0, 12)
    const shown = [...pieces.keys()].filter(index => index % 2 === 1).concat([...pieces.keys()].filter(index => index % 2 === 0))
    return { frame, pieces, shown, allowed }
  }
  return null
}

/**
 * 보완 10.3: 오늘의 책 끝에 열 다시 말하기 걸음. 오늘의 책(source 'today')만 — 한 권 더·책장(more·shelf)은 없음.
 * 섬 6(구간 라 · 열린 바다 포함, 7 이상도 6 으로 본다) = 세 걸음 · 섬 5 = 차례 놓기만 · 섬 1~4·모름 = 없음. 재료가 없는 걸음은 뺀다.
 * island 는 아이의 섬이다(책 level 이 아니다 — 섬 5 아이도 4단계 책을 받는다).
 */
export function retellStepsFor(book: Pick<TodayBook, 'retell' | 'patterns' | 'allowedSentences'>, island: number | null | undefined, source: 'today' | 'more' | 'shelf'): RetellStep[] {
  if (source !== 'today' || typeof island !== 'number' || !Number.isFinite(island)) return []
  const wanted: readonly RetellStep[] = island >= 6 ? RETELL_STEPS : island >= 5 ? ['order'] : []
  const scenes = validRetellScenes(book.retell)
  return wanted.filter(step => step === 'write' ? retellWriteFrame(book) !== null : scenes)
}

/**
 * 오늘의 책 앞 미리 만나기(10차): 책의 미리 만나기 낱말 중 아이가 아직 배우지 않은 것만, 장면 그림과 함께. 채점·기록 없음.
 * 상한은 이끎 책과 같다(planStoryMeet — 책당 8 · 섬 1~2 하루 8).
 */
export function todayMeetWords(book: Pick<TodayBook, 'meetWords' | 'pages'>, learned: Iterable<string>, island: number): StoryMeetWord[] {
  const known = new Set([...learned].map(word => word.toLowerCase()))
  const words: StoryMeetWord[] = (book.meetWords ?? []).flatMap(item => {
    const page = book.pages[item.page]
    if (!page) return []
    return [{ word: item.word, gatePassed: true, abstract: false, bookCount: 0, sound: item.sound, picture: page.image, scenePage: item.page }]
  })
  return planStoryMeet(words, known, 0, island).meet
}

export type RereadBook = Pick<TodayBook, 'id' | 'revision' | 'title' | 'level' | 'cover' | 'pages'>

/** 최근 완독 순서로, 현재 읽을 수 있는 책의 재생 자료만 돌려준다. */
export function rereadBooks(books: readonly TodayBook[], reads: readonly Pick<BookReadRecord, 'bookId'>[]): RereadBook[] {
  const byId = new Map(books.map(book => [book.id, book]))
  return Array.from(new Set(reads.map(read => read.bookId))).flatMap(id => {
    const book = byId.get(id)
    if (!book) return []
    const { title, level, cover, pages } = book
    return [{ id, title, level, cover, pages, ...(book.revision !== undefined ? { revision: book.revision } : {}) }]
  })
}

/**
 * 아이 화면으로 보낼 오늘의 책 — 질문 정답(answer)을 빈 값으로 지운다. 정답은 서버만 안다(채점은 today-book-actions).
 * 화면은 고른 뒤 checkTodayBookAnswer 로 정답 그림을 받아 보여 준다.
 */
export function withoutAnswers(pick: TodayBookPick): TodayBookPick {
  return { ...pick, book: { ...pick.book, questions: pick.book.questions.map(question => { const out = { ...question, answer: '' }; delete out.layer; return out }) } }
}

/**
 * 16차: 읽어 주기 층 질문의 첫 응답을 서버 함수(play_record_book_read) 모양으로 — index = read_aloud.questions 위치, choice = 고른 그림의 원래 삽화 번호(글자).
 * 보기에 없는 그림은 빈 글자(DB 가 오답으로 기록). 층 위치가 없는 질문의 응답은 뺀다.
 */
export function layerResponses(questions: readonly BookQuestion[], responses: readonly { index: number; choice: string }[]): { index: number; choice: string }[] {
  return responses.flatMap(({ index, choice }) => {
    const question = questions[index]
    if (!question?.layer) return []
    const at = question.choices.findIndex(item => item.image === choice)
    const picture = at >= 0 ? question.layer.choices[at] : undefined
    return [{ index: question.layer.index, choice: Number.isInteger(picture) ? String(picture) : '' }]
  })
}

/** 질문에 낸 첫 응답 — 다시 고른 것은 세지 않는다(§1 「스스로」). */
export interface QuestionFirstResponse { index: number; choice: string; correct: boolean }

export interface BookReadRecord {
  childId: string
  bookId: string
  /** 저장 방식 — 섬 기본보다 쉬운 방식(같이 읽기 포함)으로 바꾸면 'aloud'(도움 받아 함). */
  mode: StoredBookMode
  questionFirstResponses: QuestionFirstResponse[]
  at: string
  /** 고를 때 잰 적합도(0~1) — 혼자 읽기 근거(98%) 판정에 쓴다. */
  coverage?: number
  /** 읽은 양(§3.4) — play_book_reads 새 칸. 옛 기록·칸 없는 DB 에는 없다. */
  way?: ReadWay
  source?: ReadSource
  wordCount?: number
  listenedSeconds?: number
  pageCount?: number
  quickPages?: number
}

export interface BookReadsPort {
  record(entry: BookReadRecord): Promise<BookReadRecord>
  list(childId: string): Promise<BookReadRecord[]>
}

const ID = /^[a-zA-Z0-9:_-]{1,120}$/

export function createMemoryBookReads(): BookReadsPort {
  const rows: BookReadRecord[] = []
  return {
    async record(entry) {
      if (!ID.test(entry.childId) || !ID.test(entry.bookId) || (entry.mode !== 'alone' && entry.mode !== 'aloud') /* 저장 방식만 — together 는 storedBookMode 로 aloud */ || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid book read')
      if (entry.questionFirstResponses.length > GRADUATION.questions || entry.questionFirstResponses.some(r => !Number.isInteger(r.index) || r.index < 0 || r.index >= GRADUATION.questions)) throw new Error('Invalid question responses')
      if (new Set(entry.questionFirstResponses.map(r => r.index)).size !== entry.questionFirstResponses.length) throw new Error('Duplicate first response')
      const row: BookReadRecord = { ...entry, questionFirstResponses: entry.questionFirstResponses.map(r => ({ ...r })) }
      rows.push(row)
      return row
    },
    async list(childId) { return rows.filter(row => row.childId === childId).map(row => ({ ...row })) },
  }
}

/** 서버 한 프로세스 안에서만 사는 기본 구현(재시작하면 사라진다 — 승인 ① 전 임시). */
export const memoryBookReads = createMemoryBookReads()

/** 혼자 읽은 책(§1 read): 혼자 읽기로 끝까지 + 적합도 98% 이상 + 첫 응답 3개 중 2개 이상. */
export function isIndependentRead(record: BookReadRecord): boolean {
  return record.mode === 'alone' && (record.coverage ?? 0) >= COVERAGE.independent
    && record.questionFirstResponses.length >= GRADUATION.questions
    && record.questionFirstResponses.filter(r => r.correct).length >= GRADUATION.passQuestions
}

/** 보호자 네 칸(§7.4)의 「혼자 읽은 책」 근거 — 책 하나는 한 번만. */
export function bookReadMottoEvents(records: readonly BookReadRecord[]): { skill: MottoSkill; at: string }[] {
  const seen = new Set<string>()
  return [...records].sort((a, b) => a.at.localeCompare(b.at)).flatMap(record => {
    if (!isIndependentRead(record) || seen.has(`${record.childId}:${record.bookId}`)) return []
    seen.add(`${record.childId}:${record.bookId}`)
    return [{ skill: 'read' as const, at: record.at }]
  })
}

// ── 고르기 ──────────────────────────────────────────────────────────────────

/** 기능어는 아는 낱말로 본다(TextFit 과 같은 원칙 — the/a 를 미지어로 세지 않는다). */
const FUNCTION_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'is', 'am', 'are', 'was', 'were', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'this', 'that', 'can', 'do', 'does', 'not', 'no', 'yes', 'be', 'has', 'have'])

export function bookTokens(book: Pick<TodayBook, 'pages'>): { counts: Record<string, number>; totalTokens: number } {
  const counts: Record<string, number> = {}
  let totalTokens = 0
  // 앎 판정(적합도) 낱말 — word-tokens.knowledgeWords: 굽은 따옴표(’ ‘ ʼ)는 곧은 따옴표와 같게(17차),
  // 줄임꼴은 풀어 낱말마다 따로 센다(can't → can + not · it's → it + is · Pip's → pip). 읽기 양(낱말 수)은 reading-amount.bookWordCount.
  for (const page of book.pages) for (const word of knowledgeWords(page.text)) {
    totalTokens += 1
    if (!FUNCTION_WORDS.has(word)) counts[word] = (counts[word] ?? 0) + 1
  }
  return { counts, totalTokens }
}

/** 낱말과 그 원형 후보 — 복수·3인칭 -s · -es · -ies(tries→try). */
export function bookWordBases(word: string): string[] {
  const bases = [word]
  if (word.endsWith('ies') && word.length > 4) bases.push(`${word.slice(0, -3)}y`)
  if (word.endsWith('es') && word.length > 3) bases.push(word.slice(0, -2))
  if (word.endsWith('s') && word.length > 2) bases.push(word.slice(0, -1))
  return bases
}

/** 배운 낱말을 known 으로 넣은 TextFit 적합도. 복수·3인칭 어미는 원형으로도 본다. */
export function bookCoverage(book: Pick<TodayBook, 'pages'>, learned: Iterable<string>, now: Date, names: readonly string[] = []): number {
  // 계약 판 14 §33: 이름은 아는 낱말로 센다(분모는 그대로).
  const known = new Set([...learned, ...names].map(word => word.trim().toLowerCase()))
  const { counts, totalTokens } = bookTokens(book)
  const familiarity = new Map<string, 'known' | 'unknown'>()
  for (const word of Object.keys(counts)) if (bookWordBases(word).some(base => known.has(base))) familiarity.set(word, 'known')
  return analyzeTextFit({ counts, totalTokens, userVLevel: null, familiarity, fsrs: new Map(), dictVLevel: new Map(), now }).coverage
}

export interface TodayBookPick {
  book: TodayBook
  coverage: number
  /** 기본 방식 — 맞는 책은 섬별 기본(§5.2), 기준 미달 책은 읽어 주기(§8.3). */
  mode: TodayBookMode
  /** 혼자 읽기로 끝내면 「혼자 읽은 책」 근거가 될 수 있는가(98%). */
  independentEligible: boolean
  /** 이 섬에 맞는 처음 보는 책이 없다 → 어드민 부족 표시(§8.3). */
  levelShortage: boolean
  /**
   * 구간 가·나(섬 1~3)의 읽어 주기 책만: 기능어를 뺀 뜻 낱말 아는 비율(보완 2026-12-22 §1). 고를 때만 쓰고 기록·근거에 쓰지 않는다.
   * coverage(모든 낱말)는 그대로라 혼자 읽기 근거(98%)·한 권 더에 새지 않는다.
   */
  aloudFit?: number
  /** 읽어 주기 책 앞에서 만날 낱말(todayMeetWords) — 없으면 바로 책. */
  meet?: StoryMeetWord[]
  /** 섬 4+ (계약 판 14): solo = 혼자 읽을 수 있는 책(98%) · listen_read = 들으며 읽기(95% + 또렷한 벌). 섬 1~3 은 없음. */
  reading?: 'solo' | 'listen_read'
  /** 섬 4+ : 눌러 들을 수 있는 모르는 낱말(원형) — 정답이 아니다. 이름·미리 만나기 낱말·아는 낱말은 빠진다. */
  pressWords?: string[]
  /**
   * 책 앞에서 미리 만날 이름(꾸러미 premeet.names 원래 글꼴) — 이름은 아는 낱말로 세므로 책 앞에서 한 번 만난다.
   * 모든 섬(R3 — 섬 1~3 읽어 주기·같이 읽기·혼자 읽기도). 채점·기록 없음.
   */
  meetNames?: string[]
  /**
   * 보완 10.3: 고를 때 본 아이의 섬(bookPickIsland — 책 level 이 아니다). 서버 loadDayBookFor 가 붙인다.
   * 화면은 이 값으로 책 끝 다시 말하기 걸음을 고른다(retellStepsFor). 없으면 다시 말하기 없음.
   */
  island?: number
  /**
   * 움직임 공장 부품(PLAY_MOTION_ENABLED === '1' 일 때만 서버가 싣는다 — 없으면 전환·보는 이야기 없음).
   * videoBase = 보는 이야기 mp4 를 둔 곳(PLAY_STORY_VIDEO_BASE · 앱 번들 밖). 없으면 보는 이야기를 건너뛴다.
   */
  motion?: { videoBase: string | null }
}

/**
 * 읽지 않은 책 중 적합도 95% 이상에서 가장 높은 책(동률은 id 순). 없으면 가장 높은 책을 읽어 주기로 주고 부족 표시.
 * 읽지 않은 책이 하나도 없으면 null(부족 표시는 호출 쪽이 재고 패널로).
 * island 가 1~2 이면 그림 책 표시(pictureLed)만 보고 읽어 주기로 준다 — 맞는 책이 없으면 null(아이 화면은 오늘의 책 순서를 건너뛴다).
 */
/**
 * 책을 「만난」 기록(12차): 읽은 책 기록(서버 · at = 읽은 시각)과 그날 책 자리에 내보인 기록(기기 · shown).
 * 섬 1~2 오늘의 책 고르기의 차례에만 쓴다 — 아직 안 만난 책 먼저, 다 만났으면 가장 오래전에 만난 책.
 */
export interface BookMeeting { bookId: string; at: string; shown?: boolean }

/**
 * 섬 1~2 읽어 줄 책 차례(12차 — 11차 고칠 안): 읽은 책을 거르지 않고 되는 책(ranked, 앱 순서) 모두를 후보로,
 * ① 오늘 이미 책 자리에 내보인 책이 있으면 그 책(하루 안에서는 같은 책) ② 아직 안 만난 책 ③ 가장 오래전에 만난 책.
 */
function rotateAloud<T extends { book: TodayBook }>(ranked: readonly T[], meetings: readonly BookMeeting[], now: Date): T | undefined {
  const today = kstDay(now)
  const shownToday = new Set(meetings.filter(item => item.shown && Number.isFinite(Date.parse(item.at)) && kstDay(item.at) === today).map(item => item.bookId))
  const kept = ranked.find(item => shownToday.has(item.book.id))
  if (kept) return kept
  const last = new Map<string, number>()
  for (const item of meetings) {
    const at = Date.parse(item.at)
    const time = Number.isFinite(at) ? at : Number.NEGATIVE_INFINITY
    if (!last.has(item.bookId) || time > last.get(item.bookId)!) last.set(item.bookId, time)
  }
  const fresh = ranked.find(item => !last.has(item.book.id))
  if (fresh) return fresh
  return ranked.map((item, order) => ({ item, order })).sort((a, b) => last.get(a.item.book.id)! - last.get(b.item.book.id)! || a.order - b.order)[0]?.item
}

export function pickTodayBook(books: readonly TodayBook[], input: { learnedWords: Iterable<string>; readBookIds: Iterable<string>; now: Date; island?: number; meetings?: readonly BookMeeting[]; /** 보완 10.4: 섬 3 끝 「New words!」 확인을 통과했는가(통과 전·모름은 지금 그대로). */ decodePassed?: boolean }): TodayBookPick | null {
  const read = new Set(input.readBookIds)
  const learned = [...input.learnedWords]
  const unread = books.filter(book => !read.has(book.id))
  // 보완 2026-12-22 — 첫 걷기 §1·§2: 구간 가·나(섬 1~3)는 아이와 같은 구간의 책만. 읽어 줄 책은 readAloudChoice 가 되는 책만
  // (배운 낱말 95% 이상, 또는 80~95%를 미리 만나기 낱말 셋 이하로 채움 — 80% 미만은 어떤 경우에도 내지 않는다).
  // 맞는 책이 없으면 null — 그 자리는 그림 산책(pictureWalkOffer), 그것도 없으면 비운다(하루는 코스로 끝난다).
  const stage = input.island !== undefined ? stageOf(input.island) : null
  if (stage === '가' || stage === '나') {
    const own = unread.filter(book => stageOf(book.level) === stage)
    if (input.island! <= 2) {
      // 12차: 읽은 책도 후보 — 안 만난 책 먼저, 다 만났으면 가장 오래전에 만난 책. 만난 기록이 없으면 읽은 책 기록(시각 모름 = 가장 오래전).
      const meetings = input.meetings ?? [...read].map(bookId => ({ bookId, at: '' }))
      const all = books.filter(book => stageOf(book.level) === stage && book.pictureLed && book.level <= 2)
      const picture = rotateAloud(rankAloud(all, learned), meetings, input.now)
      return picture ? withMeet({ book: picture.book, coverage: bookCoverage(picture.book, learned, input.now, picture.book.names), mode: 'aloud', independentEligible: false, levelShortage: false, aloudFit: picture.fit.ratio }, learned, input.island!) : null
    }
    // 보완 10.4: 섬 3에서 처음 보는 낱말 확인을 통과했으면 「Read by myself」(solo — 뜻 낱말 98%) 책을 먼저 권한다.
    // 통과하지 못했거나 solo 책이 없으면 아래 지금 차례 그대로(막지 않는다). 섬 3 은 혼자 읽은 책 근거가 아니다(storedBookMode 가 aloud 로 남긴다).
    const solo = input.decodePassed && input.island === 3 ? soloFirst(own, learned) : null
    if (solo) return solo
    const scoredOwn = own.map(book => ({ book, coverage: bookCoverage(book, learned, input.now, book.names) }))
      .sort((a, b) => b.coverage - a.coverage || a.book.id.localeCompare(b.book.id))
    const top = scoredOwn[0]
    if (top && top.coverage >= COVERAGE.today) {
      const mode = defaultModeForIsland(top.book.level)
      return withNames({ book: top.book, coverage: top.coverage, mode, independentEligible: mode === 'alone' && top.coverage >= COVERAGE.independent, levelShortage: false })
    }
    // 구간 나(섬 3)에서 모든 낱말 95%에 맞는 책이 없으면 읽어 주기 — 부족 표시는 그대로(어드민 재고 신호, 독립 검토 4차).
    const aloud = rankAloud(own, learned, 'ratio')[0]
    return aloud ? withMeet({ book: aloud.book, coverage: bookCoverage(aloud.book, learned, input.now, aloud.book.names), mode: 'aloud', independentEligible: false, levelShortage: true, aloudFit: aloud.fit.ratio }, learned, input.island!) : null
  }
  // 계약 판 14 §35 · 20차 N2: 섬 4+ 는 같은 구간의 읽지 않은 책 중 solo 먼저(비율 높은 순 → id), 없으면 listen_read, 없으면 null(자리 비움).
  if (input.island !== undefined && input.island >= LISTEN_READ_MIN_ISLAND) return pickListenRead(unread.filter(book => stageOf(book.level) === stage), learned, input.island)
  const scored = unread.map(book => ({ book, coverage: bookCoverage(book, learned, input.now, book.names) }))
    .sort((a, b) => b.coverage - a.coverage || a.book.id.localeCompare(b.book.id))
  const best = scored[0]
  if (!best) return null
  const fits = best.coverage >= COVERAGE.today
  const mode = fits ? defaultModeForIsland(best.book.level) : 'aloud'
  return { book: best.book, coverage: best.coverage, mode, independentEligible: mode === 'alone' && best.coverage >= COVERAGE.independent, levelShortage: !fits }
}

/**
 * 섬 4+ 오늘의 책(계약 판 14). solo → 섬 기본 혼자 읽기(mode alone — 섬 4 는 기록 때 서버가 같이 읽기로 내린다, N3) ·
 * listen_read → together + 이어 듣기 화면. coverage = 판정 비율(N1 — 리본을 보인 책과 기록 비율이 어긋나지 않게).
 * 혼자 읽은 책 근거는 섬 5+ 의 solo 만(섬 4 는 서버 함수가 근거로 저장하지 않는다 — 함수 변경은 승인 사항).
 */
export function pickListenRead(books: readonly TodayBook[], learned: readonly string[], island: number): TodayBookPick | null {
  const rank = { solo: 0, listen_read: 1 } as const
  const scored = books.flatMap(book => {
    const choice = bookListenRead(book, learned, island)
    return choice.mode && choice.ratio !== null ? [{ book, mode: choice.mode, ratio: choice.ratio, pressWords: choice.pressWords }] : []
  }).sort((a, b) => rank[a.mode] - rank[b.mode] || b.ratio - a.ratio || a.book.id.localeCompare(b.book.id))
  const top = scored[0]
  if (!top) return null
  const solo = top.mode === 'solo'
  return withNames({
    book: top.book, coverage: top.ratio, mode: solo ? 'alone' : 'together', reading: top.mode,
    independentEligible: solo && island >= 5, levelShortage: false,
    ...(top.pressWords.length ? { pressWords: top.pressWords } : {}),
  })
}

/**
 * 보완 10.4 — 섬 3 확인 통과 뒤: 같은 구간의 읽지 않은 책 중 solo 판정(섬 4 규칙 · 뜻 낱말 98%)이 되는 책을 비율 높은 순 → id 로 하나.
 * mode alone(입구 「Read by myself」 리본 · 쉬운 방식으로 바꿀 수 있다) · independentEligible false(섬 3 은 근거로 세지 않는다).
 */
function soloFirst(books: readonly TodayBook[], learned: readonly string[]): TodayBookPick | null {
  const top = books.flatMap(book => {
    const choice = bookListenRead(book, learned, LISTEN_READ_MIN_ISLAND)
    return choice.mode === 'solo' && choice.ratio !== null ? [{ book, ratio: choice.ratio }] : []
  }).sort((a, b) => b.ratio - a.ratio || a.book.id.localeCompare(b.book.id))[0]
  return top ? withNames({ book: top.book, coverage: top.ratio, mode: 'alone', reading: 'solo', independentEligible: false, levelShortage: false }) : null
}

/** 책 이름(premeet.names) — 앞뒤 공백 뺌 · 같은 이름 한 번(원래 글꼴). 셈은 bookCoverage·readAloudChoice 가 소문자로. */
function bookMeetNames(book: Pick<TodayBook, 'names'>): string[] {
  const seen = new Set<string>()
  return (book.names ?? []).map(name => name.trim()).filter(name => name && !seen.has(name.toLowerCase()) && !!seen.add(name.toLowerCase()))
}

/** 계약 판 14 §33(R3): 이름은 아는 낱말로 셌으므로 모든 섬에서 책 앞에 한 번 만난다(채점·기록 없음). 이름이 없으면 그대로. */
function withNames(pick: TodayBookPick): TodayBookPick {
  const meetNames = bookMeetNames(pick.book)
  return meetNames.length ? { ...pick, meetNames } : pick
}

/** 읽어 주기 고르기에 미리 만나기를 붙인다 — 적합도에 미리 만나기 낱말·이름을 아는 것으로 셌으므로 책 앞에서 그 낱말·이름을 만난다. */
function withMeet(pick: TodayBookPick, learned: readonly string[], island: number): TodayBookPick {
  const meet = todayMeetWords(pick.book, learned, island)
  return withNames(meet.length ? { ...pick, meet } : pick)
}

/**
 * 읽어 주기 후보: readAloudChoice 가 되는 책만(80% 바닥 · 80~95%는 미리 만나기 셋 이하). 순서는 미리 만나기가 덜 드는 책 먼저. 그다음
 * - 'level'(섬 1~2 그림 책): 지금처럼 쉬운 섬 → id(비율로 순서를 바꾸지 않는다).
 * - 'ratio'(섬 3 읽어 주기): 지금처럼 가장 잘 맞는 책 — 뜻 낱말 비율 → id(쉬운 섬 책으로 내려가지 않는다).
 */
function rankAloud(books: readonly TodayBook[], learned: readonly string[], order: 'level' | 'ratio' = 'level') {
  return books.map(book => ({ book, fit: readAloudChoice(book.pages, learned, book.premeet ?? [], book.names ?? []) }))
    .filter(item => item.fit.eligible)
    .sort((a, b) => (a.fit.premeetNeeded ?? 0) - (b.fit.premeetNeeded ?? 0)
      || (order === 'level' ? a.book.level - b.book.level : b.fit.ratio - a.fit.ratio)
      || a.book.id.localeCompare(b.book.id))
}

// ── 하루 순서 속 오늘의 책 자리(PLAY_METHOD_ALIGNMENT_DESIGN §3.2) ──────────────

const kstDay = (at: string | Date) => new Date(new Date(at).getTime() + 9 * 3600000).toISOString().slice(0, 10)

export interface TodayBookSlotInput {
  /** 구간의 하루 순서(day-plan). 구간을 모르면 'course-first'(지금처럼 코스 뒤). */
  order: 'course-first' | 'book-first'
  /** 가·나에서 예산이 모자라 그날 코스의 마지막 활동을 다음 날로 넘기는 날(planDay.deferLastActivity) */
  deferLastActivity?: boolean
  /** 오늘 코스의 마지막 활동에 와 있는가 */
  atLastActivity?: boolean
  /**
   * 오늘 아직 할 코스가 남았는가(가·나). false = 오늘 코스를 이미 끝냈거나 코스 날이 아님(유닛 퀴즈·도움·승급·들머리) —
   * 그때 홈에 책을 첫 순서로 둔다(완료 화면에서 책을 건너뛰고 홈에 온 날도 책이 밀리지 않게). 모르면(undefined) 코스 뒤.
   */
  courseOpen?: boolean
  bookReadAt: readonly string[]
  now: Date
}

/**
 * 오늘의 책을 어디에 둘지. 책은 어떤 예산에서도 다음 날로 밀리지 않는다(옛 「예산 15분이면 다음 날 첫 순서」를 없앴다).
 * - 다·라(책 먼저): 오늘(KST) 아직 읽지 않았으면 홈 첫 순서('first'), 코스를 먼저 끝냈으면 완료 화면 뒤('after-course').
 * - 가·나(코스 먼저): 완료 화면 뒤. 예산이 모자라 마지막 활동을 넘기는 날에는 마지막 활동 앞에서 홈 첫 순서로.
 *   오늘 코스를 이미 끝냈거나 코스 날이 아니면(courseOpen === false) 홈 첫 순서로 — 다음 날로 밀리지 않는다.
 * - 오늘 이미 읽었으면 'none'.
 * now 는 주입한다(로직 안에서 시계를 읽지 않는다).
 */
export function todayBookSlot(input: TodayBookSlotInput, place: 'complete' | 'home'): 'first' | 'after-course' | 'none' {
  const today = kstDay(input.now)
  if (input.bookReadAt.some(at => Number.isFinite(Date.parse(at)) && kstDay(at) === today)) return 'none'
  if (place === 'complete') return 'after-course'
  if (input.order === 'book-first') return 'first'
  if (input.courseOpen === false) return 'first'
  return input.deferLastActivity && input.atLastActivity ? 'first' : 'none'
}
