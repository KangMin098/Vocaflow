// apps/web/src/lib/csat/check-tools/material.ts
//
// **「짧은 확인」 재료 — 정답 없는 투영과 채점. 순수 함수(DB 없음 · 서버가 읽은 행을 받는다).**
// 재료는 `csat_check_material`(서버 전용 표 — 정답 포함)에 있고, 화면에는 여기의 투영만 간다(**answer · review 를 옮기지 않는다** — 테스트로 고정).
// 채점은 서버가 한다: 응답을 받아 문항별 정오와 「기준 대비 사실 · 오차 폭」(compute.ts)을 돌려준다.
// 결과는 1층 칸 상태의 재료가 아니다. 사람을 평가하는 말을 만들지 않는다 — 숫자와 기준만 낸다.
//
// 도구 이름은 결과 표(csat_goal_short_check.tool)와 같다: vocab_check · sentence_check · speed_check.
// 문장 확인의 재료는 `csat_cause_probe` 의 문장 미니 문항이다(여기 표에는 probe_id 만). **영어 문장은 재료에 없고 내보내지 않는다**(S10 §0-6 —
// 평가원 문장을 서버가 보내는 것은 권리 결정 전). 투영은 「몇 번 문항의 몇 번 문장」 까지만 준다 — 문장을 보여 주는 길이 정해지기 전에는 화면에 붙일 수 없다.

import { openRows, type ProbeRow } from '../cause-probe/availability'
import { estimateKnownShare, readingSpeedFact, sentenceCheckFact, VOCAB_STRATA, type ReadingSpeedFact, type SentenceCheckFact, type VocabEstimate, type VocabStratumId } from './compute'

export type CheckTool = 'vocab_check' | 'sentence_check' | 'speed_check'

/** `csat_check_material` 한 행(서버가 읽은 그대로) */
export interface MaterialRow {
  material_id: string
  tool: CheckTool
  set_id: string
  material_rev: string
  seq: number
  stratum: string | null
  cell: string | null
  content: { word?: string; pos?: string; options?: string[]; passage_en?: string; word_count?: number; statements?: string[]; probe_id?: string }
  answer: { answer?: number; in_text?: boolean[] } | null
  state: 'open' | 'closed'
  review: { method?: string; reviewer?: string; pass?: boolean; votes?: number }
}

/** 열린 재료 — 열림 · 3명 모두 통과. 자리(seq) 순 */
export function openMaterials(rows: readonly MaterialRow[], tool: CheckTool, setId: string): MaterialRow[] {
  return rows
    .filter((r) => r.tool === tool && r.set_id === setId && r.state === 'open' && r.review?.method === 'per_item_3' && r.review.pass === true && r.review.votes === 3)
    .slice()
    .sort((a, b) => a.seq - b.seq)
}

// ── 화면으로 가는 것(정답 없음) ─────────────────────────────
export interface VocabItemView { ref: string; word: string; options: string[] }
export interface SpeedPassageView { ref: string; passage: string; words: number; statements: string[] }
/** 문장 확인 — 영어 문장은 없다. 그 문항 지문의 몇 번 문장인지와 보기만 */
export interface SentenceItemView { ref: string; itemId: string; sentence: number | null; stem: string; options: string[] }
export type CheckSetView =
  | { tool: 'vocab_check'; setId: string; materialRev: string; items: VocabItemView[] }
  | { tool: 'speed_check'; setId: string; materialRev: string; passages: SpeedPassageView[] }
  | { tool: 'sentence_check'; setId: string; materialRev: string; cell: string; items: SentenceItemView[] }

/** 문장 묶음이 가리키는 미니 문항 가운데 지금 열린 것(열림 · 3명 통과 · 분석 판본이 지금 발행 판본과 같음) */
function openSentenceProbes(mats: readonly MaterialRow[], probes: readonly ProbeRow[], currentVersion: ReadonlyMap<string, number>): { mat: MaterialRow; probe: ProbeRow }[] {
  const out: { mat: MaterialRow; probe: ProbeRow }[] = []
  for (const mat of mats) {
    const p = probes.find((x) => x.probe_id === mat.content.probe_id && x.kind === 'sentence')
    if (!p) continue
    // 오답 따라가기와 같은 관문을 쓴다(판본이 바뀐 문항은 저절로 빠진다)
    if (openRows([p], currentVersion.get(p.item_id) ?? null, null).length === 1) out.push({ mat, probe: p })
  }
  return out
}

/**
 * 정답 없는 투영 — **answer · review · in_text 를 옮기지 않는다.** 열린 재료가 없으면 null.
 * 문장 확인은 미니 문항 행(probes)과 문항별 지금 발행 판본(currentVersion)을 함께 받는다.
 */
export function projectCheckSet(rows: readonly MaterialRow[], tool: CheckTool, setId: string, probes: readonly ProbeRow[] = [], currentVersion: ReadonlyMap<string, number> = new Map()): CheckSetView | null {
  const mats = openMaterials(rows, tool, setId)
  if (mats.length === 0) return null
  const materialRev = mats[0].material_rev
  if (tool === 'vocab_check') return { tool, setId, materialRev, items: mats.map((m) => ({ ref: m.material_id, word: String(m.content.word ?? ''), options: (m.content.options ?? []).map(String) })) }
  if (tool === 'speed_check') return { tool, setId, materialRev, passages: mats.map((m) => ({ ref: m.material_id, passage: String(m.content.passage_en ?? ''), words: Number(m.content.word_count ?? 0), statements: (m.content.statements ?? []).map(String) })) }
  const open = openSentenceProbes(mats, probes, currentVersion)
  if (open.length === 0) return null
  return {
    tool, setId, materialRev, cell: String(mats[0].cell ?? ''),
    items: open.map(({ mat, probe }) => {
      const t = probe.content.target ?? {}
      return { ref: mat.material_id, itemId: probe.item_id, sentence: typeof t.sentence === 'number' ? t.sentence : null, stem: String(probe.content.stem ?? ''), options: (probe.content.options ?? []).map(String) }
    }),
  }
}

// ── 채점 ───────────────────────────────────────────────────
/** 어휘 · 문장 응답 — choice 0 = 「모르겠어요」(결과 표의 관례) · 1~4 = 고른 보기 */
export interface ChoiceResponse { ref: string; choice: number }
/** 읽기 속도 응답 — 앱이 잰 읽기 시간(초)과 진술마다 「지문에 나왔다」(true) / 「나오지 않았다」(false) · 답하지 않았으면 null */
export interface SpeedResponse { ref: string; seconds: number; statements: (boolean | null)[] }
/** 저장할 문항별 줄(csat_goal_short_check.responses 의 모양: ref · choice · correct) */
export interface GradedLine { ref: string; choice: number; correct: boolean }

export type CheckGrade =
  | { status: 'ok'; tool: 'vocab_check'; setId: string; materialRev: string; lines: GradedLine[]; fact: VocabEstimate }
  | { status: 'ok'; tool: 'sentence_check'; setId: string; materialRev: string; lines: GradedLine[]; fact: SentenceCheckFact }
  | { status: 'ok'; tool: 'speed_check'; setId: string; materialRev: string; lines: GradedLine[]; fact: ReadingSpeedFact }
  /** 재료가 없거나(닫힘 · 판본 바뀜) 응답이 재료와 맞지 않는다 */
  | { status: 'unavailable' | 'invalid' }

const isChoice = (c: unknown, max: number): c is number => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c <= max
const STRATA = new Set<string>(VOCAB_STRATA.map((s) => s.id))

/** 어휘 확인 채점 — 층별 정답 수 → `estimateKnownShare`. 답하지 않은 문항은 낸 수에 넣지 않는다(끝까지 하지 않은 확인) */
export function gradeVocab(rows: readonly MaterialRow[], setId: string, responses: readonly ChoiceResponse[]): CheckGrade {
  const mats = openMaterials(rows, 'vocab_check', setId)
  if (mats.length === 0) return { status: 'unavailable' }
  const by = new Map(mats.map((m) => [m.material_id, m]))
  const seen = new Set<string>()
  const lines: GradedLine[] = []
  const tally = new Map<string, { asked: number; correct: number; dontKnow: number }>()
  for (const r of responses) {
    const m = by.get(r.ref)
    if (!m || seen.has(r.ref) || !isChoice(r.choice, 4) || typeof m.answer?.answer !== 'number' || !m.stratum || !STRATA.has(m.stratum)) return { status: 'invalid' }
    seen.add(r.ref)
    const correct = r.choice === m.answer.answer
    lines.push({ ref: r.ref, choice: r.choice, correct })
    const t = tally.get(m.stratum) ?? { asked: 0, correct: 0, dontKnow: 0 }
    t.asked += 1
    if (correct) t.correct += 1
    if (r.choice === 0) t.dontKnow += 1
    tally.set(m.stratum, t)
  }
  const fact = estimateKnownShare([...tally.entries()].map(([stratum, t]) => ({ stratum: stratum as VocabStratumId, ...t })), 4)
  return { status: 'ok', tool: 'vocab_check', setId, materialRev: mats[0].material_rev, lines, fact }
}

/** 문장 확인 채점 — 정답은 미니 문항 행에서 읽는다. n 문장 중 k + 윌슨 구간 */
export function gradeSentence(rows: readonly MaterialRow[], setId: string, probes: readonly ProbeRow[], currentVersion: ReadonlyMap<string, number>, responses: readonly ChoiceResponse[]): CheckGrade {
  const mats = openMaterials(rows, 'sentence_check', setId)
  const open = openSentenceProbes(mats, probes, currentVersion)
  if (open.length === 0) return { status: 'unavailable' }
  const by = new Map(open.map((o) => [o.mat.material_id, o]))
  const seen = new Set<string>()
  const lines: GradedLine[] = []
  for (const r of responses) {
    const o = by.get(r.ref)
    if (!o || seen.has(r.ref) || !isChoice(r.choice, (o.probe.content.options ?? []).length) || typeof o.probe.answer !== 'number') return { status: 'invalid' }
    seen.add(r.ref)
    lines.push({ ref: r.ref, choice: r.choice, correct: r.choice === o.probe.answer })
  }
  return { status: 'ok', tool: 'sentence_check', setId, materialRev: mats[0].material_rev, lines, fact: sentenceCheckFact(String(mats[0].cell ?? ''), lines.length, lines.filter((l) => l.correct).length) }
}

/**
 * 읽기 속도 채점 — 진술(지문에 나온 것 / 나오지 않은 것)을 **모두** 맞게 가린 지문만 속도 계산에 쓴다(실제로 읽었는지의 확인).
 * 문항별 줄은 진술마다 하나: ref = '<지문>#<진술 번호>' · choice 1 = 나왔다 · 2 = 나오지 않았다 · 0 = 답하지 않음.
 */
export function gradeSpeed(rows: readonly MaterialRow[], setId: string, responses: readonly SpeedResponse[]): CheckGrade {
  const mats = openMaterials(rows, 'speed_check', setId)
  if (mats.length === 0) return { status: 'unavailable' }
  const by = new Map(mats.map((m) => [m.material_id, m]))
  const seen = new Set<string>()
  const lines: GradedLine[] = []
  const timings: { words: number; seconds: number; questions: number; correct: number }[] = []
  for (const r of responses) {
    const m = by.get(r.ref)
    const key = m?.answer?.in_text
    if (!m || seen.has(r.ref) || !Array.isArray(key) || !Array.isArray(r.statements) || r.statements.length !== key.length || !(typeof r.seconds === 'number' && Number.isFinite(r.seconds) && r.seconds > 0 && r.seconds <= 3600)) return { status: 'invalid' }
    if (r.statements.some((s) => s !== null && typeof s !== 'boolean')) return { status: 'invalid' }
    seen.add(r.ref)
    let right = 0
    r.statements.forEach((s, i) => {
      const correct = s !== null && s === key[i]
      if (correct) right += 1
      lines.push({ ref: `${r.ref}#${i + 1}`, choice: s === null ? 0 : s ? 1 : 2, correct })
    })
    timings.push({ words: Number(m.content.word_count ?? 0), seconds: r.seconds, questions: key.length, correct: right })
  }
  return { status: 'ok', tool: 'speed_check', setId, materialRev: mats[0].material_rev, lines, fact: readingSpeedFact(timings) }
}
