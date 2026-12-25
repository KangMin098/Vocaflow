// apps/web/src/lib/play-factory/name-words.ts
//
// 이름 판정 규칙(PLAY_CONTRACT_HANDOFF 판 14 §33) — 순수 함수. 가져오기 없음(스크립트 names-listen.mts 도 그대로 쓴다).
// · 이름 = 쪽 글에서 ① 문장 가운데 대문자로 1번 이상 · 어디서도 소문자 0 · 사전 낱말 아님,
//          또는 ② 문장 첫머리에만 나오고 소문자 0 · 사전 낱말 아님.
// · 문장 처음 = 쪽·줄 처음, `. ! ? … :` 뒤, 여는 따옴표 뒤(대사 첫 낱말). 대시·쉼표·닫는 따옴표 뒤는 문장 가운데.
// · 모두 대문자 꼴(STOP · 두 글자 이상)은 증거로 치지 않는다(대문자 증거도, 소문자 증거도 아님).
// · 열쇠 = 소문자 + 끝 `'s` 뗌.
// 사전(DB shared_dictionary + 코스 낱말 + 기능어)과 거르기 표(요일·감탄 등)는 부르는 쪽이 준다.
// 보완(22차-3 제안 · 2026-12-25 수락 · reviews/r22/names/NAME_RULE_PROPOSAL.md):
// · R1 사전 낱말이라도 문장 가운데 대문자(첫 글자만) 1회 이상 · 소문자 0 이면 이름(Pula · Pip). 가족 호칭(Mom·Dad…)·호칭은 아니다.
// · R2 호칭(Mr·Mrs·Ms·Miss·Dr·Aunt·Uncle) 바로 뒤 대문자 낱말은 호칭과 한 덩어리 이름(열쇠 'mr sloth' · 꼴 'Mr Sloth'). 뒷낱말 혼자는 넣지 않는다.
// · g1 늘인 소리말(Meoww · brrr · Shh)은 이름이 아니다.
// · g2 `+` 목록 · 대문자끼리 쉼표로 이은 목록 안의 대문자는 가운데 대문자 증거로 치지 않는다(Snail + Fish + Butterfly).
// · g3 쉼표 뒤 대문자 기능어·자주 쓰는 낱말(How · Look — 기본 표 + 부르는 쪽 common)은 가운데 대문자 증거로 치지 않는다.
// · 23차 실측 보충(오탐 0 유지): 줄임말(Don't · You'll)은 이름이 아니고, 하이픈 낱말 뒷조각(T-Shirt · See-Saw)은 가운데 대문자 증거가 아니다.
// · 제목에만 있는 이름은 판정 대상이 아니다(쪽 글만 본다 — §34 nameInPages).

/** 어퍼스트로피 꼴 — 모두 `'` 로 바꾼다. */
export const NAME_APOS = /[’‘ʼ`´]/g
/** 큰따옴표 꼴 — 모두 `"` 로 바꾼다. */
const NAME_DQUOTE = /[“”«»„]/g

/** 판정 전 쪽 글 정리(어퍼스트로피 → `'` · 큰따옴표 → `"`). 글자 수는 그대로다(자리 index 가 원문과 같다). */
export function normalizeNameText(text: string): string {
  return text.replace(NAME_APOS, "'").replace(NAME_DQUOTE, '"')
}

/** 이름 열쇠 — 소문자 + 끝 `'s` 뗌. */
export function nameKey(raw: string): string {
  return raw.toLowerCase().replace(/'s$/, '')
}

export interface NameToken {
  /** 앞뒤 어퍼스트로피를 뗀 쪽 글 꼴 */
  raw: string
  /** nameKey(raw) */
  key: string
  /** 정리된 글(normalizeNameText)에서 토큰(앞 어퍼스트로피 포함) 시작 자리 */
  index: number
  /** 문장 첫머리인가 */
  initial: boolean
  /** 첫 글자가 대문자인가 */
  upper: boolean
  /** 모두 대문자 꼴(두 글자 이상) — 증거로 치지 않는다 */
  allCaps: boolean
}

/** 쪽 글 하나의 낱말 토큰과 자리(문장 첫머리 여부). text 는 정리 전 글이어도 된다(안에서 정리한다). */
export function nameTokens(text: string): NameToken[] {
  const t = normalizeNameText(text)
  const out: NameToken[] = []
  for (const m of t.matchAll(/[A-Za-z']+/g)) {
    const raw0 = m[0]
    const idx = m.index ?? 0
    const raw = raw0.replace(/^'+|'+$/g, '')
    if (!raw || !/^[A-Za-z]/.test(raw)) continue
    // 여는 따옴표 바로 뒤(‘Hello · "Hello)
    let initial = raw0.startsWith("'") || t[idx - 1] === '"'
    // 앞쪽 빈칸·따옴표·괄호·강조 표시를 건너 쪽 처음 · 줄 처음 · . ! ? … : 를 찾는다
    let j = idx - 1
    let nl = false
    while (j >= 0 && /[\s"'(\[{*_]/.test(t[j])) { if (t[j] === '\n') nl = true; j-- }
    if (j < 0 || nl || /[.!?…:]/.test(t[j])) initial = true
    out.push({ raw, key: nameKey(raw), index: idx, initial, upper: /^[A-Z]/.test(raw), allCaps: raw.length >= 2 && raw === raw.toUpperCase() })
  }
  return out
}

/** 열쇠 하나의 자리별 대소문자 셈 */
export interface NameEvidence {
  /** 문장 가운데 대문자 */
  midCap: number
  /** 문장 가운데 소문자 */
  midLower: number
  /** 문장 첫머리 대문자 */
  initCap: number
  /** 문장 첫머리 소문자 */
  initLower: number
  /** 모두 대문자 꼴(증거 아님) */
  caps: number
  /** 모든 토큰 */
  total: number
}

const emptyEvidence = (): NameEvidence => ({ midCap: 0, midLower: 0, initCap: 0, initLower: 0, caps: 0, total: 0 })

/** 토큰 하나를 셈에 더한다(모두 대문자 꼴은 caps 에만). */
export function addNameEvidence(e: NameEvidence, tok: NameToken): void {
  e.total++
  if (tok.allCaps) e.caps++
  else if (tok.initial) { if (tok.upper) e.initCap++; else e.initLower++ }
  else if (tok.upper) e.midCap++
  else e.midLower++
}

/** 쪽 글들의 열쇠별 자리 셈 */
export function nameEvidence(pages: readonly string[]): Map<string, NameEvidence> {
  const map = new Map<string, NameEvidence>()
  for (const text of pages) for (const tok of nameTokens(text)) {
    let e = map.get(tok.key)
    if (!e) { e = emptyEvidence(); map.set(tok.key, e) }
    addNameEvidence(e, tok)
  }
  return map
}

export type NameWhere = 'mid' | 'initial_only'

/** 자리 셈만으로 본 이름 근거 — 소문자가 한 번이라도 있거나 대문자 증거가 없으면(모두 대문자 꼴뿐) null. 사전은 따로 본다. */
export function nameWhere(e: NameEvidence): NameWhere | null {
  if (e.midLower + e.initLower > 0) return null
  return e.midCap > 0 ? 'mid' : e.initCap > 0 ? 'initial_only' : null
}

/** 대명사 I 꼴(늘 대문자 · 낱말) */
export const isIForm = (key: string): boolean => /^i(?:'(?:m|ll|ve|d))?$/.test(key)

/** 가족 호칭 — 대문자로 써도 이름이 아니다(아는 낱말). */
export const NAME_FAMILY: ReadonlySet<string> = new Set('mom mum mommy mummy dad daddy mama papa grandma grandpa granny grandad grandmother grandfather baby sister brother teacher god'.split(' '))
/** 호칭 — 혼자는 이름이 아니고, 바로 뒤 대문자 낱말과 한 덩어리 이름이 된다(R2). */
export const NAME_TITLES: ReadonlySet<string> = new Set('mr mrs ms miss dr aunt uncle'.split(' '))
/** g3 기본 표 — 쉼표 뒤 대문자로 자주 오는 기능어·자주 쓰는 말(부르는 쪽 common 과 합친다). */
export const NAME_COMMON_DEFAULT: ReadonlySet<string> = new Set(('a an the and but or so then now yes no oh ok okay please here there this that these those ' +
  'how what where when who why which look see come go let we you he she it they my your our his her its their').split(' '))
/** g1 늘인 소리말 — 같은 글자 셋 이상(Brrr · Whaaat) · 끝에 잘 겹치지 않는 글자가 겹침(Meoww · Ahh · Shh) · 모음 없음(Hmm · Psst). */
export function isStretchedSound(key: string): boolean {
  return /([a-z])\1\1/.test(key) || /([aiuwyhjkqvx])\1$/.test(key) || !/[aeiouy]/.test(key)
}

/** 줄임말(Don't · You'll · We're · They've · She'd · I'm) — 기능어 꼴이라 이름이 아니다. 끝 's 는 열쇠에서 이미 뗐다. */
export const isContraction = (key: string): boolean => /'(?:t|ll|re|ve|d|m)$/.test(key)

export interface JudgeNamesOptions {
  /** g3 — 쉼표 뒤 대문자를 증거로 치지 않을 자주 쓰는 낱말(열쇠). NAME_COMMON_DEFAULT 와 합친다. */
  common?: (key: string) => boolean
}

export interface NameJudgement {
  /** 열쇠(소문자 · 끝 's 뗌 · 호칭 덩어리는 'mr sloth') */
  key: string
  where: NameWhere
  /** 쪽 글에 처음 나온 꼴(어퍼스트로피 정리 · 끝 's 뗌) — premeet.names 에 쓰는 꼴(§34 nameInPages 로 찾힌다) */
  form: string
  /** 판정 근거 — dict_mid = R1(사전 낱말 가운데 대문자) · title = R2 */
  rule: 'mid' | 'initial_only' | 'dict_mid' | 'title'
}

type Occ = { tok: NameToken; text: string; prev: NameToken | undefined; next: NameToken | undefined }
const between = (text: string, a: NameToken, b: NameToken) => text.slice(a.index + a.raw.length + (text[a.index] === "'" ? 1 : 0), b.index)
const plainCap = (t: NameToken | undefined): t is NameToken => !!t && t.upper && !t.allCaps

/**
 * §33 이름 판정 + 22차-3 보완(R1 · R2 · g1~g3) — 이름 열쇠별 근거 자리 · 쪽 글 꼴 · 규칙.
 * 한 글자 열쇠 · I 꼴 · 가족 호칭 · 호칭 혼자 · 늘인 소리말은 이름이 아니다.
 * inDictionary 를 주면: 사전 밖 낱말은 ①(가운데 대문자)·②(첫머리에만) 둘 다, 사전 낱말은 R1(거르기 g2·g3 뒤 가운데 대문자)일 때만 이름.
 * 사전을 모르면 ②는 판정할 수 없으므로 거르기 g2·g3 뒤 가운데 대문자(①)만 이름으로 둔다.
 */
export function judgeNameList(pages: readonly string[], inDictionary?: (key: string) => boolean, opts: JudgeNamesOptions = {}): NameJudgement[] {
  const common = (k: string) => NAME_COMMON_DEFAULT.has(k) || (opts.common?.(k) ?? false)
  const evidence = new Map<string, NameEvidence>()
  const strongMid = new Map<string, number>()
  const firstForm = new Map<string, string>()
  const titled = new Map<string, { where: NameWhere; form: string; back: string }>()
  for (const page of pages) {
    const text = normalizeNameText(page)
    const toks = nameTokens(text)
    toks.forEach((tok, i) => {
      const o: Occ = { tok, text, prev: toks[i - 1], next: toks[i + 1] }
      let e = evidence.get(tok.key)
      if (!e) { e = emptyEvidence(); evidence.set(tok.key, e) }
      addNameEvidence(e, tok)
      if (plainCap(tok) && !firstForm.has(tok.key)) firstForm.set(tok.key, tok.raw.replace(/'s$/i, ''))
      if (plainCap(tok) && !tok.initial) {
        const before = o.prev ? between(text, o.prev, tok) : ''
        const after = o.next ? between(text, tok, o.next) : ''
        // g2: + 목록 · 대문자끼리 쉼표로 이은 목록(이웃도 문장 가운데 대문자 — 'Hello, Pip' 의 첫머리 Hello 는 목록이 아니다)
        const plusList = before.includes('+') || after.includes('+')
        const commaList = (before.includes(',') && plainCap(o.prev) && !o.prev.initial) || (after.includes(',') && plainCap(o.next) && !o.next.initial)
        // g3: 쉼표 뒤 자주 쓰는 낱말
        const commaCommon = before.includes(',') && common(tok.key)
        // 하이픈 낱말의 뒷조각(T-Shirt · See-Saw)은 낱말 안의 대문자다
        const hyphenPart = before === '-'
        if (!plusList && !commaList && !commaCommon && !hyphenPart) strongMid.set(tok.key, (strongMid.get(tok.key) ?? 0) + 1)
      }
      // R2: 호칭 + 빈칸(마침표 하나까지) + 대문자 낱말 = 한 덩어리
      if (plainCap(tok) && NAME_TITLES.has(tok.key.replace(/\.$/, '')) && plainCap(o.next) && /^\.?[ \t]+$/.test(between(text, tok, o.next))) {
        const n = o.next
        const form = text.slice(tok.index, n.index + n.raw.length).replace(/'s$/i, '')
        const key = `${tok.key} ${n.key}`
        const prevT = titled.get(key)
        const where: NameWhere = prevT?.where === 'mid' || !tok.initial ? 'mid' : 'initial_only'
        titled.set(key, { where, form: prevT?.form ?? form, back: n.key })
      }
    })
  }
  const out: NameJudgement[] = []
  const backs = new Set([...titled.values()].map((t) => t.back))
  for (const [key, e] of evidence) {
    if (key.length < 2 || isIForm(key) || isContraction(key) || NAME_FAMILY.has(key) || NAME_TITLES.has(key) || isStretchedSound(key) || backs.has(key)) continue
    if (e.midLower + e.initLower > 0) continue
    const strong = strongMid.get(key) ?? 0
    const form = firstForm.get(key)
    if (!form) continue
    const dict = inDictionary ? inDictionary(key) : true
    if (dict) {
      if (strong > 0) out.push({ key, where: 'mid', form, rule: inDictionary ? 'dict_mid' : 'mid' })
      continue
    }
    const where = nameWhere(e)
    if (where) out.push({ key, where, form, rule: where })
  }
  for (const [key, t] of titled) out.push({ key, where: t.where, form: t.form, rule: 'title' })
  return out
}

/**
 * §33 이름 판정 — 열쇠 → 근거 자리(judgeNameList 의 열쇠 표). 호칭 덩어리 열쇠는 빈칸을 품는다('mr sloth').
 */
export function judgeNames(pages: readonly string[], inDictionary?: (key: string) => boolean, opts: JudgeNamesOptions = {}): Map<string, NameWhere> {
  return new Map(judgeNameList(pages, inDictionary, opts).map((j) => [j.key, j.where]))
}
