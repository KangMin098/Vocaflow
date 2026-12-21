// apps/web/src/lib/play-content/read-aloud-fit.ts
/**
 * 읽어 주기 적합도(PLAY_METHOD_ALIGNMENT_DESIGN 보완 2026-12-22 §1) — 순수. 네트워크·DB·시계 없음.
 * - 구간 가·나에서 **읽어 주기 책을 고를 때만** 기능어 목록을 뺀 뜻 낱말에서 아는 비율을 본다(기준 95%).
 * - 혼자 읽기·같이 읽기·「한 권 더」의 적합도(98%·95%)는 이 함수를 쓰지 않는다 — book-reads.bookCoverage 그대로.
 * - 목록은 어드민이 정한 파일(scripts/play/own-stories/read-aloud-function-words.json)과 같은 낱말이다.
 *   파일이 저장소에 있으면 read-aloud-fit.test 가 같은지 확인한다.
 */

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
 * 굽은 따옴표는 곧은 따옴표로, dog's·don't 는 한 토큰, 원형은 -es·-s 만.
 */
const tokens = (text: string) => text.toLowerCase().replace(/[’']/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []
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
