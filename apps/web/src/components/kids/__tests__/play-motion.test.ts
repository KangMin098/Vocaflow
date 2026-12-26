// apps/web/src/components/kids/__tests__/play-motion.test.ts
// @vitest-environment happy-dom
import fs from 'node:fs'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { playTransition } from '../play-view-transition'

const CSS = fs.readFileSync(path.resolve(__dirname, '../play-motion.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const LAYOUT = fs.readFileSync(path.resolve(__dirname, '../../../app/kids/layout.tsx'), 'utf8')

// lib.dom 의 startViewTransition 은 필수 칸이라 시험용으로 지우고 갈아 끼우려면 선택 칸으로 다시 적는다.
type VTDoc = Omit<Document, 'startViewTransition'> & { startViewTransition?: (cb: () => void) => unknown }

afterEach(() => {
  delete (document as unknown as VTDoc).startViewTransition
  document.documentElement.removeAttribute('data-reduced-motion')
  vi.restoreAllMocks()
})

describe('playTransition', () => {
  it('runs the update inside a view transition when the browser has one', () => {
    const start = vi.fn((cb: () => void) => { cb(); return {} })
    ;(document as unknown as VTDoc).startViewTransition = start
    const update = vi.fn()
    playTransition(update)
    expect(start).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('updates right away without the API', () => {
    const update = vi.fn()
    playTransition(update)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('skips the transition when the app motion toggle is off', () => {
    const start = vi.fn()
    ;(document as unknown as VTDoc).startViewTransition = start
    document.documentElement.setAttribute('data-reduced-motion', 'on')
    const update = vi.fn()
    playTransition(update)
    expect(start).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('still updates when starting the transition throws', () => {
    ;(document as unknown as VTDoc).startViewTransition = () => { throw new Error('busy') }
    const update = vi.fn()
    playTransition(update)
    expect(update).toHaveBeenCalledTimes(1)
  })
})

describe('play-motion.css contract', () => {
  it('is loaded by the kids layout after the landscape layer', () => {
    expect(LAYOUT.indexOf("play-motion.css")).toBeGreaterThan(LAYOUT.indexOf("play-landscape.css"))
  })

  it('defines real spring curves behind @supports with a cubic-bezier fallback', () => {
    expect(CSS).toMatch(/--play-spring:\s*cubic-bezier\(/)
    expect(CSS).toMatch(/@supports \(transition-timing-function: linear\(0, 1\)\)[\s\S]*--play-spring:\s*linear\(0,[^)]*1\)/)
    expect(CSS).toMatch(/--play-spring-bouncy:\s*linear\(0,[^)]*1\)/)
  })

  it('keeps press springs, dialog entry and view transitions inside no-preference only', () => {
    const noPref = CSS.split('@media (prefers-reduced-motion: no-preference)')[1]?.split('@keyframes')[0] ?? ''
    expect(noPref).toContain('var(--play-spring-bouncy)')
    expect(noPref).toMatch(/@starting-style\s*\{\s*\.kids-root dialog\[open\] \{ opacity: 0; scale: \.94; translate: 0 28px; \}/)
    expect(noPref).toContain('::view-transition-new(play-hub-panel)')
    expect(noPref).toMatch(/::view-transition \{ pointer-events: none; \}/)
    const outside = CSS.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/, '')
    expect(outside).not.toContain('view-transition-name')
    expect(outside).not.toMatch(/translate: 0 28px/)
  })

  it('reduces to opacity under both the OS setting and the app toggle', () => {
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*dialog\[open\] \{ transition: opacity/)
    expect(CSS).toMatch(/html\[data-reduced-motion=on\] \.kids-root dialog\[open\] \{ transition: opacity[^}]*scale: none; translate: none; \}/)
    expect(CSS).toMatch(/html\[data-reduced-motion=on\] \.kids-root :is\([^)]*\.play-hub-tabs \[role=tab\]\) \{ transition-property: opacity; \}/)
  })
})
