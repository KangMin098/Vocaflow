// apps/web/src/components/explainer-video/__tests__/band-scenes.test.tsx
// ③~⑦ 구간 편 — 등록 · 포스터 SSR · 모든 장면이 p 하나로 결정적으로 그려진다(시계·난수·음성 없음) · 동작 줄이기.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { bandDefinitionSlots } from '@/lib/explainer-video/input'
import type { ExplainerInput } from '@/lib/explainer-video/types'

import { ExplainerPlayer } from '../ExplainerPlayer'
import { explainerEntry } from '../registry'

const input: ExplainerInput = {
  rungs: Array.from({ length: 12 }, (_, level) => ({ level, capability: null, published: level })),
  excerpt: null,
  slots: { rungs: 12, coverage: 95, books: null, articles: null, peakLevel: null, exLevel: null, exKnownPct: null, exNewCount: null, exCounted: null, ...bandDefinitionSlots() },
}

const KEYS = ['preschool', 'elementary', 'middle', 'high', 'adult'] as const
const FILES = ['PreschoolScenes', 'ElementaryScenes', 'MiddleScenes', 'HighScenes', 'AdultScenes', 'band-scene-parts']

describe('구간 편 ③~⑦', () => {
  it('정의값 슬롯 — 구간 흔한 칸(일반 제외) · 단원 · 목적', () => {
    const s = bandDefinitionSlots()
    expect(s).toMatchObject({ preschoolFrom: 0, preschoolTo: 1, highFrom: 6, highTo: 7 })
    expect(s).not.toHaveProperty('adultFrom')
    expect(s.phonicsUnits).toBeGreaterThan(0)
    expect(s.purposes).toBeGreaterThan(0)
  })

  for (const [i, key] of KEYS.entries()) {
    describe(key, () => {
      const entry = explainerEntry(key)
      it('등록 · 순서', () => {
        expect(entry).not.toBeNull()
        expect(entry!.storyboard.order).toBe(i + 3)
      })
      it('포스터를 그린다', () => {
        const html = renderToStaticMarkup(<ExplainerPlayer videoKey={key} input={input} />)
        expect(html).toContain(`data-scene="${entry!.storyboard.scenes[entry!.storyboard.posterScene]!.id}"`)
        expect(html).toContain(entry!.storyboard.title)
      })
      it('모든 장면 · 같은 p 면 같은 그림, 동작 줄이기에서는 이동(translate) 없음', () => {
        const { Scene, storyboard } = entry!
        for (const sc of storyboard.scenes) {
          for (const p of [0, 0.33, 0.5, 0.9, 1]) {
            const a = renderToStaticMarkup(<Scene sceneId={sc.id} p={p} input={input} reduced={false} />)
            const b = renderToStaticMarkup(<Scene sceneId={sc.id} p={p} input={input} reduced={false} />)
            expect(a.length).toBeGreaterThan(0)
            expect(a).toBe(b)
          }
          const r = renderToStaticMarkup(<Scene sceneId={sc.id} p={1} input={input} reduced />)
          expect(r).not.toMatch(/translateY/)
        }
      })
    })
  }

  it('장면 부품은 시계·난수·음성을 읽지 않는다', () => {
    for (const f of FILES) {
      const src = readFileSync(join(__dirname, `../${f}.tsx`), 'utf8')
      expect(src).not.toMatch(/Date\.now|new Date\(|Math\.random|speechSynthesis|setTimeout|setInterval|useEffect|useState/)
    }
  })
})
