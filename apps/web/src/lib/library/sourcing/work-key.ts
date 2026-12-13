// apps/web/src/lib/library/sourcing/work-key.ts
// 작품 키 = 정규화 제목 + 저자 성. 같은 작품의 판본(PG·SE·LibriVox…)을 묶고 기존 보유와 대조한다.
// 설계 §5.3
//
// 제목 = 머리 + 꼬리 조각(`:` `;` ` - ` 뒤 부제 · `(…)` `[…]` 괄호).
// - workKey: 머리 + 권·편·속편 표지만(「Part 2」「ONCE AGAIN!」). 고전 부제(「: A Novel」)·판 표기는 버린다.
// - fullWorkKey: 부제도 살린다(판 표기·장르 부제·표지 아닌 괄호는 버림). 카탈로그 묶기(catalog/dedupe)가
//   같은 소스 안에서 머리가 같은 서로 다른 제목(「Cat & Dog: Where Is Cat」·「Cat & Dog: Dog Is Cold」)을 볼 때 쓴다.

const EDITION_NOISE =
  /\b(illustrated|unabridged|abridged|complete|annotated|edition|volume \d+|vol\.? ?\d+)\b/gi

interface TitleSegment {
  kind: 'sub' | 'paren'
  /** 비교용 — 소문자 · 영숫자 밖은 공백 */
  m: string
  raw: string
}

const SEPARATOR = /[:;]|\s[—–-]\s|[([]/g
const LEADING_SUB_SEPARATOR = /^(?:[:;]|\s[—–-]\s)/

/** 괄호 안의 ` - ` 는 괄호를 끊지 않는다(「(6 - 9 years old)」 는 괄호 하나). 닫는 괄호 뒤 글은 부제로 본다. */
function splitTitle(title: string): { head: string; segments: TitleSegment[] } {
  SEPARATOR.lastIndex = 0
  const first = SEPARATOR.exec(title)
  if (!first) return { head: title, segments: [] }
  const segments: TitleSegment[] = []
  const push = (kind: TitleSegment['kind'], raw: string) => {
    const m = raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (m) segments.push({ kind, m, raw })
  }
  let i = first.index
  while (i < title.length) {
    const ch = title[i]
    if (ch === '(' || ch === '[') {
      const end = title.indexOf(ch === '(' ? ')' : ']', i + 1)
      push('paren', title.slice(i + 1, end < 0 ? title.length : end))
      i = end < 0 ? title.length : end + 1
      continue
    }
    const sep = LEADING_SUB_SEPARATOR.exec(title.slice(i))
    const start = i + (sep ? sep[0].length : 0)
    SEPARATOR.lastIndex = start
    const next = SEPARATOR.exec(title)
    const stop = next ? next.index : title.length
    push('sub', title.slice(start, stop))
    i = stop
  }
  return { head: title.slice(0, first.index), segments }
}

const NUMBER_WORD = '(one|two|three|four|five|six|seven|eight|nine|ten|[ivx]+)'
const VOLUME_WORD_MARKER = new RegExp(`^(part|pt|book|chapter|episode|season) ${NUMBER_WORD}\\b`)

/**
 * 권·편 표지 — 「Part 2」「Book1」「Chapter 3」「Level 4」「(2)」.
 * 「Volume N」 은 EDITION_NOISE 가 지우는 판 분책이라 넣지 않는다. 연도(4자리 「(1972)」)도 넣지 않는다 — 판 표기다.
 */
function isVolumeMarker(m: string): boolean {
  return (
    /^(part|pt|book|chapter|ch|episode|ep|season|level|no|number) ?\d+\b/.test(m) ||
    VOLUME_WORD_MARKER.test(m) ||
    /^\d{1,3}$/.test(m)
  )
}

/** 속편 표지 — 「ONCE AGAIN!」「(Again!)」「Captain X Returns」. 「(a.k.a. … Returns)」 같은 다른 표제는 아니다. */
function isSequelMarker(m: string): boolean {
  if (/^(a k a|aka)\b/.test(m)) return false
  return /^(\w+ ){0,3}(again|returns|strikes back)$/.test(m) || /^(continued|continuation|sequel)$/.test(m)
}

/** 판 표기 부제 — 같은 작품의 다른 판(삽화판·축약·번역·오디오…) */
function isEditionNote(m: string): boolean {
  return /\b(edition|ed|version|abridged|unabridged|illustrated|annotated|complete|adaptation|adapted|retold|translation|translated|audio|bilingual)\b/.test(m)
}

/** 고전의 장르 부제·대체 표제 — 「A Novel」「A Tale of …」「Or, The Modern Prometheus」「The Story of …」 */
function isGenreSubtitle(m: string): boolean {
  return (
    /^(or|being)\b/.test(m) ||
    /^(a|an|the) (\w+ )?(novel|romance|tale|story|play|poem|comedy|tragedy|drama|narrative|sketch|history|biography|memoir|fable|study|fantasy|mystery|record|chronicle)\b/.test(m)
  )
}

function cleanTitle(t: string): string {
  t = t.toLowerCase().replace(EDITION_NOISE, ' ')
  t = t.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  return t.replace(/^(the|a|an) /, '')
}

function titleWith(title: string, keep: (s: TitleSegment) => boolean): string {
  const { head, segments } = splitTitle(title.normalize('NFKD').replace(/[̀-ͯ]/g, ''))
  if (!cleanTitle(head)) return '' // 「(Creating) …」 처럼 머리가 비면 키 없음
  return cleanTitle([head, ...segments.filter(keep).map((s) => s.raw)].join(' '))
}

/**
 * 작품 제목 정규화 — 부제·괄호 판 표기는 버리되 권·편·속편 표지는 남긴다.
 * 「Pride and Prejudice: A Novel」 = 「Pride and Prejudice」 · 「Annual Haircut Day - ONCE AGAIN!」 ≠ 「Annual Haircut Day」.
 */
export function normalizeWorkTitle(title: string): string {
  return titleWith(title, (s) => isVolumeMarker(s.m) || isSequelMarker(s.m))
}

/**
 * 부제를 살린 제목 — 같은 머리를 쓰는 시리즈 권을 가른다.
 * 판 표기·고전 장르 부제는 여전히 버리고, 괄호는 권·편·속편 표지만 남긴다(「(version 2)」「[1947 ed.]」「(Series #8)」 버림).
 */
export function fullWorkTitle(title: string): string {
  return titleWith(
    title,
    (s) => isVolumeMarker(s.m) || isSequelMarker(s.m) || (s.kind === 'sub' && !isEditionNote(s.m) && !isGenreSubtitle(s.m)),
  )
}

/** 'Baum, L. Frank (Lyman Frank)' · 'L. Frank Baum' → 'baum' */
export function authorSurname(author: string | null): string {
  if (!author) return ''
  const a = author.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, '').trim()
  let surname: string
  if (a.includes(',')) surname = a.split(',')[0] ?? ''
  else {
    const parts = a.split(/\s+/).filter((p) => !/^(jr|sr|ii|iii)\.?$/i.test(p))
    surname = parts[parts.length - 1] ?? ''
  }
  return surname.toLowerCase().replace(/[^a-z]/g, '')
}

/** 같은 작품의 다른 표제(판마다 제목이 다른 작품) — 정규화 키 → 대표 키. 눈으로 확인한 것만 넣는다. */
export const WORK_ALIASES: Record<string, string> = {
  'peter pan|barrie': 'peter and wendy|barrie',
  'count of monte cristo|maquet': 'count of monte cristo|dumas', // PG 1184 저자 칸 「Dumas and Maquet」
}

export function workKey(title: string, author: string | null): string {
  const k = `${normalizeWorkTitle(title)}|${authorSurname(author)}`
  return WORK_ALIASES[k] ?? k
}

/** 부제를 살린 작품 키(fullWorkTitle). 부제가 없거나 다 버려지는 제목이면 workKey 와 같다. */
export function fullWorkKey(title: string, author: string | null): string {
  const k = `${fullWorkTitle(title)}|${authorSurname(author)}`
  return WORK_ALIASES[k] ?? k
}

/**
 * 긴 원제 ↔ 짧은 통용 제목(「Gulliver's Travels into Several Remote Nations…」 ↔ 「Gulliver's Travels」).
 * 같은 저자이고 짧은 쪽(2낱말 이상)이 긴 쪽의 낱말 단위 접두이면 같은 작품으로 본다.
 * 「Short Fiction」「Poetry」 같은 모음 표제는 접두가 아니므로 걸리지 않는다.
 */
export function isTitlePrefixWork(shortKey: string, longKey: string): boolean {
  const [st, sa] = shortKey.split('|')
  const [lt, la] = longKey.split('|')
  if (!st || !lt || !sa || sa !== la || st === lt) return false
  if (st.split(' ').length < 2) return false
  return lt.startsWith(st + ' ')
}

/** 본문 판본 우선순위(작을수록 우선) — SE > Gutenberg > Wikisource */
export const EDITION_PRIORITY: Record<string, number> = {
  standard_ebooks: 0,
  gutenberg: 1,
  wikisource: 2,
}
export const TEXT_EDITION_SOURCES = new Set(Object.keys(EDITION_PRIORITY))
