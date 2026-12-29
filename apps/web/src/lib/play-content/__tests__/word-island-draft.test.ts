// apps/web/src/lib/play-content/__tests__/word-island-draft.test.ts
// 섬 4 코스 생성 초안(29차 §4) — 30 유닛 조립 · 자주 쓰는 낱말 100 배치 · N1(관계 말 뜻은 대조에서만) · N2(칸마다 잼/들림) · 보기 차례.
import { describe, expect, it } from 'vitest'
import { activityWords } from '@/components/kids/contracts'
import { answerIndex, buildWordIslandDraft, WORD_ISLAND_CONTRAST, WORD_ISLAND_FREQUENT, WORD_ISLAND_RELATION, wordIslandDraft, wordIslandMeasures, wordIslandRole, wordIslandUnits } from '../word-island.draft'

const draft = wordIslandDraft()
const manifest = buildWordIslandDraft(draft)
const measures = wordIslandMeasures(manifest)

describe('섬 4 초안 — 조립', () => {
  it('30 유닛 · 150 코스 · 30 확인이 공장 검사를 지난다', () => {
    expect(wordIslandUnits()).toHaveLength(30)
    expect(manifest.units).toHaveLength(30)
    expect(manifest.courses).toHaveLength(150)
    expect(manifest.quizzes).toHaveLength(30)
    expect(manifest.islands[0].levels.map(l => l.unitIds.length)).toEqual([6, 6, 6, 6, 6])
  })
  it('교육과정 순서와 날 활동 종류를 그대로 따른다(쓰기 칸은 쓰기 사다리, 5일째 자주 쓰는 낱말 칸만 바뀐다)', () => {
    const units = wordIslandUnits()
    for (const [u, unit] of units.entries()) {
      expect(manifest.units[u].id).toBe(unit.id)
      unit.activities.forEach((kinds, day) => {
        const got = manifest.courses[u * 5 + day].activities.map(a => a.kind)
        kinds.forEach((kind, slot) => {
          if (unit.kind === 'teach' && day === 4 && slot === 4) return
          if (got[slot] === 'sentence-blank' && unit.kind === 'review') return // 되짚기 자리 바꿈(자주 쓰는 낱말)
          expect(got[slot]).toBe(kind)
        })
      })
    }
  })
  it('발행·DB 와 닿지 않는다 — 꾸러미 id 가 초안이고 모든 자산이 /kids/media 아래 경로다', () => {
    expect(manifest.id).toBe('word-island-draft')
    expect(JSON.stringify(manifest)).not.toMatch(/supabase|https?:/)
  })
})

describe('섬 4 초안 — 자주 쓰는 낱말 100', () => {
  it('섬 4 몫 100 낱말이 모두 어느 활동에 실린다', () => {
    const want = [...WORD_ISLAND_FREQUENT.values()].flat().map(e => e.word)
    expect(want).toHaveLength(100)
    const used = new Set(manifest.courses.flatMap(c => c.activities.flatMap(activityWords).map(w => w.word)))
    expect(want.filter(w => !used.has(w))).toEqual([])
    expect(draft.frequentCarried).toEqual([])
  })
})

describe('섬 4 초안 — N1 관계 말', () => {
  it('관계 말에는 그림이 없고, 뜻 판정 칸에 오면 반드시 대조 장면이 있다', () => {
    for (const w of WORD_ISLAND_RELATION) if (wordIslandRole(w) !== 'relation') throw new Error(w)
    for (const m of measures.filter(x => x.judge === 'meaning')) {
      const relations = m.tests.filter(w => WORD_ISLAND_RELATION.has(w))
      if (relations.length) expect(m.contrast?.length, `${m.unit} ${m.day + 1}일 ${m.slot + 1}칸`).toBeGreaterThan(0)
    }
    const pictured = manifest.courses.flatMap(c => c.activities.flatMap(activityWords)).filter(w => WORD_ISLAND_RELATION.has(w.word) && w.picture)
    expect(pictured).toEqual([])
  })
  it('대조 문장은 들려주는 문장에서 관계 말 하나만 바꾼 장면을 보기로 쓴다', () => {
    const contrasted = measures.filter(m => m.contrast)
    expect(contrasted.length).toBeGreaterThanOrEqual(10)
    for (const m of contrasted) {
      const plan = WORD_ISLAND_CONTRAST[m.tests[0]]
      expect(m.contrast!.map(src => src.split('/').at(-1)!.replace('.webp', ''))).toEqual(expect.arrayContaining([...plan.others].slice(0, m.contrast!.length)))
    }
    // 대조 자리를 받은 말 + 못 받은 말 = 관계 말 전부
    expect(draft.contrastMeasured.size + draft.contrastUnmeasured.length).toBe(WORD_ISLAND_RELATION.size)
  })
})

describe('섬 4 초안 — N2 들림과 잼', () => {
  it('칸마다 meaning·form·heard 하나이고, heard 칸은 재지 않는다', () => {
    expect(measures).toHaveLength(manifest.courses.reduce((n, c) => n + c.activities.length, 0))
    for (const m of measures) {
      expect(['meaning', 'form', 'heard']).toContain(m.judge)
      if (m.judge === 'heard') expect(m.tests).toEqual([])
      else expect(m.tests.length, `${m.unit} ${m.day + 1}일 ${m.slot + 1}칸 ${m.kind}`).toBeGreaterThan(0)
    }
  })
})

describe('섬 4 초안 — 사이트 워드', () => {
  it('사이트 워드 100 중 90 이상을 터뜨리기(모양)로 잰다 — 가르친 유닛에서 못 잰 말은 그 레벨 되짚기가 먼저 받는다', () => {
    const sight = [...new Set(wordIslandUnits().flatMap(u => u.sightWords ?? []))]
    const tested = new Set(measures.filter(m => m.kind === 'sight-pop').flatMap(m => m.tests))
    expect(sight).toHaveLength(100)
    expect(sight.filter(w => tested.has(w)).length).toBeGreaterThanOrEqual(90)
    expect(measures.filter(m => m.kind === 'sight-pop').every(m => m.judge === 'form')).toBe(true)
  })
})

describe('섬 4 초안 — 보기 차례(R16)', () => {
  it('고르는 활동의 정답 자리가 한 곳에 몰리지 않는다(세 자리 보기에서 자리마다 20% 이상)', () => {
    const three = manifest.courses.flatMap(c => c.activities).map(answerIndex).filter((x): x is { at: number; of: number } => !!x && x.of === 3)
    expect(three.length).toBeGreaterThan(100)
    const share = [0, 1, 2].map(at => three.filter(x => x.at === at).length / three.length)
    for (const s of share) expect(s).toBeGreaterThanOrEqual(0.2)
  })
  it('확인 5문항의 정답 자리도 돈다', () => {
    const at = manifest.quizzes.flatMap(q => q.questions.map(x => x.choices.findIndex(w => w.word === x.answer)))
    for (const i of [0, 1, 2]) expect(at.filter(x => x === i).length / at.length).toBeGreaterThanOrEqual(0.2)
  })
})
