// apps/web/src/lib/play-factory/name-words.ts
//
// 이름 판정 규칙(PLAY_CONTRACT_HANDOFF 판 14 §33) — 순수 함수. 가져오기 없음(스크립트 names-listen.mts 도 그대로 쓴다).
// · 이름 = 쪽 글에서 ① 문장 가운데 대문자로 1번 이상 · 어디서도 소문자 0 · 사전 낱말 아님,
//          또는 ② 문장 첫머리에만 나오고 소문자 0 · 사전 낱말 아님.
// · 문장 처음 = 쪽·줄 처음, `. ! ? … :` 뒤, 여는 따옴표 뒤(대사 첫 낱말). 대시·쉼표·닫는 따옴표 뒤는 문장 가운데.
// · 모두 대문자 꼴(STOP · 두 글자 이상)은 증거로 치지 않는다(대문자 증거도, 소문자 증거도 아님).
// · 열쇠 = 소문자 + 끝 `'s` 뗌.
// 사전(DB shared_dictionary + 코스 낱말 + 기능어)과 거르기 표(요일·호칭·감탄 등)는 부르는 쪽이 준다.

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

/**
 * §33 이름 판정 — 열쇠 → 근거 자리. 한 글자 열쇠와 I 꼴은 이름이 아니다.
 * inDictionary 를 주면 사전 낱말을 빼고 ①(가운데 대문자)·②(첫머리에만) 둘 다 이름으로 둔다.
 * 사전을 모르면 ②는 판정할 수 없으므로(문장 첫머리 대문자는 보통 낱말) ①만 이름으로 둔다.
 */
export function judgeNames(pages: readonly string[], inDictionary?: (key: string) => boolean): Map<string, NameWhere> {
  const out = new Map<string, NameWhere>()
  for (const [key, e] of nameEvidence(pages)) {
    if (key.length < 2 || isIForm(key)) continue
    const where = nameWhere(e)
    if (!where) continue
    if (inDictionary ? inDictionary(key) : where !== 'mid') continue
    out.set(key, where)
  }
  return out
}
