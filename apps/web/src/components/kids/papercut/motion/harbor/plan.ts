// apps/web/src/components/kids/papercut/motion/harbor/plan.ts
// 열린 바다의 항구 — 주제 하나가 배 하나(열), 단계 하나가 책장 한 칸(넷). 차림은 콘텐츠의 표(주제 × 단계)를 부모가 넘긴다.
// 몇 권 있는지 · 몇 권 읽었는지 · 얼마나 남았는지를 어디에도 보이지 않는다. 읽은 책을 표시하거나 뒤로 보내지 않는다.
export type HarborBook = { id: string; title: string; cover: string }
/** levels[0] = 물결 하나(가장 쉬움) … levels[3] = 물결 넷 */
export type HarborTheme = { id: string; /** 읽어 주는 이름(영어). 화면에는 쓰지 않는다 */ label: string; /** 돛에 붙는 그림 */ picture: string; levels: readonly (readonly HarborBook[])[] }
/** 콘텐츠 차림표의 주제 열과 돛 그림의 후보(낱말 그림). 부모가 다른 그림을 넘겨도 된다 */
export const THEMES = [
  { id: 'animals', label: 'Animals', word: 'dog' }, { id: 'family', label: 'Family and friends', word: 'family' }, { id: 'vehicles', label: 'Things that go', word: 'car' }, { id: 'nature', label: 'Nature', word: 'tree' }, { id: 'food', label: 'Food', word: 'cake' },
  { id: 'stem', label: 'How things work', word: 'rocket' }, { id: 'feelings', label: 'Feelings', word: 'happy' }, { id: 'play', label: 'Play and school', word: 'school' }, { id: 'home', label: 'Home and town', word: 'home' }, { id: 'tales', label: 'Old tales', word: 'castle' },
] as const
export const HULLS = [0xf0a35c, 0xe88a86, 0xe06a5a, 0x7dbb6a, 0xf2c14e, 0x6aa6d6, 0xd98ac0, 0x62bfae, 0xb08a6a, 0x9a86d4] as const
/** 배가 닿는 자리(1280 × 800 판). 앞줄부터 채운다. 가운데 정렬이라 수가 적어도 빈자리처럼 보이지 않는다 */
export function berths(n: number): { x: number; y: number; k: number }[] {
  const count = Math.min(10, Math.max(0, n)), front = Math.min(5, Math.ceil(count / 2)), back = count - front
  const row = (m: number, mid: number, gap: number, y: number, k: number) => Array.from({ length: m }, (_, i) => ({ x: mid + (i - (m - 1) / 2) * gap, y, k }))
  return [...row(front, 744, 208, 612, 0.6), ...row(back, 640, 204, 442, 0.5)]
}
/** 책이 있는 주제만 배를 댄다 */
export const moored = (themes: readonly HarborTheme[]): HarborTheme[] => themes.filter(t => t.levels.some(l => l.length > 0)).slice(0, 10)
