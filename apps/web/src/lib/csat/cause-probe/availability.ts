// apps/web/src/lib/csat/cause-probe/availability.ts
//
// **「후속 확인 가능」 계산 · 정답 없는 투영 · 읽기 모듈 — 순수 함수(클라이언트 · 서버 공용).**
// 표시는 저장하는 상태 값이 아니라 `csat_cause_probe` 의 행에서 **계산**한다(S6 §1-2 · `_s/cause-evidence/probe-availability-proposal.md`).
//   열림 = state 'open' · 검수 통과(review.pass) · 분석 판본이 지금 발행 판본과 같음 · 닫힌 종류(근거)가 아님
//          · 문항별 3 검수(per_item_3)로 실린 행은 **검수 3명 모두 통과**(review.votes === 3)여야 한다(S8 §0-1 — 2명 통과는 닫힘)
//   「후속 확인 가능」 = 열린 미니 문항이 하나라도 있다. 힌트만 있으면 「힌트만」(미니 문항 없이는 까닭을 가르지 못한다)
// 정답(`answer`)과 표시(`flags` — 미검수)는 클라이언트 투영에 싣지 않는다.

import { CLOSED_KINDS, HINT_MIN_STEPS, type ProbeKind } from './build'

export const CAUSE_PROBE_TASK_KEY = 'cause-probe' as const
export const CAUSE_RETRY_TASK_KEY = 'cause-retry' as const
/** 확신도 — 종이 응답지의 표시(csat_dx_response.confidence)와 같은 낱말을 쓴다(트랙 B 와 맞춤). timeout 은 응답지에만 있다 */
export const CONFIDENCE = ['sure', 'unsure', 'guess'] as const
export type Confidence = (typeof CONFIDENCE)[number]

/** `csat_cause_probe` 한 행(서버가 읽은 그대로) */
export interface ProbeRow {
  probe_id: string
  item_id: string
  analysis_version: number
  probe_rev: string
  kind: ProbeKind | 'hint'
  state: 'open' | 'closed'
  content: { stem?: string; options?: string[]; target?: Record<string, unknown>; steps?: { n: number; text: string }[]; last_step?: number }
  answer: number | null
  target_option: number | null
  review: { method?: string; reviewer?: string; pass?: boolean; votes?: number }
}

export interface ProbeAvailability {
  /** 열린 미니 문항 종류(낼 순서대로) */
  kinds: ProbeKind[]
  hintSteps: 0 | 3 | 4 | 5
  /** 미니 문항이 하나라도 열려 있다 */
  available: boolean
  hintOnly: boolean
}

/** 내는 순서 — 발문을 맨 처음(다른 미니 문항이 요구를 흘리기 전에), 대조를 맨 끝(고른 오답을 들여다보는 것이라) */
const ORDER: ProbeKind[] = ['stem', 'vocab', 'sentence', 'ref', 'contrast']

/** 문항별 3 검수의 통과 관문 — 세 검수자 모두(S8 §0-1). 발문(batch_sample)은 묶음 표본 방식이라 표 수를 보지 않는다 */
export const REQUIRED_VOTES = 3
const gateOk = (r: ProbeRow) => r.review?.method !== 'per_item_3' || r.review.votes === REQUIRED_VOTES
const isOpen = (r: ProbeRow, analysisVersion: number | null) =>
  r.state === 'open' && r.review?.pass === true && gateOk(r) && analysisVersion != null && r.analysis_version === analysisVersion && (r.kind === 'hint' || !CLOSED_KINDS.has(r.kind))

/** 이 학습자 · 이 오답에서 낼 수 있는 행 — 대조는 **고른 오답**을 겨냥한 것만 */
export function openRows(rows: readonly ProbeRow[], analysisVersion: number | null, wrongChoice: number | null): ProbeRow[] {
  const ok = rows.filter((r) => isOpen(r, analysisVersion) && (r.kind !== 'contrast' || (wrongChoice != null && r.target_option === wrongChoice)))
  const minis = ORDER.flatMap((k) => ok.filter((r) => r.kind === k).slice(0, 1))
  const hint = ok.find((r) => r.kind === 'hint' && Array.isArray(r.content.steps) && r.content.steps.length >= HINT_MIN_STEPS)
  return hint ? [...minis, hint] : minis
}

export function probeAvailability(rows: readonly ProbeRow[], analysisVersion: number | null, wrongChoice: number | null): ProbeAvailability {
  const open = openRows(rows, analysisVersion, wrongChoice)
  const kinds = open.filter((r) => r.kind !== 'hint').map((r) => r.kind as ProbeKind)
  const hint = open.find((r) => r.kind === 'hint')
  const n = hint?.content.steps?.length ?? 0
  const hintSteps = n === 3 || n === 4 || n === 5 ? n : 0
  return { kinds, hintSteps, available: kinds.length > 0, hintOnly: kinds.length === 0 && hintSteps > 0 }
}

/** 화면으로 가는 미니 문항 — 정답 · 표시 · 검수 기록 없음 */
export interface ProbeMiniView {
  probeId: string
  kind: ProbeKind
  stem: string
  options: string[]
  /** 원문에서 비출 문장 번호(1부터) — 문장 · 지칭 미니 문항 */
  sentence: number | null
  /** 삽입 · 배열 미니 — 내가 고른 자리의 앞 · 뒤 문장 번호(1부터 · target.before/after) · 없으면 null */
  seam?: { before: number | null; after: number | null } | null
}
export interface ProbeView {
  minis: ProbeMiniView[]
  /** 힌트 단계 수(0 = 힌트 없음). 힌트 글은 다시 풀 때마다 한 단계씩 서버가 준다 */
  hintSteps: 0 | 3 | 4 | 5
}

/** 정답 없는 투영 — **`answer` · `flags` · `review` 를 옮기지 않는다**(테스트로 고정) */
export function projectProbes(rows: readonly ProbeRow[], analysisVersion: number | null, wrongChoice: number | null): ProbeView | null {
  const a = probeAvailability(rows, analysisVersion, wrongChoice)
  if (!a.available) return null
  const minis = openRows(rows, analysisVersion, wrongChoice)
    .filter((r) => r.kind !== 'hint')
    .map((r): ProbeMiniView => {
      const t = r.content.target ?? {}
      const s = typeof t.sentence === 'number' ? t.sentence : typeof t.sentence_index === 'number' ? t.sentence_index : null
      const num = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null)
      const before = num((t as Record<string, unknown>).before)
      const after = num((t as Record<string, unknown>).after)
      const seam = before != null || after != null ? { before, after } : null
      return { probeId: r.probe_id, kind: r.kind as ProbeKind, stem: String(r.content.stem ?? ''), options: (r.content.options ?? []).map(String), sentence: s, seam }
    })
  return { minis, hintSteps: a.hintSteps }
}

// ── 읽기 모듈 ─────────────────────────────────
// 이 기록은 **그 문항에서 무엇을 놓쳤는지의 설명**으로만 쓴다. 학습지도의 칸 상태 · 학습자 수준의 재료가 아니다(S7 §3 — 학습지도는 응답지만 받는다).
/** learning_task_attempts 의 cause-probe · cause-retry 행(필요한 칸만) */
export interface CauseAttemptRow {
  task_key: string
  item_ref: string | null
  is_correct: boolean | null
  answered_at: string
  response: Record<string, unknown> | null
}

/** 문항 한 번의 오답 확인 결과 */
export interface FollowupResult {
  itemRef: string
  /** 본 문항에서 고른 오답 */
  wrongChoice: number | null
  /** 그 판단의 확신도(없으면 null — 「찍음 여부 모름」) */
  confidence: Confidence | 'timeout' | null
  /** 미니 문항 정오 — 종류별(답하지 않은 종류는 키가 없다) */
  minis: Partial<Record<ProbeKind, { ok: boolean; probeId: string }>>
  /** 다시 풀기: 처음 맞힌 단계(1 = 힌트 없이 · 2~5 = 그 힌트 뒤). 끝까지 못 맞혔으면 null */
  solvedAtStep: number | null
  /** 다시 푼 마지막 단계(0 = 다시 풀지 않음) */
  lastRetryStep: number
  /** 미니 문항 · 다시 풀기 기록이 하나도 없다 — 건너뜀(판단 불가) */
  skipped: boolean
  /** 실제로 답한 때 · 입력한 때(앱에서 바로 한 것은 같다) */
  takenAt: string | null
  enteredAt: string | null
  /** 시험 응답지에서 온 오답인가(exam) · 분석 화면 안의 판단인가(app) */
  origin: 'exam' | 'app' | null
  /** 시험 응답지에서 온 오답이면 그 회차(csat_dx_session.id) */
  dxSession: string | null
  /** 그 오답을 실제로 낸 때 — 응답지 오답은 시험 시점, 앱 판단은 판단 시각 */
  sourceTakenAt: string | null
}

/**
 * 한 학습자의 cause-probe · cause-retry 행을 **판단(item-answer) 한 건마다** 접는다. 같은 미니 문항에 두 번 답했으면 처음 것만 쓴다.
 * 연결 키는 응답의 `answerMutation`(그 판단의 제출 번호 = item-answer 행의 client_mutation_id)이다.
 * `answered` = 그 학습자가 본 문항을 틀린 판단의 목록 — 여기에 있는데 기록이 없으면 skipped.
 */
export function foldFollowups(rows: readonly CauseAttemptRow[], answered: readonly { itemRef: string; mutationId: string; wrongChoice: number; confidence: Confidence | 'timeout' | null }[]): FollowupResult[] {
  const key = (item: string, mid: unknown) => `${item}|${typeof mid === 'string' ? mid : ''}`
  const by = new Map<string, CauseAttemptRow[]>()
  for (const r of rows) {
    if (!r.item_ref || (r.task_key !== CAUSE_PROBE_TASK_KEY && r.task_key !== CAUSE_RETRY_TASK_KEY)) continue
    const k = key(r.item_ref, r.response?.answerMutation)
    by.set(k, [...(by.get(k) ?? []), r])
  }
  return answered.map((a) => {
    const mine = (by.get(key(a.itemRef, a.mutationId)) ?? []).slice().sort((x, y) => x.answered_at.localeCompare(y.answered_at))
    const minis: FollowupResult['minis'] = {}
    let solvedAtStep: number | null = null
    let lastRetryStep = 0
    for (const r of mine) {
      const res = r.response ?? {}
      if (r.task_key === CAUSE_PROBE_TASK_KEY) {
        const kind = res.kind as ProbeKind
        if (typeof kind === 'string' && !(kind in minis) && typeof res.probe_id === 'string' && typeof r.is_correct === 'boolean') minis[kind] = { ok: r.is_correct, probeId: res.probe_id }
      } else {
        const step = Number(res.step)
        if (!Number.isInteger(step) || step < 1 || step > 5) continue
        lastRetryStep = Math.max(lastRetryStep, step)
        if (r.is_correct === true && (solvedAtStep == null || step < solvedAtStep)) solvedAtStep = step
      }
    }
    const first = mine[0]?.response ?? {}
    return {
      itemRef: a.itemRef, wrongChoice: a.wrongChoice, confidence: a.confidence, minis, solvedAtStep, lastRetryStep,
      skipped: mine.length === 0,
      takenAt: typeof first.takenAt === 'string' ? first.takenAt : null,
      enteredAt: typeof first.enteredAt === 'string' ? first.enteredAt : null,
      origin: first.origin === 'exam' || first.origin === 'app' ? first.origin : null,
      dxSession: typeof first.dxSession === 'string' ? first.dxSession : null,
      sourceTakenAt: typeof first.sourceTakenAt === 'string' ? first.sourceTakenAt : null,
    }
  })
}
