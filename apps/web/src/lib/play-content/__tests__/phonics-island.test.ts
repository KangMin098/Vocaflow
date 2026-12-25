// apps/web/src/lib/play-content/__tests__/phonics-island.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { validatePlayBundle } from '@/app/kids/_data/bundles'
import { activityWords, expectedActivityResponse, rime, sentenceTokens, validSayFrame, validSentenceBlank } from '@/components/kids/contracts'
import { FREQUENT_WORDS, FREQUENT_WORDS_SHA256 } from '../frequent-words'
import { PHONICS_ISLAND_ART_ORDER, PHONICS_ISLAND_FREQUENT, PHONICS_ISLAND_FREQUENT_ART_ORDER, buildPhonicsIsland, phonicsFrequentWord, phonicsIslandAudioManifest, phonicsIslandFrequentArt, phonicsIslandUnits, phonicsIslandWord, phonicsIslandWordArt } from '../phonics-island'

describe('파닉스 섬(섬 3) 생성기', () => {
  const manifest = buildPhonicsIsland()
  const activities = manifest.courses.flatMap(c => c.activities)

  it('30 유닛 · 150 코스 · 퀴즈 30개를 공장 검사를 통과해 만든다', () => {
    expect(phonicsIslandUnits()).toHaveLength(30)
    expect(manifest.units).toHaveLength(30)
    expect(manifest.courses).toHaveLength(150)
    expect(manifest.quizzes).toHaveLength(30)
  })

  it('계획한 활동 종류를 그대로 쓰고, 섬 3 새 활동(글자 바꾸기·철자·문장 그림·소리 나누기)이 모두 나온다', () => {
    const kinds = new Set(activities.map(a => a.kind))
    for (const kind of ['word-change', 'spell-pick', 'sentence-picture', 'word-sort'] as const) expect(kinds.has(kind), kind).toBe(true)
    // 가르치는 유닛 5일째는 4번째 칸(따라 말하기) 자리와 7번째 칸이 자주 쓰는 낱말 활동이다(아래 describe).
    const planned = phonicsIslandUnits().flatMap(u => u.activities.flatMap((kinds, day) => kinds.filter((_, slot) => !(u.kind === 'teach' && day === 4 && slot === 4))))
    const frequent = manifest.courses.filter(c => c.dayInUnit === 5 && c.activities.length === 7).flatMap(c => [c.activities[4], c.activities[6]])
    expect(frequent).toHaveLength(50)
    expect(activities.filter(a => !frequent.includes(a)).map(a => a.kind).sort()).toEqual([...planned].sort())
  })

  it('모든 새 낱말에 뜻·그림 칸이 있고 그림 순서는 251칸이다', () => {
    expect(PHONICS_ISLAND_ART_ORDER).toHaveLength(251)
    for (const word of PHONICS_ISLAND_ART_ORDER) expect(phonicsIslandWord(word).ko.length, word).toBeGreaterThan(0)
  })

  it('소리 나누기는 두 묶음 패턴 중 하나만 가진 낱말을 쓴다', () => {
    for (const a of activities) if (a.kind === 'word-sort') {
      expect(new Set(a.answer).size).toBe(2)
      expect(a.words.map(w => w.word)).not.toContain(a.groups[0].example.word)
    }
  })

  it('정답 자리가 한쪽으로 쏠리지 않는다(sound-compare 같음 비율 0.3~0.7)', () => {
    const compares = activities.filter(a => a.kind === 'sound-compare')
    const same = compares.filter(a => a.kind === 'sound-compare' && a.pair[0].word === a.pair[1].word).length
    expect(same / compares.length).toBeGreaterThan(0.3)
    expect(same / compares.length).toBeLessThan(0.7)
  })

  it('음성 목록은 결정적이고 원고가 비지 않는다', () => {
    const clips = phonicsIslandAudioManifest(manifest)
    expect(clips.length).toBeGreaterThan(251)
    for (const clip of clips) expect(clip.text.trim().length, clip.path).toBeGreaterThan(0)
    expect(phonicsIslandAudioManifest(buildPhonicsIsland())).toEqual(clips)
  })

  it('끝 e 낱말의 끝소리는 앞 모음부터다(bake ≠ same, change ≠ chance)', () => {
    expect(rime('bake')).toBe('ake')
    expect(rime('same')).not.toBe(rime('bake'))
    expect(rime('change')).not.toBe(rime('chance'))
    expect(rime('free')).toBe('ee')
    expect(rime('cat')).toBe('at')
  })

  it('끝소리 짝·다른 하나는 소리가 헷갈리는 철자(ow·oo·wa, 여러 음절, o 끝)를 쓰지 않는다', () => {
    const syllables = (w: string) => (w.replace(/([^aeiou])e$/, '$1').match(/[aeiouy]+/g) ?? []).length
    for (const a of activities) {
      if (a.kind === 'rhyme-match') for (const w of [a.target, ...a.choices.filter(c => c.word === a.answer)]) {
        expect(syllables(w.word), w.word).toBe(1)
        expect(/^(w|wh|qu)a/.test(w.word) || /^(ow|ou|oo|ea)/.test(rime(w.word) ?? ''), w.word).toBe(false)
      }
      if (a.kind === 'odd-one-out') for (const w of a.choices) expect(/(o|ow)$/.test(w.word), w.word).toBe(false)
    }
  })

  it('짧은 뜻은 띄어쓰기를 지킨다(소원을 빌다)', () => {
    expect(phonicsIslandWord('wish').ko).toBe('소원을 빌다')
  })
})

describe('파닉스 섬 5일째 — 자주 쓰는 낱말 300 중 섬 3 몫', () => {
  const manifest = buildPhonicsIsland()
  const island3 = FREQUENT_WORDS.filter(entry => entry.island === 3)
  const day5 = (unitId: string) => manifest.courses.find(c => c.unitId === unitId && c.dayInUnit === 5)!

  it('확정 목록 sha256 을 고정한다(원본 r16 과 사본이 같은 바이트)', () => {
    const sha = (path: string) => createHash('sha256').update(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')).digest('hex')
    const copy = fileURLToPath(new URL('../frequent-words.json', import.meta.url))
    expect(sha(copy)).toBe(FREQUENT_WORDS_SHA256)
    expect(FREQUENT_WORDS_SHA256).toBe('1f5238b4ac5134d7f992e3a0073b580aefc4c4801261b93d502258f8aa60c6d6')
    expect(sha(resolve(dirname(copy), '../../../../../scripts/play/open-books/reviews/r16/frequent-300-final.json'))).toBe(FREQUENT_WORDS_SHA256)
  })

  it('300 = 가르치는 유닛 75 × 넷 · 섬 3 몫 100(S35 P31 R13 C8 F7 A5 N1)', () => {
    expect(FREQUENT_WORDS).toHaveLength(300)
    expect(new Set(FREQUENT_WORDS.map(e => e.word)).size).toBe(300)
    const units = new Map<string, number>()
    for (const e of FREQUENT_WORDS) units.set(e.unit, (units.get(e.unit) ?? 0) + 1)
    expect(units.size).toBe(75)
    expect([...units.values()].every(n => n === 4)).toBe(true)
    expect(island3).toHaveLength(100)
    const kinds: Record<string, number> = {}
    for (const e of island3) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1
    expect(kinds).toEqual({ S: 35, P: 31, R: 13, C: 8, F: 7, A: 5, N: 1 })
    const teach = phonicsIslandUnits().filter(u => u.kind === 'teach').map(u => u.id)
    expect([...PHONICS_ISLAND_FREQUENT.keys()].sort()).toEqual([...teach].sort())
  })

  it('섬 3 100낱말이 모두 제 유닛 5일째 활동에 실리고 다른 날·다른 유닛·되짚기 유닛에는 없다', () => {
    const frequentSet = new Set(island3.map(e => e.word))
    for (const unit of phonicsIslandUnits()) {
      const mine = island3.filter(e => e.unit === unit.id).map(e => e.word)
      for (const course of manifest.courses.filter(c => c.unitId === unit.id)) {
        const words = new Set(course.activities.flatMap(activityWords).map(w => w.word))
        const found = [...words].filter(w => frequentSet.has(w))
        if (course.dayInUnit === 5 && unit.kind === 'teach') expect(found.sort(), course.id).toEqual([...mine].sort())
        else expect(found, course.id).toEqual([])
      }
      expect(manifest.quizzes.find(q => q.unitId === unit.id)!.questions.flatMap(q => q.choices.map(w => w.word)).filter(w => frequentSet.has(w)), unit.id).toEqual([])
    }
    // 5일째: 4번째 칸(따라 말하기 자리)과 7번째 칸이 자주 쓰는 낱말 활동, 그 밖 칸은 계획 그대로.
    for (const unit of phonicsIslandUnits().filter(u => u.kind === 'teach')) {
      const course = day5(unit.id)
      expect(course.activities.map(a => a.kind).filter((_, i) => i !== 4 && i !== 6)).toEqual(unit.activities[4].filter((_, i) => i !== 4))
      for (const i of [4, 6]) expect(['picture-match', 'sentence-blank']).toContain(course.activities[i].kind)
      const targets = course.activities.flatMap(a => expectedActivityResponse(a) ?? [])
      for (const e of island3.filter(e => e.unit === unit.id && e.kind === 'P')) expect(targets, `${unit.id} ${e.word}`).toContain(e.word)
    }
  })

  it('모든 코스는 활동 7개 이하이고 계약·validatePlayBundle 을 통과한다', () => {
    expect(() => validatePlayBundle(manifest)).not.toThrow()
    for (const course of manifest.courses) {
      expect(course.activities.length, course.id).toBeGreaterThanOrEqual(5)
      expect(course.activities.length, course.id).toBeLessThanOrEqual(7)
      for (const a of course.activities) {
        if (a.kind === 'sentence-blank') {
          expect(validSentenceBlank(a), a.id).toBe(true)
          expect(a.choices.filter(w => sentenceTokens(a.text).includes(w.word)).map(w => w.word), a.id).toEqual([a.target.word])
        }
        if (a.kind === 'say-frame') expect(validSayFrame(a), a.id).toBe(true)
        if (a.kind === 'sight-pop') throw new Error(`섬 3 에 sight-pop 이 생겼습니다: ${a.id}`)
      }
    }
    for (const unit of manifest.units) expect(unit.wordIds.length, unit.id).toBeLessThanOrEqual(24)
    for (const unit of phonicsIslandUnits().filter(u => u.kind === 'teach')) expect(day5(unit.id).activities, unit.id).toHaveLength(7)
  })

  it('그림 규칙: P 낱말만 그림 칸(words-17 부터)을 받고 그림 아닌 낱말은 그림이 없다', () => {
    expect(PHONICS_ISLAND_FREQUENT_ART_ORDER).toEqual(island3.filter(e => e.kind === 'P').map(e => e.word))
    expect(PHONICS_ISLAND_FREQUENT_ART_ORDER).toHaveLength(31)
    for (const e of island3) {
      const word = phonicsFrequentWord(e.word)
      if (e.kind === 'P') expect(word.picture?.src, e.word).toMatch(/\/kids\/media\/phonics-island\/words-1[78]\.webp$/)
      else expect(word.picture, e.word).toBeUndefined()
    }
    const art = phonicsIslandFrequentArt()
    expect(art[PHONICS_ISLAND_FREQUENT_ART_ORDER[0]]).toEqual({ src: '/kids/media/phonics-island/words-17.webp', x: 0, y: 0, columns: 4, rows: 4 })
    expect(art[PHONICS_ISLAND_FREQUENT_ART_ORDER[16]]).toEqual({ src: '/kids/media/phonics-island/words-18.webp', x: 0, y: 0, columns: 4, rows: 4 })
    for (const a of manifest.courses.flatMap(c => c.activities)) for (const w of activityWords(a)) if (art[w.word]) expect(w.picture, w.word).toEqual(art[w.word])
  })

  it('기존 그림 251칸(words-01~16)은 번호·자리가 그대로다', () => {
    const art = phonicsIslandWordArt()
    const first = PHONICS_ISLAND_ART_ORDER.slice(0, 251).map(w => [w, art[w]])
    expect(createHash('sha256').update(JSON.stringify(first)).digest('hex')).toBe('38418da3fd23c4779d10766f30963a1f896948af4f37d27038c992f7ed3dfc4c')
    expect(PHONICS_ISLAND_ART_ORDER.some(w => PHONICS_ISLAND_FREQUENT_ART_ORDER.includes(w))).toBe(false)
  })

  it('줄임말 소리 파일은 _ 로 바꾼 이름이고 음성 목록 원고는 원래 꼴·문장이다', () => {
    const clips = phonicsIslandAudioManifest(manifest)
    expect(phonicsFrequentWord("don't").audio).toBe('/kids/media/phonics-island/words/don_t.wav')
    expect(clips.find(c => c.path.endsWith('/words/don_t.wav'))?.text).toBe("don't")
    for (const e of island3) expect(clips.some(c => c.role === 'word' && c.text === e.word), e.word).toBe(true)
    for (const a of manifest.courses.flatMap(c => c.activities)) if (a.kind === 'sentence-blank') expect(clips.find(c => c.path === a.audio)?.text, a.id).toBe(a.text)
  })
})
