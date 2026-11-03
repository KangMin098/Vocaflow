// apps/web/src/components/library/reader/__tests__/reader-chapter-key-guard.test.tsx
// @vitest-environment node
// T-0501 — 책 읽기 화면의 ←/→ 장 넘기기는 맨 화살표에서만. 수정 키 · 길게 누름 · 이미 처리된 키 · 단어 뜻 창 · 목록 · 편집 영역에서는 넘기지 않는다.
// 실제 조립(뜻 창 안 초점에서 → 를 눌러도 장 · 창 · 초점 유지)은 file:// 하네스(output/claude-team/reader-chapter-key-guard/harness)가 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname: () => '/library/books/b' }))

import { shouldFlipChapter } from '../BookContentReader'

/** 최소 대상 대역 — closest/isContentEditable/tagName 만 쓴다 */
const target = (opts: { tag?: string; editable?: boolean; inside?: string[] } = {}) => ({
  tagName: (opts.tag ?? 'P').toUpperCase(),
  isContentEditable: !!opts.editable,
  closest: (sel: string) => ((opts.inside ?? []).some((s) => sel.split(',').map((x) => x.trim()).includes(s)) ? {} : null),
})
const ev = (key: string, over: Partial<Record<'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat' | 'defaultPrevented', boolean>> = {}, t = target()) =>
  ({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, defaultPrevented: false, ...over, target: t }) as unknown as KeyboardEvent

describe('shouldFlipChapter', () => {
  it('(a) modifier + arrow never flips (Alt=browser back, Ctrl/Meta=word jump, Shift=extend selection)', () => {
    for (const key of ['ArrowLeft', 'ArrowRight']) for (const m of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
      expect(shouldFlipChapter(ev(key, { [m]: true }))).toBe(false)
    }
  })
  it('(b) auto-repeat and already-handled keys never flip', () => {
    expect(shouldFlipChapter(ev('ArrowRight', { repeat: true }))).toBe(false)
    expect(shouldFlipChapter(ev('ArrowLeft', { defaultPrevented: true }))).toBe(false)
  })
  it('(c) focus in the word lookup dialog, a select, an input/textarea, contenteditable or an arrow-owning widget never flips', () => {
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ tag: 'button', inside: ['[role="dialog"]'] })))).toBe(false)
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ tag: 'select' })))).toBe(false)
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ tag: 'input' })))).toBe(false)
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ tag: 'textarea' })))).toBe(false)
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ editable: true })))).toBe(false)
    for (const role of ['[role="listbox"]', '[role="radiogroup"]', '[role="slider"]', '[role="tablist"]', '[role="menu"]']) {
      expect(shouldFlipChapter(ev('ArrowLeft', {}, target({ tag: 'button', inside: [role] })))).toBe(false)
    }
  })
  it('(d) plain ←/→ from page text or body still flips; other keys do not', () => {
    expect(shouldFlipChapter(ev('ArrowLeft'))).toBe(true)
    expect(shouldFlipChapter(ev('ArrowRight', {}, target({ tag: 'body' })))).toBe(true)
    expect(shouldFlipChapter(ev('ArrowUp'))).toBe(false)
    expect(shouldFlipChapter(ev('Enter'))).toBe(false)
  })
  it('(e) the document handler goes through the guard before changing chapters', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../BookContentReader.tsx'), 'utf8')
    expect(src).toMatch(/if \(!shouldFlipChapter\(e\)\) return\s*\n\s*if \(e\.key === 'ArrowLeft' && activeIdx > 1\)/)
    expect(src).not.toMatch(/if \(e\.target instanceof HTMLInputElement \|\| e\.target instanceof HTMLTextAreaElement\) return/)
  })
})
