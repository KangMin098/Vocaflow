// @vitest-environment happy-dom
// apps/web/src/components/csat/goal/v2/__tests__/FirstEntryV2.test.tsx
//
// 처음 온 학습자의 길 탭(06 묶음 4) — 예시 표시가 끝까지 · 자리 수는 목표 판에서 읽는다(지어내지 않는다) ·
// 등급을 누르면 길 위 자리 수가 그 등급의 수로 바뀐다 · 단추는 하나. 필름 생성물이 8장면판 · 낱말 판을 갖는다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { marginCells } from '@/lib/csat/map/v5/definition'
import * as MAP from '@/components/csat/flows/ref/map.generated'
import * as KICE from '@/components/csat/flows/ref/kice.generated'

import { exampleStanding, FIRST_GRADE_KEY, FirstEntryV2, neededCount, recallFirstGrade } from '../FirstEntryV2'

let host: HTMLDivElement
let root: Root
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

const q = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const press = (id: string) => act(() => { q(id)!.click() })
const bars = () => host.querySelectorAll('[data-testid="first-road"] li').length

describe('neededCount — 목표 판의 수 그대로', () => {
  it('시험 · 등급의 marginCells 수', () => {
    for (const g of [1, 2, 3, 4, 5] as const) expect(neededCount('kice3', g)).toBe(marginCells(g, 'kice3').length || null)
  })
  it('등급이 없으면 null(수를 쓰지 않는다)', () => {
    expect(neededCount('kice3', null)).toBeNull()
    expect(neededCount(null, 2)).toBeNull()
  })
})

describe('FirstEntryV2 — 처음 화면', () => {
  it('가치 문장 · 예시 표시 · 세 시험 단추 · 등급 단추 · 주 단추 하나 · 등급 전에는 수 없음', () => {
    const onStart = vi.fn()
    act(() => root.render(<FirstEntryV2 initialBasis={null} onStart={onStart} onReplay={() => {}} />))
    expect(q('first-value')!.textContent).toBe('「열심히」가 아니라 어디를, 무엇으로.')
    expect(q('first-example-tag')!.textContent).toBe('예시')
    expect(host.querySelectorAll('[data-testid^="first-basis-"]')).toHaveLength(3)
    expect(host.querySelectorAll('[data-testid^="first-grade-"]')).toHaveLength(8)
    expect(host.querySelectorAll('[data-testid="first-start"]')).toHaveLength(1)
    expect(q('first-entry')!.dataset.count).toBe('shape')
    expect(q('first-road-says')!.textContent).not.toMatch(/\d/)
    // 지시문 낱말 · 「칸」 없음
    expect(host.textContent).not.toMatch(/엔진|여유 판|필수|묶음|칸/)
  })

  it('등급을 누르면 길 위 자리 수가 그 등급의 필요 자리 수로 바뀐다 · 예시 표시는 그대로', () => {
    act(() => root.render(<FirstEntryV2 initialBasis={null} onStart={() => {}} onReplay={() => {}} />))
    press('first-basis-kice3')
    press('first-grade-2')
    const n2 = marginCells(2, 'kice3').length
    expect(Number(q('first-entry')!.dataset.count)).toBe(n2)
    expect(bars()).toBe(n2)
    expect(q('first-road-says')!.textContent).toContain(`필요한 자리 ${n2}개`)
    press('first-grade-5')
    const n5 = marginCells(5, 'kice3').length
    expect(Number(q('first-entry')!.dataset.count)).toBe(n5)
    expect(q('first-example-tag')!.textContent).toBe('예시')
    expect(q('first-dest')!.textContent).toContain('고3 · 수능 5등급')
  })

  it('「응답지 넣기」는 고른 시험 · 등급을 넘길 뿐(저장은 부르는 쪽)', () => {
    const onStart = vi.fn()
    act(() => root.render(<FirstEntryV2 initialBasis="g2" onStart={onStart} onReplay={() => {}} />))
    press('first-grade-3')
    press('first-start')
    expect(onStart).toHaveBeenCalledWith('g2', 3)
  })

  it('등급 단추 이름은 「N등급」 · 고른 등급은 기기에 기억(미리보기는 안 씀)', () => {
    localStorage.removeItem(FIRST_GRADE_KEY)
    act(() => root.render(<FirstEntryV2 initialBasis={null} preview onStart={() => {}} onReplay={() => {}} />))
    expect(q('first-grade-2')!.getAttribute('aria-label')).toBe('2등급')
    press('first-grade-2')
    expect(recallFirstGrade()).toBeNull()
    act(() => root.render(<FirstEntryV2 key="real" initialBasis={null} onStart={() => {}} onReplay={() => {}} />))
    press('first-grade-4')
    expect(recallFirstGrade()).toBe(4)
    localStorage.removeItem(FIRST_GRADE_KEY)
  })

  it('누운 것 : 선 것 ≈ 2 : 1, 선 것은 최소 셋 — 등급마다 같은 비', () => {
    for (const n of [8, 12, 19, 27]) {
      const s = exampleStanding(n)
      expect(s).toBeGreaterThanOrEqual(3)
      expect(Math.abs(s / n - 1 / 3)).toBeLessThan(0.15)
    }
    act(() => root.render(<FirstEntryV2 initialBasis="kice3" onStart={() => {}} onReplay={() => {}} />))
    press('first-grade-2')
    const n2 = marginCells(2, 'kice3').length
    expect(host.querySelectorAll('[data-state="stand"]').length).toBe(exampleStanding(n2))
  })

  it('강의 L1 — 채운 단추 옆 글자 단추 · 대상(등급 줄 · 길 · 단추 줄)을 그린다 · 채운 단추는 여전히 하나', () => {
    act(() => root.render(<FirstEntryV2 initialBasis={null} onStart={() => {}} onReplay={() => {}} />))
    expect(q('lecture-l1')!.textContent).toContain('왜 응답지예요?')
    for (const k of ['goal:head', 'goal:path', 'goal:next']) expect(host.querySelector(`[data-lecture-target~="${k}"]`)).not.toBeNull()
    expect(host.querySelectorAll('[data-testid="first-start"]')).toHaveLength(1)
    expect(q('lecture-l1')!.className).not.toMatch(/bg-/)
  })

  it('고3 · 수능 기준만이면 시험 단추 하나', () => {
    act(() => root.render(<FirstEntryV2 initialBasis={null} kice3Only onStart={() => {}} onReplay={() => {}} />))
    expect(host.querySelectorAll('[data-testid^="first-basis-"]')).toHaveLength(1)
  })
})

describe('필름 생성물 — 첫 진입 8장면 · 낱말 판은 상자 표식이 있을 때만', () => {
  // 생성물 글자 그대로(JSON 문자열 안의 스크립트는 run 함수 본문에 들어 있다)
  const src = readFileSync(join(process.cwd(), 'src/components/csat/flows/ref/map.generated.ts'), 'utf8')
  it('생성물이 실행 함수를 낸다', () => { expect(typeof MAP.run).toBe('function') })
  it('8장면판과 원래 24장면이 함께 있다', () => {
    expect(src).toContain("CUT==='first'?FIRST8:ALL")
    expect((src.split('const FIRST8=[')[1] ?? '').split('];')[0]!.match(/\{cs:/g)).toHaveLength(8)
    expect((src.split('const ALL=[')[1] ?? '').split('];')[0]!.match(/\{cs:/g)).toHaveLength(24)
  })
  it('8장면판은 「칸」 · 화면이 하지 않는 약속(「왜 틀렸는지 — 까지 따라갑니다」)을 쓰지 않는다', () => {
    const first8 = (src.split('const FIRST8=[')[1] ?? '').split('];')[0]!
    expect(first8).not.toContain('칸')
    expect(first8).not.toContain('따라갑니다')
    expect(first8).toContain('내 길은 시험 한 번이면 그려져요')
  })
  it('기출분석 필름은 이 표식을 읽지 않는다', () => {
    expect(typeof KICE.run).toBe('function')
    expect(readFileSync(join(process.cwd(), 'src/components/csat/flows/ref/kice.generated.ts'), 'utf8')).not.toContain('FIRST8')
  })
})
