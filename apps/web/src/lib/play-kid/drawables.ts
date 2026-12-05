// apps/web/src/lib/play-kid/drawables.ts
//
// 소리 놀이(segment-design 3막 H)의 「그리지 않아도 되는 낱말」 목록.
// 그림 자산이 없으므로 CSS/SVG 로 바로 그릴 수 있는 색 · 모양 · 수만 둔다.
// 이 목록은 「그릴 수 있는가」만 정한다 — 실제로 쓰는 낱말은 서버에서 `dictionary_kid_core`
// 0층과 `shared_dictionary` 에 둘 다 있는 것만 남긴다(`filterDrawable`).

export type DrawKind = 'color' | 'shape' | 'number'

export interface Drawable {
  word: string
  kind: DrawKind
  /** color: 칠할 색 · shape: 모양 id · number: 점 개수 */
  value: string | number
}

export const DRAWABLES: readonly Drawable[] = [
  { word: 'red', kind: 'color', value: '#C8423A' },
  { word: 'blue', kind: 'color', value: '#3A6BC8' },
  { word: 'yellow', kind: 'color', value: '#E6C23A' },
  { word: 'green', kind: 'color', value: '#3E8E5A' },
  { word: 'orange', kind: 'color', value: '#E08A33' },
  { word: 'pink', kind: 'color', value: '#E89AB4' },
  { word: 'brown', kind: 'color', value: '#7A5233' },
  { word: 'black', kind: 'color', value: '#222222' },
  { word: 'white', kind: 'color', value: '#FFFFFF' },
  { word: 'star', kind: 'shape', value: 'star' },
  { word: 'sun', kind: 'shape', value: 'sun' },
  { word: 'moon', kind: 'shape', value: 'moon' },
  { word: 'box', kind: 'shape', value: 'box' },
  { word: 'one', kind: 'number', value: 1 },
  { word: 'two', kind: 'number', value: 2 },
  { word: 'three', kind: 'number', value: 3 },
  { word: 'four', kind: 'number', value: 4 },
  { word: 'five', kind: 'number', value: 5 },
  { word: 'six', kind: 'number', value: 6 },
  { word: 'seven', kind: 'number', value: 7 },
  { word: 'eight', kind: 'number', value: 8 },
  { word: 'nine', kind: 'number', value: 9 },
  { word: 'ten', kind: 'number', value: 10 },
]

export interface KidWord extends Drawable {
  /** shared_dictionary.meaning_ko — 첫 뜻 조각만 */
  ko: string
}

/** DB 행 중 그릴 수 있는 것만, DRAWABLES 순서로. 뜻은 첫 쉼표/세미콜론 앞까지. */
export function filterDrawable(rows: ReadonlyArray<{ word: string; meaning_ko: string | null }>): KidWord[] {
  const ko = new Map<string, string>()
  for (const r of rows) {
    const w = r.word.trim().toLowerCase()
    const m = (r.meaning_ko ?? '').split(/[,;]/)[0]?.trim() ?? ''
    if (m && !ko.has(w)) ko.set(w, m)
  }
  return DRAWABLES.filter((d) => ko.has(d.word)).map((d) => ({ ...d, ko: ko.get(d.word) as string }))
}
