// apps/web/src/app/(main)/settings/__tests__/segment-keyboard.test.tsx
// @vitest-environment node
// T-0441 — 설정 세그먼트(role=radiogroup)는 APG 라디오 패턴을 따른다: 탭 정지 1개 · 화살표/Home/End 로 초점과 선택 이동.
import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Segment, nextSegmentIndex } from '../Segment'

const options = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const
type V = (typeof options)[number]['value']
const radios = (html: string) => html.match(/<button[^>]*role="radio"[^>]*>/g) ?? []

describe('Segment — APG radio pattern', () => {
  it('(a) only the checked radio is a tab stop; all are type=button; 44px kept', () => {
    const html = renderToString(<Segment<V> value="dark" options={[...options]} onChange={() => {}} ariaLabel="테마" />)
    const r = radios(html)
    expect(r).toHaveLength(3)
    expect(r.map((x) => x.match(/tabindex="(-?\d)"/)?.[1])).toEqual(['-1', '0', '-1'])
    for (const x of r) {
      expect(x).toContain('type="button"')
      expect(x).toContain('min-h-[44px]')
    }
    expect(r[1]).toContain('aria-checked="true"')
  })

  it('(a) with no checked value, the first radio is the tab stop', () => {
    const html = renderToString(<Segment<string> value="none" options={[...options]} onChange={() => {}} ariaLabel="x" />)
    expect(radios(html).map((x) => x.match(/tabindex="(-?\d)"/)?.[1])).toEqual(['0', '-1', '-1'])
  })

  it('(b) nextSegmentIndex wraps and handles Home/End; other keys → null', () => {
    expect(nextSegmentIndex('ArrowRight', 2, 3)).toBe(0)
    expect(nextSegmentIndex('ArrowDown', 0, 3)).toBe(1)
    expect(nextSegmentIndex('ArrowLeft', 0, 3)).toBe(2)
    expect(nextSegmentIndex('ArrowUp', 2, 3)).toBe(1)
    expect(nextSegmentIndex('Home', 2, 3)).toBe(0)
    expect(nextSegmentIndex('End', 0, 3)).toBe(2)
    for (const k of ['Tab', 'Enter', ' ', 'a', 'Escape']) expect(nextSegmentIndex(k, 1, 3)).toBeNull()
  })

  it('(c) ArrowRight selects the next value once and prevents default; Tab/Enter/Space do not change selection here', () => {
    const onChange = vi.fn()
    const el = Segment<V>({ value: 'light', options: [...options], onChange, ariaLabel: '테마' }) as ReactElement<{ onKeyDown: (e: unknown) => void }>
    const key = (k: string) => {
      const focus = vi.fn()
      const e = { key: k, preventDefault: vi.fn(), currentTarget: { querySelectorAll: () => [{ focus }, { focus }, { focus }] }, target: { closest: () => ({ dataset: { idx: '0' } }) } }
      el.props.onKeyDown(e)
      return { e, focus }
    }
    const right = key('ArrowRight')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith('dark')
    expect(right.e.preventDefault).toHaveBeenCalledTimes(1)
    expect(right.focus).toHaveBeenCalledTimes(1)
    for (const k of ['Tab', 'Enter', ' ']) {
      const r = key(k)
      expect(r.e.preventDefault).not.toHaveBeenCalled()
    }
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('(d) click still selects once and aria-checked follows value', () => {
    const onChange = vi.fn()
    const el = Segment<V>({ value: 'system', options: [...options], onChange, ariaLabel: '테마' }) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>
    el.props.children[0].props.onClick()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('light')
    const html = renderToString(<Segment<V> value="system" options={[...options]} onChange={() => {}} ariaLabel="테마" />)
    expect(radios(html).map((x) => x.includes('aria-checked="true"'))).toEqual([false, false, true])
  })

  it('(e) the settings page uses the shared Segment for both groups and has no local copy', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../page.tsx'), 'utf8')
    expect(src).toMatch(/import \{ Segment \} from '\.\/Segment'/)
    expect(src).not.toMatch(/function Segment</)
    expect(src.match(/<Segment\b/g)).toHaveLength(2)
  })
})
