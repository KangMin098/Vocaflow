// apps/web/src/lib/library/book-illustration-status.ts
/** Cover art and picture-book flags are not evidence of reviewed reader illustrations. */
export interface BookIllustrationStatus {
  status: 'complete' | 'in_progress'
  chapters: number
  total: number | null
  representative: boolean
  edition: 'base' | 'film'
}

export interface IllustrationChapterEvidence {
  chapter: number
  basis?: string
  pages: readonly unknown[]
}

export function summarizeBookIllustrations(editions: readonly { style: 'base' | 'film'; chapters: readonly IllustrationChapterEvidence[] }[], total: number | null): BookIllustrationStatus | null {
  const summaries = editions.map(({ style, chapters }) => {
    const available = chapters.filter(chapter => chapter.pages.length > 0 && Number.isInteger(chapter.chapter) && chapter.chapter > 0)
    const indices = new Set(available.map(chapter => chapter.chapter))
    const representative = available.some(chapter => chapter.basis === 'representative')
    const typeset = new Set(available.filter(chapter => chapter.basis === 'typeset').map(chapter => chapter.chapter))
    const complete = total != null && Number.isInteger(total) && total > 0 && !representative &&
      Array.from({ length: total }, (_, index) => index + 1).every(index => typeset.has(index))
    return { status: complete ? 'complete' as const : 'in_progress' as const, chapters: indices.size, total, representative, edition: style }
  }).filter(summary => summary.chapters > 0)
  return summaries.sort((a, b) => Number(b.status === 'complete') - Number(a.status === 'complete') || b.chapters - a.chapters)[0] ?? null
}

export function illustrationLabel(status: BookIllustrationStatus): string {
  return status.status === 'complete' ? '삽화 완료' : '삽화 진행 중'
}
