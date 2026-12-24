// apps/web/src/lib/play-factory/book-adapter.ts
// 책 어댑터 — 승인된 책 꾸러미 + 원문 책(보관 삽화·원문 글) → Play book 활동.
// 원문 글은 바꾸지 않는다(쪽 음성은 원문 글을 Play 음성 공정으로 읽은 것). 그림 속 낱말은 Play 핵심 낱말(CONTENT_WORDS)만,
// 위치(핫스팟)는 사람이 배치 파일에서 정한다. 자산은 /kids/media/books/<slug>/ 로컬 파일만(오프라인 해시 대상).
import { CONTENT_WORDS, type CurriculumWord } from '@/app/kids/_data/content-words'
import { isKidsAsset, type KidsActivity, type KidsWord } from '@/components/kids/contracts'
import { knowledgeWords } from '../play-content/word-tokens'

export const BOOK_MEDIA_ROOT = '/kids/media/books'
export const BOOK_INSTRUCTION_AUDIO = '/kids/media/curriculum/guide-book.wav'
export const PLACEMENT_SCHEMA = 'vocaflow/play-book-placement@1'

export interface PagePlacement {
  /** 원문 쪽 번호(0부터) */
  page: number
  /** 그림 속 Play 핵심 낱말과 위치(%, 10~90) */
  spots: { word: string; x: number; y: number }[]
}

export interface BookPlacement {
  schema: typeof PLACEMENT_SCHEMA
  book_id: string
  bundle_id: string
  bundle_revision: number
  /** 파일 경로용 짧은 이름 [a-z0-9-] */
  slug: string
  /** 검수자가 위치를 확인했으면 true — 초안은 false */
  reviewed: boolean
  pages: PagePlacement[]
}

export function bookSlug(title: string, bookId: string): string {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  return `${base || 'book'}-${bookId.slice(0, 8)}`
}

const isContentWord = (w: string): w is CurriculumWord => Object.prototype.hasOwnProperty.call(CONTENT_WORDS, w)

/** 초안 — 쪽 글에 나온 Play 핵심 낱말을 가운데(50,50)에 둔다. 검수자가 위치를 고치고 reviewed=true 로 바꾼다. */
export function placementDraft(input: { bookId: string; bundleId: string; bundleRevision: number; title: string; pageTexts: readonly string[]; bundleWords: readonly string[] }): BookPlacement {
  return {
    schema: PLACEMENT_SCHEMA,
    book_id: input.bookId,
    bundle_id: input.bundleId,
    bundle_revision: input.bundleRevision,
    slug: bookSlug(input.title, input.bookId),
    reviewed: false,
    pages: input.pageTexts.map((text, page) => {
      // 앎 판정(knowledgeWords) — 핵심 낱말인가: 줄임꼴은 풀어 부분마다(Pip's → pip), 굽은 따옴표도 같게.
      const found = [...new Set(knowledgeWords(text).flatMap((w) => [w, w.replace(/s$/, '')]).filter(isContentWord))]
      const preferred = found.sort((a, b) => Number(input.bundleWords.includes(b)) - Number(input.bundleWords.includes(a))).slice(0, 3)
      return { page, spots: preferred.map((word, i) => ({ word, x: 30 + i * 20, y: 50 })) }
    }),
  }
}

export function checkPlacement(p: BookPlacement, pageCount: number): string[] {
  const issues: string[] = []
  if (p?.schema !== PLACEMENT_SCHEMA) issues.push(`schema 는 ${PLACEMENT_SCHEMA}`)
  if (!/^[a-z0-9-]{3,60}$/.test(p?.slug ?? '')) issues.push('slug 는 a-z0-9- 3~60자')
  if (p?.reviewed !== true) issues.push('배치 검수 전(reviewed=false) — 그림 속 낱말 위치를 확인하고 true 로')
  const pages = Array.isArray(p?.pages) ? p.pages : []
  if (pages.length !== pageCount || pages.some((pg, i) => pg.page !== i)) issues.push(`쪽 ${pageCount}개가 순서대로 있어야 한다(원문 쪽 생략·재배열 없음)`)
  pages.forEach((pg) => {
    const spots = Array.isArray(pg.spots) ? pg.spots : []
    if (spots.length < 1 || spots.length > 4) issues.push(`${pg.page + 1}쪽: 그림 속 낱말 1~4개`)
    for (const s of spots) {
      if (!isContentWord(s.word)) issues.push(`${pg.page + 1}쪽: "${s.word}" 는 Play 핵심 낱말이 아니다`)
      if (![s.x, s.y].every((v) => Number.isFinite(v) && v >= 10 && v <= 90)) issues.push(`${pg.page + 1}쪽: 위치는 10~90%`)
    }
    if (new Set(spots.map((s) => s.word)).size !== spots.length) issues.push(`${pg.page + 1}쪽: 같은 낱말 중복`)
  })
  return issues
}

export function pageAsset(slug: string, page: number, ext: 'webp' | 'wav'): string {
  return `${BOOK_MEDIA_ROOT}/${slug}/page-${String(page + 1).padStart(2, '0')}.${ext}`
}

/** 배치(검수 완료) + 원문 글 → book 활동. 활동 계약(activityValid)을 통과하지 못하면 throw. */
export function buildBookActivity(input: { placement: BookPlacement; pageTexts: readonly string[]; activityId: string; credit?: { text: string; license: string }; guardian?: { talkKo: string; answerEn: string; missionKo: string } }): Extract<KidsActivity, { kind: 'book' }> {
  const issues = checkPlacement(input.placement, input.pageTexts.length)
  if (issues.length) throw new Error(`배치 파일 오류: ${issues.join(' / ')}`)
  const { slug } = input.placement
  const activity: Extract<KidsActivity, { kind: 'book' }> = {
    id: input.activityId,
    kind: 'book',
    ageBand: 'kids',
    ...(input.credit ? { credit: { text: input.credit.text, license: input.credit.license } } : {}),
    ...(input.guardian ? { guardian: { ...input.guardian } } : {}),
    instruction: '그림을 보며 이야기를 들어요. 그림 속 낱말을 눌러 봐요.',
    instructionAudio: BOOK_INSTRUCTION_AUDIO,
    pages: input.placement.pages.map((pg) => {
      const words: KidsWord[] = pg.spots.map((s) => CONTENT_WORDS[s.word as CurriculumWord])
      return {
        image: pageAsset(slug, pg.page, 'webp'),
        imageAlt: input.pageTexts[pg.page].trim().slice(0, 300) || `${pg.page + 1}쪽 그림`,
        audio: pageAsset(slug, pg.page, 'wav'),
        words,
        hotspots: pg.spots.map((s, wordIndex) => ({ wordIndex, x: s.x, y: s.y })),
      }
    }),
  }
  const valid = isKidsAsset(activity.instructionAudio) && activity.pages.every((page) => page.words.length > 0 && isKidsAsset(page.image) && isKidsAsset(page.audio) && page.hotspots.length > 0 && page.hotspots.every((spot) => spot.wordIndex < page.words.length && spot.x >= 10 && spot.x <= 90 && spot.y >= 10 && spot.y <= 90))
  if (!valid) throw new Error('Play book 활동 계약을 통과하지 못했다')
  return activity
}
