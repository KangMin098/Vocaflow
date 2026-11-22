// apps/web/src/lib/csat/patterns/wrong-patterns.ts
//
// B6 내 오답 패턴 — 순수 함수(CSAT_ANALYSIS_V2). 판정이 분명한 것만 센다:
//   ① 유형별 오답 수 — 시험 기록 오답 + 앱에서 처음 판단해 틀린 문항(같은 문항은 한 번)
//   ② 근거 문장을 못 짚은 비율 — 처음 판단 가운데 서버가 근거 일치를 판정한 것(evidenceMatch 가 참/거짓)만 분모
//   ③ 같은 계열 오답을 다시 고른 횟수 — 검수된 함정 계열이 붙은 오답만. 계열 자료가 하나도 없으면 null(「자료 준비 중」)
// A5 패턴 재료(서버가 판본 일치 · 보류 아님을 확인해 넘긴 문항만)가 있으면 ②는 서버의 evidenceMatch 만 쓰고(근거 번호 좌표가 달라 재료 번호와 직접 견주지 않는다),
// ③은 고른 선지의 재료 오답 계열(null 계열 제외)로 센다. 옛 대체 경로(evidenceMatch · 원인 짚기 · 시험 기록 계열)는 재료가 없는 문항에만.
// 재료는 이 함수 안에서만 쓰고 반환값에는 집계 숫자 · 링크만 남긴다(근거 번호 · 정답 없음).
// 비율의 분모가 0 이면 null 이다(0% 가 아니다). 숫자와 글을 함께 낸다(색만으로 말하지 않는다).

import { itemDxHref } from '../diagnosis/item-link'

export interface PatternExamWrong {
  itemId: string | null
  sessionId: string
  typeId: string
  /** 검수된 함정 계열(C1~C9) — 없으면 null */
  family: string | null
  /** 시험 기록에서 고른 선지 — 재료 계열 대조용 */
  chosen?: number | null
}

export interface PatternJudgment {
  itemRef: string
  typeId: string | null
  isCorrect: boolean
  evidenceMatch: boolean | null
  /** 고른 선지(1~5) — 재료 계열 대조용 · 없으면 null */
  choice?: number | null
  /** 판단 때 고른 근거 문장 번호 — 없으면 null */
  evidenceSentence?: number | null
}

/** A5 재료 한 문항(서버가 판본 · 보류 관문을 거친 것만) — 반환값에 싣지 않는다 */
export interface PatternMaterialItem {
  evidence: readonly number[]
  /** 오답 선지 번호 → 계열(null = 작은 묶음 · 집계 제외) */
  wrong: Readonly<Record<string, string | null>>
}


/** 원인 짚기의 「근거 문장」 미니 문항 첫 독립 시도 — found = 정답 근거 문장을 골랐다 */
export interface SentenceProbe {
  itemRef: string
  found: boolean
}

export interface PatternLink {
  itemId: string
  href: string
}

export interface TypeBar {
  typeId: string
  wrong: number
  /** 그 유형 오답 목록(시험 기록 · 유형 좁힘) */
  href: string
}

export interface EvidenceStat {
  judged: number
  missed: number
  /** 0~1 · 분모 0 이면 null */
  rate: number | null
  /** 근거를 못 짚은 문항(다시 보기) */
  items: PatternLink[]
  /** 판단했지만 근거 문장을 고르지 않았고 원인 짚기 근거 문항도 없는 문항 수 */
  unpicked: number
}

export interface FamilyBar {
  family: string
  wrong: number
  /** 같은 계열을 다시 고른 횟수 = 오답 수 − 1 */
  repeats: number
  items: PatternLink[]
}

export interface WrongPatterns {
  types: TypeBar[]
  evidence: EvidenceStat
  /** null = 계열 자료 준비 중 */
  families: FamilyBar[] | null
  /** 한 줄 해석 */
  summary: string
}

const linkOf = (itemId: string, sessionId: string | null): PatternLink => ({ itemId, href: itemDxHref(itemId, sessionId) })

export function buildWrongPatterns(examWrongs: readonly PatternExamWrong[], judgments: readonly PatternJudgment[], base: string, familyName: (f: string) => string = (f) => f, typeName: (t: string) => string = (t) => t, sentenceProbes: readonly SentenceProbe[] = [], material: ReadonlyMap<string, PatternMaterialItem> = new Map()): WrongPatterns {
  // ① 유형별 오답 수
  const seen = new Set<string>()
  const typeCount = new Map<string, number>()
  const bump = (typeId: string) => typeCount.set(typeId, (typeCount.get(typeId) ?? 0) + 1)
  for (const w of examWrongs) {
    if (w.itemId) {
      if (seen.has(w.itemId)) continue
      seen.add(w.itemId)
    }
    bump(w.typeId)
  }
  for (const j of judgments) {
    if (j.isCorrect || !j.typeId || seen.has(j.itemRef)) continue
    seen.add(j.itemRef)
    bump(j.typeId)
  }
  const types = [...typeCount.entries()]
    .map(([typeId, wrong]) => ({ typeId, wrong, href: `${base}?tab=records&view=wrong&type=${encodeURIComponent(typeId)}` }))
    .sort((a, b) => b.wrong - a.wrong || a.typeId.localeCompare(b.typeId))

  // ② 근거 문장 — 문항마다 처음 판단 하나(입력은 시각 순) · 판단의 근거 일치가 없으면 원인 짚기 근거 문항
  const probeOf = new Map<string, boolean>()
  for (const p of sentenceProbes) if (!probeOf.has(p.itemRef)) probeOf.set(p.itemRef, p.found)
  const firstJudgment = new Map<string, PatternJudgment>()
  for (const j of judgments) if (!firstJudgment.has(j.itemRef)) firstJudgment.set(j.itemRef, j)
  const verdicts: { itemRef: string; missed: boolean }[] = []
  let unpicked = 0
  for (const j of firstJudgment.values()) {
    const mat = material.get(j.itemRef)
    const v = mat
      // 판단의 근거 번호는 지문 지도 막대(0부터) — 재료의 문장 번호(1부터 · 분석 문장 나눔)와 좌표가 달라 직접 견주지 않는다.
      // 서버가 같은 좌표로 판정한 evidenceMatch 를 쓴다(재료 문항은 원인 짚기로 대체하지 않음).
      ? j.evidenceMatch
      : j.evidenceMatch !== null ? j.evidenceMatch : probeOf.get(j.itemRef) ?? null
    if (v === null) unpicked++
    else verdicts.push({ itemRef: j.itemRef, missed: !v })
  }
  const missedRows = verdicts.filter((v) => v.missed)
  const evidence: EvidenceStat = {
    judged: verdicts.length,
    missed: missedRows.length,
    rate: verdicts.length ? missedRows.length / verdicts.length : null,
    items: missedRows.map((v) => linkOf(v.itemRef, null)),
    unpicked,
  }

  // ③ 같은 계열 재선택
  const familyOf = (itemId: string | null, chosen: number | null | undefined, fallback: string | null): string | null => {
    const mat = itemId ? material.get(itemId) : undefined
    if (!mat) return fallback
    return chosen != null ? mat.wrong[String(chosen)] ?? null : null
  }
  const withFamily: { family: string; itemId: string | null; sessionId: string | null }[] = []
  for (const w of examWrongs) {
    const f = familyOf(w.itemId, w.chosen, w.family)
    if (f !== null) withFamily.push({ family: f, itemId: w.itemId, sessionId: w.sessionId })
  }
  for (const j of firstJudgment.values()) {
    if (j.isCorrect || !material.has(j.itemRef)) continue
    const f = familyOf(j.itemRef, j.choice, null)
    if (f !== null) withFamily.push({ family: f, itemId: j.itemRef, sessionId: null })
  }
  let families: FamilyBar[] | null = null
  if (withFamily.length > 0) {
    const m = new Map<string, typeof withFamily>()
    for (const w of withFamily) m.set(w.family, [...(m.get(w.family) ?? []), w])
    families = [...m.entries()]
      .map(([family, rows]) => ({
        family,
        wrong: rows.length,
        repeats: rows.length - 1,
        items: rows.flatMap((r) => (r.itemId ? [linkOf(r.itemId, r.sessionId)] : [])),
      }))
      .sort((a, b) => b.wrong - a.wrong || a.family.localeCompare(b.family))
  }

  return { types, evidence, families, summary: summarize(types, evidence, families, familyName, typeName) }
}

export function summarize(types: readonly TypeBar[], evidence: EvidenceStat, families: readonly FamilyBar[] | null, familyName: (f: string) => string, typeName: (t: string) => string = (t) => t): string {
  if (types.length === 0 && evidence.judged === 0) return '아직 틀린 문항 기록이 없어요. 시험을 기록하거나 문항을 판단하면 패턴이 보여요.'
  const top = families?.find((f) => f.repeats > 0)
  if (top) return `「${familyName(top.family)}」 계열의 오답을 ${top.wrong}번 골랐어요 — 같은 함정에 ${top.repeats}번 다시 끌렸어요.`
  if (evidence.rate !== null && evidence.judged >= 3 && evidence.rate >= 0.5) return `판단한 ${evidence.judged}문항 가운데 ${evidence.missed}문항에서 정답 근거 문장을 못 짚었어요 — 답보다 근거를 먼저 찾아 보세요.`
  if (types[0]) return `오답이 가장 많은 유형은 「${typeName(types[0].typeId)}」(${types[0].wrong}개)예요 — 그 유형 문항부터 다시 보세요.`
  return `판단한 ${evidence.judged}문항 가운데 근거 문장을 못 짚은 문항은 ${evidence.missed}개예요.`
}
