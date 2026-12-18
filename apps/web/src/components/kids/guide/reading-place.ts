// apps/web/src/components/kids/guide/reading-place.ts
import type { GuideBook } from './guide-types'

// 마지막으로 펼친 쪽만 보관한다. 완독·학습 점수는 서버 기록과 분리한다.
function key(book: GuideBook, child: string) {
  return 'everyen:reading-page:v1:' + child + ':' + book.id + ':' + book.revision
}
export function rememberPage(book: GuideBook, child: string, page: number) {
  try { localStorage.setItem(key(book, child), String(page)) } catch { /* private browsing */ }
}
export function lastPage(book: GuideBook, child: string) {
  try {
    const raw = localStorage.getItem(key(book, child))
    const page = Number(raw)
    return raw !== null && Number.isInteger(page) && page >= 0 && page < book.pages.length ? page : null
  } catch { return null }
}
