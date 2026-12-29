// apps/web/src/lib/play-content/story-anime.ts
// 63차 4 · 64차 4B — 섬 1~6 이야기 쪽을 애니 결 그림(papercut/story-anime)으로 보인다. PLAY_FRIENDS === '1' 일 때 서버가 켠다(enabled).
// 표시 전용: DB · 꾸러미 · 해시는 그대로. 표(story-anime.generated.json)에 있는 책 · 쪽 번호(idx+1) · 쪽 글(alt)이 모두 맞을 때만 바꾼다.
// 그림이 없는 쪽 · 글이 바뀐 쪽 · 스위치 꺼짐 → 옛 쪽 그대로.
import raw from './story-anime.generated.json'

type Table = Record<string, { source: string; pages: Record<string, { text: string; src: string }> }>
const TABLE = (raw as { books: Table }).books
const normalize = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")

type Ill = { url?: string; alt?: string; idx?: number }

/** 한 쪽의 애니 그림 주소. 없거나 맞지 않으면 null */
export function storyAnimePage(bookId: string, page: number, text: string | undefined, table: Table = TABLE): string | null {
  const item = table[bookId]?.pages[String(page)]
  if (!item) return null
  return text === undefined || normalize(item.text) === normalize(text) ? item.src : null
}

/** 책의 삽화 목록에 애니 그림을 입힌다(쪽 번호 = idx+1, 없으면 순서+1). 꺼져 있으면 그대로 돌려준다 */
export function animeIllustrations<T extends Ill>(bookId: string, ills: readonly T[], enabled: boolean, table: Table = TABLE): T[] {
  if (!enabled || !table[bookId]) return [...ills]
  return ills.map((ill, i) => {
    const page = (Number.isInteger(ill.idx) ? (ill.idx as number) : i) + 1
    const src = storyAnimePage(bookId, page, ill.alt ?? undefined, table)
    return src ? { ...ill, url: src } : ill
  })
}
