// apps/web/src/components/kids/activities/__tests__/bingo-grid-layout.test.ts
// 19차 걷기(다 · 1194×834 · 1366×1024): 낱말 빙고 판의 칸이 160px 로 막혀 있어 카드(최대 228px)가 옆 칸으로 넘쳐 겹쳤다.
// happy-dom 은 배치를 계산하지 않으므로 선언을 읽어, 칸 너비가 카드 너비보다 좁게 막히지 않는지 본다.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const kidsDir = path.join(__dirname, '..', '..')
const expansion = readFileSync(path.join(kidsDir, 'activities', 'expansion.css'), 'utf8')
const tablet = readFileSync(path.join(kidsDir, 'kids-tablet.css'), 'utf8')

const px = (s: string) => [...s.matchAll(/(\d+(?:\.\d+)?)px/g)].map(m => Number(m[1]))

describe('낱말 빙고 판', () => {
  it('칸 너비가 카드 최대 너비보다 좁게 막히지 않는다', () => {
    const grid = expansion.match(/\.play-bingo-grid\s*\{([^}]*)\}/)?.[1] ?? ''
    const columns = grid.match(/grid-template-columns:([^;]*)/)?.[1] ?? ''
    expect(columns).not.toBe('')
    const card = tablet.match(/^\.kids-answer\s*\{[^}]*width:clamp\(([^)]*)\)/m)?.[1] ?? ''
    const cardMax = Math.max(...px(card))
    expect(cardMax).toBeGreaterThan(0)
    // 칸이 고정 px 상한을 가지면 그 상한은 카드 최대 너비 이상이어야 한다 — 내용 크기(max-content·auto)는 통과
    const caps = px(columns)
    if (caps.length) expect(Math.max(...caps)).toBeGreaterThanOrEqual(cardMax)
    else expect(columns).toMatch(/max-content|auto/)
  })
})
