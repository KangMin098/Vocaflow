// apps/web/src/lib/play-content/__tests__/sentence-island-draft.test.ts
// 섬 5 코스 생성 초안(52차 M5) — 30 유닛 조립 · 자주 쓰는 낱말 배치 · 차례 놓기 · 칸마다 잼/들림 · 보기 차례.
import { describe, expect, it } from 'vitest'
import { activityWords, validSceneOrder } from '@/components/kids/contracts'
import { SENTENCE_ISLAND_FREQUENT_EXCLUDED } from '../sentence-island-words'
import { answerIndex, buildSentenceIsland, buildSentenceIslandDraft, SENTENCE_ISLAND_FREQUENT, sentenceIslandAudioManifest, sentenceIslandDraft, sentenceIslandMeasures, sentenceIslandUnits } from '../sentence-island.draft'

const draft = sentenceIslandDraft()
const manifest = buildSentenceIslandDraft(draft)
const measures = sentenceIslandMeasures(manifest)
const activities = manifest.courses.flatMap(c => c.activities)

describe('섬 5 초안 — 조립', () => {
  it('30 유닛 · 150 코스 · 30 확인이 공장 검사를 지난다', () => {
    expect(sentenceIslandUnits()).toHaveLength(30)
    expect(manifest.units).toHaveLength(30)
    expect(manifest.courses).toHaveLength(150)
    expect(manifest.quizzes).toHaveLength(30)
    expect(manifest.islands[0].levels.map(l => l.unitIds.length)).toEqual([6, 6, 6, 6, 6])
    expect(manifest.islands[0].levels.map(l => l.id)).toEqual(['sentence-level-1', 'sentence-level-2', 'sentence-level-3', 'sentence-level-4', 'sentence-level-5'])
  })
  it('발행·DB 와 닿지 않는다 — 초안 id · 출시 id · 모든 자산이 /kids/media 아래 경로', () => {
    expect(manifest.id).toBe('sentence-island-draft')
    expect(buildSentenceIsland().id).toBe('sentence-island-launch')
    expect(JSON.stringify(manifest)).not.toMatch(/supabase|https?:/)
    expect(JSON.stringify(manifest)).not.toMatch(/\/kids\/media\/phonics-island\/pics\//)
  })
})

describe('섬 5 초안 — 자주 쓰는 낱말', () => {
  it('섬 5 몫(빼기 둘 제외)이 모두 어느 활동에 실리고, 뺀 낱말은 실리지 않는다', () => {
    const want = [...SENTENCE_ISLAND_FREQUENT.values()].flat().map(e => e.word)
    expect(want.length).toBeGreaterThanOrEqual(90)
    const used = new Set(activities.flatMap(activityWords).map(w => w.word))
    expect(want.filter(w => !used.has(w))).toEqual([])
    expect(draft.frequentCarried).toEqual([])
    for (const w of SENTENCE_ISLAND_FREQUENT_EXCLUDED) expect(want).not.toContain(w)
  })
})

describe('섬 5 초안 — 차례 놓기', () => {
  const orders = activities.filter((a): a is Extract<typeof a, { kind: 'scene-order' }> => a.kind === 'scene-order')
  it('차례 놓기가 있고, 모두 계약 검사를 지난다(장면 셋 · 섞인 보여 주기)', () => {
    expect(orders.length).toBeGreaterThanOrEqual(20)
    for (const a of orders) {
      expect(validSceneOrder(a), a.id).toBe(true)
      expect(a.scenes).toHaveLength(3)
      expect(a.shown).not.toEqual([0, 1, 2])
    }
  })
  it('장면 문장 소리가 소리 목록에 영어 책 소리로 오른다', () => {
    const clips = new Map(sentenceIslandAudioManifest().map(c => [c.path, c]))
    for (const scene of orders.flatMap(a => a.scenes)) {
      const clip = clips.get(scene.audio)
      expect(clip?.lang, scene.audio).toBe('en')
      expect(clip?.text.length).toBeGreaterThan(3)
    }
  })
})

describe('섬 5 초안 — 들림과 잼', () => {
  it('칸마다 meaning·form·heard 하나이고, heard 칸은 재지 않는다', () => {
    expect(measures).toHaveLength(activities.length)
    for (const m of measures) {
      expect(['meaning', 'form', 'heard']).toContain(m.judge)
      if (m.judge === 'heard') expect(m.tests).toEqual([])
      else expect(m.tests.length, `${m.unit} ${m.day + 1}일 ${m.slot + 1}칸 ${m.kind}`).toBeGreaterThan(0)
    }
  })
})

describe('섬 5 초안 — 보기 차례(R16)', () => {
  it('세 자리 보기에서 정답 자리마다 20% 이상', () => {
    const three = activities.map(answerIndex).filter((x): x is { at: number; of: number } => !!x && x.of === 3)
    expect(three.length).toBeGreaterThan(100)
    for (const at of [0, 1, 2]) expect(three.filter(x => x.at === at).length / three.length).toBeGreaterThanOrEqual(0.2)
  })
  it('확인 5문항의 정답 자리도 돈다', () => {
    const at = manifest.quizzes.flatMap(q => q.questions.map(x => x.choices.findIndex(w => w.word === x.answer)))
    for (const i of [0, 1, 2]) expect(at.filter(x => x === i).length / at.length).toBeGreaterThanOrEqual(0.2)
  })
})
