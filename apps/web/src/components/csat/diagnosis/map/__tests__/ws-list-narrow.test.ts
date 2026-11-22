// apps/web/src/components/csat/diagnosis/map/__tests__/ws-list-narrow.test.ts
//
// 390 /csat 첫 화면 「학습 묶음」 표가 다섯 열 그대로 찌그러지던 것(F 걷기 walk-b4 390-07) —
// 좁은 폭에서는 머리 줄을 빼고 한 줄 = 한 묶음(이름 줄 + 단계 · 수행 · 상태 · 행동 줄)로 바뀌는지 CSS 를 직접 읽어 확인한다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, '..', 'unified.module.css'), 'utf8').replace(/\r\n/g, '\n')

describe('학습 묶음 표 — 좁은 폭 줄 목록', () => {
  const i = css.indexOf('@media (max-width: 640px)')
  const block = i < 0 ? '' : css.slice(i, css.indexOf('\n}\n', i))
  it('640px 이하 규칙이 있고 표 머리 줄을 감춘다', () => {
    expect(i).toBeGreaterThan(-1)
    expect(block).toMatch(/\.wsCols\s*\{\s*display:\s*none/)
  })
  it('한 묶음 = 두 줄 격자(이름 / 단계 · 수행 · 상태 · 행동) — 고정 폭 다섯 열을 쓰지 않는다', () => {
    expect(block).toContain("'main main main main' 'stage amt state acts'")
    expect(block).not.toMatch(/150px/)
    for (const a of ['wsMain', 'wsStage', 'wsAmt', 'wsState', 'wsActs']) expect(block).toMatch(new RegExp(String.raw`\.${a}\s*\{[^}]*grid-area`))
  })
  it('640px 규칙이 파일 끝쪽에 있어 앞선 넓은 화면 규칙을 덮는다', () => {
    expect(i).toBeGreaterThan(css.lastIndexOf('.wsList[data-view=\'list\'] .wsRow { border: 0'))
  })
})
