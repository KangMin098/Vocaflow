// apps/web/src/components/practice/__tests__/article-practice-bridge.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/learner/article-practice-actions', () => ({ submitArticlePractice: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))

import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import type { StoryAuthStatus } from '@/components/library/story/use-story-auth-guard'
import { keepCentralMeaningRows, OUTCOME_UNKNOWN_COPY, toDcpChoiceItem } from '@/lib/learner/article-practice-contract'
import { isMeaningEvidenceType } from '@/lib/learner/meaning-evidence'
import { ArticlePracticeBridge, articlePracticeDoneCopy, makeArticleGrade, SCOPE_CHANGED } from '../ArticlePracticeBridge'

const ART = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const CTX = { articleId: ART, textId: 'text-a', ownerId: 'user-a' }
const item = { id: 'b69f287f-7d20-4770-8b88-8dfe0050ad0f', type: 'title' as const, paragraphIdx: 0, payload: { passage: 'Lincoln spent summers at a quiet cottage.', choices: ['a', 'b', 'c', 'd', 'e'], stemKo: '다음 글의 제목으로 가장 적절한 것은?', underline: null, summarySentence: null } }

const guardOf = (...seq: StoryAuthStatus[]) => {
  let i = 0
  return { getStatus: () => seq[Math.min(i++, seq.length - 1)] }
}

describe('makeArticleGrade — 문맥 · 신원', () => {
  it('신원이 같으면 loader 문맥 그대로 · 선택값만 넘긴다(다른 키는 버린다)', async () => {
    const submit = vi.fn(async () => ({ ok: true as const, correct: true, attemptId: 'x', answerKey: null }))
    const r = await makeArticleGrade(CTX, guardOf('same'), submit)(item.id, { choice: 2, extra: 'ignored' })
    expect(submit).toHaveBeenCalledWith(CTX, item.id, { choice: 2 })
    expect(r.ok).toBe(true)
  })
  it('그려 둔 콜백을 신원이 바뀐 뒤 부르면 서버로 보내지 않는다', async () => {
    const submit = vi.fn()
    for (const st of ['changed', 'checking'] as const) {
      expect((await makeArticleGrade(CTX, guardOf(st), submit)(item.id, { choice: 1 })).ok).toBe(false)
    }
    expect(submit).not.toHaveBeenCalled()
  })
  it('응답이 오기 전에 신원이 바뀌면 결과를 버린다(늦은 A 결과)', async () => {
    const submit = vi.fn(async () => ({ ok: true as const, correct: true, attemptId: 'x', answerKey: { explanation_ko: 'A 의 해설' } }))
    const r = await makeArticleGrade(CTX, guardOf('same', 'changed'), submit)(item.id, { choice: 1 })
    expect(submit).toHaveBeenCalledTimes(1)
    expect(r).toEqual({ ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' })
  })
  it('서버가 반환한 확정 실패와 결과 모름은 그대로 전달한다', async () => {
    for (const result of [
      { ok: false as const, error: '이 답은 저장되지 않았어요. 다시 제출해 주세요.' },
      { ok: false as const, error: OUTCOME_UNKNOWN_COPY, outcomeUnknown: true as const },
    ]) {
      const submit = vi.fn(async () => result)
      expect(await makeArticleGrade(CTX, guardOf('same'), submit)(item.id, { choice: 1 })).toBe(result)
      expect(submit).toHaveBeenCalledTimes(1)
    }
  })
  it('제출 Promise가 거부되면 저장 여부를 추측하거나 자동 재전송하지 않는다', async () => {
    const submit = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(makeArticleGrade(CTX, guardOf('same'), submit)(item.id, { choice: 1 })).resolves.toEqual({
      ok: false, error: OUTCOME_UNKNOWN_COPY, outcomeUnknown: true,
    })
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it.each(['changed', 'checking'] as const)('제출 중 신원이 %s로 바뀐 뒤 Promise가 거부되면 옛 안내를 버린다', async (status) => {
    let reject!: (error: Error) => void
    const submit = vi.fn(() => new Promise<never>((_resolve, fail) => { reject = fail }))
    let currentStatus: StoryAuthStatus = 'same'
    const pending = makeArticleGrade(CTX, { getStatus: () => currentStatus }, submit)(item.id, { choice: 1 })
    currentStatus = status
    reject(new TypeError('Failed to fetch'))
    await expect(pending).resolves.toEqual({ ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' })
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it('제출 중 화면이 바뀐 뒤 Promise가 거부되면 옛 안내를 버린다', async () => {
    let reject!: (error: Error) => void
    const submit = vi.fn(() => new Promise<never>((_resolve, fail) => { reject = fail }))
    let current = true
    const pending = makeArticleGrade(CTX, guardOf('same'), submit, undefined, () => current)(item.id, { choice: 1 })
    current = false
    reject(new TypeError('Failed to fetch'))
    await expect(pending).resolves.toBe(SCOPE_CHANGED)
    expect(submit).toHaveBeenCalledTimes(1)
  })
})

describe('ArticlePracticeBridge', () => {
  const as = (uid: string | null): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => uid, testOnlyKnownUserId: () => uid })
  const render = (uid: string | null) =>
    renderToString(
      <StoryAuthSourceContext.Provider value={as(uid)}>
        <ArticlePracticeBridge articleId={ART} textId="text-a" ownerId="user-a" items={[item]} vocab={{ kind: 'text' }} />
      </StoryAuthSourceContext.Provider>,
    )
  it('같은 계정: 첫 문항을 기존 플레이어로(정답 없음) · 소유자 uid 는 마크업에 없다', () => {
    const html = render('user-a')
    expect(html).toContain('Lincoln spent summers at a quiet cottage.')
    expect(html).toContain('다음 글의 제목으로 가장 적절한 것은?')
    expect(html).not.toContain('user-a')
  })
  it('다른 계정 · 로그아웃: 문항을 그리지 않는다', () => {
    for (const uid of ['user-b', null]) {
      const html = render(uid)
      expect(html).toContain('data-testid="article-practice-identity"')
      expect(html).not.toContain('Lincoln spent summers')
    }
  })
  it('완료 문구는 관측 결과만 — 향상 · 이해를 말하지 않고 발췌 연습이라고 한다', () => {
    const c = articlePracticeDoneCopy({ total: 2, correct: 1 })
    expect(c.title).toBe('2문제 중 1문제를 맞혔어요')
    expect(c.body).toContain('발췌문')
    expect(c.body).not.toMatch(/제목|주제|중심 의미/)
    expect(`${c.title} ${c.body}`).not.toMatch(/실력|향상|단단|이해하셨/)
  })
  it.each(['title', 'topic', 'blank', 'content_match'] as const)('getter 모양의 %s 행을 실제 어댑터 → Bridge → 정상 선택지 플레이어로 그린다', (type) => {
    const payload = { passage: 'Families can ____ food. They share a meal.', stem_ko: `물음 ${type}`, choices: ['first', 'second', 'third', 'fourth', 'fifth'], answer: 3, rationale_ko: 'DO_NOT_EXPOSE' }
    const items = keepCentralMeaningRows([{ id: item.id, type, payload, answer_key: { answer: 3 } }]).map(toDcpChoiceItem)
    const html = renderToString(
      <StoryAuthSourceContext.Provider value={as('user-a')}>
        <ArticlePracticeBridge articleId={ART} textId="text-a" ownerId="user-a" items={items} vocab={{ kind: 'text' }} />
      </StoryAuthSourceContext.Provider>,
    )
    expect(items[0].type).toBe(type)
    expect(html).toContain(payload.passage)
    expect(html).toContain(payload.stem_ko)
    expect(html.match(/role="radio"/g)).toHaveLength(5)
    expect(html).not.toContain('DO_NOT_EXPOSE')
    expect(html).not.toContain('answer_key')
    expect(html).not.toContain('data-testid="meaning-evidence"')
    // T-0399 — 빈칸 · 내용 일치도 제출 전 선택적 짚기가 붙는다(예전 기대 not.toContain 을 의도적으로 바꿈).
    // 후보는 이미 보이는 지문 문장 그대로(빈칸 ____ 유지 · 선택지 끼워 넣기 없음). 채점 뒤 중심 의미 관문은 그대로 거부한다.
    expect(html).toContain('data-testid="pre-evidence"')
    const pre = html.match(/data-testid="pre-evidence-list"[\s\S]*?<\/div>/)?.[0] ?? ''
    expect(pre).toContain('Families can ____ food.')
    expect(pre).toContain('They share a meal.')
    for (const c of payload.choices) expect(pre).not.toContain(c)
    if (type === 'blank' || type === 'content_match') expect(isMeaningEvidenceType(items[0].type)).toBe(false)
  })
})
