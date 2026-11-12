// apps/web/src/lib/csat/authored/__tests__/ai-review-v42-receipt.test.ts
// R5 1팩 v4.2(현행 바이트) AI 검수 영수증 — Claude · Codex 독립 검수(ai_review, 사람 검수 아님)가 현행 파일에 결속되는지.
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { AuthoredSet } from '@/lib/knowledge/authored/authored-items'
import { verifyAiReviewReceipt, type AiReviewReceipt } from '../ai-review'

const EV = path.resolve(__dirname, '../../../../../../../docs/implementation/learning-outcomes-20261021/evidence/2a-ai-review')
const CURRENT = path.resolve(__dirname, '../../../knowledge/authored/r5-central-meaning.v1.json')
const load = (p: string) => fs.readFileSync(path.join(EV, p))
const receipt = JSON.parse(load('authored-v42-ai-review.json').toString('utf8')) as AiReviewReceipt
const raw = {
  claude: { result: load('claude-c191993f/result.txt'), session: JSON.parse(load('claude-c191993f/session.json').toString('utf8')) },
  codex: { result: load('codex-d4f40f3b/result.txt'), session: JSON.parse(load('codex-d4f40f3b/session.json').toString('utf8')) },
}

describe('R5 v4.2 AI review receipt', () => {
  it('accepts the current set bytes with both raw responses', () => {
    const bytes = fs.readFileSync(CURRENT)
    const r = verifyAiReviewReceipt(receipt, JSON.parse(bytes.toString('utf8')) as AuthoredSet, bytes, raw)
    expect(r).toEqual({ ok: true, refs: expect.any(Array) })
    if (r.ok) expect(r.refs).toHaveLength(5)
    expect(receipt.human_review_claimed).toBe(false)
  })
  it('the reviewed-source copy is byte-identical to the current set', () => {
    expect(load('r5-central-meaning.v4.2.reviewed-source.json').equals(fs.readFileSync(CURRENT))).toBe(true)
  })
  it('rejects a changed Gold answer', () => {
    const bytes = fs.readFileSync(CURRENT)
    const set = JSON.parse(bytes.toString('utf8')) as AuthoredSet
    ;(set.items.find((x) => x.id === 'r5-cm-ind-2')!.gold as { answer: number }).answer = 0
    const r = verifyAiReviewReceipt(receipt, set, bytes, raw)
    expect(r.ok).toBe(false)
  })
})
