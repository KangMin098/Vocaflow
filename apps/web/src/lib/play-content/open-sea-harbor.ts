// apps/web/src/lib/play-content/open-sea-harbor.ts
// 57차 — 열린 바다 항구 차림(순수 함수). 들머리 책장(open-sea-shelf)의 책을 콘텐츠 차림표(33차 shelf-menu → open-sea-menu-r33.generated.json)
// 주제 차례대로 배(주제) × 칸(단계 1~4)에 놓는다. 칸 안 차례 = 차림표 차례. 차림표에 없는 책은 항구에 놓지 않고 수만 센다(dropped).
// 「읽은 뒤 한 가지」: 그림 물음 하나(보기 = 그 책의 쪽 그림, 섞은 차례 · 채점 없음) + 다시 말하기 틀(문장 머리 · 녹음·점수 없음).
// 몇 권 · 읽은 것 · 남은 것은 어디에도 담지 않는다. 읽은 양은 보상에 들어가지 않는다.
import type { OpenSeaStage } from '@/lib/play-factory/open-sea-stage'
import type { OpenSeaShelfBook } from './open-sea-shelf'

/** 차림표 사본(open-sea-menu-build.mjs 가 만든다) */
export interface OpenSeaMenu {
  menu: readonly { theme: string; stages: readonly (readonly string[])[] }[]
  after: Readonly<Record<string, OpenSeaAfterReadSource>>
}
export interface OpenSeaAfterReadSource { page: number; question: string; frame: string; hints: readonly string[] }

export type OpenSeaHarborBook = { id: string; title: string; cover: string }
/** OpenHarbor 의 HarborTheme 와 같은 모양 — levels[0] = 물결 하나 … levels[3] = 물결 넷 */
export type OpenSeaHarborTheme = { id: string; label: string; picture: string; levels: OpenSeaHarborBook[][] }

/** 차림표 주제 id → 항구 배(plan.ts THEMES 의 id · 읽어 주는 영어 이름 · 돛 그림 낱말) */
export const OPEN_SEA_HARBOR_THEMES: Readonly<Record<string, { id: string; label: string; word: string }>> = {
  animals: { id: 'animals', label: 'Animals', word: 'dog' },
  family_friends: { id: 'family', label: 'Family and friends', word: 'family' },
  vehicles: { id: 'vehicles', label: 'Things that go', word: 'car' },
  nature: { id: 'nature', label: 'Nature', word: 'tree' },
  food: { id: 'food', label: 'Food', word: 'cake' },
  stem: { id: 'stem', label: 'How things work', word: 'rocket' },
  feelings: { id: 'feelings', label: 'Feelings', word: 'happy' },
  school_play: { id: 'play', label: 'Play and school', word: 'school' },
  home_town: { id: 'home', label: 'Home and town', word: 'home' },
  folk_tale: { id: 'tales', label: 'Old tales', word: 'castle' },
}

const STAGES: readonly OpenSeaStage[] = [1, 2, 3, 4]

/**
 * 책장 책을 차림표 차례로 배·칸에 놓는다. 단계는 책장 책의 단계(앱이 잰 값)를 따른다 — 차림표와 단계가 달라도 앱 단계 칸에 놓는다.
 * picture(word) 는 돛 그림 주소(없으면 null → 그 주제 첫 책 표지). 책이 하나도 없는 주제는 뺀다. 한 책은 한 배에만.
 */
export function openSeaHarbor(shelf: readonly OpenSeaShelfBook[], menu: OpenSeaMenu, picture: (word: string) => string | null): { themes: OpenSeaHarborTheme[]; dropped: number } {
  const byId = new Map(shelf.map(book => [book.id, book]))
  const placed = new Set<string>()
  const themes: OpenSeaHarborTheme[] = []
  for (const row of menu.menu) {
    const meta = OPEN_SEA_HARBOR_THEMES[row.theme]
    if (!meta || themes.some(t => t.id === meta.id)) continue
    const levels: OpenSeaHarborBook[][] = STAGES.map(() => [])
    for (const ids of row.stages) for (const id of ids) {
      const book = byId.get(id)
      if (!book || placed.has(id)) continue
      placed.add(id)
      levels[STAGES.indexOf(book.stage)].push({ id: book.id, title: book.title, cover: book.cover })
    }
    const first = levels.flat()[0]
    if (!first) continue
    themes.push({ id: meta.id, label: meta.label, picture: picture(meta.word) ?? first.cover, levels })
  }
  return { themes, dropped: shelf.filter(book => !placed.has(book.id)).length }
}

/** 아이에게 가는 「읽은 뒤 한 가지」 한 권치 — 어느 그림이 물음의 쪽인지는 담지 않는다(채점할 길이 없다). */
export interface OpenSeaAfterRead { question: string; pictures: string[]; retell: { lines: string[]; hints: string[] } }

/** 문자열 → 0 이상 정수(같은 책 → 같은 섞음) */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** 같은 씨앗 → 같은 차례로 섞는다(Fisher–Yates · 작은 선형 합동 난수) */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items]
  let s = seed >>> 0
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 틀(「… ___. … ___.」)을 문장으로 나눈다 — 문장 끝(. ! ? 뒤 닫는 따옴표까지)에서 자르고 다섯까지. 빈칸 문장이 하나도 없으면 빈 배열. */
export function retellLines(frame: string): string[] {
  const lines = frame.split(/(?<=[.!?]["”’]?)\s+/).map(line => line.trim()).filter(Boolean).slice(0, 5)
  return lines.some(line => line.includes('___')) ? lines : []
}

/**
 * 한 권의 「읽은 뒤 한 가지」를 만든다. illustrations = 원서 삽화(idx 순으로 놓아 picture_q.page 가 가리킨다),
 * pages = 아이가 읽은 쪽 그림(다른 보기는 여기서 고른다 — 표지·로고 쪽이 보기로 나오지 않게). 물음 쪽 그림이 없거나 보기가 둘이 안 되거나
 * 틀에 빈칸 문장이 없으면 null(그 책은 읽은 뒤 화면을 건너뛴다).
 */
export function openSeaAfterRead(bookId: string, source: OpenSeaAfterReadSource | undefined, illustrations: readonly { url?: string; idx?: number }[], pages: readonly { image: string }[]): OpenSeaAfterRead | null {
  if (!source) return null
  const sorted = [...illustrations].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const target = sorted[source.page]?.url
  if (!target || !/^https?:\/\//.test(target)) return null
  const others = [...new Set(pages.map(page => page.image))].filter(image => image !== target && /^https?:\/\//.test(image))
  if (!others.length) return null
  // 다른 보기 둘: 물음 쪽에서 가장 멀리 떨어진 쪽부터(비슷한 옆 쪽이 보기로 붙지 않게)
  const at = pages.findIndex(page => page.image === target)
  const from = at >= 0 ? at : Math.min(source.page, pages.length - 1)
  const far = others.map(image => ({ image, d: Math.abs(pages.findIndex(page => page.image === image) - from) }))
    .sort((a, b) => b.d - a.d || a.image.localeCompare(b.image)).slice(0, 2).map(o => o.image)
  const lines = retellLines(source.frame)
  if (!lines.length) return null
  return {
    question: source.question,
    pictures: seededShuffle([target, ...far], hash(bookId)),
    retell: { lines, hints: [...new Set(source.hints)].slice(0, 6) },
  }
}
