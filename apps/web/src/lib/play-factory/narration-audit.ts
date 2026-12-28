// apps/web/src/lib/play-factory/narration-audit.ts
// 낭독 듣기 판정 관문(계약 판 16 · 21차 사용자 결정 2026-12-25 — reviews/r21/audit/GATE_PROPOSAL_meaning.md).
// 읽어 줄 책·이끎 개발 발행은 「다른 모델 · 전수 · 같은 clips sha · 뜻이 바뀐 어긋남 0」 듣기 판정 기록을 입력으로 받는다.
// 기록은 꾸러미 밖 파일(scripts/play/open-books/audit-records/<bundle_id>.json) — elements 에 쓰면 elements_sha256 이 바뀌어 결속이 깨진다.
// 순수(DB·네트워크·파일 없음). 듣기 도구(scripts/play/open-books/narration-audit.mts)와 관문이 같은 정의(clipsSha·뜻 가르기)를 쓴다.
import { createHash } from 'node:crypto'
import { readNarrationV2, type NarrationSet } from '@/lib/play-content/narration'
import type { PlayBookBundleElements } from './book-bundle'
import { bundleSha256 } from './book-bundle-hash'

export const NARRATION_AUDIT_SCHEMA = 'narration-audit/1' as const
/** 러너(낭독을 만들고 스스로 받아 적은 모델) 계열 — 같은 모델은 같은 실수를 놓친다(can/can't). */
const RUNNER_FAMILY = [/gemini-3\.8-flash/i, /flash-latest/i]

export interface NarrationAuditChange {
  id: string
  set: NarrationSet
  text: string
  heard: string | null
  kinds: string[]
}

export interface NarrationAuditRecord {
  schema: typeof NARRATION_AUDIT_SCHEMA
  bundle_id?: string
  book_id?: string
  /** 받아 적은 모델 */
  model: string
  /**
   * 응답이 실제로 밝힌 모델(응답 modelVersion 모음). 요청 모델(gemini-3.7-flash)을 불러도 러너 모델(gemini-3.8-flash)이
   * 응답하는 일이 있었다(2026-12-25) — 하나라도 러너 계열이거나 비어 있으면 다른 모델이 들었다고 볼 수 없다.
   */
  served_models: string[]
  /** 낭독을 만든 러너 모델(narration clip.model) */
  runner_model: string
  elements_sha256: string
  clips_sha: string
  sets: NarrationSet[]
  /** 클립이 있는 (문장, 벌) 수 */
  clips: number
  /** 받아 적은 (문장, 벌) 수 */
  heard: number
  /** 뜻이 바뀐 어긋남(부정어·수·다른 문장·내려받기 실패·sha 불일치) — 하나라도 있으면 관문 실패 */
  meaning_changes: NarrationAuditChange[]
  /** 이름만 어긋남(표기 차이) — 기록만 */
  name_only: NarrationAuditChange[]
  /** 그 밖의 작은 어긋남 — 기록만(선택 칸) */
  minor?: NarrationAuditChange[]
  at: string
  tool: string
}

export interface AuditClip { id: string; set: NarrationSet; text: string; url: string; sha256: string; model: string }

/** 클립이 있는 모든 (문장, 벌) — clear·story 두 벌, 되풀이 문장도 문장마다 하나. */
export function auditClips(elements: unknown): AuditClip[] {
  const v2 = readNarrationV2(elements)
  const out: AuditClip[] = []
  for (const s of v2?.sentences ?? []) {
    for (const set of ['clear', 'story'] as const) {
      const c = s[set]
      if (c?.url) out.push({ id: s.id, set, text: s.text, url: c.url, sha256: String(c.sha256).toLowerCase(), model: c.model })
    }
  }
  return out
}

/** clips_sha = sha256(JSON.stringify(정렬한 [문장 id, 벌, sha256] 목록)). 정렬은 문자열 차례(id 다음 벌). */
export function clipsSha(elements: unknown): string {
  const rows = auditClips(elements).map((c) => [c.id, c.set, c.sha256] as const)
  rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex')
}

/** 받아 적은 모델이 러너 계열인가(gemini-3.8-flash · flash-latest 별칭 · runner_model 과 같음). */
export function isRunnerModel(model: string, runnerModel?: string): boolean {
  const m = String(model ?? '').trim()
  if (!m) return true
  if (RUNNER_FAMILY.some((re) => re.test(m))) return true
  return !!runnerModel && m.toLowerCase() === String(runnerModel).trim().toLowerCase()
}

// ── 뜻 가르기(reviews/r21/audit/meaning.mjs 그대로 옮김) ──
const NUM = new Map(Object.entries({ zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, first: 1, second: 2, third: 3 }))
const NEG = new Set(['not', 'no', 'never', 'nothing', 'nobody', 'none', 'nowhere', 'neither', 'nor'])
const toks = (t: unknown): string[] => String(t ?? '').replace(/[’]/g, "'").toLowerCase().replace(/n't\b/g, ' not').replace(/\bcannot\b/g, 'can not').replace(/\bwon\b(?= not)/g, 'will').replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
const nums = (xs: string[]): string => xs.map((w) => (/^\d+$/.test(w) ? Number(w) : NUM.has(w) ? NUM.get(w)! : null)).filter((x): x is number => x !== null).sort((p, q) => p - q).join(',')
const capsOf = (text: string): string[] => String(text).split(/(?<=[.!?]["”’]?)\s+/).flatMap((s) => s.replace(/^["“‘(]+/, '').split(/\s+/).slice(1)).map((w) => w.replace(/[^A-Za-z'’-]/g, '')).filter((w) => /^[A-Z][a-z]/.test(w) && !/^(I|I'm|I'll|Mom|Dad|Mr|Mrs|Ms)$/.test(w))

/** 뜻이 바뀌는 어긋남 종류 — 이 중 하나라도 있으면 meaning. 'name' 만이면 이름 표기 차이(실패 아님). */
export const MEANING_KINDS = ['negation', 'number', 'wrong_sentence', 'download_fail', 'sha_mismatch'] as const

export interface MeaningClass { kinds: string[]; names_missing: string[]; meaning: boolean }

/**
 * 글 ↔ 받아 적은 말 어긋남 가르기: 부정어 수(n't 풀어 셈) · 수 여럿 모음 · 이름(문장 첫 낱말이 아닌 대문자 낱말 + premeet.names) ·
 * 다른 문장(글 낱말 중 받아 적기에 있는 비율 < 0.5). 부르기 전에 sameSpeech 로 같지 않음을 이미 본 것만 넣는다.
 */
export function classifyMismatch(text: string, heard: string | null | undefined, names: readonly string[] = []): MeaningClass {
  const t = toks(text), h = toks(heard)
  const kinds: string[] = []
  if (t.filter((w) => NEG.has(w)).length !== h.filter((w) => NEG.has(w)).length) kinds.push('negation')
  if (nums(t) !== nums(h)) kinds.push('number')
  const hs = new Set(h)
  const nm = [...new Set([...capsOf(text), ...names.filter((n) => text.includes(n))])].filter((n) => !n.toLowerCase().split(/[\s'-]+/).every((p) => hs.has(p)))
  if (nm.length) kinds.push('name')
  const tset = [...new Set(t)]
  const cover = tset.filter((w) => hs.has(w)).length / Math.max(1, tset.length)
  if (cover < 0.5) kinds.push('wrong_sentence')
  return { kinds, names_missing: nm, meaning: kinds.some((k) => (MEANING_KINDS as readonly string[]).includes(k)) }
}

const isChangeList = (v: unknown): v is NarrationAuditChange[] => Array.isArray(v)

/** 파일에서 읽은 값을 기록으로 — 모양이 아니면 null. */
export function readNarrationAudit(v: unknown): NarrationAuditRecord | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Record<string, unknown>
  if (r.schema !== NARRATION_AUDIT_SCHEMA) return null
  if (typeof r.model !== 'string' || typeof r.runner_model !== 'string' || typeof r.elements_sha256 !== 'string' || typeof r.clips_sha !== 'string') return null
  if (!Array.isArray(r.sets) || !Number.isInteger(r.clips) || !Number.isInteger(r.heard) || !isChangeList(r.meaning_changes) || !isChangeList(r.name_only)) return null
  return r as unknown as NarrationAuditRecord
}

export interface NarrationAuditGate { ok: boolean; reasons: string[] }

/** release 키를 뺀 꾸러미의 bundleSha256 — 발행 표시만 다른 꾸러미를 같은 내용으로 본다. */
function shaWithoutRelease(elements: unknown): string | null {
  if (!elements || typeof elements !== 'object' || !('release' in (elements as object))) return null
  const rest = { ...(elements as Record<string, unknown>) }
  delete rest.release
  return bundleSha256(rest as unknown as PlayBookBundleElements)
}

/**
 * 듣기 판정 관문. 실패 까닭:
 * - narration.audit_missing — 기록 없음 · narration.audit_invalid — 기록 모양이 아님
 * - narration.audit_stale — 기록의 elements_sha256 또는 clips_sha 가 지금 꾸러미와 다름
 * - narration.audit_same_model — 받아 적은 모델(요청 model 또는 응답 served_models 중 하나라도)이 러너 계열 · served_models 가 없음
 * - narration.audit_partial — 클립이 있는 (문장, 벌)을 다 듣지 않음(표본) · 꾸러미에 있는 벌을 기록이 빼먹음
 * - narration.audit_meaning — 뜻이 바뀐 어긋남이 하나 이상
 * 클립 없는 문장(no_clip)은 이 관문의 까닭이 아니다 — narrationMissing/clearMissing(계약 §12)이 따로 다룬다.
 */
export function narrationAuditGate(record: unknown, elements: unknown, elementsSha256: string): NarrationAuditGate {
  if (record == null) return { ok: false, reasons: ['narration.audit_missing'] }
  const r = readNarrationAudit(record)
  if (!r) return { ok: false, reasons: ['narration.audit_invalid'] }
  const reasons: string[] = []
  const clips = auditClips(elements)
  // 발행 표시(elements.release)만 다른 꾸러미는 같은 내용이다 — setDevRelease 가 release 를 넣으면 elements_sha256 이 바뀌어
  // 발행 직전에 만든 기록이 발행하자마자 낡은 것으로 보였다(24차). release 를 뺀 꾸러미의 해시가 기록과 같아도 받는다.
  const sameContent = r.elements_sha256 === elementsSha256 || r.elements_sha256 === shaWithoutRelease(elements)
  if (!sameContent || r.clips_sha !== clipsSha(elements)) reasons.push('narration.audit_stale')
  const served = Array.isArray(r.served_models) ? r.served_models : []
  const sameModel = isRunnerModel(r.model, r.runner_model) || !served.length || served.some((m) => typeof m !== 'string' || isRunnerModel(m, r.runner_model))
  if (sameModel || clips.some((c) => c.model && r.model.trim().toLowerCase() === c.model.trim().toLowerCase())) reasons.push('narration.audit_same_model')
  const needSets = [...new Set(clips.map((c) => c.set))]
  if (r.heard < r.clips || r.clips !== clips.length || needSets.some((s) => !r.sets.includes(s))) reasons.push('narration.audit_partial')
  if (r.meaning_changes.length) reasons.push('narration.audit_meaning')
  return { ok: reasons.length === 0, reasons }
}

/** 관리 화면용 풀이 — 기록은 파일로만 들어오므로 화면 발행은 기록 없음으로 막힌다. */
export const NARRATION_AUDIT_HINT = '듣기 판정 기록(다른 모델 · 전수 · 같은 clips sha · 뜻 어긋남 0)이 필요합니다 — scripts/play/open-books/narration-audit.mts 로 기록을 만든 뒤 read-aloud-release-r6.mts 로 발행하세요'
