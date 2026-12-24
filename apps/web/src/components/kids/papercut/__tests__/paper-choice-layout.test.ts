// apps/web/src/components/kids/papercut/__tests__/paper-choice-layout.test.ts
// 16차 표 9 — 「낱말 다시 듣기」 나팔새가 보기 카드를 가리지 않는다.
// happy-dom 은 배치를 계산하지 않으므로, paper-activity.css 의 해당 선언이 그대로 있는지 확인한 뒤 같은 식을 세 화면 크기 ×
// 보기 2·3·4개 × 그림 켬/끔에 대어 나팔새 상자와 보기 카드 상자가 겹치지 않음을 잰다(cqw·cqh = 장면 그릇 기준).
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(path.join(__dirname, '..', 'paper-activity.css'), 'utf8')

/** 이 시험이 흉내 내는 선언 — 바뀌면 시험도 같이 고친다 */
const DECLS = [
  ".pc-root .pc-choice { --choice: 25vh; --stump-w: min(calc(var(--choice) * 2.2), 72cqw); --stump-b: 12cqh;",
  ".pc-root .pc-choice[data-count='3'] { --stump-w: min(calc(var(--choice) * 3.4), 80cqw); --stump-b: 0cqh; }",
  ".pc-root .pc-choice[data-count='4'] { --stump-w: min(calc(var(--choice) * 4.4), 90cqw); --stump-b: -14cqh; }",
  "bottom: calc(var(--stump-b) + var(--stump-w) * 0.4 + 12px); display: flex; align-items: flex-end; justify-content: center; gap: 1.6cqw; }",
  ".pc-root .pc-choice[data-art-on='on'] { --choice: min(32vh, 30cqw); }",
  ".pc-root .pc-choice[data-art-on='on'] .pc-standee[data-word-art='on'] { --choice: max(22vh, min(32vh, 30cqw)); }",
  ".pc-root .pc-choice { --standee-b: calc(var(--stump-b) + var(--stump-w) * 0.4 + 12px); }",
  ".pc-root .pc-choice .pc-choice-replay { width: max(72px, min(19vmin, calc((var(--standee-b) - 13cqh - 10px) * 1.5))); }",
  ".pc-root .pc-choice[data-art-on='on'] .pc-choice-replay { left: 2cqw; right: auto; bottom: 3cqh; width: max(72px, min(28vmin, calc((var(--standee-b) - 3cqh - 10px) * 1.5))); }",
]

type Rect = { left: number; right: number; bottom: number; top: number } // top/bottom = 장면 바닥에서 잰 높이
const overlap = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top

/** 장면 하나의 보기 카드 상자들과 나팔새 상자 */
function scene(vw: number, vh: number, count: 2 | 3 | 4, artOn: boolean) {
  // 그림 켬: 머리는 무대 위에 떠 있어 장면 = 화면 높이. 그림 끔: 머리(약 96px)가 위를 차지한다.
  const W = vw, H = artOn ? vh : vh - 96
  const cqw = W / 100, cqh = H / 100, vhu = vh / 100, vmin = Math.min(vw, vh) / 100
  const sceneChoice = artOn ? Math.min(32 * vhu, 30 * cqw) : 25 * vhu
  // 카드 크기 — 낱말 그림 카드는 더 클 수 있다(가장 나쁜 쪽으로 잰다)
  const card = artOn ? Math.max(22 * vhu, Math.min(32 * vhu, 30 * cqw)) : sceneChoice
  const stump = count === 2 ? { w: Math.min(sceneChoice * 2.2, 72 * cqw), b: 12 * cqh } : count === 3 ? { w: Math.min(sceneChoice * 3.4, 80 * cqw), b: 0 } : { w: Math.min(sceneChoice * 4.4, 90 * cqw), b: -14 * cqh }
  const standeeB = stump.b + stump.w * 0.4 + 12
  const gap = 1.6 * cqw
  const row = count * card + (count - 1) * gap
  const start = W / 2 - row / 2
  const cards: Rect[] = Array.from({ length: count }, (_, i) => ({ left: start + i * (card + gap), right: start + i * (card + gap) + card, bottom: standeeB, top: standeeB + card }))
  const width = artOn
    ? Math.max(72, Math.min(28 * vmin, (standeeB - 3 * cqh - 10) * 1.5))
    : Math.max(72, Math.min(19 * vmin, (standeeB - 13 * cqh - 10) * 1.5))
  const left = artOn ? 2 * cqw : Math.max(20 * vmin, W / 2 - stump.w / 2 - 20 * vmin)
  const bottom = artOn ? 3 * cqh : 13 * cqh
  // 단추 안쪽 여백 4px · 나팔새 그림 가로:세로 = 3:2
  const height = (width - 8) / 1.5 + 8
  const bird: Rect = { left, right: left + width, bottom, top: bottom + height }
  return { cards, bird, standeeB }
}

describe('나팔새는 보기 카드를 가리지 않는다(16차 표 9)', () => {
  it('the CSS still has the declarations this model follows', () => {
    for (const decl of DECLS) expect(css).toContain(decl)
  })

  for (const [vw, vh] of [[1194, 834], [1366, 1024], [960, 600]] as const) {
    for (const count of [2, 3, 4] as const) {
      for (const artOn of [true, false]) {
        it(`${vw}×${vh} · 보기 ${count}개 · 그림 ${artOn ? '켬' : '끔'}`, () => {
          const { cards, bird } = scene(vw, vh, count, artOn)
          for (const card of cards) expect(overlap(bird, card)).toBe(false)
          // 누를 자리는 44px 이상
          expect(bird.right - bird.left).toBeGreaterThanOrEqual(44)
          expect(bird.top - bird.bottom).toBeGreaterThanOrEqual(44)
          // 화면 안
          expect(bird.left).toBeGreaterThanOrEqual(0)
          expect(bird.right).toBeLessThanOrEqual(vw)
        })
      }
    }
  }

  it('the old art-on spot (right 13cqw · bottom 29cqh · 28vmin) did cover a card at 1194×834 with three choices', () => {
    const { cards } = scene(1194, 834, 3, true)
    const width = 28 * 8.34, right = 1194 - 13 * 11.94, bottom = 29 * 8.34
    const old: Rect = { left: right - width, right, bottom, top: bottom + (width - 8) / 1.5 + 8 }
    expect(cards.some(card => overlap(old, card))).toBe(true)
  })
})
