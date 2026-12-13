// apps/web/src/lib/play-content/__tests__/phonics-island.test.ts
import { describe, expect, it } from 'vitest'
import { rime } from '@/components/kids/contracts'
import { PHONICS_ISLAND_ART_ORDER, buildPhonicsIsland, phonicsIslandAudioManifest, phonicsIslandUnits, phonicsIslandWord } from '../phonics-island'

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
    const planned = phonicsIslandUnits().flatMap(u => u.activities.flat())
    expect(activities.map(a => a.kind).sort()).toEqual([...planned].sort())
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
