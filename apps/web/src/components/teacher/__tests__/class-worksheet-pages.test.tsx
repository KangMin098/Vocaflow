// apps/web/src/components/teacher/__tests__/class-worksheet-pages.test.tsx
//
// 학급 유인물이 고른 낱말 **전부**를 센다(T-0333) — 「24개」·「1장」이 상수가 아니라 실제 장 계획에서 나온다.
// 버튼 전환 · portal · 인쇄 매체는 node 환경에서 볼 수 없어 PC 하네스가 본다.

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { AssignmentWord } from '@/lib/teacher/assignment-actions'
import type { TeacherClass } from '@/lib/teacher/class-actions'

import { ClassWorksheet } from '../ClassWorksheet'

const words = (n: number): AssignmentWord[] =>
  Array.from({ length: n }, (_, i) => ({ w: `w${i + 1}`, m: `뜻${i + 1}` }) as AssignmentWord)
const CLASSES = [{ id: 'c1', name: '1반', invite_code: 'ABC123' }] as unknown as TeacherClass[]
const html = (n: number) => renderToStaticMarkup(<ClassWorksheet classes={CLASSES} words={words(n)} title="7과" />)

describe('ClassWorksheet 장 수', () => {
  it.each([
    [1, 2, 1],
    [24, 2, 1],
    [25, 4, 2],
    [48, 4, 2],
    [49, 6, 3],
  ])('%i개 → 둘 다 %i장 (종류별 %i장)', (n, sheets, perKind) => {
    const out = html(n)
    expect(out).toContain(`A4 ${sheets}장 · 낱말 ${n}개`)
    expect(out).toContain(`title="목록 ${perKind}장 + 빈칸 ${perKind}장"`)
    expect(out).toContain(`목록 ${perKind}장 + 빈칸 ${perKind}장`)
    if (perKind > 1) expect(out).toContain(`번호는 1–${n}로 이어져요`)
    else expect(out).not.toContain('번호는')
  })

  it('낱말이 없으면 그리지 않는다', () => {
    expect(html(0)).toBe('')
  })
})
