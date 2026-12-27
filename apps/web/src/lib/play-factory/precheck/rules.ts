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
export type Slot = { rule: string; fit: Fit; focus: readonly string[]; subSlots?: readonly Slot[] }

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

const reviewedUnits = (level: string) => [1, 2, 3, 4, 5].map(u => `${level}-u${u}`).filter(id => !PRECHECK_EXCLUDED[id])

export function precheckSlots(unitId: string): Slot[] {
  const m = unitId.match(/^(i[23]-l\d+)-u6$/)
  if (!m) return teachSlots(unitId)
  // 복습 유닛 — 그 레벨 u1~u5 규칙을 하나씩(들머리 확인이 없는 유닛은 빼고 남은 규칙을 돌려 다섯 자리)
  const subs = reviewedUnits(m[1]).map(id => {
    const slots = teachSlots(id)
    return { rule: `${id}:any`, fit: (w: string, i: string) => slots.some(s => s.fit(w, i)), focus: [...new Set(slots.flatMap(s => s.focus))], subSlots: slots }
  })
  return Array.from({ length: 5 }, (_, k) => subs[k % subs.length])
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
  const units = m ? reviewedUnits(m[1]) : [unitId]
  return units.some(u => teachSlots(u).some(s => s.fit(word, ipa)))
}

/** 들머리 확인을 두지 않는 유닛(글자 이름·대소문자) — 복습 유닛(u6)도 이 유닛 규칙을 표본으로 삼지 않는다. */
export const PRECHECK_EXCLUDED: Readonly<Record<string, string>> = {
  'i2-l09-u4': 'letter-name units — precheck not applicable',
  'i2-l09-u5': 'letter-name units — precheck not applicable',
}

/** 마법의 e 규칙 — 끝 e 만 뺀 낱말(huge/hug · cute/cut)은 소리가 둘 바뀌어도(g→dʒ) 그 규칙 하나의 대비다. */
const MAGIC_E = /:[aiou]_e$/

/** 규칙 이름 → 대비 꼴. 자음(글자 하나·이중 글자) · 첫 이어 소리 · 끝 이어 소리 · 짧은 모음 · 긴 모음(마법의 e·모음 짝) · r 모음. */
type ContrastKind = 'consonant' | 'blend-initial' | 'blend-final' | 'vowel' | 'vowel-long' | 'vowel-r'
function contrastKind(rule: string): ContrastKind {
  const name = rule.split(':')[1] ?? ''
  if (/^cvc-/.test(name) || (name.length === 1 && 'aeiou'.includes(name))) return 'vowel'
  if (['l', 'r', 's'].includes(name) && rule.startsWith('i3-')) return 'blend-initial'
  if (name === 'end') return 'blend-final'
  if (['a_e', 'i_e', 'o_e', 'u_e', 'ai', 'ee', 'oa'].includes(name)) return 'vowel-long'
  if (['ar', 'or', 'er'].includes(name)) return 'vowel-r'
  if (['oo', 'ou', 'oi', 'y'].includes(name)) return 'vowel'
  return 'consonant'
}
const SHORT_VOWEL = new Set(['æ', 'ɛ', 'ɪ', 'ɑ', 'ɔ', 'ʌ', 'ʊ'])
const PLAIN_VOWEL = new Set([...SHORT_VOWEL, 'ə', 'i', 'u', 'eɪ', 'aɪ', 'oʊ', 'aʊ', 'ɔɪ', 'ju'])
const isVowelToken = (p: string) => PLAIN_VOWEL.has(p) || VOWEL_PHONEMES.has(p) || (/ɹ$/.test(p) && p.length === 2)

/** 한 규칙 자리에서 보기가 정답과 「그 규칙 소리 하나에서만」 다른가. */
function slotContrast(rule: string, focus: readonly string[], targetIpa: string, optionIpa: string): boolean {
  const a = soundTokens(targetIpa), b = soundTokens(optionIpa)
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  let j = 0
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
  const ra = a.slice(i, a.length - j), rb = b.slice(i, b.length - j)
  if (ra.length !== 1 || rb.length > 1) return false // 정답 쪽 소리 하나가 바뀌거나 빠진다
  const t = ra[0], o = rb[0]
  switch (contrastKind(rule)) {
    case 'consonant': // ship/sip · joy/boy · thing/thin — 초점 자음이 다른 자음으로 바뀌거나 빠진다
      return focus.includes(t) && (o === undefined || !isVowelToken(o))
    case 'blend-initial': // free/fee · skip/sip · clap/cap — 첫 이어 소리의 자음 하나가 빠진다
      return o === undefined && !isVowelToken(t) && i <= 1 && !isVowelToken(a[0]) && !isVowelToken(a[1] ?? 'ə')
    case 'blend-final': { // post/pose · sound/sown — 끝 이어 소리의 자음 하나가 빠진다
      const k = a.length - 1 - (a[a.length - 1] === 's' || a[a.length - 1] === 'z' ? 1 : 0)
      return o === undefined && !isVowelToken(t) && i >= k - 1 && i <= k && !isVowelToken(a[k]) && !isVowelToken(a[k - 1] ?? 'ə')
    }
    case 'vowel': // back/buck · pool/pull — 초점 모음이 r 없는 다른 모음으로
      return focus.includes(t) && o !== undefined && PLAIN_VOWEL.has(o)
    case 'vowel-long': // cape/cap · feet/fit · spoke/speak — 긴 모음이 r 없는 다른 모음으로
      return focus.includes(t) && o !== undefined && PLAIN_VOWEL.has(o)
    case 'vowel-r': // bark/back · bird/bud — r 모음이 r 없는 모음으로
      return focus.includes(t) && o !== undefined && PLAIN_VOWEL.has(o)
  }
}

/**
 * 판정 기준 5(규칙이 정답을 가른다) — 보기가 정답과 그 유닛 초점 소리 「하나에서만」 다른가.
 * 짧은/긴 모음 · 이어 소리/홑자음 · 이중 글자/홑글자 · r 모음/보통 모음 · 마법의 e 있음/없음(optionWord). 정답이 맞는 규칙 자리(복습 유닛은 그 레벨 규칙들) 가운데 하나라도 그러면 참.
 */
export function focusContrast(unitId: string, word: string, targetIpa: string, optionIpa: string, optionWord?: string): boolean {
  return precheckSlots(unitId).some(s => s.fit(word, targetIpa) && (s.subSlots ?? [s]).some(x => x.fit(word, targetIpa) &&
    (slotContrast(x.rule, x.focus, targetIpa, optionIpa) || (MAGIC_E.test(x.rule) && optionWord + 'e' === word))))
}
