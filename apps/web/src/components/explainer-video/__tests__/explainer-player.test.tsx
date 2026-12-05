// apps/web/src/components/explainer-video/__tests__/explainer-player.test.tsx
// 공통 틀 — SSR 첫 화면(포스터 · 44px 단추 · 자막 전문 · 미등록 편은 빈칸) + 배선(동작 줄이기 · 키보드 · 반복 없음)을 소스로 고정.
// vitest 는 node 환경(DOM 없음)이라 실제 재생·키 입력은 다른 에이전트의 브라우저 재생 검증이 잰다.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { ExplainerInput } from '@/lib/explainer-video/types'

import { ExplainerPlayer } from '../ExplainerPlayer'

const input: ExplainerInput = {
  rungs: Array.from({ length: 12 }, (_, level) => ({ level, capability: null, published: level })),
  excerpt: {
    level: 3,
    title: 'A Day',
    knownPct: 95,
    tokens: [
      { text: 'The', state: 'known' },
      { text: ' ', state: 'plain' },
      { text: 'firefly', state: 'new' },
    ],
  },
  slots: { rungs: 12, coverage: 95, books: 66, articles: 78, peakLevel: 11, exLevel: 3, exKnownPct: 95, exNewCount: 1, exCounted: 2 },
}

const src = readFileSync(join(__dirname, '../ExplainerPlayer.tsx'), 'utf8').replace(/\r\n/g, '\n')

describe('ExplainerPlayer SSR', () => {
  it('① 포스터: 재생 단추(64px) · 길이 · 제목 자막 · 자막 전문', () => {
    const html = renderToStaticMarkup(<ExplainerPlayer videoKey="ladder" input={input} />)
    expect(html).toContain('aria-label="열두 칸의 사다리 설명 영상 재생 · 0:47 · 자막만"')
    expect(html).toContain('data-scene="supply"')
    expect(html).toContain('지금 칸마다 놓인 책 66권 · 글 78편')
    expect(html).toContain('가장 많이 놓인 칸은 V11')
    expect(html).not.toContain('<video')
  })
  it('② 는 실제 토막을 그리고, 새 낱말은 밑줄(색만이 아님)', () => {
    const html = renderToStaticMarkup(<ExplainerPlayer videoKey="readable" input={input} />)
    expect(html).toContain('firefly')
    expect(html).toMatch(/underline[^"]*"[^>]*>firefly/)
    expect(html).toContain('V3에 서면 이 토막 낱말 2개 중 95%를 알아요')
  })
  it('토막이 없으면 ② 를 그리지 않는다 · 지도가 없으면 구간 편(③~⑦)도 빈칸', () => {
    expect(renderToStaticMarkup(<ExplainerPlayer videoKey="readable" input={{ ...input, excerpt: null }} />)).toBe('')
    expect(renderToStaticMarkup(<ExplainerPlayer videoKey="preschool" input={{ ...input, rungs: [] }} />)).toBe('')
  })
  it('모든 단추는 44px 이상', () => {
    const html = renderToStaticMarkup(<ExplainerPlayer videoKey="ladder" input={input} />)
    const buttons = html.match(/<button[^>]*>/g) ?? []
    expect(buttons.length).toBeGreaterThan(6)
    for (const b of buttons) expect(b).toMatch(/min-h-\[44px\]|h-\[64px\]/)
  })
})

describe('배선', () => {
  it('동작 줄이기면 장면 안 진행도는 끝 상태(p=1)', () => {
    expect(src).toMatch(/prefers-reduced-motion: reduce/)
    expect(src).toMatch(/p=\{reduced \|\| !started \? 1 : p\}/)
  })
  it('키보드: figure 가 keyAction 을 해석한다', () => {
    expect(src).toMatch(/onKeyDown=\{onKeyDown\}/)
    expect(src).toMatch(/const a = keyAction\(e\.key\)/)
  })
  it('끝나면 멈춘다(반복 없음) · 자동재생 없음', () => {
    expect(src).toMatch(/if \(playing && t >= total\) setPlaying\(false\)/)
    expect(src).toMatch(/useState\(false\)\n  const \[playing/)
  })
})
