// apps/web/src/lib/play-factory/book-shelf.ts
// /admin/play 「도서 선반」 — 유닛을 고르면 카탈로그(library_seed_catalog · curation_meta.storyweaver)에서
// 주제·낱말·레벨에 맞는 후보를 고르고, 은행에 들어온 책은 아는 낱말 비율로 판(원문 / Play 판 / 그림 산책)을 추천한다.
// StoryWeaver 설계 §4.2. 모두 조회 때 계산한다 — 점수·비율·추천을 DB 에 저장하지 않는다.

import { knowledgeWords } from '../play-content/word-tokens'

/** 유닛 → 맞는 StoryWeaver 분류. 낱말 겹침이 없을 때 주제로 고르는 근거다. */
export const PLAY_SHELF_TOPICS: Readonly<Record<string, readonly string[]>> = {
  'sky-things': ['Science & Nature', 'Read-Aloud Stories'],
  colors: ['Art & Music', 'Read-Aloud Stories'],
  numbers: ['Maths', 'Read-Aloud Stories'],
  animals: ['Animal Stories', 'Science & Nature'],
}

/** V0 아이에게 맞는 StoryWeaver 레벨 — 5 = Emergent(그림 위주), 1, 2. */
export const PLAY_SHELF_LEVELS = ['5', '1', '2'] as const

export interface ShelfCatalogRow {
  source_id: string
  title: string
  sw: {
    level?: string | null
    categories?: string[] | null
    derivation?: string | null
    reads?: number | null
    emergent?: boolean | null
    korean_editions?: { slug: string; title: string }[] | null
  } | null
}

export interface ShelfCandidate {
  sourceId: string
  title: string
  level: string
  reads: number
  derivation: string
  categories: string[]
  wordHits: string[]
  categoryHits: string[]
  koreanEditions: number
  /** 은행(library_books)에 이미 있으면 그 책 id */
  bookId: string | null
  score: number
}

/** 제목 낱말 — 소문자, 끝 s 하나를 떼어 단·복수를 맞춘다(cats → cat). */
export function titleWords(title: string): Set<string> {
  const out = new Set<string>()
  // 앎 판정(knowledgeWords) — 유닛 낱말과 겹침: 줄임꼴은 풀어 부분마다(Pip's → pip), 굽은 따옴표도 같게.
  for (const raw of knowledgeWords(title)) {
    out.add(raw)
    if (raw.length > 3 && raw.endsWith('s')) out.add(raw.slice(0, -1))
  }
  return out
}

/**
 * 후보 순위. 낱말 겹침 > 주제 분류 > Original > 낮은 레벨 > 읽음 수.
 * 레벨이 V0 범위 밖이거나 겹침·주제가 하나도 없는 책은 넣지 않는다.
 */
export function rankShelfCandidates(
  unit: { words: readonly string[]; topics: readonly string[] },
  rows: readonly ShelfCatalogRow[],
  bank: ReadonlyMap<string, string>,
  limit = 30,
): ShelfCandidate[] {
  const words = new Set(unit.words.map((w) => w.toLowerCase()))
  const topics = new Set(unit.topics)
  const out: ShelfCandidate[] = []
  for (const row of rows) {
    const level = row.sw?.level ?? ''
    if (!(PLAY_SHELF_LEVELS as readonly string[]).includes(level)) continue
    const categories = row.sw?.categories ?? []
    const wordHits = [...titleWords(row.title)].filter((w) => words.has(w)).sort()
    const categoryHits = categories.filter((c) => topics.has(c))
    if (wordHits.length === 0 && categoryHits.length === 0) continue
    const reads = row.sw?.reads ?? 0
    const derivation = row.sw?.derivation ?? 'unknown'
    const score =
      wordHits.length * 30 +
      categoryHits.length * 10 +
      (derivation === 'original' ? 8 : 0) +
      (level === '5' || level === '1' ? 6 : 3) +
      Math.log10(reads + 1) * 2
    out.push({
      sourceId: row.source_id,
      title: row.title,
      level,
      reads,
      derivation,
      categories,
      wordHits,
      categoryHits,
      koreanEditions: row.sw?.korean_editions?.length ?? 0,
      bookId: bank.get(row.source_id) ?? null,
      score: Math.round(score * 10) / 10,
    })
  }
  return out.sort((a, b) => b.score - a.score || b.reads - a.reads || a.sourceId.localeCompare(b.sourceId)).slice(0, limit)
}

export type PlayEditionChoice = 'original' | 'play_edition' | 'picture_walk'

export interface BookFit {
  /** 내용어 토큰 수(기능어는 어휘 표에 없다) */
  tokens: number
  knownTokens: number
  /** 0~1 */
  knownRatio: number
  unitHits: string[]
  unknown: { lemma: string; frequency: number }[]
  recommend: PlayEditionChoice
  /** 개작(Play 판·그림 산책)을 막는 사유 — CC BY-SA·ND·NC 등 */
  adaptationBlocked: string | null
}

export const ORIGINAL_MIN_RATIO = 0.95
export const PLAY_EDITION_MIN_RATIO = 0.6

/** 개작 가능한 라이선스인지 — CC BY 만 허용. SA(같은 조건 재공개)·ND(변경 금지)·NC 는 막는다. */
export function adaptationBlockedReason(license: string | null | undefined): string | null {
  const l = (license ?? '').toUpperCase()
  if (!l) return '라이선스를 모른다'
  if (/\bND\b|NO ?DERIV/.test(l)) return `변경 금지 라이선스(${license})`
  if (/\bSA\b|SHARE ?ALIKE/.test(l)) return `같은 조건 재공개 라이선스(${license}) — 개작 배정 금지`
  if (/\bNC\b|NON ?COMMERCIAL/.test(l)) return `비영리 라이선스(${license})`
  if (/^CC BY \d/.test(l) || l === 'CC BY' || /^CC-BY-\d/.test(l)) return null
  return `확인하지 않은 라이선스(${license})`
}

/**
 * 책 낱말을 아는 낱말(Play 핵심 낱말 + 그 레벨까지의 사전 낱말)과 대조해 판을 추천한다.
 * 95% 이상 → 원문, 60% 이상 → Play 판(낱말을 범위 안으로 다시 쓴다), 그 밖·글 없는 책 → 그림 산책.
 * 개작이 막힌 책은 원문만 추천하고 사유를 남긴다.
 */
export function measureBookFit(
  vocabulary: readonly { lemma: string; frequency: number }[],
  known: ReadonlySet<string>,
  unitWords: readonly string[],
  license: string | null,
): BookFit {
  const merged = new Map<string, number>()
  for (const { lemma, frequency } of vocabulary) {
    const key = lemma.toLowerCase()
    merged.set(key, Math.max(merged.get(key) ?? 0, frequency))
  }
  let tokens = 0
  let knownTokens = 0
  const unknown: { lemma: string; frequency: number }[] = []
  for (const [lemma, frequency] of merged) {
    tokens += frequency
    if (known.has(lemma)) knownTokens += frequency
    else unknown.push({ lemma, frequency })
  }
  unknown.sort((a, b) => b.frequency - a.frequency || a.lemma.localeCompare(b.lemma))
  const knownRatio = tokens ? knownTokens / tokens : 0
  const unitHits = unitWords.filter((w) => merged.has(w.toLowerCase()))
  const adaptationBlocked = adaptationBlockedReason(license)
  const ideal: PlayEditionChoice =
    tokens > 0 && knownRatio >= ORIGINAL_MIN_RATIO ? 'original' : tokens > 0 && knownRatio >= PLAY_EDITION_MIN_RATIO ? 'play_edition' : 'picture_walk'
  return {
    tokens,
    knownTokens,
    knownRatio: Math.round(knownRatio * 1000) / 1000,
    unitHits,
    unknown: unknown.slice(0, 20),
    recommend: adaptationBlocked ? 'original' : ideal,
    adaptationBlocked,
  }
}
