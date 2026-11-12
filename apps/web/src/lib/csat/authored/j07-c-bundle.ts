// apps/web/src/lib/csat/authored/j07-c-bundle.ts
// J07 C 묶음(docs/final/review/ACCEPTANCE-APPROVAL-BUNDLE-20261110.md §C · J07-r5-minimal-acceptance §3) — 단계별 RPC 인자 생성(순수 · DB · 시계 없음).
// 러너 scripts/csat/j07/c-bundle.mjs 가 쓴다. 등록 인자는 registrationArgs, 자격 축은 aiQualificationAxes 를 그대로 재사용한다.
//
// 해시 규약 주의 — DB 는 revision · gold hash 를 jsonb::text 로 계산한다(authored_item_revision = sha256(body::text || '|' || gold::text),
// authored_item_gold_hash = sha256(gold::text)). 두 함수는 authenticated 에 EXECUTE 가 없어(service_role 전용) 관리자 세션이 부를 수 없으므로
// 여기서 Postgres jsonb 출력 형식을 재현한다(pgJsonbText). DB 가 결정 · 승인 때 다시 대조하므로 불일치는 거부로 끝난다(잘못된 행이 생기지 않는다).
// 검수 시트 · 영수증의 「canonical SHA-256」(jsCanonicalSha, 키 정렬 JSON.stringify)은 별개 규약이며 증거 id(js_gold:)에만 쓴다.
import { createHash } from 'node:crypto'
import {
  authoredRef, gradeAuthored, isAssessmentRole, registrationArgs,
  type AuthoredItem, type AuthoredSet,
} from '@/lib/knowledge/authored/authored-items'
import { aiQualificationAxes, jsCanonicalSha } from './ai-review'

/** 사용자 결정(2026-11-12 · J07-r5-human-review-sheet-20261110.md)이 결속한 원자료 */
export const J07_SET_REVISION = 'r5-central-meaning.v4.2'
export const J07_FILE_SHA256 = 'b16b145139ae0f2c0b770b24f1918d198d2f0a79100dab6681de92fb9533aba3'
/** 이번 팩 8문항(교수 2 · 평가 6). guided-2 · delayed-1 · delayed-2 는 제외 */
export const J07_SCOPE = [
  'r5-cm-teach-1', 'r5-cm-guided-1',
  'r5-cm-ind-1', 'r5-cm-ind-2', 'r5-cm-transfer-1', 'r5-cm-transfer-2', 'r5-cm-ind-3', 'r5-cm-ind-4',
] as const
export const J07_EVIDENCE_REF = 'docs/final/review/J07-r5-human-review-sheet-20261110.md'

/**
 * 사람 결정(human) 단계를 거부할 개발 검수·AI 계정 이메일 — CLI(c-bundle.mjs)와 관리자 API 가 같이 쓴다.
 * 실제 개발 계정 명명은 `vfc-story-*@example.*`(2026-11-12 실측 — 옛 패턴 story-dev|lcp-story 는 이 계정을 놓쳤다).
 * 예약 도메인(RFC 2606/6761: example.* · *.example · *.test · *.invalid · *.localhost)은 사람 본인 계정일 수 없다.
 */
export const DEV_ACCOUNT_EMAIL = /story-dev|lcp-story|vfc-story|@example\.|\.(?:example|test|invalid|localhost)$/i

export type Stage = 'register' | 'human' | 'qualify' | 'release'
export const STAGES: readonly Stage[] = ['register', 'human', 'qualify', 'release']
/** 단계별 행 상한(승인 묶음 §C) */
export const STAGE_CAPS: Readonly<Record<Stage, { table: string; cap: number }>> = {
  register: { table: 'authored_item', cap: 8 },
  human: { table: 'content_human_decision', cap: 14 },      // rights 8 + gold 6
  qualify: { table: 'content_qualification', cap: 8 },
  release: { table: 'content_release_approval', cap: 14 },   // public 8 + assessment 6
}

const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

/** Postgres jsonb 의 text 출력(jsonb_out) 재현 — 키는 (UTF-8 바이트 길이, 바이트) 순, 구분자 ', ' · ': ' */
export function pgJsonbText(v: unknown): string {
  if (v === null) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('pgJsonbText: non-finite number')
    const s = String(v)
    if (/e/i.test(s)) throw new Error(`pgJsonbText: exponent form not supported (${s})`)
    return s
  }
  if (typeof v === 'string') return pgString(v)
  if (Array.isArray(v)) return `[${v.map(pgJsonbText).join(', ')}]`
  if (typeof v === 'object') {
    const keys = Object.keys(v as object).filter((k) => (v as Record<string, unknown>)[k] !== undefined)
    keys.sort((a, b) => {
      const ba = Buffer.from(a, 'utf8'), bb = Buffer.from(b, 'utf8')
      return ba.length !== bb.length ? ba.length - bb.length : Buffer.compare(ba, bb)
    })
    return `{${keys.map((k) => `${pgString(k)}: ${pgJsonbText((v as Record<string, unknown>)[k])}`).join(', ')}}`
  }
  throw new Error(`pgJsonbText: unsupported ${typeof v}`)
}
function pgString(s: string): string {
  let out = '"'
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (ch === '"') out += '\\"'
    else if (ch === '\\') out += '\\\\'
    else if (ch === '\b') out += '\\b'
    else if (ch === '\f') out += '\\f'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (c < 0x20) out += `\\u${c.toString(16).padStart(4, '0')}`
    else out += ch
  }
  return out + '"'
}
/** = public.authored_item_revision(ref) */
export const pgRevision = (it: AuthoredItem) => sha256(`${pgJsonbText(it.body)}|${pgJsonbText(it.gold)}`)
/** = public.authored_item_gold_hash(ref) */
export const pgGoldHash = (it: AuthoredItem) => sha256(pgJsonbText(it.gold))

export interface ScopeItem { set: AuthoredSet; item: AuthoredItem; ref: string; assess: boolean; revision: string; goldHash: string }
export function scopeItems(set: AuthoredSet): ScopeItem[] {
  if (set.set !== J07_SET_REVISION) throw new Error(`세트 revision ${set.set} ≠ 결정 대상 ${J07_SET_REVISION}`)
  return J07_SCOPE.map((id) => {
    const item = set.items.find((x) => x.id === id)
    if (!item) throw new Error(`팩에 ${id} 가 없다`)
    return { set, item, ref: authoredRef(id), assess: isAssessmentRole(item.role), revision: pgRevision(item), goldHash: pgGoldHash(item) }
  })
}

export interface Call { ref: string; rpc: string; key: string; args: Record<string, unknown> }
/** 런타임 조회값(커밋 때만). 없으면 자리표시 문자열이 들어간다(dry-run) */
export interface Lookups {
  decisions?: Record<string, { rights?: string; gold?: string }>   // ref → 결정 id
  qualifications?: Record<string, string>                          // ref → 자격 id
}
const ph = (what: string) => `<lookup at commit: ${what}>`

export function stageCalls(stage: Stage, items: ScopeItem[], lk: Lookups = {}, note?: string): Call[] {
  const out: Call[] = []
  for (const s of items) {
    const { set, item, ref, assess, revision, goldHash } = s
    if (stage === 'register') {
      out.push({ ref, rpc: 'authored_item_register', key: `register:${ref}`, args: registrationArgs(set, item) })
    } else if (stage === 'human') {
      out.push({ ref, rpc: 'content_human_decision_record', key: `rights:${ref}`, args: {
        p_kind: 'rights', p_artifact_kind: 'authored_item', p_ref: ref, p_revision: revision, p_subject_hash: revision,
        p_basis: 'self_authored_original', p_scope: assess ? ['store', 'display', 'transmit', 'assess'] : ['store', 'display', 'transmit'],
        p_evidence_ref: `${J07_EVIDENCE_REF}#rights`, p_attest: 'human-reviewed', p_note: note ?? null,
      } })
      if (assess) out.push({ ref, rpc: 'content_human_decision_record', key: `gold:${ref}`, args: {
        p_kind: 'gold', p_artifact_kind: 'authored_item', p_ref: ref, p_revision: revision, p_subject_hash: goldHash,
        p_basis: 'human_gold_review', p_scope: ['assess'],
        p_evidence_ref: `${J07_EVIDENCE_REF}#gold`, p_attest: 'human-reviewed', p_note: note ?? null,
      } })
    } else if (stage === 'qualify') {
      const g = item.gold as { answer?: number; claim?: number; support?: number[]; relationProbe?: { relation: string } }
      const runnable = gradeAuthored(set, item, { claim: g.claim, support: g.support, relation: g.relationProbe?.relation, choice: g.answer })?.grade.isCorrect === true
      const d = lk.decisions?.[ref] ?? {}
      const evidence = [`human_rights:${d.rights ?? ph('rights decision id')}`]
      if (assess) evidence.push(`human_gold:${d.gold ?? ph('gold decision id')}`)
      evidence.push(`js_gold:${jsCanonicalSha(item.gold)}`)
      out.push({ ref, rpc: 'content_qualification_record', key: `qualify:${ref}`, args: {
        p_rules_version: 'FQ1.1', p_kind: 'authored_item', p_ref: ref, p_revision: revision, p_task: set.taskId, p_role: item.role,
        p_axes: aiQualificationAxes(item, runnable),
        p_source_revision: set.set, p_source_hash: jsCanonicalSha(item.body), p_analysis_revision: null,
        p_gold_revision: set.set, p_gold_hash: goldHash,
        p_annotation_ref: registrationArgs(set, item).p_annotation_ref, p_annotation_hash: goldHash,
        p_defects: [], p_evidence_ids: evidence, p_method: 'human_review', p_supersedes: null,
      } })
    } else {
      const q = lk.qualifications?.[ref] ?? ph('qualification id')
      out.push({ ref, rpc: 'content_release_approve', key: `public:${ref}`, args: { p_qualification: q, p_scope: 'public', p_note: note ?? null } })
      if (assess) out.push({ ref, rpc: 'content_release_approve', key: `assessment:${ref}`, args: { p_qualification: q, p_scope: 'assessment', p_note: note ?? null } })
    }
  }
  const cap = STAGE_CAPS[stage].cap
  if (out.length > cap) throw new Error(`${stage}: 계획 ${out.length}행 > 상한 ${cap}`)
  return out
}
