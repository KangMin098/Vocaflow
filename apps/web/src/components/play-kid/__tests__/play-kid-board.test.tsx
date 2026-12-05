// apps/web/src/components/play-kid/__tests__/play-kid-board.test.tsx
//
// 소리 놀이 화면 검수 판정(2026-12-05 19:00) 회귀 — ① 글자색은 토큰(--t1/--t2)만, 토큰에 없는
// 이름(--ink-2·--surface·--line)으로 스킨 글자색을 물려받지 않는다 ③ 맞음·틀림은 움직임, reduced-motion 은 페이드만.

import fs from 'node:fs'
import path from 'node:path'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
vi.mock('../play-kid.css', () => ({}))

import { PlayKidBoard } from '../PlayKidBoard'

const words = [
  { word: 'red', kind: 'color' as const, value: '#C8423A', ko: '빨강' },
  { word: 'blue', kind: 'color' as const, value: '#3A6BC8', ko: '파랑' },
  { word: 'star', kind: 'shape' as const, value: 'star', ko: '별' },
  { word: 'one', kind: 'number' as const, value: 1, ko: '하나' },
]

const dir = path.resolve(__dirname, '..')

describe('PlayKidBoard — 대비·안내', () => {
  const html = renderToString(<PlayKidBoard words={words} />)

  it('토큰에 없는 색 이름을 쓰지 않는다', () => {
    const src = fs.readFileSync(path.join(dir, 'PlayKidBoard.tsx'), 'utf8')
    expect(src).not.toMatch(/--(ink-2|surface|line)\b/)
  })

  it('놀이 고르기 단추는 짙은 글자(--t1)와 바탕(--bg)을 명시한다', () => {
    const tabs = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? []
    expect(tabs).toHaveLength(3)
    for (const t of tabs) {
      expect(t).toContain('text-[var(--t1)]')
      expect(t).toContain('bg-[var(--bg)]')
    }
  })

  it('안내 글은 한 줄(말줄임)이다', () => {
    expect(html).toMatch(/<p class="[^"]*truncate[^"]*whitespace-nowrap[^"]*">듣고 그림을 짚어요<\/p>/)
  })
})

describe('play-kid.css — 움직임 피드백', () => {
  const css = fs.readFileSync(path.join(dir, 'play-kid.css'), 'utf8')

  it('맞음·틀림 클래스가 움직임을 갖는다', () => {
    expect(css).toMatch(/\.kid-right\s*{\s*animation:\s*kid-pop/)
    expect(css).toMatch(/\.kid-wrong-a\s*{\s*animation:\s*kid-shake-a/)
    expect(css).toMatch(/\.kid-wrong-b\s*{\s*animation:\s*kid-shake-b/)
  })

  it('reduced-motion 에서는 페이드(opacity)만 — 이동·스케일 없음', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/kid-fade-a/)
    expect(reduced).not.toMatch(/kid-(pop|shake)/)
    const fades = css.match(/@keyframes kid-fade-[ab][^}]*}[^}]*}[^}]*}/g) ?? []
    expect(fades).toHaveLength(2)
    for (const f of fades) expect(f).not.toMatch(/transform/)
  })
})
