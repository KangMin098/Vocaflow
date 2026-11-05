// apps/web/src/components/csat/session/__tests__/runner-advance-focus.test.tsx
// @vitest-environment node
// T-0481 — 해부 세션: 문항을 마치고 넘어갈 때(다음 문항 · 두 문항 비교 · 끝 화면) 초점을 새 화면 제목으로 한 번 옮긴다.
//   처음 열기 · 이어서 · 탐색 · 문제지 로드는 초점을 가져가지 않는다. 행동 증거는 file:// 브라우저 하네스(output/…/harness).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { ADVANCE_HEADING_SELECTOR, advanceFocusTarget } from '../SessionRunner'

const src = fs.readFileSync(path.resolve(__dirname, '../SessionRunner.tsx'), 'utf8')

describe('SessionRunner advance focus', () => {
  it('(a) pair and finish headings are programmatically focusable (tabIndex -1)', () => {
    expect(src).toMatch(/data-testid="pair-comparison"[^]*?<h1 tabIndex=\{-1\}/)
    expect(src).toMatch(/data-testid="finish"[^]*?<h1 tabIndex=\{-1\}/)
  })

  it('(b) the focus target is the heading of the newly shown screen (item · pair · finish)', () => {
    expect(ADVANCE_HEADING_SELECTOR).toBe('[data-testid="item-screen"] h1, [data-testid="pair-comparison"] h1, [data-testid="finish"] h1')
    const h1 = { tag: 'h1' }
    const calls: string[] = []
    const root = { querySelector: (s: string) => { calls.push(s); return h1 } } as unknown as ParentNode
    expect(advanceFocusTarget(root)).toBe(h1)
    expect(calls).toEqual([ADVANCE_HEADING_SELECTOR])
    expect(advanceFocusTarget(null)).toBeNull()
    expect(advanceFocusTarget({ querySelector: () => null } as unknown as ParentNode)).toBeNull()
  })

  it('(c) focus moves only after an explicit advance (flag set in onDone and the pair button), not on load/resume/explore/paper', () => {
    // 깃발은 두 진행 지점에서만 켠다
    expect(src.match(/focusOnAdvance\.current = true/g)).toHaveLength(2)
    expect(src).toMatch(/focusOnAdvance\.current = true\s*\n?\s*setIndex\(i => i \+ 1\)/)
    expect(src).toMatch(/focusOnAdvance\.current = true; setPairSeen\(true\)/)
    // 효과는 깃발이 없으면 아무것도 하지 않고, 제목을 찾은 때 한 번만 쓰고 끈다(문제지 로드 뒤에 제목이 생겨도 그때 한 번)
    expect(src).toMatch(/if \(!focusOnAdvance\.current \|\| paperLoading\.current\) return/)
    // 진행 직후 렌더는 앞 문항 문제지 상태로 그려졌다 곧 내려간다 — 지금 문항 문제지를 다 연 뒤에만 초점을 둔다(하네스가 찾은 결함)
    expect(src).toMatch(/setPaper\(null\); paperLoading\.current = true/)
    expect(src).toMatch(/paperLoading\.current = false; setPaper\(p \?\? 'missing'\)/)
    expect(src).toMatch(/focusOnAdvance\.current = false\s*\n?\s*target\.focus\(\{ preventScroll: true \}\)/)
  })

  it('(d) completion awaits saving and keeps both immediate and rendered busy guards', () => {
    expect(src).toContain('persist(next); await saves.current')
    const item = fs.readFileSync(path.resolve(__dirname, '../ItemScreen.tsx'), 'utf8')
    expect(item).toContain('if (finishPending.current) return')
    expect(item).toMatch(/if \(busy\) return\s*\n\s*finishPending\.current = true\s*\n\s*setBusy\(true\)/)
    expect(item).toContain('disabled={busy}')
  })
})
