// apps/web/src/lib/play-content/__tests__/story-island-draft.test.ts
// 섬 6 코스 생성 초안(52차 M6) — 30 유닛 조립 · 다시 말하기 · 다시 쓰기(보완 설계 10.3) · 칸마다 잼/들림 · 보기 차례.
import { describe, expect, it } from 'vitest'
import { activityWords, validSayFrame, validSceneOrder, validWriteFrame } from '@/components/kids/contracts'
import { answerIndex, buildStoryIsland, buildStoryIslandDraft, storyIslandAudioManifest, storyIslandDraft, storyIslandMeasures, storyIslandRole, storyIslandUnits } from '../story-island.draft'

const draft = storyIslandDraft()
const manifest = buildStoryIslandDraft(draft)
const measures = storyIslandMeasures(manifest)
const activities = manifest.courses.flatMap(c => c.activities)

describe('섬 6 초안 — 조립', () => {
  it('30 유닛 · 150 코스 · 30 확인이 공장 검사를 지난다', () => {
    expect(storyIslandUnits()).toHaveLength(30)
    expect(manifest.units).toHaveLength(30)
    expect(manifest.courses).toHaveLength(150)
    expect(manifest.quizzes).toHaveLength(30)
    expect(manifest.islands[0].levels.map(l => l.id)).toEqual(['story-level-1', 'story-level-2', 'story-level-3', 'story-level-4', 'story-level-5'])
    expect(manifest.islands[0].levels.map(l => l.unitIds.length)).toEqual([6, 6, 6, 6, 6])
  })
  it('발행·DB 와 닿지 않는다 — 초안 id · 출시 id · 모든 자산이 /kids/media 아래 경로', () => {
    expect(manifest.id).toBe('story-island-draft')
    expect(buildStoryIsland().id).toBe('story-island-launch')
    expect(JSON.stringify(manifest)).not.toMatch(/supabase|https?:/)
  })
  it('코스는 모두 7칸 이하이고 날마다 책이 있다', () => {
    for (const c of manifest.courses) {
      expect(c.activities.length, c.id).toBeLessThanOrEqual(7)
      expect(c.activities.some(a => a.kind === 'book'), c.id).toBe(true)
    }
  })
})

describe('섬 6 초안 — 다시 말하기 · 다시 쓰기', () => {
  const ending = manifest.courses.filter(c => c.activities.some(a => a.kind === 'say-frame'))
  it('차례 놓기로 끝나는 날(가르치는 유닛 2일 · 되짚기 1일)이 차례 놓기 → 다시 말하기 → 다시 쓰기로 끝난다', () => {
    expect(ending).toHaveLength(25 * 2 + 5)
    for (const c of ending) expect(c.activities.slice(-3).map(a => a.kind), c.id).toEqual(['scene-order', 'say-frame', 'write-frame'])
  })
  it('세 걸음 모두 계약 검사를 지나고, 다시 말하기 장면은 차례 놓기 장면 그대로다', () => {
    for (const c of ending) {
      const [order, say, write] = c.activities.slice(-3)
      if (order.kind !== 'scene-order' || say.kind !== 'say-frame' || write.kind !== 'write-frame') throw new Error(c.id)
      expect(validSceneOrder(order), c.id).toBe(true)
      expect(validSayFrame(say), c.id).toBe(true)
      expect(validWriteFrame(write), c.id).toBe(true)
      expect(say.retell!.map(r => r.image)).toEqual(order.scenes.map(s => s.image))
      expect(order.scenes.map(s => s.image)).toContain(write.picture!.image)
    }
  })
  it('채점하지 않는다 — 두 칸은 들림으로만 적힌다', () => {
    for (const m of measures.filter(x => x.kind === 'say-frame' || x.kind === 'write-frame')) expect(m.judge).toBe('heard')
  })
  it('다시 쓰기 문장 소리 · 새 안내 음성이 소리 목록에 있다', () => {
    const clips = new Map(storyIslandAudioManifest().map(c => [c.path, c]))
    expect(clips.get('/kids/media/story-island/guide-retell.wav')?.lang).toBe('ko')
    expect(clips.get('/kids/media/story-island/guide-rewrite.wav')?.lang).toBe('ko')
    for (const c of ending) for (const scene of c.activities.flatMap(a => (a.kind === 'scene-order' ? a.scenes : []))) expect(clips.get(scene.audio)?.lang, scene.audio).toBe('en')
  })
})

describe('섬 6 초안 — 들림과 잼', () => {
  it('칸마다 meaning·form·heard 하나이고, heard 칸은 재지 않는다', () => {
    expect(measures).toHaveLength(activities.length)
    for (const m of measures) {
      if (m.judge === 'heard') expect(m.tests).toEqual([])
      else expect(m.tests.length, `${m.unit} ${m.day + 1}일 ${m.slot + 1}칸 ${m.kind}`).toBeGreaterThan(0)
    }
  })
  it('섬 6 교육과정 그림 낱말(n·v·a)이 모두 어느 활동에 그림으로 실린다', () => {
    const used = new Set(activities.flatMap(activityWords).filter(w => w.picture).map(w => w.word))
    const pictured = storyIslandUnits().flatMap(u => u.newWords).filter(w => storyIslandRole(w) === 'picture')
    expect(storyIslandUnits().flatMap(u => u.newWords)).toHaveLength(375)
    expect(pictured.length).toBe(110)
    expect(pictured.filter(w => !used.has(w))).toEqual([])
    expect(draft.frequentCarried).toEqual([])
  })
})

describe('섬 6 초안 — 보기 차례(R16)', () => {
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
