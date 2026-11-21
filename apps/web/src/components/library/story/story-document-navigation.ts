// apps/web/src/components/library/story/story-document-navigation.ts
// 위치 저장이 성공한 회차 이동은 새 문서로 연다. Next Server Action/RSC 갱신 큐에 같은 이동을 다시 맡기지 않는다.
const READER_DOCUMENT_HREF = /^\/library\/stories\/lsr_[0-9a-f]{32}\?unit=(?:0|[1-9][0-9]{0,3})$/

export function navigateStoryDocument(href: unknown, assign?: (href: string) => void): boolean {
  if (typeof href !== 'string' || href.trim() !== href || !READER_DOCUMENT_HREF.test(href)) return false
  if (assign) assign(href)
  else if (typeof window !== 'undefined') window.location.assign(href)
  else return false
  return true
}
