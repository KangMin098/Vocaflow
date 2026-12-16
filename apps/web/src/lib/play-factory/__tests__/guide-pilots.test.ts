// apps/web/src/lib/play-factory/__tests__/guide-pilots.test.ts
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { guidePublishGate, loopCoherence, type PlayGuidePack } from '../guide-pack'
import { SAFETY_CHECKS, appendGuideReview, confirmPageNotes } from '../guide-review'

/** 시범 6권(scripts/play/guide/pilot)이 「세 순간이 같은 고리를 묻는가」 검사를 통과하는지 — 2판 §2 점검을 회귀로 고정. */
const load = (sub: string) => { const dir = join(__dirname, '../../../../../../scripts/play/guide', sub); return readdirSync(dir).filter((f) => f.endsWith('.json') && !f.includes('summary'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { title?: string; elements?: { guide?: PlayGuidePack } })
  .filter((p) => p.elements?.guide?.loop) }
const pilots = load('pilot')
/** 2차 초안(섬 2 모으기 4 · 섬 3 견주기 2) — 같은 점검·자동 검수 길을 돈다. */
const drafts = [...pilots, ...load('pilot2'), ...load('pilot3')]
/** 3차 초안(2026-12-16 섬 2 후보 — 쪽 그림을 보고 모으기 고리가 서는 책만). */
const island2Batch = load('pilot3')

describe('pilot guide packs', () => {
  it('finds the six pilots', () => expect(pilots.length).toBe(6))
  it('covers all three island 1~3 loop kinds', () => {
    expect(new Set(pilots.map((p) => p.elements!.guide!.loop!.kind))).toEqual(new Set(['find_count', 'sort_pattern', 'compare_order']))
  })
  it('second batch adds island 2·3 drafts', () => expect(drafts.length - island2Batch.length).toBe(12))
  it('third batch: island 2 sort_pattern drafts only', () => {
    expect(island2Batch.length).toBe(14)
    for (const p of island2Batch) expect([p.elements!.guide!.island, p.elements!.guide!.loop!.kind]).toEqual([2, 'sort_pattern'])
  })
  for (const p of drafts) it(`${p.title}: three moments ask the same loop`, () => expect(loopCoherence(p.elements!.guide!)).toEqual([]))
})

/**
 * 자동 검수 길: AI 가 쪽 주석을 확정하고 영어·말투·사실 검수를 한 뒤 관문을 돈다.
 * AI 기록은 ai_review 로 남고 사람 확정·검수로 세지 않는다 → 남는 사유는 「사람이 할 일」과 음성뿐이어야 한다.
 * 그 밖의 사유가 나오면 꾸러미 결함이다.
 */
describe('pilot automatic AI review path', () => {
  const AI = 'ai:claude-opus-5-5'
  const okSim = { score: 0, ok: true, flagged: [] }
  const humanOnly = (r: string) =>
    r === 'ready.page_notes.ai_confirmed_only' || /^review\./.test(r) || r === 'tone_safety_checklist' || r === 'similarity' ||
    /^ready\.voice\./.test(r) || /^ready\.variant\.(parentKo|pip)$/.test(r) || /^english_outside_island:/.test(r)
  for (const p of drafts) it(`${p.title}: only human/voice steps remain`, () => {
    let g: PlayGuidePack = { ...p.elements!.guide!, producer: 'curator-1' }
    const c = confirmPageNotes(g, { actor: AI, at: '2026-12-15T00:00:00Z', kind: 'ai_review', model: 'claude-opus-5-5', notesSha: 'a'.repeat(64) })
    if ('error' in c) throw new Error(c.error)
    g = c.guide
    expect(g.page_notes?.confirmed_kind).toBe('ai_review')
    const roles = ['english', 'tone_safety', ...(g.hasFacts ? ['fact'] as const : [])] as const
    for (const role of roles) {
      const r = appendGuideReview(g, { role, decision: 'approved', checklist: Object.fromEntries(SAFETY_CHECKS.map((k) => [k, true])) }, { actor: `${AI}:${role}`, at: 't', bundleRevision: 1, similarity: okSim, aiModel: 'claude-opus-5-5' })
      if ('error' in r) throw new Error(r.error)
      g = r.guide
      expect(r.review.reviewer_kind).toBe('ai_review')
    }
    const gate = guidePublishGate({ guide: g, revision: 1, pageCount: (p as { pageCount?: number }).pageCount, rightsOk: true, usageOk: true, wordsOk: true })
    expect(gate.ok).toBe(false)
    expect(gate.reasons).toContain('ready.page_notes.ai_confirmed_only')
    expect(gate.reasons.filter((r) => !humanOnly(r))).toEqual([])
  })
})
