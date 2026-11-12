// apps/web/src/lib/csat/authored/j07-c-bundle.ts
// J07 C 묶음(docs/final/review/ACCEPTANCE-APPROVAL-BUNDLE-20261110.md §C · J07-r5-minimal-acceptance §3) — 단계별 RPC 인자 생성(순수 · DB · 시계 없음).
// 러너 scripts/csat/j07/c-bundle.mjs 가 쓴다. 등록 인자는 registrationArgs 를 재사용한다. 자격 축은 사람 결정 경로 전용 j07QualificationAxes —
// AI 경로의 aiQualificationAxes 는 D 를 guided_practice 에만 주고(model_explanation 은 not_applicable) 근거 대신 역할로 pass 를 정해
// 2026-11-12 qualify 가 release 에서 거부되는 행(teach-1 D=not_applicable)을 썼다. 여기서는 근거 id 가 있는 축만 pass 다.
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
import { jsCanonicalSha } from './ai-review'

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
 * 실행 대상(--set). 'v4.2' = 원 팩 8문항(기본 · 결정 이력 그대로). 'teach1-v4.3' = 교체 보충 1문항(r5-cm-teach-1-v43 — v4.2 teach-1 대체,
 * docs/final/review/j07-teach1-v43-20261112). 대상마다 팩 파일 · 파일 SHA · 세트 revision · 범위 · 근거 경로 · 단계 상한이 따로 결속된다.
 */
export type J07TargetId = 'v4.2' | 'teach1-v4.3'
export interface J07Target {
  id: J07TargetId; packPath: string; fileSha256: string; setRevision: string; scope: readonly string[]; evidenceRef: string
  caps: Readonly<Record<Stage, number>>
}
export const J07_TARGETS: Readonly<Record<J07TargetId, J07Target>> = {
  'v4.2': {
    id: 'v4.2', packPath: 'apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json', fileSha256: J07_FILE_SHA256,
    setRevision: J07_SET_REVISION, scope: J07_SCOPE, evidenceRef: J07_EVIDENCE_REF,
    caps: { register: 8, human: 14, qualify: 8, release: 14 },
  },
  'teach1-v4.3': {
    id: 'teach1-v4.3', packPath: 'apps/web/src/lib/knowledge/authored/r5-central-meaning.teach1-v4.3.json',
    fileSha256: '9c3824470ec676792e0ffc48ebf3314cbaca002a45b3e07f7b0943c934f82b66',
    setRevision: 'r5-central-meaning-teach1.v4.3', scope: ['r5-cm-teach-1-v43'],
    evidenceRef: 'docs/final/review/j07-teach1-v43-20261112/README.md',
    caps: { register: 1, human: 1, qualify: 1, release: 1 },   // 교수 1문항 = rights 1 · public 1(gold · assessment 없음)
  },
}
export const j07Target = (id: string | undefined): J07Target => {
  const t = J07_TARGETS[(id ?? 'v4.2') as J07TargetId]
  if (!t) throw new Error(`--set ${id}: ${Object.keys(J07_TARGETS).join('|')} 중 하나`)
  return t
}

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
export function scopeItems(set: AuthoredSet, target: J07Target = J07_TARGETS['v4.2']): ScopeItem[] {
  if (set.set !== target.setRevision) throw new Error(`세트 revision ${set.set} ≠ 결정 대상 ${target.setRevision}`)
  return target.scope.map((id) => {
    const item = set.items.find((x) => x.id === id)
    if (!item) throw new Error(`팩에 ${id} 가 없다`)
    return { set, item, ref: authoredRef(id), assess: isAssessmentRole(item.role), revision: pgRevision(item), goldHash: pgGoldHash(item) }
  })
}

export type AxisState = 'pass' | 'fail' | 'unknown' | 'not_applicable'
export type Axes = Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H', { state: AxisState }>
const TEACH_ROLES = new Set(['source_analysis', 'model_explanation', 'guided_practice'])
const ASSESS_ROLES = new Set(['independent_check', 'transfer', 'delayed_check'])

/** = public.fq_role_ok(axes, role) — A·B·C·F·H pass · 교수(source_analysis·model_explanation·guided_practice) +D · 평가(independent_check·transfer·delayed_check) +E */
export function fqRoleOk(axes: Partial<Record<string, { state?: string } | undefined>> | null | undefined, role: string): boolean {
  const pass = (k: string) => axes?.[k]?.state === 'pass'
  return ['A', 'B', 'C', 'F', 'H'].every(pass) && (!TEACH_ROLES.has(role) || pass('D')) && (!ASSESS_ROLES.has(role) || pass('E'))
}

/** 축을 pass 로 올리는 실제 근거 id(없으면 그 축은 unknown — 역할만으로 pass 를 주지 않는다) */
export interface AxisEvidence {
  rights?: string        // content_human_decision(rights) id — F
  gold?: string          // content_human_decision(gold) id — E(평가 역할)
  teachingFit?: string   // 교수 적합성 검수 근거 id — D(교수 역할). DB 에는 교수 결정 종류가 없어(rights · gold 만) 검수 기록 참조로만 들어온다
}
/**
 * 사람 결정 경로(J07) 자격 축.
 * A pass = 등록 판본 revision · 원천 해시 결속 · B · C pass = v4.2 두 모델 독립 검수 수락(내용 · 정답) · F = 사람 권리 결정 ·
 * D = 교수 적합성 근거(교수 역할만) · E = 사람 Gold 결정(평가 역할만) · G = 공급 시점 · H = 실제 채점기가 Gold 정답을 정답으로 채점.
 */
export function j07QualificationAxes(item: AuthoredItem, runnable: boolean, ev: AxisEvidence): Axes {
  const by = (ok: boolean): { state: AxisState } => ({ state: ok ? 'pass' : 'unknown' })
  return {
    A: { state: 'pass' }, B: { state: 'pass' }, C: { state: 'pass' },
    D: TEACH_ROLES.has(item.role) ? by(Boolean(ev.teachingFit)) : { state: 'not_applicable' },
    E: ASSESS_ROLES.has(item.role) ? by(Boolean(ev.gold)) : { state: 'not_applicable' },
    F: by(Boolean(ev.rights)),
    G: { state: 'not_applicable' },
    H: by(runnable),
  }
}

export interface Call { ref: string; rpc: string; key: string; args: Record<string, unknown> }
/** 런타임 조회값(커밋 때만). 없으면 자리표시 문자열이 들어간다(dry-run) */
export interface Lookups {
  decisions?: Record<string, { rights?: string; gold?: string }>   // ref → 결정 id
  qualifications?: Record<string, string>                          // ref → 자격 id
  teachingFit?: Record<string, string>                             // ref → 교수 적합성 근거 id(교수 역할 D)
  supersedes?: Record<string, string>                              // ref → 대체할 현재 자격 id(축이 틀린 행)
}
const ph = (what: string) => `<lookup at commit: ${what}>`

export function stageCalls(stage: Stage, items: ScopeItem[], lk: Lookups = {}, note?: string, target: J07Target = J07_TARGETS['v4.2']): Call[] {
  const out: Call[] = []
  for (const s of items) {
    const { set, item, ref, assess, revision, goldHash } = s
    if (stage === 'register') {
      out.push({ ref, rpc: 'authored_item_register', key: `register:${ref}`, args: registrationArgs(set, item) })
    } else if (stage === 'human') {
      out.push({ ref, rpc: 'content_human_decision_record', key: `rights:${ref}`, args: {
        p_kind: 'rights', p_artifact_kind: 'authored_item', p_ref: ref, p_revision: revision, p_subject_hash: revision,
        p_basis: 'self_authored_original', p_scope: assess ? ['store', 'display', 'transmit', 'assess'] : ['store', 'display', 'transmit'],
        p_evidence_ref: `${target.evidenceRef}#rights`, p_attest: 'human-reviewed', p_note: note ?? null,
      } })
      if (assess) out.push({ ref, rpc: 'content_human_decision_record', key: `gold:${ref}`, args: {
        p_kind: 'gold', p_artifact_kind: 'authored_item', p_ref: ref, p_revision: revision, p_subject_hash: goldHash,
        p_basis: 'human_gold_review', p_scope: ['assess'],
        p_evidence_ref: `${target.evidenceRef}#gold`, p_attest: 'human-reviewed', p_note: note ?? null,
      } })
    } else if (stage === 'qualify') {
      const g = item.gold as { answer?: number; claim?: number; support?: number[]; relationProbe?: { relation: string } }
      const runnable = gradeAuthored(set, item, { claim: g.claim, support: g.support, relation: g.relationProbe?.relation, choice: g.answer })?.grade.isCorrect === true
      const d = lk.decisions?.[ref] ?? {}
      const teachingFit = lk.teachingFit?.[ref]
      const evidence = [`human_rights:${d.rights ?? ph('rights decision id')}`]
      if (assess) evidence.push(`human_gold:${d.gold ?? ph('gold decision id')}`)
      if (!assess && teachingFit) evidence.push(`teaching_fit:${teachingFit}`)
      evidence.push(`js_gold:${jsCanonicalSha(item.gold)}`)
      out.push({ ref, rpc: 'content_qualification_record', key: `qualify:${ref}`, args: {
        p_rules_version: 'FQ1.1', p_kind: 'authored_item', p_ref: ref, p_revision: revision, p_task: set.taskId, p_role: item.role,
        p_axes: j07QualificationAxes(item, runnable, { rights: d.rights, gold: d.gold, teachingFit }),
        p_source_revision: set.set, p_source_hash: jsCanonicalSha(item.body), p_analysis_revision: null,
        p_gold_revision: set.set, p_gold_hash: goldHash,
        p_annotation_ref: registrationArgs(set, item).p_annotation_ref, p_annotation_hash: goldHash,
        p_defects: [], p_evidence_ids: evidence, // AI 교수 적합성 근거가 들어가면 사람 검수로 적지 않는다(2026-11-12 — human 위장 금지)
        p_method: teachingFit?.startsWith('ai_review:') ? 'human_decisions+ai_teaching_fit_review(codex+claude)' : 'human_review', p_supersedes: lk.supersedes?.[ref] ?? null,
      } })
    } else {
      const q = lk.qualifications?.[ref] ?? ph('qualification id')
      out.push({ ref, rpc: 'content_release_approve', key: `public:${ref}`, args: { p_qualification: q, p_scope: 'public', p_note: note ?? null } })
      if (assess) out.push({ ref, rpc: 'content_release_approve', key: `assessment:${ref}`, args: { p_qualification: q, p_scope: 'assessment', p_note: note ?? null } })
    }
  }
  const cap = Math.min(STAGE_CAPS[stage].cap, target.caps[stage])
  if (out.length > cap) throw new Error(`${stage}: 계획 ${out.length}행 > 상한 ${cap}`)
  return out
}

/** release 에서 거부될 자격 호출(축이 역할 필수를 못 채움) — qualify --commit 전 0 이어야 한다 */
export function releaseBlockers(calls: readonly Call[]): { ref: string; role: string; missing: string[] }[] {
  const out: { ref: string; role: string; missing: string[] }[] = []
  for (const c of calls) {
    if (c.rpc !== 'content_qualification_record') continue
    const role = String(c.args.p_role), axes = c.args.p_axes as Axes
    if (fqRoleOk(axes, role)) continue
    const need = ['A', 'B', 'C', 'F', 'H', ...(TEACH_ROLES.has(role) ? ['D'] : []), ...(ASSESS_ROLES.has(role) ? ['E'] : [])]
    out.push({ ref: c.ref, role, missing: need.filter((k) => axes[k as keyof Axes]?.state !== 'pass') })
  }
  return out
}
/** 같은 축이면 새 행이 필요 없다(재실행 안전) — 키 순서 무관 비교 */
export const sameAxes = (a: Partial<Record<string, { state?: string } | undefined>> | null | undefined, b: Axes) =>
  (Object.keys(b) as (keyof Axes)[]).every((k) => a?.[k]?.state === b[k].state)
