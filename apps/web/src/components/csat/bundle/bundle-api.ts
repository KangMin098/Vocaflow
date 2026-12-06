// apps/web/src/components/csat/bundle/bundle-api.ts
//
// 묶음 화면의 서버 호출 — 판단 제출 · 오답 확인 마침 · 판단 없이 해설 보기는 문항 화면(AnalysisTheater)과 **같은 라우트 · 같은 본문**이다.
//   제출   : POST /api/csat/item/[slug]/answer (서버 채점 · 시도 저장 · 노출 원장 뒤에만 정답)
//   probe  : 틀렸고 확인 문항이 열린 문항이면 정답 없이 probe 가 온다 → 묶음은 확인 문항을 띄우지 않고 POST /probe { action:'finish' } 로 바로 공개(건너뛰기와 같은 길)
//   건너뜀 : POST /reveal { help:'viewed_first' }(시도 아님) → POST /judgment(노출 원장 커밋 뒤 정답)
// 정답 자료(문항 메모 · 대조 · 강의 조각)는 그다음 `/api/csat/bundle/[id]/*` 에서 받는다.

import type { JudgeCommit } from '@/components/csat/theater/JudgeFirst'
import type { ContrastReveal, FragmentKind, FragmentPayload, ItemReveal, TaskGrade } from '@/lib/csat/bundles/model'
import type { AnswerReveal } from '@/lib/csat/lecture/answer-split'

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`

/** 판단 · 공개의 결과 — 정답 번호와 내가 고른 것 */
export interface JudgedOutcome {
  isCorrect: boolean | null
  choice: number | null
  evidenceSentence: number | null
  evidenceMatch: boolean | null
  answer: number | null
  /** 오답 번호 → 함정 계열 이름(공개 자료의 오답 블록 칩) */
  traps: Record<string, string>
  /** 서버가 근거 일치(evidenceMatch)를 판정한 근거 문장(공개 자료 gate.evidence · 0부터) — 그림도 이것으로 그려야 글과 맞는다 */
  gateEvidence: number[]
}

/** 실선 근거 막대 — 서버 판정 근거가 정본, 비었을 때만 묶음 메모 근거 */
export function solidEvidence(outcome: Pick<JudgedOutcome, 'gateEvidence'>, bundleEvidence: readonly number[]): number[] {
  return outcome.gateEvidence.length ? [...outcome.gateEvidence] : [...bundleEvidence]
}

export class BundleCallError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const json = { 'content-type': 'application/json' }

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init })
  const body = (await res.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null
  if (!res.ok || !body || body.ok === false) throw new BundleCallError(res.status, body?.error ?? '지금은 불러오지 못했어요')
  return body
}

/** 공개 자료의 오답 블록에서 함정 이름만 — 「오답」 칩 다음 칩 */
export function trapsOf(reveal: AnswerReveal | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const b of reveal?.blocks ?? []) {
    const m = /reject:(\d)$/.exec(b.key)
    if (!m) continue
    const name = b.chips.find((c) => c.text !== '오답' && c.tone !== 'warn' && c.tone !== 'ok')?.text
    if (name) out[m[1]] = name
  }
  return out
}

type AnswerBody = { stored?: boolean; isCorrect?: boolean; choice?: number; evidenceSentence?: number | null; evidenceMatch?: boolean | null; reveal?: AnswerReveal; probe?: unknown }

const outcomeOf = (b: AnswerBody): JudgedOutcome => ({
  isCorrect: typeof b.isCorrect === 'boolean' ? b.isCorrect : null,
  choice: typeof b.choice === 'number' ? b.choice : null,
  evidenceSentence: b.evidenceSentence ?? null,
  evidenceMatch: b.evidenceMatch ?? null,
  answer: b.reveal?.gate.answer ?? null,
  traps: trapsOf(b.reveal),
  gateEvidence: Array.isArray(b.reveal?.gate.evidence) ? b.reveal.gate.evidence : [],
})

export async function submitJudge(o: { bundle?: string; slug: string; analysisVersion: number | null; sessionId: string; mutationId: string; commit: JudgeCommit; phase: 'practice' | 'transfer' | 'delayed'; src: string | null; /** 판단 전 걸음을 받았나(숙달 미산입) */ scaffold?: boolean }): Promise<JudgedOutcome> {
  const { commit: c } = o
  const body = await call<AnswerBody>(`/api/csat/item/${o.slug}/answer`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({
      analysisVersion: o.analysisVersion, clientMutationId: o.mutationId, sessionId: o.sessionId, choice: c.choice, dx: null,
      evidenceSentence: c.evidenceSentence, sec: c.sec, answeredAt: c.answeredAt, phase: o.phase, src: o.src, confidence: c.confidence,
      ...(o.bundle ? { bundle: o.bundle } : {}),
      ...(o.scaffold ? { scaffold: true } : {}),
    }),
  })
  if (!body.reveal && body.probe) {
    // 틀렸고 확인 문항이 열린 문항 — 묶음은 대조 길에서 비튼 자리를 직접 짚게 하므로, 확인 문항 없이 마친다(정답 공개 · 원장 커밋)
    const fin = await call<AnswerBody>(`/api/csat/item/${o.slug}/probe`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ action: 'finish', analysisVersion: o.analysisVersion, sessionId: o.sessionId, answerMutation: o.mutationId, sec: null }),
    })
    return { ...outcomeOf(fin), evidenceSentence: c.evidenceSentence }
  }
  if (!body.reveal) throw new BundleCallError(503, '채점 결과를 받지 못했어요')
  return outcomeOf(body)
}

/** 판단 없이 해설 — 열람을 viewed_first 로 남기고(시도 아님) 정답 요청으로 공개 자료를 받는다 */
export async function skipToReveal(o: { slug: string; analysisVersion: number | null; sessionId: string }): Promise<JudgedOutcome> {
  await fetch(`/api/csat/item/${o.slug}/reveal`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ sessionId: o.sessionId, help: 'viewed_first', revealedAt: new Date().toISOString() }),
    keepalive: true,
  }).catch(() => null)
  const body = await call<{ reveal?: AnswerReveal }>(`/api/csat/item/${o.slug}/judgment`, {
    method: 'POST',
    headers: json,
    // tool: null — 묶음 화면에는 판단 도구가 없다(도구 유형 문항도 기존 공개만)
    body: JSON.stringify({ analysisVersion: o.analysisVersion, clientExposureId: newId(), source: 'judgment_scene', tool: null }),
  })
  return { isCorrect: null, choice: null, evidenceSentence: null, evidenceMatch: null, answer: body.reveal?.gate.answer ?? null, traps: trapsOf(body.reveal), gateEvidence: Array.isArray(body.reveal?.gate.evidence) ? body.reveal.gate.evidence : [] }
}

export async function gradeTaskPick(bundleId: string, pick: number): Promise<TaskGrade> {
  return call<TaskGrade>(`/api/csat/bundle/${bundleId}/task`, { method: 'POST', headers: json, body: JSON.stringify({ pick }) })
}

export async function fetchItemReveal(bundleId: string, slug: string): Promise<ItemReveal> {
  return (await call<{ reveal: ItemReveal }>(`/api/csat/bundle/${bundleId}/reveal?item=${encodeURIComponent(slug)}`)).reveal
}

export async function fetchContrast(bundleId: string): Promise<ContrastReveal> {
  return (await call<{ contrast: ContrastReveal }>(`/api/csat/bundle/${bundleId}/reveal?part=contrast`)).contrast
}

export function fragmentUrl(bundleId: string, o: { kind: FragmentKind; slug?: string; choice?: number; size?: 'long' | 'short' }): string {
  const q = new URLSearchParams({ kind: o.kind })
  if (o.slug) q.set('item', o.slug)
  if (o.choice != null) q.set('choice', String(o.choice))
  if (o.size) q.set('size', o.size)
  return `/api/csat/bundle/${bundleId}/lecture?${q.toString()}`
}

export async function fetchFragment(url: string): Promise<FragmentPayload> {
  return (await call<{ fragment: FragmentPayload }>(url)).fragment
}
