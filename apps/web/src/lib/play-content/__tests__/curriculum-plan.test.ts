// apps/web/src/lib/play-content/__tests__/curriculum-plan.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACTIVITY_REGISTRY } from '@/components/kids/activities/registry'
import { KIDS_UNITS } from '@/app/kids/_data/catalog'
import { ISLAND_ONE_THEMES } from '../island-one'
import { CURRICULUM_ISLANDS, CURRICULUM_UNITS, ISLAND2_UNPICTURABLE, KCURR1_EXCLUSIONS, KCURR2_DEFERRED, KCURR2_EXCLUSIONS, curriculumTotals, todoLevelFor, wordsIntroducedThrough } from '../curriculum-plan'

type KcurrWord = { word: string; list: 1 | 2; ipa: string | null }
const kcurr = JSON.parse(readFileSync(new URL('../../../../../../scripts/kids/curriculum-v2/kcurr2022.json', import.meta.url), 'utf8')) as { words: KcurrWord[] }
const listOf = new Map(kcurr.words.map(w => [w.word, w.list]))
const ipaOf = new Map(kcurr.words.map(w => [w.word, w.ipa]))

/** IPA(/sˈʌn/ 꼴, 미국식 우선)를 음소 배열로. 이중 문자 음소(tʃ dʒ aɪ aʊ ɔɪ eɪ oʊ)는 하나로 센다. */
const DIGRAPHS = ['tʃ', 'dʒ', 'aɪ', 'aʊ', 'ɔɪ', 'eɪ', 'oʊ']
function phonemes(word: string): string[] {
  const ipa = ipaOf.get(word)
  if (!ipa) throw new Error(`no ipa for ${word}`)
  const s = ipa.replace(/[/ˈˌː]/g, '')
  const out: string[] = []
  for (let i = 0; i < s.length;) {
    const d = DIGRAPHS.find(x => s.startsWith(x, i))
    out.push(d ?? s[i])
    i += d ? d.length : 1
  }
  return out
}
const VOWEL_PHONEMES = new Set(['æ', 'ɛ', 'ɪ', 'ɑ', 'ɒ', 'ɔ', 'ʌ', 'ʊ', 'ə', 'ɝ', 'ɚ', 'i', 'u', 'e', 'o', 'a', 'aɪ', 'aʊ', 'ɔɪ', 'eɪ', 'oʊ'])
/** 글자의 기본 소리(섬 2 합성 파닉스). 모음은 짧은 모음. */
const BASIC: Record<string, readonly string[]> = {
  s: ['s'], a: ['æ'], t: ['t'], p: ['p'], i: ['ɪ'], n: ['n'], c: ['k'], k: ['k'], e: ['ɛ'], h: ['h'], r: ['ɹ'], m: ['m'], d: ['d'],
  g: ['ɡ'], o: ['ɑ', 'ɒ'], u: ['ʌ'], l: ['l'], f: ['f'], b: ['b'], j: ['dʒ'], z: ['z'], w: ['w'], v: ['v'], y: ['j'],
}
const isVowelLetter = (l: string) => 'aeiou'.includes(l)
/** 첫 음소가 그 글자의 기본 소리이고 철자도 그 글자로 시작한다. */
const startsWithSound = (word: string, letter: string) => word.startsWith(letter) && BASIC[letter].includes(phonemes(word)[0])
/** o·u 보충 규칙: 첫 모음 음소가 그 짧은 모음이고, 철자의 첫 모음 글자가 그 글자다. */
const firstVowelIs = (word: string, letter: string) =>
  BASIC[letter].includes(phonemes(word).find(p => VOWEL_PHONEMES.has(p)) ?? '') && word.match(/[aeiou]/)?.[0] === letter
/** 짧은 모음 CVC: 음소 3개 = 자음 · 짧은 모음 · 자음, 철자도 자음+그 모음+자음(겹자음 허용). */
const isCvc = (word: string, letter: string) => {
  const p = phonemes(word)
  return p.length === 3 && !VOWEL_PHONEMES.has(p[0]) && BASIC[letter].includes(p[1]) && !VOWEL_PHONEMES.has(p[2]) &&
    new RegExp(`^[b-df-hj-np-tv-z]${letter}[b-df-hj-np-tv-z]{1,2}$`).test(word)
}
type Island2Rule = { kind: 'initial'; letters: string; medialFallback?: boolean } | { kind: 'yxqu' } | { kind: 'cvc'; vowel: string }
const ISLAND2_RULES: Record<string, Island2Rule> = {
  'i2-l06-u1': { kind: 'initial', letters: 's' }, 'i2-l06-u2': { kind: 'initial', letters: 'a' }, 'i2-l06-u3': { kind: 'initial', letters: 't' },
  'i2-l06-u4': { kind: 'initial', letters: 'p' }, 'i2-l06-u5': { kind: 'initial', letters: 'in' },
  'i2-l07-u1': { kind: 'initial', letters: 'ck' }, 'i2-l07-u2': { kind: 'initial', letters: 'e' }, 'i2-l07-u3': { kind: 'initial', letters: 'h' },
  'i2-l07-u4': { kind: 'initial', letters: 'rm' }, 'i2-l07-u5': { kind: 'initial', letters: 'd' },
  'i2-l08-u1': { kind: 'initial', letters: 'g' }, 'i2-l08-u2': { kind: 'initial', letters: 'o', medialFallback: true },
  'i2-l08-u3': { kind: 'initial', letters: 'u', medialFallback: true }, 'i2-l08-u4': { kind: 'initial', letters: 'lf' }, 'i2-l08-u5': { kind: 'initial', letters: 'b' },
  'i2-l09-u1': { kind: 'initial', letters: 'jz' }, 'i2-l09-u2': { kind: 'initial', letters: 'wv' }, 'i2-l09-u3': { kind: 'yxqu' },
  'i2-l09-u4': { kind: 'initial', letters: 'abcdefghijklm' }, 'i2-l09-u5': { kind: 'initial', letters: 'nopqrstuvwxyz' },
  'i2-l10-u1': { kind: 'cvc', vowel: 'a' }, 'i2-l10-u2': { kind: 'cvc', vowel: 'i' }, 'i2-l10-u3': { kind: 'cvc', vowel: 'o' },
  'i2-l10-u4': { kind: 'cvc', vowel: 'u' }, 'i2-l10-u5': { kind: 'cvc', vowel: 'e' },
}
const fitsIsland2Rule = (word: string, rule: Island2Rule): boolean => {
  if (rule.kind === 'cvc') return isCvc(word, rule.vowel)
  if (rule.kind === 'yxqu') {
    const p = phonemes(word)
    return startsWithSound(word, 'y') || (word.endsWith('x') && p.slice(-2).join('') === 'ks') || (word.startsWith('qu') && p.slice(0, 2).join('') === 'kw')
  }
  return [...rule.letters].some(l => BASIC[l] && (startsWithSound(word, l) || (rule.medialFallback === true && firstVowelIs(word, l))))
}
/** practiceWords(섬 1 낱말): 자음은 같은 첫소리, 모음·CVC는 그 짧은 모음을 그 글자로 품는다. */
const practiceFits = (word: string, rule: Island2Rule): boolean => {
  const has = (l: string) => word.includes(l) && phonemes(word).some(p => BASIC[l].includes(p))
  if (rule.kind === 'cvc') return has(rule.vowel)
  if (rule.kind === 'yxqu') return fitsIsland2Rule(word, rule)
  return [...rule.letters].some(l => BASIC[l] && (isVowelLetter(l) ? has(l) : startsWithSound(word, l)))
}

describe('curriculum plan v2', () => {
  it('has 6 islands, 30 levels and 180 units with six units per level', () => {
    expect(CURRICULUM_ISLANDS).toHaveLength(6)
    const levels = CURRICULUM_ISLANDS.flatMap(i => i.levels)
    expect(levels.map(l => l.order)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(CURRICULUM_UNITS).toHaveLength(180)
    expect(new Set(CURRICULUM_UNITS.map(u => u.id)).size).toBe(180)
    for (const level of levels) expect(level.unitIds).toHaveLength(6)
  })

  it('makes every sixth unit a review unit with no new words', () => {
    CURRICULUM_UNITS.forEach((unit, index) => {
      expect(unit.unitInLevel).toBe((index % 6) + 1)
      expect(unit.levelOrder).toBe(Math.floor(index / 6) + 1)
      expect(unit.kind).toBe(unit.unitInLevel === 6 ? 'review' : 'teach')
      if (unit.kind === 'review') expect(unit.newWords).toEqual([])
    })
  })

  it('never introduces a word twice', () => {
    const all = CURRICULUM_UNITS.flatMap(u => u.newWords)
    expect(new Set(all).size).toBe(all.length)
  })

  it('uses the specified new-word counts per island', () => {
    const expected: Record<number, number> = { 5: 15, 6: 15 }
    for (const unit of CURRICULUM_UNITS.filter(u => u.island > 4 && u.kind === 'teach')) expect(unit.newWords, unit.id).toHaveLength(expected[unit.island])
    // 섬 3은 소리 규칙이 맞는 낱말만 둔다(최대 12 · 최소 5) — 남은 낱말은 섬 4 주제 유닛(12~14)으로 갔다(2026-12-13 후속).
    for (const unit of CURRICULUM_UNITS.filter(u => u.island === 3 && u.kind === 'teach')) {
      expect(unit.newWords.length, unit.id).toBeGreaterThanOrEqual(5)
      expect(unit.newWords.length, unit.id).toBeLessThanOrEqual(12)
    }
    for (const unit of CURRICULUM_UNITS.filter(u => u.island === 4 && u.kind === 'teach')) {
      expect(unit.newWords.length, unit.id).toBeGreaterThanOrEqual(12)
      expect(unit.newWords.length, unit.id).toBeLessThanOrEqual(14)
    }
    // 섬 2는 소리가 맞는 낱말이 모자라면 8개를 채우지 않는다(최소 3).
    for (const unit of CURRICULUM_UNITS.filter(u => u.island === 2 && u.kind === 'teach')) {
      expect(unit.newWords.length, unit.id).toBeGreaterThanOrEqual(3)
      expect(unit.newWords.length, unit.id).toBeLessThanOrEqual(8)
    }
    for (const unit of CURRICULUM_UNITS) for (const w of unit.sightWords ?? []) expect(unit.newWords).toContain(w)
    expect(CURRICULUM_UNITS.filter(u => u.island === 4 && u.kind === 'teach').every(u => u.sightWords?.length === 4)).toBe(true)
  })

  it('mirrors island 1 from the existing base units and ISLAND_ONE_THEMES', () => {
    const island = CURRICULUM_UNITS.filter(u => u.island === 1)
    expect(island.map(u => u.id)).toEqual([...KIDS_UNITS.map(u => u.id), ...ISLAND_ONE_THEMES.map(t => t[0])])
    ISLAND_ONE_THEMES.forEach(([id, title, line]) => {
      const unit = island.find(u => u.id === id)!
      expect(unit.title).toBe(title)
      expect(unit.practiceWords).toEqual(line.split(' '))
    })
    KIDS_UNITS.forEach(base => expect(island.find(u => u.id === base.id)!.practiceWords).toEqual([...base.wordIds]))
    expect(new Set(island.flatMap(u => u.practiceWords ?? [])).size).toBe(curriculumTotals().perIsland[0])
  })

  it('teaches island-2 letter sounds with words whose IPA matches the letter sound', () => {
    const teach = CURRICULUM_UNITS.filter(u => u.island === 2 && u.kind === 'teach')
    expect(teach.map(u => u.id).sort()).toEqual(Object.keys(ISLAND2_RULES).sort())
    for (const unit of teach) {
      const rule = ISLAND2_RULES[unit.id]
      for (const w of unit.newWords) expect(fitsIsland2Rule(w, rule), `${unit.id} ${w} /${phonemes(w).join('')}/`).toBe(true)
      // 보충 규칙(첫 모음)은 첫소리 낱말을 먼저 다 쓴 뒤에만 쓴다.
      if (rule.kind === 'initial' && rule.medialFallback) {
        const initial = unit.newWords.map(w => [...rule.letters].some(l => startsWithSound(w, l)))
        expect(initial.indexOf(false) === -1 || initial.slice(initial.indexOf(false)).every(x => !x), unit.id).toBe(true)
      }
    }
    // 자음·모음 첫소리 유닛은 보충 없이 첫 음소로만 맞춘다(o·u 만 예외).
    for (const unit of teach) {
      const rule = ISLAND2_RULES[unit.id]
      if (rule.kind === 'initial' && !rule.medialFallback) for (const w of unit.newWords) expect([...rule.letters].some(l => startsWithSound(w, l)), `${unit.id} ${w}`).toBe(true)
    }
  })

  it('keeps hard-to-picture words out of island 2 and places them elsewhere', () => {
    const island2New = CURRICULUM_UNITS.filter(u => u.island === 2).flatMap(u => u.newWords)
    expect(island2New.filter(w => ISLAND2_UNPICTURABLE.includes(w))).toEqual([])
    const placed = new Set(CURRICULUM_UNITS.flatMap(u => u.newWords))
    for (const w of ISLAND2_UNPICTURABLE) expect(placed.has(w) || KCURR1_EXCLUSIONS[w] !== undefined, w).toBe(true)
  })

  it('reuses only island-1 words as island-2 practiceWords, matching the unit sound', () => {
    const island1 = new Set(CURRICULUM_UNITS.filter(u => u.island === 1).flatMap(u => u.newWords))
    const island2New = new Set(CURRICULUM_UNITS.filter(u => u.island === 2).flatMap(u => u.newWords))
    for (const w of island1) expect(island2New.has(w), w).toBe(false)
    for (const unit of CURRICULUM_UNITS.filter(u => u.island === 2 && u.kind === 'teach')) {
      expect(unit.practiceWords, unit.id).toBeDefined()
      for (const w of unit.practiceWords ?? []) {
        expect(island1.has(w), `${unit.id} ${w}`).toBe(true)
        expect(practiceFits(w, ISLAND2_RULES[unit.id]), `${unit.id} ${w} /${phonemes(w).join('')}/`).toBe(true)
      }
    }
  })

  it('uses only registered activity kinds, five days per unit', () => {
    const kinds = new Set(Object.keys(ACTIVITY_REGISTRY))
    for (const unit of CURRICULUM_UNITS) {
      expect(unit.activities).toHaveLength(5)
      for (const day of unit.activities) for (const kind of day) expect(kinds.has(kind), `${unit.id} ${kind}`).toBe(true)
    }
  })

  it('takes every island 2+ word from the exported 2022 curriculum lists', () => {
    for (const unit of CURRICULUM_UNITS.filter(u => u.island > 1)) for (const w of unit.newWords) {
      expect(listOf.has(w), `${unit.id} ${w}`).toBe(true)
      expect(KCURR1_EXCLUSIONS[w] ?? KCURR2_EXCLUSIONS[w]).toBeUndefined()
      expect(KCURR2_DEFERRED).not.toContain(w)
    }
  })

  it('covers every non-excluded elementary word (kcurr2022_1) by the end of island 5', () => {
    const through5 = new Set(wordsIntroducedThrough(25))
    const missing = kcurr.words.filter(w => w.list === 1 && !KCURR1_EXCLUSIONS[w.word] && !through5.has(w.word)).map(w => w.word)
    expect(missing).toEqual([])
    for (const w of Object.keys(KCURR1_EXCLUSIONS)) expect(listOf.get(w)).toBe(1)
  })

  it('brings in middle-school words only after the elementary list is used up', () => {
    // 초등 목록 내용어 719개 < 섬 2~4 칸 800개 — 중학 낱말은 섬 4 둘째 레벨부터 빈칸을 채우고,
    // 그 뒤의 초등 낱말은 섬 4 주제 유닛(때·자리·학교…)과 사이트 워드 칸에만 남는다.
    const firstList2 = CURRICULUM_UNITS.find(u => u.island > 1 && u.newWords.some(w => listOf.get(w) === 2 && w !== 'van'))!
    expect(firstList2.island).toBe(4)
    expect(firstList2.levelOrder).toBeGreaterThanOrEqual(17)
    expect(CURRICULUM_UNITS.filter(u => u.island <= 3).flatMap(u => u.newWords).every(w => listOf.get(w) !== 2 || w === 'rice' || w === 'van')).toBe(true)
    const list1After4 = CURRICULUM_UNITS.filter(u => u.island > 4).flatMap(u => u.newWords).filter(w => listOf.get(w) === 1)
    for (const w of list1After4) expect(CURRICULUM_UNITS.some(u => u.sightWords?.includes(w)), w).toBe(true)
  })

  it('places every island 3 word under a unit whose spelling pattern makes that sound (IPA)', () => {
    const P = (w: string) => (ipaOf.get(w) ?? '').replace(/[/ˈˌ.]/g, '')
    const R: Record<string, (w: string) => boolean> = {
      sh: w => /sh/.test(w) && /ʃ/.test(P(w)), ch: w => /ch/.test(w) && /tʃ/.test(P(w)), th: w => /th/.test(w) && /[θð]/.test(P(w)),
      k: w => /(ck|^c[aou]|^k)/.test(w) && /k/.test(P(w)), ng: w => /n[gk]/.test(w) && /ŋ/.test(P(w)),
      l: w => /^(bl|cl|fl|gl|pl|sl)/.test(w), r: w => /^(br|cr|dr|fr|gr|pr|tr)/.test(w), s: w => /^(sk|sc|sm|sn|sp|st|sw)/.test(w) && /^s[kmnptw]/.test(P(w)),
      end: w => /(nd|nt|mp|st|lk|ft)s?$/.test(w),
      a_e: w => /a[^aeiouy]e$/.test(w) && /eɪ/.test(P(w)), i_e: w => /i[^aeiouy]e$/.test(w) && /aɪ/.test(P(w)), o_e: w => /o[^aeiouy]e$/.test(w) && /oʊ/.test(P(w)),
      u_e: w => /[ue][^aeiouy]e$/.test(w) && /(ju|u|i)/.test(P(w)),
      ai: w => /(ai|ay)/.test(w) && /eɪ/.test(P(w)), ee: w => !['beauty', 'area'].includes(w) && /(ee|ea)/.test(w) && /i(?!ə)/.test(P(w)) && !/ɝ/.test(P(w)),
      oa: w => /(oa|ow|o$|old|o[^aeiouy]e)/.test(w) && /oʊ/.test(P(w)) && !/oʊ[ɹr]/.test(P(w)), oo: w => /(oo|ew|ui|ou)/.test(w) && /[uʊ]/.test(P(w)) && !/ʌ/.test(P(w)),
      ou: w => /(ou|ow)/.test(w) && /aʊ/.test(P(w)), ar: w => /ar/.test(w) && /ɑ[ɹr]/.test(P(w)), or: w => /(or|oar|ar|our)/.test(w) && /ɔ[ɹr]/.test(P(w)),
      er: w => /(er|ir|ur|or|ear)/.test(w) && /(ɝ|ɚ)/.test(P(w)), oi: w => /(oi|oy|aw|au|al)/.test(w) && /(ɔɪ|ɔ)/.test(P(w)) && !/ɔ[ɹr]/.test(P(w)),
      y: w => /y$/.test(w) && /(i|aɪ)$/.test(P(w)),
    }
    const mix1 = (w: string) => R.sh(w) || R.ch(w) || R.th(w) || R.ng(w) || /ck/.test(w)
    const mixe = (w: string) => R.a_e(w) || R.i_e(w) || R.o_e(w) || R.u_e(w)
    const rule: Record<string, (w: string) => boolean> = {
      'i3-l11-u1': R.sh, 'i3-l11-u2': R.ch, 'i3-l11-u3': R.th, 'i3-l11-u4': mix1, 'i3-l11-u5': R.k, 'i3-l12-u1': R.ng, 'i3-l12-u2': R.l, 'i3-l12-u3': R.r,
      'i3-l12-u4': R.s, 'i3-l12-u5': R.end, 'i3-l13-u1': R.a_e, 'i3-l13-u2': R.i_e, 'i3-l13-u3': R.o_e, 'i3-l13-u4': R.u_e, 'i3-l13-u5': mixe, 'i3-l14-u1': R.ai,
      'i3-l14-u2': R.ee, 'i3-l14-u3': R.oa, 'i3-l14-u4': R.oo, 'i3-l14-u5': R.ou, 'i3-l15-u1': R.ar, 'i3-l15-u2': R.or, 'i3-l15-u3': R.er, 'i3-l15-u4': R.oi, 'i3-l15-u5': R.y,
    }
    const teach = CURRICULUM_UNITS.filter(u => u.island === 3 && u.kind === 'teach')
    expect(teach.map(u => u.id).sort()).toEqual(Object.keys(rule).sort())
    for (const unit of teach) for (const w of unit.newWords) expect(rule[unit.id](w), `${unit.id} ${w} /${P(w)}/`).toBe(true)
  })

  it('totals the plan near the 2,000-word rung', () => {
    const totals = curriculumTotals()
    expect(totals.perIsland).toEqual([74, 173, 251, 349, 375, 375])
    expect(totals.total).toBe(1597)
    expect(totals.total).toBeGreaterThan(1500)
    expect(totals.total).toBeLessThanOrEqual(2000)
  })

  it('maps islands to rungs, grades and Todo levels', () => {
    expect(CURRICULUM_ISLANDS.map(i => i.rung)).toEqual([0, 0, 1, 1, 2, 2])
    expect(todoLevelFor(1)).toBe('A')
    expect(todoLevelFor(30)).toBe('Z')
    for (const unit of CURRICULUM_UNITS) {
      expect(unit.todoLevel).toBe(todoLevelFor(unit.levelOrder))
      expect(unit.reader.title.length).toBeGreaterThan(0)
      expect(unit.reader.pattern.length).toBeGreaterThan(0)
    }
    expect(CURRICULUM_UNITS.filter(u => u.island >= 4).every(u => u.writing)).toBe(true)
  })
})
