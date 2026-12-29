// apps/web/src/lib/play-content/__tests__/phonics-island.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { validatePlayBundle } from '@/app/kids/_data/bundles'
import { activityWords, expectedActivityResponse, rime, sentenceTokens, validSayFrame, validSentenceBlank } from '@/components/kids/contracts'
import { FREQUENT_EXCLUDED, FREQUENT_SENTENCES, FREQUENT_WORDS, FREQUENT_WORDS_SHA256 } from '../frequent-words'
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
    // 자주 쓰는 낱말 활동(아래 describe)은 칸 하나를 바꾸거나 7번째 칸으로 붙는다 — 그 밖 칸은 계획 그대로 같은 자리.
    // 바꾸는 칸: 가르치는 유닛 5일째는 5번째 칸 따라 말하기(22차), 되짚기 유닛은 말하기가 아닌 읽기 칸(23차 보정 — 따라 말하기를 지킨다).
    const frequentSet = new Set(FREQUENT_WORDS.filter(e => e.island === 3).map(e => e.word))
    const isFrequent = (a: (typeof activities)[number]) => activityWords(a).some(w => frequentSet.has(w.word))
    for (const unit of phonicsIslandUnits()) for (const [day, kinds] of unit.activities.entries()) {
      const course = manifest.courses.find(c => c.unitId === unit.id && c.dayInUnit === day + 1)!
      const swapped = kinds.findIndex((_, slot) => course.activities[slot] && isFrequent(course.activities[slot]))
      if (swapped >= 0 && unit.kind === 'teach') expect([day, swapped, kinds[swapped]], course.id).toEqual([4, 4, 'repeat'])
      if (swapped >= 0 && unit.kind === 'review') {
        expect(['repeat', 'say-picture', 'say-frame', 'chant', 'book'], course.id).not.toContain(kinds[swapped])
        // 바꾼 읽기 활동 종류는 같은 유닛 다른 날에 남는다.
        expect(manifest.courses.filter(c => c.unitId === unit.id).flatMap(c => c.activities).filter(a => !isFrequent(a)).map(a => a.kind), course.id).toContain(kinds[swapped])
      }
      expect(course.activities.filter(a => !isFrequent(a)).map(a => a.kind), course.id).toEqual(kinds.filter((_, slot) => slot !== swapped))
    }
    expect(activities.filter(isFrequent)).toHaveLength(50 + 36)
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

  it('섬 3 99낱말(die 제외)이 제 유닛 5일째에 실리고, 가르치는 유닛 1~4일·퀴즈에는 없으며 되짚기 유닛에는 이미 가르친 낱말만 온다', () => {
    const frequentSet = new Set(island3.map(e => e.word))
    const units = phonicsIslandUnits()
    const taughtAt = new Map(island3.map(e => [e.word, units.findIndex(u => u.id === e.unit)]))
    for (const [index, unit] of units.entries()) {
      const mine = island3.filter(e => e.unit === unit.id && !FREQUENT_EXCLUDED.has(e.word)).map(e => e.word)
      for (const course of manifest.courses.filter(c => c.unitId === unit.id)) {
        const words = new Set(course.activities.flatMap(activityWords).map(w => w.word))
        const found = [...words].filter(w => frequentSet.has(w))
        if (course.dayInUnit === 5 && unit.kind === 'teach') expect(found.sort(), course.id).toEqual([...mine].sort())
        else if (unit.kind === 'teach') expect(found, course.id).toEqual([])
        else for (const w of found) expect(taughtAt.get(w)!, `${course.id} ${w}`).toBeLessThan(index)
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

  it('die 를 뺀 99낱말이 모두 어딘가의 정답이고, 정답 자리는 그 낱말을 가르친 유닛이거나 그 뒤다', () => {
    const units = phonicsIslandUnits()
    const unitIndex = new Map(units.map((u, i) => [u.id, i]))
    // 정답 = 문장 빈칸 과녁 · 그림 잇기 차례(sound-compare 의 same/different 같은 응답 값은 낱말이 아니다).
    const answeredAt = new Map<string, number[]>()
    for (const course of manifest.courses) for (const a of course.activities) for (const w of a.kind === 'sentence-blank' || a.kind === 'picture-match' ? expectedActivityResponse(a) ?? [] : []) answeredAt.set(w, [...(answeredAt.get(w) ?? []), unitIndex.get(course.unitId ?? '')!])
    const expected = island3.filter(e => !FREQUENT_EXCLUDED.has(e.word))
    expect(expected).toHaveLength(99)
    for (const e of expected) {
      const at = answeredAt.get(e.word) ?? []
      expect(at.length, e.word).toBeGreaterThan(0)
      expect(Math.min(...at), e.word).toBeGreaterThanOrEqual(unitIndex.get(e.unit)!)
    }
    // 되짚기 유닛 과녁은 그 레벨 되짚기(자리·낱말 상한이 모자라면 다음 레벨 되짚기)다.
    for (const e of expected) {
      const at = answeredAt.get(e.word)!
      if (!at.includes(unitIndex.get(e.unit)!)) for (const i of at) {
        expect(units[i].kind, e.word).toBe('review')
        expect(units[i].levelOrder - units[unitIndex.get(e.unit)!].levelOrder, e.word).toBeLessThanOrEqual(1)
      }
    }
  })

  it('die(교육과정 제외 낱말)는 섬 3 어디에도 실리지 않고 문장·소리도 없다', () => {
    expect([...FREQUENT_EXCLUDED]).toEqual(['die'])
    for (const course of manifest.courses) for (const a of course.activities) expect(activityWords(a).map(w => w.word), course.id).not.toContain('die')
    expect(FREQUENT_SENTENCES.die).toBeUndefined()
    expect(phonicsIslandAudioManifest(manifest).some(c => c.path.endsWith('/words/die.wav'))).toBe(false)
  })

  it('그림 아닌 낱말 68(die 제외)은 모두 문장이 있고 문장 속 그 낱말이 빈칸 하나다', () => {
    const plain = island3.filter(e => e.kind !== 'P' && !FREQUENT_EXCLUDED.has(e.word))
    expect(plain).toHaveLength(68)
    expect(Object.keys(FREQUENT_SENTENCES).sort()).toEqual(plain.map(e => e.word).sort())
    for (const e of plain) expect(sentenceTokens(FREQUENT_SENTENCES[e.word]).filter(t => t === e.word), e.word).toHaveLength(1)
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
    for (const unit of phonicsIslandUnits().filter(u => u.kind === 'review')) for (const course of manifest.courses.filter(c => c.unitId === unit.id)) expect(course.activities, course.id).toHaveLength(7)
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

  it('가르치는 유닛 1~4일 코스는 자주 쓰는 낱말 되짚기 전 그대로다(해시 고정)', () => {
    const teach = new Set(phonicsIslandUnits().filter(u => u.kind === 'teach').map(u => u.id))
    const courses = manifest.courses.filter(c => teach.has(c.unitId ?? '') && (c.dayInUnit ?? 0) <= 4)
    expect(courses).toHaveLength(100)
    expect(createHash('sha256').update(JSON.stringify(courses)).digest('hex')).toBe('db0661afbbee2f962605fc3ec16d7f3c3688de2af785128ec7b1c629a2e46912') // 56차: r31 뜻 고침 8(track·smile·case·fine·use·game·first·number) — 그 앞 0a930709… · 46차: 섬 2 뜻 고침(top:팽이) 1곳만 달라짐 — 되돌리면 옛 해시 1c3e902a…
  })

  it('꺼내 말하기: 모든 유닛에 말하기 활동이 있고, 계획의 말하기 칸은 가르치는 유닛 5일째 5번째 칸(22차) 말고는 그날 그 자리에 남는다', () => {
    // 말하기 = 아이가 영어를 소리 내 말하는 활동(contracts.ts 의 repeat · say-picture · say-frame — 다시 말하기 retell 은 say-frame 안).
    const SPEAK = new Set(['repeat', 'say-picture', 'say-frame'])
    for (const unit of phonicsIslandUnits()) {
      const courses = [1, 2, 3, 4, 5].map(d => manifest.courses.find(c => c.unitId === unit.id && c.dayInUnit === d)!)
      const perDay = courses.map(c => c.activities.filter(a => SPEAK.has(a.kind)).length)
      expect(perDay.reduce((x, y) => x + y, 0), unit.id).toBeGreaterThanOrEqual(1)
      for (const [day, kinds] of unit.activities.entries()) for (const [slot, kind] of kinds.entries()) {
        if (!SPEAK.has(kind) || (unit.kind === 'teach' && day === 4 && slot === 4)) continue
        expect(courses[day].activities[slot]?.kind, `${unit.id} ${day + 1}일 ${slot + 1}번째`).toBe(kind)
      }
      // 되짚기 유닛: 23차 전(계획)과 같은 날 수 — I3_REVIEW 는 1·3·4·5일에 따라 말하기.
      if (unit.kind === 'review') expect(perDay, unit.id).toEqual(unit.activities.map(kinds => kinds.filter(k => SPEAK.has(k)).length))
      else expect(perDay, unit.id).toEqual([0, 1, 1, 1, 0])
    }
  })

  it('줄임말 소리 파일은 _ 로 바꾼 이름이고 음성 목록 원고는 원래 꼴·문장이다', () => {
    const clips = phonicsIslandAudioManifest(manifest)
    expect(phonicsFrequentWord("don't").audio).toBe('/kids/media/phonics-island/words/don_t.wav')
    expect(clips.find(c => c.path.endsWith('/words/don_t.wav'))?.text).toBe("don't")
    for (const e of island3) expect(clips.some(c => c.role === 'word' && c.text === e.word), e.word).toBe(!FREQUENT_EXCLUDED.has(e.word))
    for (const a of manifest.courses.flatMap(c => c.activities)) if (a.kind === 'sentence-blank') expect(clips.find(c => c.path === a.audio)?.text, a.id).toBe(a.text)
  })
})
