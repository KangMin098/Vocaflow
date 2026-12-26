// @vitest-environment happy-dom
// apps/web/src/components/csat/imprint/__tests__/imprint-gate.test.tsx
// seq 12 A1 — 대문 필름 · 손동작: 원장 글자 그대로 · 수는 센다 · 건너뛰기 → 띠 + 기기 기억 · 손동작 넷 → 채운 단추 · 화살표 키 탭.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import roots from '@/lib/csat/method/ledger/roots.json'
import criteria from '@/lib/csat/method/ledger/criteria.json'
import { IMPRINT_ROOTS, LEDGER_TYPE_COUNT, TYPE_NAME, TYPE_ROOT } from '@/lib/csat/imprint/roots'
import { GATE, HANDS } from '@/lib/csat/imprint/samples'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }))

import { filmCaption, filmLecture, GateFilm } from '../GateFilm'
import { ImprintGate, readGateMemory } from '../ImprintGate'
import { handCaption } from '../RootHands'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('각인 뼈대 — 원장과 같다', () => {
  it('유형 꼬리표 = 원장 유형 26 · 소속은 roots.json home', () => {
    const ledgerTypes = Object.keys((criteria as { types: Record<string, unknown> }).types).sort()
    expect(Object.keys(TYPE_NAME).sort()).toEqual(ledgerTypes)
    expect(LEDGER_TYPE_COUNT).toBe(ledgerTypes.length)
    for (const [t, v] of Object.entries((roots as { types: Record<string, { home: string }> }).types)) expect(TYPE_ROOT[t]).toBe(v.home)
    expect(IMPRINT_ROOTS.flatMap((r) => r.types).length).toBe(LEDGER_TYPE_COUNT)
  })
  it('필름 자막의 뿌리 장면 = 원장 name · act 그대로, 유형 수는 센 값', () => {
    expect(filmCaption(1)).toContain(String(LEDGER_TYPE_COUNT))
    ;(roots as { roots: { name: string; act: string }[] }).roots.forEach((r, i) => expect(filmCaption((3 + i) as 3)).toBe(`${r.name}. ${r.act}`))
    expect(filmCaption(2)).toBe('그런데 푸는 손은 넷뿐입니다.')
  })
  it('대문 강의는 모든 장면에 있고, 뿌리 이름은 원장 글자를 그대로 말한다', () => {
    for (const b of [1, 2, 3, 4, 5, 6, 7] as const) expect(filmLecture(b)).not.toBe(filmCaption(b))
    IMPRINT_ROOTS.forEach((r, i) => expect(filmLecture((3 + i) as 3)).toContain(r.name))
  })
  it('손동작 끝 자막 = 원장 act · 시작 자막 = 예문 조작 안내', () => {
    for (const r of IMPRINT_ROOTS) {
      expect(handCaption(r.id, false)).toBe(HANDS[r.id].ask)
      expect(handCaption(r.id, true)).toBe(`${r.name}. ${r.act}`)
    }
  })
  it('예문은 지은 문장 — 관문 예문이 뿌리마다 둘 이상', () => {
    for (const r of IMPRINT_ROOTS) expect(GATE[r.id].length).toBeGreaterThanOrEqual(2)
  })
  it('화면 파일에 손으로 쓴 방법 문장이 없다(뿌리 act 를 다시 쓰지 않음)', () => {
    const src = ['GateFilm.tsx', 'RootHands.tsx', 'ImprintGate.tsx'].map((f) => readFileSync(join(__dirname, '..', f), 'utf8')).join('\n')
    for (const r of (roots as { roots: { act: string }[] }).roots) expect(src).not.toContain(r.act)
  })
})

describe('대문 — 서버 그림', () => {
  it('서버에서는 띠로 그린다(기기 기억을 읽기 전)', () => {
    const html = renderToStaticMarkup(<ImprintGate firstHref="/csat/bundle" />)
    expect(html).toContain('data-testid="imprint-gate-band"')
    expect(html).not.toContain('data-testid="imprint-film"')
  })
  it('필름 첫 그림: 뿌리 넷 칸에 유형 26 조각', () => {
    const html = renderToStaticMarkup(<GateFilm autoPlay={false} onEnd={() => {}} onSkip={() => {}} />)
    for (const r of IMPRINT_ROOTS) expect(html).toContain(`data-testid="imprint-film-root-${r.id}"`)
    expect(html.match(/data-type="/g)?.length).toBe(LEDGER_TYPE_COUNT)
  })
})

describe('대문 — 기기에서', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.useRealTimers()
  })
  const $ = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)

  it('처음 온 사람: 필름이 펼쳐 재생되고 끝나면 띠로 접히며 기억한다', () => {
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    expect($('imprint-film')).not.toBeNull()
    expect($('imprint-film')?.dataset.playing).toBe('true')
    // 장면마다 다음 타이머는 커밋 뒤에 걸린다 — 장면 단위로 민다
    for (let i = 0; i < 8; i++) act(() => { vi.advanceTimersByTime(7_000) })
    expect($('imprint-gate-band')).not.toBeNull()
    expect(readGateMemory().filmFolded).toBe(true)
  })
  it('건너뛰기 → 띠 · 다시 보기 → 다시 펼침', () => {
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    act(() => { $('imprint-film-skip')!.click() })
    expect($('imprint-gate-band')).not.toBeNull()
    expect(localStorage.getItem('csat-imprint-film')).toBe('folded')
    act(() => { $('imprint-gate-reopen')!.click() })
    expect($('imprint-film')).not.toBeNull()
  })
  it('접은 사람: 띠부터 · 손동작은 넷을 다 할 때까지 남는다', () => {
    localStorage.setItem('csat-imprint-film', 'folded')
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    expect($('imprint-gate-band')).not.toBeNull()
    expect($('imprint-hands')).not.toBeNull()
    expect($('imprint-first-item')?.dataset.filled).toBe('false')
  })
  it('손동작 넷을 누르면 채운 단추가 되고 다음 방문엔 띠만', () => {
    localStorage.setItem('csat-imprint-film', 'folded')
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    const press: Record<string, string> = { R1: 'imprint-hand-R1-frag', R2: 'imprint-hand-R2-turn', R3: 'imprint-hand-R3-anchor', R4: 'imprint-hand-R4-value' }
    for (const id of ['R1', 'R2', 'R3', 'R4']) {
      act(() => { $(`imprint-tab-${id}`)!.click() })
      act(() => { $(press[id])!.click() })
      expect($(`imprint-tab-${id}`)?.dataset.done).toBe('true')
      expect($('imprint-hand-caption')?.querySelector('b')?.textContent).toBe(handCaption(id as 'R1', true))
    }
    expect($('imprint-first-item')?.dataset.filled).toBe('true')
    expect($('imprint-first-item')?.getAttribute('href')).toBe('/csat/bundle')
    expect(localStorage.getItem('csat-imprint-hands')).toBe('R1,R2,R3,R4')
    act(() => root.unmount())
    root = createRoot(host)
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    expect($('imprint-hands')).toBeNull()
    expect($('imprint-gate-band')).not.toBeNull()
  })
  it('탭은 화살표 키로 옮긴다', () => {
    localStorage.setItem('csat-imprint-film', 'folded')
    act(() => root.render(<ImprintGate firstHref="/csat/bundle" />))
    const t1 = $('imprint-tab-R1')!
    act(() => { t1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })) })
    expect($('imprint-tab-R2')?.getAttribute('aria-selected')).toBe('true')
    expect($('imprint-hand')?.dataset.root).toBe('R2')
  })
  it('저장소가 막혀도 처음 온 사람으로 그린다', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readGateMemory()).toEqual({ filmFolded: false, hands: new Set() })
    spy.mockRestore()
  })
})
