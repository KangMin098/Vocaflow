// apps/web/src/components/textviewer/__tests__/carousel-key-intent.test.ts
// 내 라이브러리 코버플로 — 창 전체 ← · → 키 처리의 양보 규칙.
//   전에는 모든 ArrowLeft/ArrowRight 를 preventDefault 하고 카드를 넘겼다: Alt+←(브라우저 뒤로)가 막히고 카드가 넘어갔으며,
//   상세 팝업(Dialog)이 열린 뒤에도 뒤의 카드가 움직였고, 입력란(교재 면 · 검색) 안의 캐럿 이동까지 가로챘다.
//   판정은 실제 carouselKeyIntent 로, 배선(preventDefault 는 판정 뒤에만 · 팝업 열림 전달)은 소스로 고정한다(vitest 는 node · DOM 없음).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace() {} }), usePathname: () => '/text' }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

import { carouselKeyIntent } from '../MyLibraryCarousel'

const src = readFileSync(join(__dirname, '../MyLibraryCarousel.tsx'), 'utf8').replace(/\r\n/g, '\n')

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; isComposing: boolean }> = {}) => ({
  key: k, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, ...mods,
})
const body = { tagName: 'BODY', isContentEditable: false } as unknown as Element
const el = (tagName: string, isContentEditable = false) => ({ tagName, isContentEditable }) as unknown as Element
const idle = { dialogOpen: false, activeElement: body }

describe('carouselKeyIntent', () => {
  it('평범한 ← · → 는 그대로 이전 · 다음', () => {
    expect(carouselKeyIntent(key('ArrowLeft'), idle)).toBe('prev')
    expect(carouselKeyIntent(key('ArrowRight'), idle)).toBe('next')
    expect(carouselKeyIntent(key('ArrowLeft'), { dialogOpen: false, activeElement: null })).toBe('prev')
  })
  it('다른 키는 건드리지 않는다', () => {
    expect(carouselKeyIntent(key('ArrowUp'), idle)).toBeNull()
    expect(carouselKeyIntent(key('Enter'), idle)).toBeNull()
  })
  it('조합키(Alt+← 브라우저 뒤로 · Cmd+← · Ctrl+→)와 입력 조합 중 키는 브라우저 · IME 몫 — 막지도 넘기지도 않는다', () => {
    expect(carouselKeyIntent(key('ArrowLeft', { altKey: true }), idle)).toBeNull()
    expect(carouselKeyIntent(key('ArrowLeft', { metaKey: true }), idle)).toBeNull()
    expect(carouselKeyIntent(key('ArrowRight', { ctrlKey: true }), idle)).toBeNull()
    expect(carouselKeyIntent(key('ArrowRight', { isComposing: true }), idle)).toBeNull()
  })
  it('상세 팝업이 열려 있으면 뒤의 카드를 넘기지 않는다', () => {
    expect(carouselKeyIntent(key('ArrowLeft'), { dialogOpen: true, activeElement: body })).toBeNull()
    expect(carouselKeyIntent(key('ArrowRight'), { dialogOpen: true, activeElement: body })).toBeNull()
  })
  it('입력란 · 편집 영역에 초점이 있으면 캐럿 이동에 양보한다', () => {
    expect(carouselKeyIntent(key('ArrowLeft'), { dialogOpen: false, activeElement: el('INPUT') })).toBeNull()
    expect(carouselKeyIntent(key('ArrowRight'), { dialogOpen: false, activeElement: el('TEXTAREA') })).toBeNull()
    expect(carouselKeyIntent(key('ArrowRight'), { dialogOpen: false, activeElement: el('SELECT') })).toBeNull()
    expect(carouselKeyIntent(key('ArrowLeft'), { dialogOpen: false, activeElement: el('DIV', true) })).toBeNull()
    expect(carouselKeyIntent(key('ArrowLeft'), { dialogOpen: false, activeElement: el('BUTTON') })).toBe('prev')
  })
})

describe('MyLibraryCarousel 배선', () => {
  it('키 처리는 판정 뒤에만 preventDefault 하고, 팝업 열림(detail)을 판정에 넘긴다', () => {
    expect(src).toContain("const intent = carouselKeyIntent(e, { dialogOpen: detail !== null, activeElement: document.activeElement })")
    expect(src).toMatch(/if \(!intent\) return\n\s*e\.preventDefault\(\)/)
    expect(src).not.toMatch(/if \(e\.key === 'ArrowLeft'\) \{\n\s*e\.preventDefault\(\)/)
  })
})
