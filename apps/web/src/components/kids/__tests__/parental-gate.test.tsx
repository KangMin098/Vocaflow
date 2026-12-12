// apps/web/src/components/kids/__tests__/parental-gate.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ParentalGate, PLAY_BACK_EVENT, isExternalHref, makeGateQuestion, useParentalGate } from '../app/ParentalGate'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('parental gate', () => {
  it('knows which links leave the app', () => {
    const here = 'capacitor://localhost/everyen/play/'
    expect(isExternalHref('https://storyweaver.org.in/x', here)).toBe(true)
    expect(isExternalHref('mailto:a@b.c', here)).toBe(true)
    expect(isExternalHref('/everyen/play/course', here)).toBe(false)
    expect(isExternalHref('#top', here)).toBe(false)
    expect(isExternalHref('intent://scan#Intent;end', here)).toBe(true)
    expect(isExternalHref('market://details?id=x', here)).toBe(true)
    expect(isExternalHref('javascript:alert(1)', here)).toBe(false)
  })
  it('questions are two-digit × one-digit', () => {
    expect(makeGateQuestion(() => 0)).toEqual({ a: 13, b: 6 })
    expect(makeGateQuestion(() => 0.999)).toEqual({ a: 19, b: 9 })
  })
  it('an external link opens only after the right answer; a wrong answer gets a new question', async () => {
    const open = vi.fn()
    const qs = [{ a: 6, b: 7 }, { a: 8, b: 9 }]
    let i = 0
    await act(async () => root.render(<ParentalGate open={open} question={() => qs[i++ % 2]}><a href="https://example.org/book">원작</a><a href="/everyen/play">집</a></ParentalGate>))
    const [ext, inner] = host.querySelectorAll('a')
    const innerClick = new MouseEvent('click', { bubbles: true, cancelable: true })
    await act(async () => { inner.dispatchEvent(innerClick) })
    expect(host.querySelector('[role=dialog]')).toBeNull()
    await act(async () => { ext.click() })
    expect(host.querySelector('[role=dialog]')?.textContent).toContain('6 × 7')
    const answer = async (v: string) => { const input = host.querySelector<HTMLInputElement>('input[name=answer]')!; input.value = v; await act(async () => { host.querySelector('form')!.requestSubmit() }) }
    await answer('41')
    expect(open).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')).not.toBeNull()
    expect(host.querySelector('[role=dialog]')?.textContent).toContain('8 × 9')
    await answer('72')
    expect(open).toHaveBeenCalledWith('https://example.org/book')
    expect(host.querySelector('[role=dialog]')).toBeNull()
  })
  it('closing the gate opens nothing', async () => {
    const open = vi.fn()
    await act(async () => root.render(<ParentalGate open={open}><a href="https://example.org">x</a></ParentalGate>))
    await act(async () => { host.querySelector('a')!.click() })
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="닫기"]')!.click() })
    expect(host.querySelector('[role=dialog]')).toBeNull()
    expect(open).not.toHaveBeenCalled()
  })
  it('window.open to another site goes through the gate too', async () => {
    const open = vi.fn()
    await act(async () => root.render(<ParentalGate open={open} question={() => ({ a: 13, b: 6 })}><p>x</p></ParentalGate>))
    let result: unknown = 'unset'
    await act(async () => { result = window.open('https://example.org/x') })
    expect(result).toBeNull()
    expect(host.querySelector('[role=dialog]')).not.toBeNull()
    expect(open).not.toHaveBeenCalled()
  })
  it('the back button closes an open gate first, and passes through when nothing is open', async () => {
    await act(async () => root.render(<ParentalGate open={vi.fn()}><a href="https://example.org">x</a></ParentalGate>))
    expect(window.dispatchEvent(new Event(PLAY_BACK_EVENT, { cancelable: true }))).toBe(true)
    await act(async () => { host.querySelector('a')!.click() })
    let handled = false
    await act(async () => { handled = !window.dispatchEvent(new Event(PLAY_BACK_EVENT, { cancelable: true })) })
    expect(handled).toBe(true)
    expect(host.querySelector('[role=dialog]')).toBeNull()
  })
  it('screens can ask for an adult before a guardian-only action', async () => {
    const pass = vi.fn()
    function Corner() { const gate = useParentalGate(); return <button type="button" onClick={() => gate(pass)}>menu</button> }
    await act(async () => root.render(<ParentalGate open={vi.fn()} question={() => ({ a: 14, b: 7 })}><Corner /></ParentalGate>))
    await act(async () => { host.querySelector('button')!.click() })
    expect(host.querySelector('[role=dialog]')?.textContent).toContain('보호자만')
    host.querySelector<HTMLInputElement>('input[name=answer]')!.value = '98'
    await act(async () => { host.querySelector('form')!.requestSubmit() })
    expect(pass).toHaveBeenCalledTimes(1)
  })
})
