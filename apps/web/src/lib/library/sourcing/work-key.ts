// apps/web/src/lib/library/sourcing/work-key.ts
// 작품 키 = 정규화 제목 + 저자 성. 같은 작품의 판본(PG·SE·Lit2Go…)을 묶고 기존 보유와 대조한다.
// 설계 §5.3

const EDITION_NOISE =
  /\b(illustrated|unabridged|abridged|complete|annotated|edition|volume \d+|vol\.? ?\d+)\b/gi

export function normalizeWorkTitle(title: string): string {
  let t = title.normalize('NFKD').replace(/[̀-ͯ]/g, '')
  t = t.split(/[:;]|\s[—–-]\s|\(|\[/)[0] ?? t // 부제·괄호 판 표기 제거
  t = t.toLowerCase().replace(EDITION_NOISE, ' ')
  t = t.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  t = t.replace(/^(the|a|an) /, '')
  return t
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

export function workKey(title: string, author: string | null): string {
  return `${normalizeWorkTitle(title)}|${authorSurname(author)}`
}

/** 본문 판본 우선순위(작을수록 우선) — SE > Gutenberg > Wikisource > Lit2Go */
export const EDITION_PRIORITY: Record<string, number> = {
  standard_ebooks: 0,
  gutenberg: 1,
  wikisource: 2,
  lit2go: 3,
}
export const TEXT_EDITION_SOURCES = new Set(Object.keys(EDITION_PRIORITY))
