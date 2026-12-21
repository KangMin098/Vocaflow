// apps/web/src/lib/play-factory/precheck/rules.ts
// 들머리 확인(계약 판 8 §24) 낱말의 글자·소리 규칙 — 발음 기호(IPA)로 판정한다.
// 방식은 섬 2·3 낱말 검사(lib/play-content/__tests__/curriculum-plan.test.ts)와 같다: 섬 2 = phonemes()·BASIC·ISLAND2_RULES, 섬 3 = 철자 정규식 + IPA 표.
// 순수 함수만. ipa 는 shared_dictionary.ipa_us ?? ipa 꼴(/sˈʌn/).

const DIGRAPHS = ['tʃ', 'dʒ', 'aɪ', 'aʊ', 'ɔɪ', 'eɪ', 'oʊ']
/** IPA 를 음소 배열로. 이중 문자 음소(tʃ dʒ aɪ aʊ ɔɪ eɪ oʊ)는 하나로 센다. */
export function phonemes(ipa: string): string[] {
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
const startsWithSound = (w: string, ipa: string, l: string) => w.startsWith(l) && BASIC[l].includes(phonemes(ipa)[0])
const firstVowelIs = (w: string, ipa: string, l: string) =>
  BASIC[l].includes(phonemes(ipa).find(p => VOWEL_PHONEMES.has(p)) ?? '') && w.match(/[aeiou]/)?.[0] === l
const isCvc = (w: string, ipa: string, l: string) => {
  const p = phonemes(ipa)
  return p.length === 3 && !VOWEL_PHONEMES.has(p[0]) && BASIC[l].includes(p[1]) && !VOWEL_PHONEMES.has(p[2]) &&
    new RegExp(`^[b-df-hj-np-tv-z]${l}[b-df-hj-np-tv-z]{1,2}$`).test(w)
}
type Island2Rule = { kind: 'initial'; letters: string; medialFallback?: boolean } | { kind: 'yxqu' } | { kind: 'cvc'; vowel: string }
export const ISLAND2_RULES: Record<string, Island2Rule> = {
  // 모음 글자 a·e·i: 아이용(kid_safe) 사전에 그 글자로 시작하는 짧은 모음 새 낱말이 몇 개뿐이라 o·u 처럼 첫 모음 보충(firstVowelIs)을 둔다.
  // 들머리 확인 전용 — 섬 2 코스 낱말 검사(curriculum-plan.test.ts)는 그대로. 고르기는 그 글자로 시작하는 낱말을 먼저 쓴다.
  'i2-l06-u1': { kind: 'initial', letters: 's' }, 'i2-l06-u2': { kind: 'initial', letters: 'a', medialFallback: true }, 'i2-l06-u3': { kind: 'initial', letters: 't' },
  'i2-l06-u4': { kind: 'initial', letters: 'p' }, 'i2-l06-u5': { kind: 'initial', letters: 'in', medialFallback: true },
  'i2-l07-u1': { kind: 'initial', letters: 'ck' }, 'i2-l07-u2': { kind: 'initial', letters: 'e', medialFallback: true }, 'i2-l07-u3': { kind: 'initial', letters: 'h' },
  'i2-l07-u4': { kind: 'initial', letters: 'rm' }, 'i2-l07-u5': { kind: 'initial', letters: 'd' },
  'i2-l08-u1': { kind: 'initial', letters: 'g' }, 'i2-l08-u2': { kind: 'initial', letters: 'o', medialFallback: true },
  'i2-l08-u3': { kind: 'initial', letters: 'u', medialFallback: true }, 'i2-l08-u4': { kind: 'initial', letters: 'lf' }, 'i2-l08-u5': { kind: 'initial', letters: 'b' },
  'i2-l09-u1': { kind: 'initial', letters: 'jz' }, 'i2-l09-u2': { kind: 'initial', letters: 'wv' }, 'i2-l09-u3': { kind: 'yxqu' },
  'i2-l09-u4': { kind: 'initial', letters: 'abcdefghijklm' }, 'i2-l09-u5': { kind: 'initial', letters: 'nopqrstuvwxyz' },
  'i2-l10-u1': { kind: 'cvc', vowel: 'a' }, 'i2-l10-u2': { kind: 'cvc', vowel: 'i' }, 'i2-l10-u3': { kind: 'cvc', vowel: 'o' },
  'i2-l10-u4': { kind: 'cvc', vowel: 'u' }, 'i2-l10-u5': { kind: 'cvc', vowel: 'e' },
}

export type Fit = (word: string, ipa: string) => boolean

/** 섬 2 한 글자 소리 하나(자음 = 첫소리, 모음 = 첫소리 짧은 모음 · o·u 는 첫 모음 보충). */
const island2Letter = (l: string, medialFallback = false): Fit => (w, ipa) =>
  !!BASIC[l] && (startsWithSound(w, ipa, l) || (medialFallback && firstVowelIs(w, ipa, l)))
const island2Yxqu: Fit = (w, ipa) => {
  const p = phonemes(ipa)
  return startsWithSound(w, ipa, 'y') || (w.endsWith('x') && p.slice(-2).join('') === 'ks') || (w.startsWith('qu') && p.slice(0, 2).join('') === 'kw')
}
export const fitsIsland2Rule = (w: string, ipa: string, rule: Island2Rule): boolean => {
  if (rule.kind === 'cvc') return isCvc(w, ipa, rule.vowel)
  if (rule.kind === 'yxqu') return island2Yxqu(w, ipa)
  return [...rule.letters].some(l => island2Letter(l, rule.medialFallback)(w, ipa))
}

/** 섬 3 철자 규칙 — curriculum-plan.test.ts 의 R 표 그대로. */
const P = (ipa: string) => ipa.replace(/[/ˈˌ.]/g, '')
export const ISLAND3_R: Record<string, Fit> = {
  sh: (w, i) => /sh/.test(w) && /ʃ/.test(P(i)), ch: (w, i) => /ch/.test(w) && /tʃ/.test(P(i)), th: (w, i) => /th/.test(w) && /[θð]/.test(P(i)),
  k: (w, i) => /(ck|^c[aou]|^k)/.test(w) && /k/.test(P(i)), ng: (w, i) => /n[gk]/.test(w) && /ŋ/.test(P(i)),
  l: w => /^(bl|cl|fl|gl|pl|sl)/.test(w), r: w => /^(br|cr|dr|fr|gr|pr|tr)/.test(w), s: (w, i) => /^(sk|sc|sm|sn|sp|st|sw)/.test(w) && /^s[kmnptw]/.test(P(i)),
  end: w => /(nd|nt|mp|st|lk|ft)s?$/.test(w),
  a_e: (w, i) => /a[^aeiouy]e$/.test(w) && /eɪ/.test(P(i)), i_e: (w, i) => /i[^aeiouy]e$/.test(w) && /aɪ/.test(P(i)), o_e: (w, i) => /o[^aeiouy]e$/.test(w) && /oʊ/.test(P(i)),
  u_e: (w, i) => /[ue][^aeiouy]e$/.test(w) && /(ju|u|i)/.test(P(i)),
  ai: (w, i) => /(ai|ay)/.test(w) && /eɪ/.test(P(i)), ee: (w, i) => !['beauty', 'area'].includes(w) && /(ee|ea)/.test(w) && /i(?!ə)/.test(P(i)) && !/ɝ/.test(P(i)),
  oa: (w, i) => /(oa|ow|o$|old|o[^aeiouy]e)/.test(w) && /oʊ/.test(P(i)) && !/oʊ[ɹr]/.test(P(i)), oo: (w, i) => /(oo|ew|ui|ou)/.test(w) && /[uʊ]/.test(P(i)) && !/ʌ/.test(P(i)),
  ou: (w, i) => /(ou|ow)/.test(w) && /aʊ/.test(P(i)), ar: (w, i) => /ar/.test(w) && /ɑ[ɹr]/.test(P(i)), or: (w, i) => /(or|oar|ar|our)/.test(w) && /ɔ[ɹr]/.test(P(i)),
  er: (w, i) => /(er|ir|ur|or|ear)/.test(w) && /(ɝ|ɚ)/.test(P(i)), oi: (w, i) => /(oi|oy|aw|au|al)/.test(w) && /(ɔɪ|ɔ)/.test(P(i)) && !/ɔ[ɹr]/.test(P(i)),
  y: (w, i) => /y$/.test(w) && /(i|aɪ)$/.test(P(i)),
}
/**
 * 들머리 확인에서만 더 좁힌 섬 3 규칙 — 코스 낱말 표는 사람이 고른 것이라 R 표로 충분하지만, 사전에서 낱말을 고를 때는 빈틈이 드러났다.
 * oo: /aʊ/·/oʊ/ 안의 ʊ 를 짧은 oo 로 세지 않는다(out·sew 제외) · ee·u_e: r 앞 모음(here·hear)은 r 모음이라 뺀다 · u_e: 앞이 모음 짝이면(piece) 마법의 e 가 아니고, 마지막 모음이 그 긴 소리여야 한다(anywhere 제외).
 * er: 유닛 초점이 er·ir·ur 이므로 w 뒤 or(work·world·word)·ear(early) 철자의 /ɝ/ 는 뺀다(두 AI 검수 지적, 2026-12-21).
 */
const STRICT: Record<string, Fit> = {
  oo: (w, i) => ISLAND3_R.oo(w, i) && /[uʊ]/.test(P(i).replace(/aʊ|oʊ/g, '')),
  ee: (w, i) => ISLAND3_R.ee(w, i) && !/i[ɹr]/.test(P(i)),
  er: (w, i) => /(er|ir|ur)/.test(w) && /(ɝ|ɚ)/.test(P(i)) && !/wor|ear/.test(w),
  u_e: (w, i) => {
    if (!ISLAND3_R.u_e(w, i) || /i[ɹr]/.test(P(i)) || !/(^|[^aeiou])[ue][^aeiouy]e$/.test(w)) return false
    const last = phonemes(i).filter(p => VOWEL_PHONEMES.has(p)).pop() // 마지막 모음이 그 긴 소리(u_e → u, e_e → i)
    return /u[^aeiouy]e$/.test(w) ? last === 'u' : last === 'i'
  },
}
const R: Record<string, Fit> = { ...ISLAND3_R, ...STRICT }
const ck: Fit = w => /ck/.test(w)
export const ISLAND3_RULES: Record<string, readonly string[]> = {
  'i3-l11-u1': ['sh'], 'i3-l11-u2': ['ch'], 'i3-l11-u3': ['th'], 'i3-l11-u4': ['sh', 'ch', 'th', 'ng', 'ck'], 'i3-l11-u5': ['k'],
  'i3-l12-u1': ['ng'], 'i3-l12-u2': ['l'], 'i3-l12-u3': ['r'], 'i3-l12-u4': ['s'], 'i3-l12-u5': ['end'],
  'i3-l13-u1': ['a_e'], 'i3-l13-u2': ['i_e'], 'i3-l13-u3': ['o_e'], 'i3-l13-u4': ['u_e'], 'i3-l13-u5': ['a_e', 'i_e', 'o_e', 'u_e'],
  'i3-l14-u1': ['ai'], 'i3-l14-u2': ['ee'], 'i3-l14-u3': ['oa'], 'i3-l14-u4': ['oo'], 'i3-l14-u5': ['ou'],
  'i3-l15-u1': ['ar'], 'i3-l15-u2': ['or'], 'i3-l15-u3': ['er'], 'i3-l15-u4': ['oi'], 'i3-l15-u5': ['y'],
}
const island3Fit = (name: string): Fit => (name === 'ck' ? ck : R[name])

/**
 * 대비 판정용 소리 낱개 — phonemes 에 r 모음(ɑɹ ɔɹ ɛɹ ɪɹ ʊɹ)과 /ju/ 를 한 덩이로 더 묶는다(bark/back · cute/cut 이 소리 하나 차이가 되게).
 * 규칙 판정(phonemes)에는 쓰지 않는다.
 */
const MERGE = ['ɑɹ', 'ɔɹ', 'ɛɹ', 'ɪɹ', 'ʊɹ', 'ju']
export function soundTokens(ipa: string): string[] {
  const p = phonemes(ipa.replace(/[.\s]/g, '').replace(/r/g, 'ɹ').replace(/ɒ/g, 'ɑ'))
  const out: string[] = []
  for (let i = 0; i < p.length; i++) {
    const two = p[i] + (p[i + 1] ?? '')
    if (MERGE.includes(two)) { out.push(two); i++ } else out.push(p[i])
  }
  return out
}

/** 규칙 이름별 초점 소리 — 보기가 「정확히 이 소리에서」 다르면 규칙 소리를 들어야 고를 수 있다. */
const FOCUS3: Record<string, readonly string[]> = {
  sh: ['ʃ'], ch: ['tʃ'], th: ['θ', 'ð'], k: ['k'], ck: ['k'], ng: ['ŋ'], l: ['l'], r: ['ɹ'], s: ['s'], end: ['n', 'd', 't', 'm', 'p', 's', 'l', 'k', 'f'],
  a_e: ['eɪ'], i_e: ['aɪ'], o_e: ['oʊ'], u_e: ['u', 'ju', 'i'], ai: ['eɪ'], ee: ['i'], oa: ['oʊ'], oo: ['u', 'ʊ'], ou: ['aʊ'],
  ar: ['ɑɹ'], or: ['ɔɹ'], er: ['ɝ', 'ɚ'], oi: ['ɔɪ', 'ɔ'], y: ['i', 'aɪ'],
}

/** 한 문항 자리의 규칙 이름·판정·초점 소리. */
export type Slot = { rule: string; fit: Fit; focus: readonly string[] }

/** 섬 2 유닛 문항 자리 다섯 — 글자가 여럿이면 돌아가며, 복습 유닛(u6)은 그 레벨 u1~u5 규칙을 하나씩. */
function teachSlots(unitId: string): Slot[] {
  const r2 = ISLAND2_RULES[unitId]
  if (r2) {
    if (r2.kind === 'initial') {
      const letters = [...r2.letters].filter(l => BASIC[l])
      return Array.from({ length: 5 }, (_, k) => { const l = letters[k % letters.length]; return { rule: `${unitId}:${l}`, fit: island2Letter(l, r2.medialFallback), focus: BASIC[l] } })
    }
    if (r2.kind === 'yxqu') return Array.from({ length: 5 }, () => ({ rule: `${unitId}:yxqu`, fit: island2Yxqu, focus: ['j', 'k', 's', 'w'] }))
    return Array.from({ length: 5 }, () => ({ rule: `${unitId}:cvc-${r2.vowel}`, fit: (w: string, i: string) => fitsIsland2Rule(w, i, r2), focus: BASIC[r2.vowel] }))
  }
  const r3 = ISLAND3_RULES[unitId]
  if (r3) return Array.from({ length: 5 }, (_, k) => { const n = r3[k % r3.length]; return { rule: `${unitId}:${n}`, fit: island3Fit(n), focus: FOCUS3[n] } })
  throw new Error(`no precheck rule for ${unitId}`)
}

export function precheckSlots(unitId: string): Slot[] {
  const m = unitId.match(/^(i[23]-l\d+)-u6$/)
  if (!m) return teachSlots(unitId)
  return [1, 2, 3, 4, 5].map(u => {
    const id = `${m[1]}-u${u}`, slots = teachSlots(id)
    return { rule: `${id}:any`, fit: (w: string, i: string) => slots.some(s => s.fit(w, i)), focus: [...new Set(slots.flatMap(s => s.focus))] }
  })
}

/**
 * 보기가 정답과 초점 소리 「하나에서만」 다른가 — 소리 낱개(soundTokens) 편집 거리 1 이고, 바뀐(빠진·더한) 소리가 초점 소리다(hop/hope · ship/sip · bark/back).
 */
export function differsInFocus(targetIpa: string, optionIpa: string, focus: readonly string[]): boolean {
  const a = soundTokens(targetIpa), b = soundTokens(optionIpa)
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  let j = 0
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
  const ra = a.slice(i, a.length - j), rb = b.slice(i, b.length - j)
  if (ra.length + rb.length === 0 || ra.length > 1 || rb.length > 1) return false
  return [...ra, ...rb].some(p => focus.includes(p))
}

/** 낱말이 그 유닛의 규칙(복습 유닛은 그 레벨 규칙 가운데 하나)에 맞는가. */
export function fitsUnitRule(unitId: string, word: string, ipa: string): boolean {
  const m = unitId.match(/^(i[23]-l\d+)-u6$/)
  const units = m ? [1, 2, 3, 4, 5].map(u => `${m[1]}-u${u}`) : [unitId]
  return units.some(u => teachSlots(u).some(s => s.fit(word, ipa)))
}
