// apps/web/src/components/practice/__tests__/reviewed-choice-evidence-bridge.test.tsx
// T-0327 — 실제 DcpPlayer(실제 MeaningEvidence 포함)가 빈칸 · 내용 일치에서 **검증된 현재 채점 영수증**이 있을 때만 근거 짚기를 연다.
// 영수증은 손으로 만들지 않는다 — T-0323 f0140600b 의 실제 helper 소스(바이트 사본, 해시 고정)를 공개 입력(05541f45)에 돌려 얻는다.
// 클릭 · 키보드 · 예시 비교 왕복은 PC 하네스(output/claude-team/reviewed-choice-evidence-bridge)가 실제 브라우저로 덮는다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { DcpGradeOk, DcpItem } from '@/lib/learner/dcp'

const h = vi.hoisted(() => ({ seed: [] as unknown[], actions: { gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() } }))
vi.mock('server-only', () => ({}))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})
vi.mock('@/lib/learner/dcp-actions', () => h.actions)

import { DcpPlayer } from '../DcpPlayer'

const FIX = path.resolve(__dirname, '../../../../../../output/claude-team/reviewed-choice-evidence-bridge/fixture')
// T-0323 실제 helper — f0140600b blob 바이트 그대로(아래 해시 검사). 앱 tsconfig 밖이라 실행 시에만 불러온다
const helperPath = path.join(FIX, 'reviewed-article-evidence.f0140600b.ts')
const { reviewedArticleEvidence } = (await import(/* @vite-ignore */ helperPath)) as {
  reviewedArticleEvidence: (articleId: unknown, itemId: unknown, passage: unknown) => DcpGradeOk['reviewedEvidence']
}
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(path.join(FIX, f))).digest('hex')
const input = JSON.parse(fs.readFileSync(path.join(FIX, 'public-input.exact.json'), 'utf8')) as {
  article: { id: string }
  items: { id: string; type: string; payload: { passage: string; choices: string[]; stem_ko: string; underline: null; summary_sentence: null } }[]
}
const frozen = JSON.parse(fs.readFileSync(path.join(FIX, 'receipts.f0140600b.json'), 'utf8')) as { item: DcpItem; reviewedEvidence: DcpGradeOk['reviewedEvidence'] }[]

const itemOf = (i: (typeof input.items)[number]): DcpItem => ({
  id: i.id,
  type: i.type as DcpItem['type'],
  paragraphIdx: 0,
  payload: { passage: i.payload.passage, choices: i.payload.choices, stemKo: i.payload.stem_ko, underline: i.payload.underline, summarySentence: i.payload.summary_sentence },
})
const [BLANK, MATCH] = input.items.map(itemOf) as [DcpItem, DcpItem]
const receipt = (it: DcpItem) => reviewedArticleEvidence(input.article.id, it.id, (it.payload as { passage: string }).passage)
const graded = (it: DcpItem, reviewedEvidence = receipt(it)): DcpGradeOk => ({
  ok: true, correct: false, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: { answer: 3, explanation_ko: 'Existing explanation' }, reviewedEvidence,
})
// DcpPlayer 의 useState 순서: idx · phase · result · gradeError · cause · submitted
const render = (it: DcpItem, phase: string, result: DcpGradeOk | null = graded(it), gradeError: string | null = null) => {
  h.seed = [0, phase, result, gradeError, null, { choice: 2 }]
  return renderToStaticMarkup(<DcpPlayer items={[it]} causeChips={false} />)
}
const evidence = (html: string) => html.includes('data-testid="meaning-evidence"')
const candidates = (html: string) => (html.match(/data-testid="meaning-evidence-list"[\s\S]*?<\/div>/)?.[0].match(/<button/g) ?? []).length

beforeEach(() => { h.seed = []; vi.clearAllMocks() })

describe('입력 고정 — T-0323 실제 helper · 공개 입력', () => {
  it('helper 사본 = f0140600b blob · 공개 입력 = 05541f45 · 동결 영수증 = f0140600b', () => {
    expect(sha('reviewed-article-evidence.f0140600b.ts')).toBe('a7102040437ed6323dd628d1955f3a81c11f449dbf67d84363f32c6e4fafc0bc')
    expect(sha('public-input.exact.json')).toBe('05541f45d9c7f886838b131f0bf036268a7e3d44887018414cc8221de1cc15da')
    expect(sha('receipts.f0140600b.json')).toBe('54b4dbe60adb9e0c49210ca6f8f6e21fd27bc4b09690485296ac183dbb1b686d')
  })
  it('실제 helper 가 두 문항 각각 영수증을 내고, 동결 영수증과 같다 · 서로의 지문에는 내지 않는다', () => {
    expect([BLANK.type, MATCH.type]).toEqual(['blank', 'content_match'])
    for (const [i, it] of [BLANK, MATCH].entries()) {
      const r = receipt(it)!
      expect(r.quotes).toHaveLength(2)
      expect(r).toEqual(frozen[i]!.reviewedEvidence)
    }
    expect(receipt(BLANK)!.passageSha256).not.toBe(receipt(MATCH)!.passageSha256)
    expect(reviewedArticleEvidence(input.article.id, BLANK.id, (MATCH.payload as { passage: string }).passage)).toBeUndefined()
  })
})

describe('실제 DcpPlayer — 채점 뒤 검증된 영수증이 있을 때만', () => {
  it.each([['blank', () => BLANK], ['content_match', () => MATCH]])('%s: 성공 채점 뒤 후보 문장 · 검토 예시 토글 · 원래 발문 · 고른 답', (_t, get) => {
    const it = get()
    const html = render(it, 'graded')
    expect(evidence(html)).toBe(true)
    expect(candidates(html)).toBeGreaterThanOrEqual(2)
    expect(html).toContain((it.payload as { stemKo: string }).stemKo)
    expect(html).toContain('data-testid="meaning-evidence-chosen"')
    expect(html).not.toMatch(/근거(가)? (정답|맞|틀)/)
    expect(h.actions.gradeDcpItem).not.toHaveBeenCalled()
    expect(h.actions.recordDcpErrorCause).not.toHaveBeenCalled()
  })

  it.each(['answering', 'grading'])('제출 전 · 채점 중(%s)에는 없다', (phase) => {
    for (const it of [BLANK, MATCH]) expect(evidence(render(it, phase))).toBe(false)
  })

  it('채점 실패(answering + 오류)에는 없다', () => {
    for (const it of [BLANK, MATCH]) expect(evidence(render(it, 'answering', null, 'harness: failed'))).toBe(false)
  })

  it('영수증 경계: 없음 · 다른 문항 · 다른 지문 · 공백 변화 · 깨짐 · 한 곳 · 같은 두 곳 · 지문에 없음/중복 → 없다', () => {
    const r = receipt(BLANK)!
    const bad: unknown[] = [
      undefined,
      { ...r, itemId: MATCH.id },
      receipt(MATCH),
      { ...r, passage: r.passage + ' ' },
      { ...r, passageSha256: 'zz' },
      { ...r, quotes: [r.quotes[0]] },
      { ...r, quotes: [r.quotes[0], r.quotes[0]] },
      { ...r, quotes: [r.quotes[0], 'not in the passage at all'] },
      { ...r, quotes: [r.quotes[0], 'a'] },
      { ...r, quotes: 'nope' },
      'string',
      [r],
    ]
    for (const [k, b] of bad.entries()) expect([k, evidence(render(BLANK, 'graded', { ...graded(BLANK), reviewedEvidence: b as DcpGradeOk['reviewedEvidence'] }))]).toEqual([k, false])
  })

  it('같은 id 로 지문이 바뀐 문항(공백 하나 · 다른 판본)은 예전 영수증으로 근거를 열지 않는다', () => {
    const changed: DcpItem = { ...BLANK, payload: { ...(BLANK.payload as object), passage: (BLANK.payload as { passage: string }).passage.replace('. ', '.  ') } as DcpItem['payload'] }
    expect(evidence(render(changed, 'graded', graded(BLANK)))).toBe(false)
    const swapped: DcpItem = { ...BLANK, payload: MATCH.payload }
    expect(evidence(render(swapped, 'graded', graded(BLANK)))).toBe(false)
  })

  it('지문이 두 문장이 안 되면 영수증이 맞아도 생략', () => {
    const one = 'A single sentence with a quoted part and another part'
    const it: DcpItem = { ...BLANK, payload: { ...(BLANK.payload as object), passage: one } as DcpItem['payload'] }
    const r = { itemId: it.id, passageSha256: 'a'.repeat(64), passage: one, quotes: ['quoted part', 'another part'] }
    expect(evidence(render(it, 'graded', graded(it, r)))).toBe(false)
  })

  it('다른 유형은 영수증 모양이 맞아도 열리지 않는다(전역 허용 없음)', () => {
    for (const type of ['implication', 'mood'] as const) {
      const it = { ...BLANK, type } as DcpItem
      expect(evidence(render(it, 'graded', graded(it, { ...receipt(BLANK)! })))).toBe(false)
    }
  })

  it('기존 중심 의미 유형은 영수증 없이도 예전처럼 열린다', () => {
    const it = { ...BLANK, type: 'topic' } as DcpItem
    const html = render(it, 'graded', { ...graded(it), reviewedEvidence: undefined })
    expect(evidence(html)).toBe(true)
    expect(html).not.toContain('meaning-reviewed-toggle')
  })
})

describe('T-0321 회귀 — DcpPlayer 의 삽입 문항 itemIdentity 한 줄', () => {
  it('소스에 그대로 있다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../DcpPlayer.tsx'), 'utf8')
    expect(src).toMatch(/<DcpInsertItem\s+payload=\{item\.payload as DcpInsertPayload\}\s+itemIdentity=\{item\}/)
  })
})
