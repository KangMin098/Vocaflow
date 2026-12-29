// apps/web/src/lib/play-content/friend-books.ts
// 만남(MeetMoment) 뒤 「새 친구의 책」 고리. 콘텐츠가 개발에 연 캐릭터 책만 둔다(보드 §95 — lum · vox 2권, 혼자 읽기 · 열린 바다).
// 나머지 열 권은 쪽 고침 · 쓰임 판정이 끝나면 여기에 더한다. 없는 아이는 null — 부모는 고리를 그리지 않는다.
// 화면 잇기(만남 끝 → 책장의 그 책 열기)는 책장 열기가 KidsApp 안에 있어 다음 묶음에서 이 함수를 부른다.

export const FRIEND_BOOKS: Readonly<Record<string, string>> = {
  lum: '1b8e569a-1795-4400-93e8-f5fbac0b5724',
  vox: '73aabd9e-db8c-4a27-97dc-c22baeeb0f53',
}

/** 새로 만난 친구의 책 id. 아직 열리지 않았거나 책장(books)에 없으면 null */
export function friendBookOf(who: string, books?: readonly { id: string }[]): string | null {
  const id = FRIEND_BOOKS[who] ?? null
  if (!id || (books && !books.some(book => book.id === id))) return null
  return id
}
