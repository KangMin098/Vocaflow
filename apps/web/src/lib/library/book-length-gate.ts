// apps/web/src/lib/library/book-length-gate.ts
export const MIN_TEXT_BOOK_WORDS = 3000

export function bookLengthPublishBlock(
  wordCount: number | null,
  pictureBookSource: boolean,
  inlineIllustrations: unknown,
): { error: 'BookLengthGate'; message: string } | null {
  if (pictureBookSource && (wordCount ?? 0) > 0 && Array.isArray(inlineIllustrations) && inlineIllustrations.length > 0) return null
  if (wordCount != null && wordCount >= MIN_TEXT_BOOK_WORDS) return null
  return {
    error: 'BookLengthGate',
    message: wordCount == null
      ? '본문 단어 수를 측정한 뒤 도서 발행을 검토하세요.'
      : `본문 ${wordCount.toLocaleString('ko-KR')}단어 · 단독 도서는 ${MIN_TEXT_BOOK_WORDS.toLocaleString('ko-KR')}단어 이상이어야 합니다. 짧은 글 또는 모음집으로 검토하세요.`,
  }
}
