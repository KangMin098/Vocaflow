// apps/web/src/lib/play-content/read-aloud-fit.ts
/**
 * 읽어 주기 적합도(PLAY_METHOD_ALIGNMENT_DESIGN 보완 2026-12-22 §1) — 순수. 네트워크·DB·시계 없음.
 * - 구간 가·나에서 **읽어 주기 책을 고를 때만** 기능어 목록을 뺀 뜻 낱말에서 아는 비율을 본다(기준 95%).
 * - 혼자 읽기·같이 읽기·「한 권 더」의 적합도(98%·95%)는 이 함수를 쓰지 않는다 — book-reads.bookCoverage 그대로.
 * - 목록은 어드민이 정한 파일(scripts/play/own-stories/read-aloud-function-words.json)과 같은 낱말이다.
 *   파일이 저장소에 있으면 read-aloud-fit.test 가 같은지 확인한다.
 */
import { knowledgeWords } from './word-tokens'

/** 어드민 정본 목록(2026-12-22 · 39개 · 대명사·한정사·지시어·be/조동사·전치사·접속사 + see). 뜻 낱말은 넣지 않는다. */
export const READ_ALOUD_FUNCTION_WORDS: ReadonlySet<string> = new Set([
  'i', 'me', 'my', 'you', 'your', 'we', 'our', 'it', 'its', 'he', 'his', 'she', 'her', 'they', 'their',
  'a', 'an', 'the', 'this', 'that',
  'here', 'there',
  'is', 'am', 'are', 'was', 'can', 'do', 'does',
  'and', 'but', 'or',
  'in', 'on', 'at', 'to', 'of', 'with',
  'see',
])

/** 읽어 주기 책을 고르는 기준(뜻 낱말 아는 비율). */
export const READ_ALOUD_FIT = 0.95

/**
 * 낱말 나누기·아는 낱말 판정은 어드민 readAloudRatio(scripts/play/own-stories/known-ratio.mjs)와 한 글자도 다르지 않게 둔다
 * — 같은 책이 어드민(초안 판정)과 앱(고르기)에서 다른 비율을 내지 않게(독립 검토 4차).
 * 앎 판정 낱말(word-tokens.knowledgeWords): 굽은 따옴표(’ ‘ ʼ)는 곧은 따옴표로, 줄임꼴은 풀어서(don't → do + not · dog's → dog), 원형은 -es·-s 만.
 */
const tokens = (text: string) => knowledgeWords(text)
const isKnown = (word: string, known: ReadonlySet<string>) => known.has(word) || (word.endsWith('es') && known.has(word.slice(0, -2))) || (word.endsWith('s') && known.has(word.slice(0, -1)))

export interface ReadAloudFit {
  /** 뜻 낱말 중 아는 비율(0~1). 뜻 낱말이 하나도 없으면 0 — 글 없는 책은 읽어 줄 책이 아니다. */
  ratio: number
  /** 뜻 낱말 토큰 수 */
  total: number
  known: number
  fits: boolean
}

/**
 * 쪽 글의 뜻 낱말(기능어 목록 밖) 토큰 중 아는 낱말 비율. 아는 낱말 = learned(배운 낱말) — -es·-s 를 뗀 원형으로도 본다.
 * functionWords 는 시험용으로만 바꾼다.
 */
export function readAloudFit(pages: readonly { text: string }[], learned: Iterable<string>, functionWords: ReadonlySet<string> = READ_ALOUD_FUNCTION_WORDS): ReadAloudFit {
  const knownSet = new Set([...learned].map(word => word.toLowerCase()))
  let total = 0
  let known = 0
  for (const page of pages) for (const word of tokens(page.text)) {
    if (functionWords.has(word)) continue
    total += 1
    if (isKnown(word, knownSet)) known += 1
  }
  const ratio = total ? known / total : 0
  return { ratio, total, known, fits: total > 0 && ratio >= READ_ALOUD_FIT }
}

/** 읽어 줄 책의 바닥(보완 2026-12-22 — 첫 걷기 §1): 미리 만나기 전 뜻 낱말 아는 비율이 이보다 낮으면 어떤 경우에도 읽어 주지 않는다. */
export const READ_ALOUD_FLOOR = 0.8
/** 80~95% 책은 미리 만나기 낱말을 이만큼까지만 써서 95%를 채울 수 있을 때만 읽어 준다. */
export const PREMEET_FILL_MAX = 3

export interface ReadAloudChoice {
  /** 배운 낱말만으로 본 비율(바닥 80% 판정에 쓴다) */
  base: ReadAloudFit
  /** 미리 만나기 낱말을 아는 것으로 본 비율 */
  ratio: number
  /** 95%를 채우는 데 든 미리 만나기 낱말 수(배운 낱말만으로 맞으면 0). 채우지 못하면 null. */
  premeetNeeded: number | null
  /** 읽어 줄 책으로 낼 수 있는가 */
  eligible: boolean
}

/**
 * 구간 가·나 읽어 주기 책 판정(보완 2026-12-22 — 첫 걷기 §1):
 * - 배운 낱말만으로 95% 이상 → 됨.
 * - 80% 미만 → 안 됨(미리 만나기로도 내지 않는다).
 * - 80~95% → 아직 모르는 미리 만나기 낱말을 뜻 낱말 토큰을 많이 덮는 것부터 더해, 셋 이하로 95%에 닿으면 됨.
 * premeet 은 꾸러미의 가르치는 미리 만나기 낱말(elements.premeet.words). 낱말 나누기·원형은 readAloudFit 과 같다.
 * names 는 그 책의 이름(꾸러미 premeet.names · TodayBook.names) — 계약 판 14 §33(R3): 처음부터 아는 낱말로 센다(분모에는 남김).
 * 섬 4+ 의 bookListenRead·bookCoverage 와 같은 규칙이라 바닥 80%(base)에도 아는 것으로 들어간다. 책 앞 만나기에서 이름을 먼저 만난다(meetNames).
 */
export function readAloudChoice(pages: readonly { text: string }[], learned: Iterable<string>, premeet: Iterable<string> = [], names: Iterable<string> = [], functionWords: ReadonlySet<string> = READ_ALOUD_FUNCTION_WORDS): ReadAloudChoice {
  const knownSet = new Set([...learned, ...names].map(word => word.trim().toLowerCase()).filter(Boolean))
  const base = readAloudFit(pages, knownSet, functionWords)
  if (!base.total || base.ratio < READ_ALOUD_FLOOR) return { base, ratio: base.ratio, premeetNeeded: null, eligible: false }
  if (base.fits) return { base, ratio: base.ratio, premeetNeeded: 0, eligible: true }
  // 모르는 뜻 낱말 토큰을 미리 만나기 낱말마다 몇 개 덮는지 센다.
  const unknown: string[] = []
  for (const page of pages) for (const word of tokens(page.text)) if (!functionWords.has(word) && !isKnown(word, knownSet)) unknown.push(word)
  const gains = [...new Set([...premeet].map(word => word.toLowerCase()))]
    .filter(word => !knownSet.has(word))
    .map(word => ({ word, covers: unknown.filter(token => isKnown(token, new Set([word]))).length }))
    .filter(item => item.covers > 0)
    .sort((a, b) => b.covers - a.covers || a.word.localeCompare(b.word))
  let known = base.known
  let used = 0
  for (const gain of gains) {
    if (known / base.total >= READ_ALOUD_FIT) break
    known += gain.covers
    used += 1
  }
  const allPremeet = base.known + gains.reduce((sum, gain) => sum + gain.covers, 0)
  const reached = known / base.total >= READ_ALOUD_FIT
  return { base, ratio: allPremeet / base.total, premeetNeeded: reached ? used : null, eligible: reached && used <= PREMEET_FILL_MAX }
}
