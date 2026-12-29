// apps/web/src/app/kids/_data/__tests__/guide-line-gate.test.ts
// 59차: 활동 안내 소리(한국어 guide-*.wav · instructionAudio)는 파일 문턱이 세지 않고, 아이에게 틀지 않는다.
// 안내 자리는 시범 + cedar 영어 한마디(voice-openai-guide.json swap) — 들어오면 꽂히고, 없으면 조용하다. 섬 1 코스 자료는 그대로다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { courseAssets, type KidsActivity, type KidsCourse, type KidsUnitQuiz } from '@/components/kids/contracts'
import { courseGateAssets, courseMediaReady, quizGateAssets } from '../media-gate'
import { GUIDE_LINES, guideLineSrc, guideLineText, isGuideAudioPath, type GuideLineIndex } from '@/lib/play-content/guide-line'
import { replayCueSrc, startCueSrc } from '@/lib/play-content/guide-cue'

type Manifest = { islands: { levels: { unitIds: string[] }[] }[]; courses: (KidsCourse & { unitId: string })[]; quizzes: KidsUnitQuiz[] }
const manifest = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')) as Manifest
const islandOneUnits = new Set(manifest.islands[0].levels.flatMap(level => level.unitIds))
const islandOne = manifest.courses.filter(course => islandOneUnits.has(course.unitId))
const instructionPaths = new Set(manifest.courses.flatMap(course => course.activities.map(activity => activity.instructionAudio)))
const HANGUL = /[ㄱ-ㆎ가-힣]/

describe('59차 안내 자리 — 한국어 안내 소리를 요구하지 않는다', () => {
  it('파일 문턱은 안내 소리를 세지 않는다(코스 905 · 확인 모두)', () => {
    for (const course of manifest.courses) {
      const gate = courseGateAssets(course)
      for (const activity of course.activities) {
        const elsewhere = courseAssets({ ...course, activities: course.activities.map(a => ({ ...a, instructionAudio: course.welcomeAudio })) as KidsCourse['activities'] }).includes(activity.instructionAudio)
        if (!elsewhere) expect(gate).not.toContain(activity.instructionAudio)
      }
      expect(gate.filter(isGuideAudioPath)).toEqual([])
    }
    for (const quiz of manifest.quizzes) expect(quizGateAssets(quiz).filter(isGuideAudioPath)).toEqual([])
  })

  it('빠진 것이 안내 소리뿐이면 모든 파일 문턱(운영)도 연다', () => {
    const course = manifest.courses.find(c => c.activities.some(a => a.instructionAudio.endsWith('guide-word-change.wav')))!
    const missing = courseGateAssets(course).filter(asset => asset === course.activities[0].instructionAudio)
    expect(missing).toEqual([])
    expect(courseMediaReady(missing, 'all-media')).toBe(true)
  })

  it('한국어 소리는 어디서도 요구 · 재생하지 않는다 — 귀 단추도 한국어 녹음으로 돌아가지 않는다', () => {
    for (const course of manifest.courses) for (const activity of course.activities as KidsActivity[]) {
      const replay = replayCueSrc(activity, () => null)
      expect(replay === null || !instructionPaths.has(replay)).toBe(true)
      expect(startCueSrc(activity, () => null)).not.toBe(activity.instructionAudio)
    }
    // 모든 안내 자리에 영어 한마디 글이 있다(≤6 낱말 · 한글 없음).
    for (const path of instructionPaths) {
      const line = guideLineText(path)
      expect(line, path).toBeTruthy()
      expect(HANGUL.test(line!)).toBe(false)
      expect(line!.split(/\s+/).length).toBeLessThanOrEqual(6)
    }
    expect(Object.values(GUIDE_LINES.lines).every(line => !HANGUL.test(line.en))).toBe(true)
  })

  it('영어 한마디 클립이 오면 그 자리에 꽂힌다 · 없으면 조용하다', () => {
    const path = '/kids/media/phonics-island/guide-word-change.wav'
    expect(guideLineSrc(path)).toBeNull()
    const index: GuideLineIndex = { ...GUIDE_LINES, swap: { [path]: 'guide-word-change-abc123' }, seconds: { 'guide-word-change-abc123': 1.2 } }
    expect(guideLineSrc(path, index)).toBe(`${GUIDE_LINES.base}guide-word-change-abc123.wav`)
    expect(guideLineSrc('/kids/media/x/guide-none.wav', index)).toBeNull()
  })

  it('섬 1 코스 자료는 그대로다(활동 · 답 · 차례 스냅숏)', () => {
    const shape = islandOne.map(course => [course.id, course.revision, course.activities.map(a => [a.id, a.kind, (a as { answer?: unknown }).answer ?? null, a.instructionAudio])])
    expect(islandOne.length).toBeGreaterThan(0)
    expect(createHash('sha256').update(JSON.stringify(shape)).digest('hex')).toBe('ea789053c9802ddc31b4734cd51466be8750a649c961ef3603fd481365e612fa')
  })
})
