// apps/web/src/components/csat/theater/__tests__/f2-loop-fixes.test.ts
//
// F2 e2e 결함 넷의 소스 계약 — ① 정답 공개 뒤 강의 재생은 경로 선택 없이 바로 시작
// ② 원문 이해 무효 주소는 ms 가 늦게 생겨도 한 번 정규화 ③ 적용 링크는 보조(테두리) 모양 · 간격 토큰
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = join(__dirname, '..')
const read = (f: string) => readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n')
const theater = read('AnalysisTheater.tsx')
const css = read('theater.module.css')

describe('F2 루프 결함', () => {
  it('① 정답이 공개된 뒤에는 requestPlay 가 선택 창 없이 전체 경로로 튼다', () => {
    const body = theater.slice(theater.indexOf('const requestPlay = '), theater.indexOf('const choosePath = '))
    const direct = body.indexOf('if (revealed && !answerHide)')
    expect(direct).toBeGreaterThan(-1)
    expect(body.indexOf("lec.start(from, 'start', 'full')", direct)).toBeGreaterThan(direct)
    expect(direct).toBeLessThan(body.indexOf('setChooser({ from, byLearner: true })'))
  })

  it('② 원문 이해 주소 정규화는 첫 렌더 한 번이 아니라 ms 가 처음 생긴 때 한 번', () => {
    const at = theater.indexOf('msUrlNormalized.current || !ms || !meaningNormalized')
    expect(at).toBeGreaterThan(-1)
    const tail = theater.slice(at, at + 600)
    expect(tail).toContain('msUrlNormalized.current = true')
    expect(tail).toMatch(/\}, \[ms\]\)/)
  })

  it('③ 적용 링크는 테두리 모양(검정 배경 아님) · 아래 간격은 토큰', () => {
    const rule = css.slice(css.indexOf('.applyNext a {'), css.indexOf('}', css.indexOf('.applyNext a {')))
    expect(rule).toContain('border: 1px solid var(--bd)')
    expect(rule).not.toContain('background: var(--t1)')
    expect(css).toMatch(/\.applyNext \{ margin-bottom: var\(--s-\d+\); \}/)
  })
})
