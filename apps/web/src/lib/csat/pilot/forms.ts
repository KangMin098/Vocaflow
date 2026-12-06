// apps/web/src/lib/csat/pilot/forms.ts
//
// 학습자 시범 「오늘 할 수 있는 판」(LEARNER_PILOT §0) — 문항 고정표 · 이유 선택지 · 기록 모양 · 판 진행 규칙.
//   · 순수 모듈이다(화면 · 서버 · 테스트가 같이 읽는다). 열쇠(정답 · 근거 문장) · 오답 방식은 여기 없다 —
//     대조는 내려받은 기록을 `scripts/csat/method/pilot/tally.mjs` 가 원장과 맞대어 한다.
//   · 문항은 홀드아웃 1차(2026 · M2706 · M2609 · 2019 · M2106) · 2차(2023 · M2409 · 2018) 회차와
//     기준 v2.2 예시 · 묶음(bundles)에 쓰인 문항을 피해 갈래당 1문항씩, 전 / 후 다른 문항으로 골랐다.
import { LURE_BRANCHES } from '@/lib/csat/method/lure-names'

export type PilotForm = 'pre' | 'post'
/** 갈래 — A 뜻을 옮김 · B 이음을 맞춤 · C 하나씩 맞댐 · D 관계 (LEARNER_PILOT §2-3) */
export type PilotBranch = 'A' | 'B' | 'C' | 'D'

export interface PilotItemRef {
  id: string
  branch: PilotBranch
}

/** §0 표 — 바꾸면 LEARNER_PILOT §0 표도 같이 바꾼다. */
export const PILOT_FORMS: Record<PilotForm, readonly PilotItemRef[]> = {
  pre: [
    { id: '2016#33', branch: 'A' },
    { id: '2024#36', branch: 'B' },
    { id: '2020#27', branch: 'C' },
    { id: 'M2406#30', branch: 'D' },
  ],
  post: [
    { id: '2014B#32', branch: 'A' },
    { id: 'M1809#36', branch: 'B' },
    { id: 'M2006#27', branch: 'C' },
    { id: 'M2506#30', branch: 'D' },
  ],
}

export const FORM_LABEL: Record<PilotForm, string> = { pre: '전 판', post: '후 판' }

/**
 * 거른 이유 — 닫힌 7개. 원장 오답 갈래 한 벌(`lure-names.ts` LURE_BRANCHES)에서 고르고, 늘 같은 순서로 낸다.
 * 「차례 거꾸로 놓기」 · 「덩이 가르기」는 「받을 말 없이 잇기」로 합쳐 센다(tally.mjs). 「기타」는 「느낌상 · 잘 모르겠음」.
 */
const REASON_PICK = ['방향·극성 뒤집기', '없는 서술 얹기', '지문 밖에서 끌어오기', '부분을 전체로 올리기', '한 성분 바꾸기', '받을 말 없이 잇기', '기타'] as const
export const PILOT_REASONS: readonly string[] = REASON_PICK.filter((r) => LURE_BRANCHES.includes(r))
export const reasonLabel = (r: string) => (r === '기타' ? '기타 · 느낌상 · 잘 모르겠음' : r)

export const OPTION_COUNT = 5
export const MAX_PICKS = 2
export const ELIM_COUNT = 2

/** 참가 코드 — 무작위 코드만(이름 · 학교 금지). 영문 · 숫자 · 붙임표 2~24자. */
export const isParticipantCode = (s: string) => /^[A-Za-z0-9-]{2,24}$/.test(s.trim())

// ── 문항 하나의 답 ──────────────────────────────────────────────────────

export interface ItemAnswer {
  seen: boolean | null
  /** 짚은 문장(1-기반) — 짚은 차례대로 */
  picks: number[]
  answer: number | null
  /** 거른 선지 → 이유(아직 안 골랐으면 null) · 고른 차례대로 */
  elims: { option: number; reason: string | null }[]
}

export const emptyAnswer = (): ItemAnswer => ({ seen: null, picks: [], answer: null, elims: [] })

/** 문장 짚기 — 다시 누르면 뺀다. 둘이 차 있으면 더 받지 않는다. */
export function togglePick(a: ItemAnswer, n: number): ItemAnswer {
  if (a.picks.includes(n)) return { ...a, picks: a.picks.filter((x) => x !== n) }
  if (a.picks.length >= MAX_PICKS) return a
  return { ...a, picks: [...a.picks, n] }
}

/** 답 고르기 — 거른 선지에 들어 있던 번호면 거른 쪽에서 뺀다(답을 거를 수는 없다). */
export function chooseAnswer(a: ItemAnswer, option: number): ItemAnswer {
  return { ...a, answer: option, elims: a.elims.filter((e) => e.option !== option) }
}

/** 거른 선지 — 다시 누르면 뺀다. 답 번호와 셋째 번호는 받지 않는다. */
export function toggleElim(a: ItemAnswer, option: number): ItemAnswer {
  if (a.elims.some((e) => e.option === option)) return { ...a, elims: a.elims.filter((e) => e.option !== option) }
  if (option === a.answer || a.elims.length >= ELIM_COUNT) return a
  return { ...a, elims: [...a.elims, { option, reason: null }] }
}

export function setReason(a: ItemAnswer, option: number, reason: string): ItemAnswer {
  if (!PILOT_REASONS.includes(reason)) return a
  return { ...a, elims: a.elims.map((e) => (e.option === option ? { ...e, reason } : e)) }
}

/** 다음으로 갈 수 있는가 — 넷 다 채웠나. 근거 문장은 하나 이상. */
export const isComplete = (a: ItemAnswer) =>
  a.seen !== null && a.picks.length >= 1 && a.answer !== null && a.elims.length === ELIM_COUNT && a.elims.every((e) => e.reason !== null)

// ── 내려받는 기록 ──────────────────────────────────────────────────────

export interface PilotItemRecord {
  item_id: string
  branch: PilotBranch
  seen_before: boolean
  evidence_picks: { sentence: number; order: number }[]
  answer: number
  eliminated: { option: number; reason: string }[]
  seconds: number
}

export interface PilotRecord {
  schema: 'csat-pilot-v1'
  code: string
  form: PilotForm
  started_at: string
  finished_at: string
  items: PilotItemRecord[]
}

export function itemRecord(ref: PilotItemRef, a: ItemAnswer, shownAt: number, doneAt: number): PilotItemRecord {
  if (!isComplete(a)) throw new Error(`incomplete answer: ${ref.id}`)
  return {
    item_id: ref.id,
    branch: ref.branch,
    seen_before: a.seen as boolean,
    evidence_picks: a.picks.map((sentence, i) => ({ sentence, order: i + 1 })),
    answer: a.answer as number,
    eliminated: a.elims.map((e) => ({ option: e.option, reason: e.reason as string })),
    seconds: Math.max(0, Math.round((doneAt - shownAt) / 1000)),
  }
}

export function pilotRecord(code: string, form: PilotForm, items: PilotItemRecord[], startedAt: number, finishedAt: number): PilotRecord {
  return { schema: 'csat-pilot-v1', code: code.trim(), form, started_at: new Date(startedAt).toISOString(), finished_at: new Date(finishedAt).toISOString(), items }
}

export const recordFileName = (r: Pick<PilotRecord, 'code' | 'form'>) => `csat-pilot-${r.code}-${r.form}.json`
