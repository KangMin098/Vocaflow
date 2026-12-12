// apps/web/src/components/csat/bundle/__tests__/vocab-rows-scene.test.tsx
//
// 회귀(FULL_WALK · 2025#30 · 2025#42): 어휘 typeScene 이 {dir, rows[]} 꼴이면 「장면」에서 scene.clues.map TypeError 가 났다.
//   선지 줄 꼴은 VocabRowsScene 으로 그리고, 모르는 꼴은 장면을 건너뛴다(던지지 않는다).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { TypeScene } from '@/lib/csat/bundles/model'

import items2025 from '@/lib/csat/items/2025.json'
import vocab02 from '@/lib/csat/bundles/vocab-02.json'

import { sceneRenderable, TypeAnswerScene } from '../TypeScenes'

const ROWS: TypeScene = {
  kind: 'vocab',
  dir: '경쟁 유인 → 노력 감소',
  rows: [
    { choice: '①', word: 'desire', fit: true, why: '바람' },
    { choice: '④', word: 'stronger', fit: false, why: '결과가 lower' },
  ],
}

/** 자료 안의 typeScene 을 모두 모은다 */
function scenesIn(x: unknown, out: unknown[] = []): unknown[] {
  if (Array.isArray(x)) x.forEach((v) => scenesIn(v, out))
  else if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) {
      if (k === 'typeScene' && v) out.push(v)
      else scenesIn(v, out)
    }
  }
  return out
}

describe('어휘 장면 — 선지 줄 꼴', () => {
  it('{dir, rows[]} 꼴을 던지지 않고 그린다', () => {
    const h = renderToStaticMarkup(<TypeAnswerScene scene={ROWS} answer={4} beat={3} />)
    expect(h).toContain('data-testid="bundle-vocab-rows"')
    expect(h).toContain('stronger')
    expect(h).toContain('경쟁 유인')
  })
  it('모르는 꼴이면 장면을 건너뛴다(null)', () => {
    const bad = { kind: 'vocab', dir: 'x' } as unknown as TypeScene
    expect(sceneRenderable(bad)).toBe(false)
    expect(renderToStaticMarkup(<TypeAnswerScene scene={bad} answer={1} beat={3} />)).toBe('')
  })
  it('2025.json · vocab-02.json 의 어휘 장면은 모두 그릴 수 있다', () => {
    const all = [...scenesIn(items2025), ...scenesIn(vocab02)].filter((s) => (s as { kind?: string }).kind === 'vocab')
    expect(all.length).toBeGreaterThan(0)
    for (const s of all) {
      expect(sceneRenderable(s)).toBe(true)
      expect(() => renderToStaticMarkup(<TypeAnswerScene scene={s as TypeScene} answer={1} beat={3} />)).not.toThrow()
    }
  })
})
