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
    const skip = between(theater, 'const skipJudge = (via:', 'const submitJudge = async')
    expect(skip).toContain("revealSession(r, id, 'viewed_first'")
    expect(skip).toContain("help: 'viewed_first'")
    expect(skip).not.toContain('fetch(')
  })

  it('판단을 받는 문항은 여는 순간에 공개로 남기지 않는다', () => {
    const open = between(theater, "if (s.stage === 'open' && judge && !judge.prior && !initialOverview && !revealedEarly.current) {", "} else if (s.stage === 'open') {")
    expect(open).toContain('setJudging(true)')
    expect(open).not.toContain('revealSession')
    expect(open).not.toContain('sendReveal')
  })

  it('확정한 판단은 independent 공개로 남긴다(서버가 저장한 뒤에만)', () => {
    const submit = between(theater, 'const submitJudge = async', 'const finished = session')
    expect(submit.indexOf('/answer`')).toBeLessThan(submit.indexOf("revealSession(r, id, 'independent'"))
  })

  it('오답 뒤 확인(S6) — 정답 자료 없이 열리고, 정답은 확인을 마치거나 건너뛸 때(finish) 처음 받는다', () => {
    const submit = between(theater, 'const submitJudge = async', 'const applyJudged = async')
    // 확인이 열리는 가지는 공개 기록 · 정답 자료 걸기 없이 돌아간다
    const branch = between(submit, 'if (!body.reveal && body.probe) {', 'await applyJudged(body, id)')
    expect(branch).toContain('setProbing(')
    expect(branch).toContain('return')
    expect(branch).not.toMatch(/setRevealed|revealSession|sendReveal|setContrast\(/)
    // 확인 화면에 넘기는 값에는 정답이 없다 — 서버 투영(probe) · 내가 고른 답 · 제출 번호뿐
    expect(theater).toContain('setProbing({ probe: body.probe, choice: body.choice, mutationId: m.id })')
    const finish = between(theater, 'const finishProbe = async', "const finished = session")
    expect(finish.indexOf("probeCall('finish')")).toBeLessThan(finish.indexOf('applyJudged(body, id)'))
    // 확인 문항 API 를 부르는 곳은 probeCall 하나
    expect(theater.split('/probe`').length - 1).toBe(1)
    // 확인 컴포넌트는 정답 · 힌트 글을 props 로 받지 않는다(서버 응답으로만 온다)
    const probe = read('src/components/csat/theater/CauseProbe.tsx')
    const props = between(probe, 'export function CauseProbe({', '}) {')
    expect(props).not.toMatch(/answer|hintText|reveal/)
  })

  it('페이지가 화면에 넘기는 judge 에는 정답이 없다', () => {
    const judge = between(page, 'const judge = judgeable ?', '\n')
    expect(judge).toBe('const judge = judgeable ? { examChoice, examMark, dx: examChoice != null ? judgeEntry.dx : null, phase: judgeEntry.phase, src: judgeEntry.src, prior, recheckFlow } : null')
    // recheckFlow 는 이 문항의 시도를 빼고(앞 문항 · 적용 문항의 내 정오만) 재확인 칸은 비워 넘긴다
    expect(page).toContain('r.answers.filter((a) => a.itemRef !== item.id)), recheck: null }')
    // prior 는 내가 고른 답 · 짚은 문장뿐 — 정오 · 정답은 서버 로더가 돌려주지 않는다
    const loader = between(read('src/lib/csat/attempts/answer-server.ts'), 'export async function loadOwnFirstAnswer', '\n}\n')
    expect(loader).toContain('return resp ? { choice: resp.choice, evidenceSentence: resp.evidenceSentence } : null')
    expect(loader).not.toMatch(/is_correct|csat_items|answer\b(?!ed_at)/)
    expect(judge).not.toContain('item.answer')
  })

  it('세션 열기 전에 이미 정답을 받았으면 판단 단계를 뒤늦게 열지 않는다(공개된 판을 숨기지 않게 · 2026-11-15)', () => {
    expect(theater).toContain("if (s.stage === 'open' && judge && !judge.prior && !initialOverview && !revealedEarly.current) {")
    const req = between(theater, 'const requestReveal = async', 'const skipToContrast = () => {')
    expect(req.indexOf('revealedEarly.current = true')).toBeGreaterThan(req.indexOf('throw new RevealRequestFailed'))
    expect(req.indexOf('revealedEarly.current = true')).toBeLessThan(req.indexOf('setRevealed(body.reveal)'))
  })

  it('전에 「바로 해설 보기」 로 연 판단 먼저 문항은 첫 줄 단추로만 대조를 다시 연다(자동으로 열지 않고 판단 칸도 다시 세우지 않는다 · 2026-11-15)', () => {
    const cond = between(theater, 'const skippedBefore = ', '\n')
    // 판단 먼저 문항 · 판단 기록 없음 · 이 문항의 기기 세션이 이미 해설 먼저(viewed_first)로 공개된 경우만
    expect(cond).toContain('judge && !priorAnswer')
    expect(cond).toContain("session.stage !== 'open'")
    expect(cond).toContain("session.help === 'viewed_first'")
    const banner = between(theater, 'skippedBefore && !revealed && !judging && !probing ? (', ') : null}')
    expect(banner).toContain('해설을 먼저 본 문항이에요')
    expect(banner).toContain('onClick={reopenContrast}')
    expect(banner).toContain('해설 다시 보기')
    // 효과 안에서 쓰지 않는다 — 누를 때만 정답 자료를 받는다
    expect(theater).not.toMatch(/useEffect\(\(\) => \{[^}]*skippedBefore/)
  })
})
