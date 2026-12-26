// apps/web/src/lib/play-content/__tests__/letter-island.test.ts
import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildLetterIsland, LETTER_ISLAND_ART_ORDER, letterIslandAudioManifest, letterIslandSpecs, letterIslandUnits, letterIslandWordArt } from '../letter-island'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
import { activityWords, expectedActivityResponse, isCourseReady, isKidsAsset, isQuizReady } from '@/components/kids/contracts'
import { appendFactoryUnit, assemblePlayUnit, factoryAssets } from '@/lib/play-factory/model'
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'

const publicDir = path.resolve(process.cwd(), 'public')
const plans = letterIslandUnits()
const specs = letterIslandSpecs()
const bundle = buildLetterIsland()
const audio = letterIslandAudioManifest(bundle)
const art = letterIslandWordArt()

describe('글자 섬(섬 2) 유닛 생성기', () => {
  it('30 유닛 · 150일 · 30 퀴즈를 5 레벨에 6개씩 만든다', () => {
    expect(plans).toHaveLength(30)
    expect(specs).toHaveLength(30)
    expect(specs.flatMap(s => s.dayPlans!)).toHaveLength(150)
    expect(validatePlayBundle(bundle)).toBe(bundle)
    expect(bundle.islands).toHaveLength(1)
    expect(bundle.islands[0]).toMatchObject({ id: 'letter-island', title: '글자 섬', vLevel: 0 })
    expect(bundle.islands[0].levels.map(l => l.unitIds.length)).toEqual([6, 6, 6, 6, 6])
    expect(bundle.islands[0].levels.flatMap(l => l.unitIds)).toEqual(plans.map(p => p.id))
    expect(bundle.units).toHaveLength(30); expect(bundle.courses).toHaveLength(150); expect(bundle.quizzes).toHaveLength(30)
  })

  it('하루 활동 종류가 계획(unit.activities)과 순서까지 같고 모두 계약을 통과한다', () => {
    for (const [i, spec] of specs.entries()) {
      expect(spec.dayPlans!.map(d => d.activities.map(a => a.kind)), spec.id).toEqual(plans[i].activities.map(day => [...day]))
    }
    for (const course of bundle.courses) {
      const unit = bundle.units.find(u => u.id === course.unitId)!
      expect(isCourseReady(course, new Set(unit.wordIds)), course.id).toBe(true)
      for (const activity of course.activities) {
        expect(expectedActivityResponse(activity) !== null || ['picture-card', 'chant', 'repeat', 'trace', 'book'].includes(activity.kind), activity.id).toBe(true)
        expect(activity.instruction.trim().length, activity.id).toBeGreaterThan(0)
      }
    }
  })

  it('퀴즈마다 정답이 보기 안에 꼭 하나이고 정답 자리가 고정되지 않는다', () => {
    for (const quiz of bundle.quizzes) {
      const unit = bundle.units.find(u => u.id === quiz.unitId)!
      expect(isQuizReady(quiz, new Set(unit.wordIds)), quiz.id).toBe(true)
      for (const q of quiz.questions) expect(q.choices.filter(w => w.word === q.answer), q.id).toHaveLength(1)
      expect(new Set(quiz.questions.map(q => q.choices.findIndex(w => w.word === q.answer))).size, quiz.id).toBeGreaterThan(1)
    }
  })

  it('「같아요/달라요」 소리 비교는 두 답이 고르게 섞여 한쪽만 눌러도 맞히는 일이 없다', () => {
    const answers = bundle.courses.flatMap(c => c.activities).filter(a => a.kind === 'sound-compare').map(a => expectedActivityResponse(a)![0])
    expect(answers.length).toBeGreaterThan(0)
    const same = answers.filter(r => r === 'same').length
    // 2026-12-13 Codex 검수: 30개 모두 「다름」이었다
    expect(same / answers.length).toBeGreaterThanOrEqual(0.3)
    expect(same / answers.length).toBeLessThanOrEqual(0.7)
  })

  it('그림 잇기(read-match)는 그림 순서가 늘 같지 않아 자리로 맞힐 수 없다', () => {
    const orders = bundle.courses.flatMap(c => c.activities).filter(a => a.kind === 'read-match').map(a => (a as { shown: number[] }).shown.join(','))
    expect(orders.length).toBeGreaterThan(1)
    expect(new Set(orders).size).toBeGreaterThan(1)
  })

  it('가르침 유닛은 새 낱말을 모두 쓰고, 되짚기 유닛은 같은 레벨 낱말만 다시 만난다', () => {
    for (const [i, plan] of plans.entries()) {
      const used = new Set(specs[i].words)
      if (plan.kind === 'teach') for (const w of plan.newWords) expect(used.has(w), `${plan.id}:${w}`).toBe(true)
      else {
        const level = new Set(plans.filter(p => p.levelOrder === plan.levelOrder).flatMap(p => p.newWords))
        expect([...used].filter(w => level.has(w)).length, plan.id).toBeGreaterThanOrEqual(10)
      }
    }
  })

  it('그림 순서는 섬 2 새 낱말을 정확히 한 번씩, 첫 등장 순서로 덮는다', () => {
    const firstSeen = [...new Set(plans.flatMap(p => p.newWords))]
    expect([...LETTER_ISLAND_ART_ORDER]).toEqual(firstSeen)
    expect(new Set(LETTER_ISLAND_ART_ORDER).size).toBe(LETTER_ISLAND_ART_ORDER.length)
    LETTER_ISLAND_ART_ORDER.forEach((word, index) => {
      expect(art[word]).toEqual({ src: `/kids/media/letter-island/words-${String(Math.floor(index / 16) + 1).padStart(2, '0')}.webp`, x: index % 4, y: Math.floor((index % 16) / 4), columns: 4, rows: 4 })
    })
  })

  it('꾸러미가 부르는 파일(음성 452 · 그림 시트 11)은 모두 디스크에 있다', () => {
    const missing = factoryAssets(bundle).filter(asset => !existsSync(path.join(publicDir, asset)))
    expect(missing).toEqual([])
    const sheets = new Set(Object.values(art).map(p => p.src))
    expect(sheets.size).toBe(Math.ceil(LETTER_ISLAND_ART_ORDER.length / 16))
    for (const src of sheets) expect(existsSync(path.join(publicDir, src)), src).toBe(true)
    expect(factoryAssets(bundle).every(isKidsAsset)).toBe(true)
    // 목록은 글자 섬 음성 전부 — 생성 스크립트는 이미 있는 파일을 건너뛴다.
    expect(audio.every(c => c.path.startsWith('/kids/media/letter-island/'))).toBe(true)
    expect(new Set(audio.map(c => c.id)).size).toBe(audio.length)
    expect(new Set(audio.map(c => c.path)).size).toBe(audio.length)
  })

  it('음성 목록 원고: 낱말·퀴즈는 영어 낱말, 책은 두 낱말, 안내는 한국어', () => {
    for (const clip of audio) {
      expect(clip.text.trim().length, clip.id).toBeGreaterThan(0)
      if (clip.role === 'word' || clip.role === 'quiz') expect(clip.text, clip.id).toMatch(/^[a-z]+$/)
      if (clip.role === 'book') expect(clip.text, clip.id).toMatch(/^[a-z]+\. [a-z]+\.$/)
      if (clip.role === 'guide') { expect(clip.lang).toBe('ko'); expect(clip.text).not.toMatch(/\p{Extended_Pictographic}/u) }
    }
    const words = audio.filter(c => c.role === 'word').map(c => c.text).sort()
    expect(words).toEqual(expect.arrayContaining([...LETTER_ISLAND_ART_ORDER].sort()))
    expect(audio.filter(c => c.role === 'quiz')).toHaveLength(150)
  })

  it('아이 화면 문구에 이모지가 없고 낱말 그림·소리는 섬 2 경로를 쓴다', () => {
    for (const course of bundle.courses) for (const activity of course.activities) {
      expect(activity.instruction, activity.id).not.toMatch(/\p{Extended_Pictographic}/u)
      for (const word of activityWords(activity)) if (art[word.word]) {
        expect(word.audio).toBe(`/kids/media/letter-island/words/${word.word}.wav`)
        expect(word.picture?.src).toBe(art[word.word].src)
      }
    }
  })

  it('발행 빌더 경로(assemblePlayUnit → appendFactoryUnit)로 붙여도 섬 이름은 글자 섬이다', () => {
    const source = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES }
    const first = assemblePlayUnit(specs[0], source)
    expect(first.islands.map(i => [i.id, i.title])).toEqual([['letter-island', '글자 섬']])
    const joined = appendFactoryUnit(first, assemblePlayUnit(specs[1], source))
    expect(joined.islands.map(i => i.title)).toEqual(['글자 섬'])
    expect(bundle.islands.map(i => i.title)).toEqual(['글자 섬'])
  })
  it('결정적이다 — 두 번 만들어도 같다', () => {
    expect(buildLetterIsland()).toEqual(bundle)
    expect(letterIslandSpecs()).toEqual(specs)
    expect(letterIslandAudioManifest()).toEqual(audio)
  })
})
