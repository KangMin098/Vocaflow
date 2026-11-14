// apps/web/src/components/csat/theater/__tests__/judge-first-contract.test.ts
//
// 판단 먼저 — 화면 쪽 계약을 소스로 잠근다(브라우저 없이).
//   · 건너뛴 열람은 시도가 아니다: 제출 API 를 부르는 곳은 submitJudge 하나, skipJudge 는 viewed_first 공개만 남긴다.
//   · 문항을 여는 것만으로는 열람 기록을 남기지 않는다(판단 중 · judge 가 있을 때).
//   · 화면으로 가는 judge 값에는 정답이 없다(본인 시험 기록의 고른 답 · 회차 · 단계 · 원 문항뿐).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8').replace(/\r\n/g, '\n')
const theater = read('src/components/csat/theater/AnalysisTheater.tsx')
const page = read('src/app/(app)/csat/item/[slug]/page.tsx')
const between = (src: string, from: string, to: string) => {
  const a = src.indexOf(from)
  const b = src.indexOf(to, a + from.length)
  expect(a).toBeGreaterThan(-1)
  expect(b).toBeGreaterThan(a)
  return src.slice(a, b)
}

describe('판단 먼저 — 화면 계약', () => {
  it('제출 API 는 submitJudge 에서만 부른다', () => {
    expect(theater.split('/answer`').length - 1).toBe(1)
    expect(between(theater, 'const submitJudge = async', 'const finished = session')).toContain('/answer`')
  })

  it('건너뛰기는 viewed_first 공개만 남기고 시도를 보내지 않는다', () => {
    const skip = between(theater, 'const skipJudge = () => {', 'const submitJudge = async')
    expect(skip).toContain("revealSession(r, id, 'viewed_first'")
    expect(skip).toContain("help: 'viewed_first'")
    expect(skip).not.toContain('fetch(')
  })

  it('판단을 받는 문항은 여는 순간에 공개로 남기지 않는다', () => {
    const open = between(theater, "if (s.stage === 'open' && judge && !judge.prior && !initialOverview) {", "} else if (s.stage === 'open') {")
    expect(open).toContain('setJudging(true)')
    expect(open).not.toContain('revealSession')
    expect(open).not.toContain('sendReveal')
  })

  it('확정한 판단은 independent 공개로 남긴다(서버가 저장한 뒤에만)', () => {
    const submit = between(theater, 'const submitJudge = async', 'const finished = session')
    expect(submit.indexOf('/answer`')).toBeLessThan(submit.indexOf("revealSession(r, id, 'independent'"))
  })

  it('페이지가 화면에 넘기는 judge 에는 정답이 없다', () => {
    const judge = between(page, 'const judge = judgeable ?', '\n')
    expect(judge).toBe('const judge = judgeable ? { examChoice, dx: examChoice != null ? judgeEntry.dx : null, phase: judgeEntry.phase, src: judgeEntry.src, prior } : null')
    // prior 는 내가 고른 답 · 짚은 문장뿐 — 정오 · 정답은 서버 로더가 돌려주지 않는다
    const loader = between(read('src/lib/csat/attempts/answer-server.ts'), 'export async function loadOwnFirstAnswer', '\n}\n')
    expect(loader).toContain('return resp ? { choice: resp.choice, evidenceSentence: resp.evidenceSentence } : null')
    expect(loader).not.toMatch(/is_correct|csat_items|answer\b(?!ed_at)/)
    expect(judge).not.toContain('item.answer')
  })
})
