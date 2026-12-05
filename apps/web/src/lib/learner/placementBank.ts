// apps/web/src/lib/learner/placementBank.ts
// `/start` 낱말 확인 문항 거르기 — 순수 함수(DB·시계 없음). 불러오기는 app/start/page.tsx.
//
// 남기는 문항: ① 사전 표제어(shared_dictionary.word)이고 뜻(meaning_ko)이 있다 ② 다른 표제어의 굴절형이 아니다
//   (were/are/been → be · takings → taking → take · canned → can) ③ 영어 낱말 모양이다(외래어 철자 제외)
//   ④ 부적절 낱말이 아니다 — 성·의학 해부 낱말은 모든 구간, 폭력·약물은 미성년 구간(미취학~고등)에서 뺀다.
// 같은 낱말 뿌리(lemma)는 한 번만 묻고, 한 칸 안에서 같은 가족(base_word)이 이어지지 않게 순서를 섞는다.

import type { AudienceBand } from './audience'
import type { PlacementItem } from './placement'

/** 모든 구간에서 뺀다 — 성·생식·의학 해부 */
export const UNSUITABLE_ALL: readonly string[] = [
  'sperm', 'semen', 'birthing', 'ovum', 'ovary', 'uterus', 'vagina', 'penis', 'testicle', 'scrotum', 'genital',
  'genitalia', 'erection', 'orgasm', 'ejaculate', 'ejaculation', 'intercourse', 'sex', 'sexual', 'sexy', 'porn',
  'pornography', 'masturbate', 'masturbation', 'prostitute', 'prostitution', 'condom', 'contraception',
  'contraceptive', 'menstruation', 'menstrual', 'placenta', 'abortion', 'rectum', 'anus', 'anal', 'breast', 'nipple',
  'foreskin', 'circumcision', 'pubic', 'puberty', 'lust', 'nude', 'naked', 'brothel', 'rape', 'incest',
]

/** 미성년 구간(미취학·초등·중등·고등)에서 더 뺀다 — 폭력·약물·죽음·혐오 */
export const UNSUITABLE_MINOR: readonly string[] = [
  'kill', 'murder', 'murderer', 'suicide', 'torture', 'massacre', 'slaughter', 'assault', 'stab', 'strangle',
  'behead', 'execution', 'corpse', 'gore', 'bloodshed', 'genocide', 'terrorist', 'terrorism', 'bomb', 'gun',
  'rifle', 'weapon', 'drug', 'cocaine', 'heroin', 'marijuana', 'cannabis', 'narcotic', 'overdose', 'opium',
  'methamphetamine', 'alcohol', 'beer', 'vodka', 'whisky', 'whiskey', 'liquor', 'drunk', 'cigarette', 'tobacco',
  'gamble', 'gambling', 'casino', 'slave', 'slavery', 'abuse', 'kidnap', 'hostage',
]

const ALL = new Set(UNSUITABLE_ALL)
const MINOR = new Set(UNSUITABLE_MINOR)
const MINOR_BANDS: readonly AudienceBand[] = ['preschool', 'elementary', 'middle', 'high']

export function isMinorBand(band: AudienceBand): boolean {
  return MINOR_BANDS.includes(band)
}

/** 영어 낱말 모양 — 소문자 라틴 글자만, 스페인어·포르투갈어식 어미(-cion/-ção 등) 제외 */
export function looksEnglish(word: string): boolean {
  const w = word.trim()
  if (!/^[a-z]{2,}$/.test(w)) return false
  if (/(?:cion|cao|ismo|mente|ización)$/.test(w)) return false
  return true
}

export function isUnsuitable(word: string, band: AudienceBand): boolean {
  const w = word.trim().toLowerCase()
  return ALL.has(w) || (isMinorBand(band) && MINOR.has(w))
}

/** 규칙 굴절의 뿌리 후보(-s · -es · -ies · -ed · -d · -ing · 겹자음 · -ings). 순서는 긴 어미 먼저. */
export function regularStems(word: string): string[] {
  const w = word.toLowerCase()
  const out: string[] = []
  const push = (s: string) => {
    if (s.length >= 2 && s !== w && !out.includes(s)) out.push(s)
  }
  const undouble = (s: string) => (s.length >= 3 && s[s.length - 1] === s[s.length - 2] ? s.slice(0, -1) : null)
  if (w.endsWith('ings')) push(w.slice(0, -1)) // takings → taking
  if (w.endsWith('ies')) push(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) push(w.slice(0, -2))
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) push(w.slice(0, -1))
  if (w.endsWith('ied')) push(w.slice(0, -3) + 'y')
  // 세 글자 낱말(bed · red · fed)은 -ed 굴절로 보지 않는다 — 뿌리가 한 글자라 be·re 로 잘못 묶였다(8막 점검).
  if (w.endsWith('ed') && w.length >= 4) {
    const s = w.slice(0, -2)
    push(s)
    push(s + 'e')
    const u = undouble(s)
    if (u) push(u) // canned → can
  }
  return out
}

export interface DictInfo {
  word: string
  hasMeaning: boolean
  /** 그 표제어의 굴절형 목록(shared_dictionary.inflected_forms) */
  inflectedForms: readonly string[]
  /** 파생 뿌리(shared_dictionary.base_word) — 가족 묶기에만 쓴다 */
  baseWord: string | null
}

/**
 * 낱말의 뿌리 — 다른 표제어의 굴절형이면 그 표제어(연쇄 1회: takings → taking → take), 아니면 자기 자신.
 * dict 는 소문자 낱말 → 정보.
 */
export function lemmaOf(word: string, dict: ReadonlyMap<string, DictInfo>): string {
  const w = word.toLowerCase()
  const owner = (form: string): string | null => {
    for (const d of dict.values()) if (d.word !== form && d.inflectedForms.includes(form)) return d.word
    for (const s of regularStems(form)) if (dict.has(s)) return s
    return null
  }
  const first = owner(w)
  if (!first) return w
  return owner(first) ?? first
}

/**
 * 문항 거르기 + 같은 뿌리 한 번 + 한 칸 안 같은 가족 연달아 피하기. 입력 순서(표시 순서)는 되도록 지킨다.
 */
export function filterPlacementItems(
  items: readonly PlacementItem[],
  dict: ReadonlyMap<string, DictInfo>,
  band: AudienceBand,
): PlacementItem[] {
  const seenLemma = new Set<string>()
  const kept: (PlacementItem & { family: string })[] = []
  for (const it of items) {
    const w = it.word.trim().toLowerCase()
    const info = dict.get(w)
    if (!info || !info.hasMeaning) continue
    if (!looksEnglish(w) || isUnsuitable(w, band)) continue
    const lemma = lemmaOf(w, dict)
    if (lemma !== w) continue // 굴절형
    if (seenLemma.has(lemma)) continue
    seenLemma.add(lemma)
    kept.push({ ...it, family: info.baseWord?.toLowerCase() || lemma })
  }
  // 칸마다 같은 가족이 이어지지 않게 — 앞 문항과 가족이 같으면 다음 다른 가족을 당겨 온다
  const byLevel = new Map<number, (PlacementItem & { family: string })[]>()
  for (const k of kept) byLevel.set(k.level, [...(byLevel.get(k.level) ?? []), k])
  const out: PlacementItem[] = []
  for (const level of [...byLevel.keys()]) {
    const rest = byLevel.get(level)!
    let prev: string | null = null
    while (rest.length) {
      let i = rest.findIndex((r) => r.family !== prev)
      if (i < 0) i = 0
      const [pick] = rest.splice(i, 1)
      prev = pick!.family
      out.push({ id: pick!.id, word: pick!.word, level: pick!.level })
    }
  }
  return out
}
