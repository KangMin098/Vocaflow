// apps/web/src/lib/play-factory/__tests__/stem.test.ts
import { describe, expect, it } from 'vitest'

import { similarityToTeacherNotes } from '../guide-review'
import {
  EXPLORATION_STEPS, STEM_INDEX, STEP_RULES, appendUnitReview, buildTopicMap, homeTryHazards, stemCatalogSql, stemMetaForBook,
  swBookIdOf, topicOf, unitDraftInput, unitPublishGate, withStoryweaverStem, type ExplorationUnit,
} from '../stem'
import { STEM_PILOT_UNITS } from '../stem-pilots'

const PLAN_KEYS = ['id', 'doc', 'topic', 'subject', 'grade', 'books', 'counts', 'words']

describe('STEM 색인 — 문장 없음', () => {
  it('수업안 80개, 허용 키만', () => {
    expect(STEM_INDEX.plans).toHaveLength(80)
    for (const p of STEM_INDEX.plans) expect(Object.keys(p).sort()).toEqual([...PLAN_KEYS].sort())
    expect(STEM_INDEX.rights).toBe('reference_only')
  })
  it('낱말은 1~3낱말·30자 이하, 문장 부호로 끝나는 문장이 없다', () => {
    for (const w of STEM_INDEX.plans.flatMap((p) => p.words)) {
      expect(w.length).toBeLessThanOrEqual(30)
      expect(w.split(/\s+/).length).toBeLessThanOrEqual(3)
      expect(w).not.toMatch(/[.?!]$/)
    }
  })
  it('색인 파일 어디에도 뜻풀이·그림 주소·교사 안내 키가 없다', () => {
    const raw = JSON.stringify(STEM_INDEX)
    for (const k of ['description', 'imageUrl', 'teacherSay', 'teacherNotes', 'question', 'wrong', 'correct', 'point']) expect(raw).not.toContain(`"${k}"`)
  })
})

describe('주제 지도', () => {
  it('Play 후보는 모두 지도 줄에 든다', () => {
    const m = buildTopicMap()
    expect(m.unmatched.map((p) => p.topic)).toEqual([])
    expect(m.cells.reduce((s, c) => s + c.plans.length, 0) + m.later.length).toBe(80)
  })
  it('열쇠말 줄 고르기', () => {
    expect(topicOf({ topic: 'Plant Life' })?.key).toBe('plants')
    expect(topicOf({ topic: 'Water Around Us' })?.key).toBe('water')
    expect(topicOf({ topic: 'Simple Machines' })).toBeNull()
  })
})

describe('카탈로그 키', () => {
  it('연결 책의 storyweaver_stem 과 다른 키 보존', () => {
    const id = STEM_INDEX.plans[0]!.books[0]!.id
    const meta = stemMetaForBook(id)!
    expect(meta.plans[0]!.id).toBe(STEM_INDEX.plans[0]!.id)
    expect(meta.rights).toBe('reference_only')
    expect(stemMetaForBook('0')).toBeNull()
    const out = withStoryweaverStem({ storyweaver_teacher: { a: 1 }, play_usage: { x: 1 } }, meta)
    expect(out.storyweaver_teacher).toEqual({ a: 1 })
    expect(out.play_usage).toEqual({ x: 1 })
    expect(swBookIdOf('4628-reeti-and-mithu')).toBe('4628')
  })
  it('승인용 SQL — 책 수만큼, 키 하나만, 되돌리기는 그 키만 뺀다', () => {
    const s = stemCatalogSql()
    expect(s.rows).toBe(new Set(STEM_INDEX.plans.flatMap((p) => p.books.map((b) => b.id))).size)
    expect(s.apply).toContain("jsonb_build_object('storyweaver_stem'")
    expect(s.apply).toContain('coalesce(c.curation_meta')
    expect(s.rollback).toContain("curation_meta - 'storyweaver_stem'")
  })
})

const human = (role: 'english' | 'fact' | 'tone_safety', actor: string) => ({ role, actor, at: '2026-12-15T00:00:00Z', decision: 'approved' as const, ...(role === 'tone_safety' ? { safetyChecklist: true } : {}), reviewer_kind: 'human' as const })
const SIM_OK = { score: 0, ok: true, flagged: [] }

function reviewed(u: ExplorationUnit): ExplorationUnit {
  let x: ExplorationUnit = { ...u, producer: 'maker' }
  for (const [role, actor] of [['english', 'r1'], ['fact', 'r2'], ['tone_safety', 'r1']] as const) {
    const r = appendUnitReview(x, human(role, actor))
    if ('error' in r) throw new Error(r.error)
    x = r.unit
  }
  return x
}

describe('탐험 유닛 관문', () => {
  it('걸음 1은 채점·근거 없음, 3~5만 스스로 근거', () => {
    expect(STEP_RULES.wonder).toMatchObject({ scored: false, selfEvidence: false })
    expect(EXPLORATION_STEPS.filter((k) => STEP_RULES[k].selfEvidence)).toEqual(['find_out', 'really', 'say_write'])
  })
  it('시범 3권은 섬 4·5·6 고리이고 초안이라 검수·유사도·권리에서 막힌다', () => {
    expect(STEM_PILOT_UNITS.map((u) => [u.island, u.loop.kind])).toEqual([[4, 'why'], [5, 'compare_explain'], [6, 'investigate']])
    for (const u of STEM_PILOT_UNITS) {
      const g = unitPublishGate({ unit: u, rightsOk: false, similarity: null })
      expect(g.ok).toBe(false)
      expect(g.reasons).toEqual(expect.arrayContaining(['similarity_unchecked', 'rights', 'review.english', 'review.fact', 'producer']))
      expect(g.reasons.filter((r) => r.startsWith('step.') || r.startsWith('self_task.') || r === 'parent' || r === 'home_safety' || r === 'banned_phrase' || r === 'loop_kind')).toEqual([])
    }
  })
  it('사람 검수 셋·계정 분리·유사도·권리가 갖춰지면 통과', () => {
    for (const u of STEM_PILOT_UNITS) expect(unitPublishGate({ unit: reviewed(u), rightsOk: true, similarity: SIM_OK })).toEqual({ ok: true, reasons: [] })
  })
  it('AI 검수는 기록되지만 사람 검수로 세지 않는다', () => {
    const u = { ...STEM_PILOT_UNITS[0]!, producer: 'maker' }
    expect('error' in appendUnitReview(u, { role: 'fact', actor: 'ai', at: 'x', decision: 'approved', reviewer_kind: 'ai_review' })).toBe(true)
    const r = appendUnitReview(u, { role: 'fact', actor: 'ai', at: 'x', decision: 'approved', reviewer_kind: 'ai_review', ai_model: 'claude-opus-5-5' })
    expect('unit' in r && r.unit.reviews).toHaveLength((u.reviews?.length ?? 0) + 1)
    if ('unit' in r) expect(unitPublishGate({ unit: r.unit, rightsOk: true, similarity: SIM_OK }).reasons).toContain('review.fact')
  })
  it('제작자는 검수 못 하고, 영어와 사실은 다른 계정', () => {
    const u = reviewed(STEM_PILOT_UNITS[1]!)
    expect('error' in appendUnitReview(u, human('fact', 'maker'))).toBe(true)
    expect('error' in appendUnitReview({ ...STEM_PILOT_UNITS[1]!, producer: 'maker', reviews: [{ ...human('english', 'r1'), revision: STEM_PILOT_UNITS[1]!.contentRevision }] }, human('fact', 'r1'))).toBe(true)
  })
  it('유사도가 넘으면 막힌다(수업안 문장은 검수 때만 호출자가 넣는다)', () => {
    const u = reviewed(STEM_PILOT_UNITS[0]!)
    const sim = similarityToTeacherNotes([u.steps.find_out!.en], ['She hides in the big mango tree. No one can see her there at all.'])
    expect(sim.ok).toBe(false)
    expect(unitPublishGate({ unit: u, rightsOk: true, similarity: sim }).reasons).toContain('similarity')
  })
  it('집에서 해 보기 안전 관문이 불·칼·작은 물건·약품·끈을 막는다', () => {
    for (const t of ['촛불을 켜고 그림자를 봐요', '가위로 잎을 잘라요', '구슬을 세어 봐요', '세제를 섞어 거품을 봐요', 'Use a candle', '끈으로 길이를 재요']) expect(homeTryHazards({ homeTryKo: t })).not.toEqual([])
    expect(homeTryHazards({ homeTryKo: '이불 속에서 손전등 없이 눈을 감아 봐요' })).toEqual([])
    const bad = reviewed({ ...STEM_PILOT_UNITS[2]!, parent: { ...STEM_PILOT_UNITS[2]!.parent, homeTryKo: '가위로 종이를 잘라 물길을 만들어요' } })
    expect(unitPublishGate({ unit: bad, rightsOk: true, similarity: SIM_OK }).reasons).toContain('home_safety')
  })
  it('초안 입력은 책 본문·주제·섬 낱말 세 칸뿐', () => {
    const x = unitDraftInput({ bookPages: [{ page: 1, text: 'a' }], topic: 'Plant Life', islandWords: ['tree'], ...({ lessonPlan: 'should be dropped' } as object) } as never)
    expect(Object.keys(x).sort()).toEqual(['bookPages', 'islandWords', 'topic'])
  })
})

describe('탐험 유닛 저장(play_stem_unit)·편집', () => {
  it('다른 키를 보존하고 읽기는 모양이 맞을 때만', async () => {
    const { readStemUnit, withStemUnit } = await import('../stem')
    const { STEM_PILOT_UNITS: P } = await import('../stem-pilots')
    const meta = withStemUnit({ storyweaver_teacher: { a: 1 }, play_loop: { kind: 'why' } }, P[0])
    expect(meta.storyweaver_teacher).toEqual({ a: 1 })
    expect(readStemUnit(meta)?.id).toBe(P[0].id)
    expect(readStemUnit({ play_stem_unit: { version: 2 } })).toBeNull()
    expect(readStemUnit(null)).toBeNull()
  })
  it('편집은 바뀐 칸만, 개정 +1, 앞 개정 검수는 관문에서 다시 요구', async () => {
    const { applyUnitEdit, unitPublishGate } = await import('../stem')
    const { STEM_PILOT_UNITS: P } = await import('../stem-pilots')
    const u = P[2]
    expect(applyUnitEdit(u, { steps: { wonder: u.steps.wonder!.en } }, 'ed').changed).toEqual([])
    const { unit, changed } = applyUnitEdit(u, { steps: { wonder: 'The tank is dry. What will happen?' }, parent: { findAtHomeKo: '어른과 함께 비 온 뒤 물이 모이는 곳을 창밖에서 찾아봐요.', questionsKo: ['a', 'b', 'c'] } }, 'ed')
    expect(changed).toEqual(['steps.wonder', 'parent.findAtHomeKo', 'parent.questionsKo'])
    expect(unit.contentRevision).toBe(u.contentRevision + 1)
    expect(unit.parent.questionsKo).toEqual(['a', 'b'])
    expect(unit.editors).toContain('ed')
    expect(unitPublishGate({ unit, rightsOk: true, similarity: { score: 0, ok: true, flagged: [] } }).reasons).toContain('review.english')
  })
  it('parseUnitEdit 은 문자열 칸만·길이 제한', async () => {
    const { parseUnitEdit } = await import('../stem')
    expect(() => parseUnitEdit({ baseRevision: 1 })).toThrow()
    const r = parseUnitEdit({ id: 'x', baseRevision: 1, steps: { wonder: 'hi', story: 3, bogus: 'x' }, parent: { learnKo: 'a'.repeat(601), homeTryKo: 'ok' } })
    expect(r.edit.steps).toEqual({ wonder: 'hi' })
    expect(r.edit.parent).toEqual({ homeTryKo: 'ok' })
  })
  it('승인 SQL: 키가 없을 때만 넣고 되돌리기는 키만 뺀다', async () => {
    const { stemUnitSeedSql } = await import('../stem')
    const { STEM_PILOT_UNITS: P } = await import('../stem-pilots')
    const sql = stemUnitSeedSql(P)
    expect(sql.rows).toBe(3)
    expect(sql.apply).toContain("not (coalesce(b.curation_metadata, '{}'::jsonb) ? 'play_stem_unit')")
    expect(sql.rollback).toContain("curation_metadata - 'play_stem_unit'")
  })
  it('시범 3권 검수 기록은 모두 ai_review(사람 검수 없음) · 유사도 기록 0.3 미만', async () => {
    const { STEM_PILOT_UNITS: P } = await import('../stem-pilots')
    for (const u of P) {
      expect(u.reviews?.length).toBe(u.contentRevision === 4 ? 12 : 9)
      expect(u.reviews!.every(r => r.reviewer_kind === 'ai_review' && !!r.ai_model)).toBe(true)
      expect(u.similarityCheck!.score).toBeLessThan(0.3)
    }
    expect(P.find(u => u.id.includes('busy'))!.evidenceChecks).toHaveLength(4)
  })
  it('개정 2: 개정 1 에 applyUnitEdit — 다리 세기 근거를 8쪽 견주기로', async () => {
    const { STEM_PILOT_UNITS_R2: R2, STEM_PILOT_UNITS_R1: R1, REVISION_2_EDITS } = await import('../stem-pilots')
    const { unitTexts } = await import('../stem')
    for (const u of R2) {
      expect(u.contentRevision).toBe(2)
      expect(R1.find(r => r.id === u.id)!.contentRevision).toBe(1)
      expect(REVISION_2_EDITS[u.id]).toBeDefined()
    }
    const [mango, ants] = R2
    expect(unitTexts(mango!).join(' ')).not.toMatch(/leaves hide|with its nose/)
    expect(ants!.loop.evidence_page).toBe(8)
    expect(unitTexts(ants!).join(' ')).not.toMatch(/legs/)
  })
  it('개정 3: 그 개정의 AI 검수 셋이 모두 승인(검수자 셋 모두 다름)·유사도 0.25 이하·밖 활동 어른과 함께·물가 없음', async () => {
    const { STEM_PILOT_UNITS_R3: P, REVISION_3_EDITS } = await import('../stem-pilots')
    const { unitPublishGate } = await import('../stem')
    for (const u of P) {
      expect(u.contentRevision).toBe(3)
      expect(REVISION_3_EDITS[u.id]).toBeDefined()
      expect(u.similarityCheck!.revision).toBe(3)
      expect(u.similarityCheck!.score).toBeLessThanOrEqual(0.25)
      const cur = u.reviews!.filter(r => r.revision === 3)
      expect(cur.map(r => r.role).sort()).toEqual(['english', 'fact', 'tone_safety'])
      expect(new Set(cur.map(r => r.actor)).size).toBe(3)
      expect(cur.every(r => r.decision === 'approved' && r.reviewer_kind === 'ai_review' && !!r.ai_model)).toBe(true)
      expect(cur.find(r => r.role === 'tone_safety')!.safetyChecklist).toBe(true)
      // AI 검수는 관문의 사람 검수로 세지 않는다.
      expect(unitPublishGate({ unit: u, rightsOk: true, similarity: { score: 0, ok: true, flagged: [] } }).reasons).toContain('review.english')
      const ko = [u.parent.homeTryKo, u.parent.findAtHomeKo].join(' ')
      expect(ko).not.toMatch(/물웅덩이|배수구 근처|개울에서|연못에서/)
      if (/공원|집 앞|밖에서/.test(ko)) expect(ko).toContain('어른과 함께')
    }
    const [, ants, water] = P
    expect(ants!.steps.find_out!.pages).toEqual([8])
    expect(ants!.steps.find_out!.en).toContain('one ant and one ball')
    expect(ants!.evidenceChecks!.find(e => e.revision === 3)).toMatchObject({ page: 8, decision: 'confirmed' })
    expect(water!.parent.findAtHomeKo).toContain('집 안 창가')
    expect(water!.parent.homeTryKo).toContain('어른과 함께')
  })
  it('개정 4: Missing Water 만 글 수준 편집(두 저수지 구분)·개정 4 AI 검수 셋 승인·다른 유닛은 개정 3', async () => {
    const { STEM_PILOT_UNITS: P, STEM_PILOT_UNITS_R3: R3 } = await import('../stem-pilots')
    expect(P.map(u => u.contentRevision)).toEqual([3, 3, 4])
    const water = P[2]!, before = R3[2]!
    expect(water.steps.wonder!.en).toContain('The tank in the village is dry')
    expect(water.steps.find_out!.en).toContain('the full tank up the hill')
    expect(water.steps.find_out!.answer).toEqual(before.steps.find_out!.answer)
    expect(water.steps.wonder!.options).toEqual(before.steps.wonder!.options)
    expect(water.loop).toEqual(before.loop)
    expect(water.parent).toEqual(before.parent)
    const cur = water.reviews!.filter(r => r.revision === 4)
    expect(cur.map(r => r.role).sort()).toEqual(['english', 'fact', 'tone_safety'])
    expect(new Set(cur.map(r => r.actor)).size).toBe(3)
    expect(cur.every(r => r.decision === 'approved' && r.reviewer_kind === 'ai_review')).toBe(true)
    expect(water.similarityCheck!.revision).toBe(4)
    expect(P[0]).toEqual(R3[0]); expect(P[1]).toEqual(R3[1])
  })
  it('applyUnitEdit 은 근거 쪽·보기·정답·고리·능력도 바꾸고 개정 +1', async () => {
    const { applyUnitEdit } = await import('../stem')
    const { STEM_PILOT_UNITS_R1: R1 } = await import('../stem-pilots')
    const u = R1[1]!
    const { unit, changed } = applyUnitEdit(u, { stepFields: { find_out: { pages: [8], answer: ['ant', 'ball'] } }, loop: { evidence_page: 8 }, abilities: ['observe'] }, 'ed')
    expect(changed).toEqual(['steps.find_out.pages', 'steps.find_out.answer', 'loop.evidence_page', 'parent.abilities'])
    expect(unit.contentRevision).toBe(2)
    expect(unit.steps.find_out!.en).toBe(u.steps.find_out!.en)
    expect(applyUnitEdit(u, { loop: { evidence_page: u.loop.evidence_page } }, 'ed').changed).toEqual([])
  })
})
