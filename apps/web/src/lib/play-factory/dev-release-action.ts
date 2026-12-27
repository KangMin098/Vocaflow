// apps/web/src/lib/play-factory/dev-release-action.ts
/**
 * 개발 발행 관리 동작의 순수 부분(PLAY_ADMIN_MASTER_DESIGN §4) — 판정은 dev-release.ts devReleaseGate 그대로.
 * 여기서는 ① 소리 클립 필요/있음 ② 개발 발행·해제 계획(이전 해시 조건·상태·관문) ③ 같은 사이트 요청 판정
 * ④ AI·사람 확인 기록 모으기 ⑤ 현황판 한 줄을 만든다. DB·node:crypto 없음 — 해시·쓰기는 dev-release-server.ts.
 * 운영 발행(status)은 바꾸지 않는다 — elements.release 만 더하거나 뺀다.
 */
import type { GateResult, GuideVoice, PlayGuidePack } from './guide-pack'
import { bundleRelease, type PlayRelease } from './release-marker'
import type { DevGate } from './open-book-gate'

export const EN_VOICE_KEYS = ['open', 'point', 'link'] as const satisfies readonly (keyof GuideVoice)[]
export const KO_VOICE_KEYS = ['pipOpen', 'pipPoint', 'pipLink'] as const satisfies readonly (keyof GuideVoice)[]

/** 이끎 소리 클립 — 개발 발행은 영어 열기·짚기·잇기 클립이 색인(guide)에 있어야 한다. 한국어 핍은 경고만. */
export function devReleaseClips(guide: PlayGuidePack | undefined, voiceGuide: Readonly<Record<string, string>> = {}): { required: string[]; available: string[]; koreanMissing: number } {
  const v = guide?.voice ?? {}
  const required = EN_VOICE_KEYS.map((k) => v[k]).filter((id): id is string => !!id)
  const available = required.filter((id) => !!voiceGuide[id])
  const koreanMissing = KO_VOICE_KEYS.filter((k) => !v[k] || !voiceGuide[v[k]!]).length
  return { required, available, koreanMissing }
}

export type DevReleaseAction = 'release' | 'unrelease'

export interface DevReleaseRow {
  status: string
  edition_id: string | null
  elements: Record<string, unknown>
  elements_sha256: string
}

export type DevReleasePlan =
  | { ok: true; elements: Record<string, unknown>; release: PlayRelease }
  | { ok: false; code: 'conflict' | 'edition' | 'status' | 'gate' | 'noop'; error: string }

/**
 * 개발 발행(release:'dev' 더하기)·해제(키 빼기) 계획. 저장된 해시가 화면이 본 해시와 다르면 거부(조건부 갱신의 앞 검사).
 * 초안·검수 대기만 — 승인(운영) 꾸러미는 건드리지 않는다. 발행은 devReleaseGate 통과가 조건, 해제는 조건 없음.
 */
export function planDevRelease(row: DevReleaseRow, expectedSha: string, action: DevReleaseAction, gate: (GateResult & { gates?: DevGate[] }) | null): DevReleasePlan {
  if (row.elements_sha256 !== expectedSha) return { ok: false, code: 'conflict', error: '꾸러미가 그 사이 바뀌었습니다 — 다시 불러오세요' }
  if (row.edition_id) return { ok: false, code: 'edition', error: '판에 붙은 꾸러미는 개발 발행하지 않습니다' }
  if (row.status !== 'draft' && row.status !== 'in_review') return { ok: false, code: 'status', error: '초안·검수 대기 꾸러미만 개발 발행·해제합니다(운영 발행은 바꾸지 않음)' }
  const now = bundleRelease(row.elements)
  if (action === 'release') {
    if (now === 'dev') return { ok: false, code: 'noop', error: '이미 개발 발행된 꾸러미입니다' }
    if (!gate?.ok) return { ok: false, code: 'gate', error: `개발 발행 관문을 통과하지 못했습니다: ${(gate?.reasons ?? ['gate']).join(', ')}` }
    // 계약 판 11 — 통과한 관문을 dev_gates 로 남긴다(앱은 'guide' 가 있을 때만 이끎을 읽는다). gates 가 없으면 옛 모양(칸 없음 = 이끎 관문).
    return { ok: true, elements: { ...row.elements, release: 'dev', ...(gate.gates ? { dev_gates: gate.gates } : {}) }, release: 'dev' }
  }
  if (now !== 'dev') return { ok: false, code: 'noop', error: '개발 발행된 꾸러미가 아닙니다' }
  const { release: _old, dev_gates: _gates, ...rest } = row.elements
  void _old
  void _gates
  return { ok: true, elements: rest, release: 'prod' }
}

/** 같은 사이트 요청인가 — Origin 이 요청 주소와 같은 출처(없거나 'null' 이면 거부). Sec-Fetch-Site 가 있으면 same-origin 만. */
export function isSameSiteRequest(origin: string | null, secFetchSite: string | null, requestUrl: string): boolean {
  if (secFetchSite && secFetchSite !== 'same-origin') return false
  if (!origin || origin === 'null') return false
  try {
    return new URL(origin).origin === new URL(requestUrl).origin
  } catch {
    return false
  }
}

export interface ConfirmRecord {
  source: 'page_notes' | 'page_notes_confirmation' | 'guide_review' | 'bundle_core_review'
  kind: 'ai_review' | 'human'
  actor: string
  ai_model?: string
  verdict: string
  role?: string
  at?: string
  note?: string
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)

/**
 * 확인·검수 기록 모으기(검수 화면) — 쪽 주석 첫 확정 + page_notes.confirmations[] + guide.reviews + elements.bundle_core.reviews.
 * kind 가 'ai_review' 가 아니면 사람으로 본다(기록에 적힌 그대로 — 사람 기록으로 올리지 않는다).
 */
export function confirmRecords(guide: PlayGuidePack | undefined, elements: unknown): ConfirmRecord[] {
  const out: ConfirmRecord[] = []
  const n = guide?.page_notes
  if (n?.confirmed_by) out.push({ source: 'page_notes', kind: n.confirmed_kind === 'ai_review' ? 'ai_review' : 'human', actor: n.confirmed_by, verdict: 'confirmed', at: n.confirmed_at })
  for (const c of n?.confirmations ?? []) out.push({ source: 'page_notes_confirmation', kind: c.kind === 'ai_review' ? 'ai_review' : 'human', actor: c.actor, ai_model: c.ai_model, verdict: c.verdict, at: c.at, note: c.note })
  for (const r of guide?.reviews ?? []) out.push({ source: 'guide_review', kind: r.reviewer_kind === 'ai_review' ? 'ai_review' : 'human', actor: r.actor, ai_model: r.ai_model, verdict: r.decision, role: r.role, at: r.at, note: r.note })
  const core = elements && typeof elements === 'object' ? (elements as { bundle_core?: { reviews?: unknown } }).bundle_core : undefined
  const coreReviews = Array.isArray(core?.reviews) ? core!.reviews as Record<string, unknown>[] : []
  for (const r of coreReviews) {
    if (!r || typeof r !== 'object') continue
    const kind = r.reviewer_kind === 'ai_review' || r.kind === 'ai_review' ? 'ai_review' : 'human'
    out.push({ source: 'bundle_core_review', kind, actor: str(r.actor) ?? '미상', ai_model: str(r.ai_model), verdict: str(r.decision) ?? str(r.verdict) ?? '미상', role: str(r.role), at: str(r.at), note: str(r.note) })
  }
  return out
}

export interface DevBoardRow {
  id: string
  bookId: string
  title: string
  revision: number
  status: string
  release: PlayRelease
  gateOk: boolean
  reasons: string[]
  warnings: string[]
  englishClips: { have: number; need: number }
  koreanVoiceMissing: number
  confirmations: { ai: number; human: number; rejected: number }
}

/** 현황판 한 줄 — 읽기만. */
export function devBoardRow(row: { id: string; book_id: string; title: string; revision: number; status: string; elements: Record<string, unknown> }, gate: GateResult, voiceGuide: Readonly<Record<string, string>> = {}): DevBoardRow {
  const guide = row.elements.guide as PlayGuidePack | undefined
  const clips = devReleaseClips(guide, voiceGuide)
  const conf = guide?.page_notes?.confirmations ?? []
  return {
    id: row.id, bookId: row.book_id, title: row.title, revision: row.revision, status: row.status,
    release: bundleRelease(row.elements),
    gateOk: gate.ok, reasons: gate.reasons, warnings: gate.warnings ?? [],
    englishClips: { have: clips.available.length, need: EN_VOICE_KEYS.length },
    koreanVoiceMissing: clips.koreanMissing,
    confirmations: { ai: conf.filter((c) => c.kind === 'ai_review' && c.verdict === 'confirmed').length, human: conf.filter((c) => c.kind !== 'ai_review' && c.verdict === 'confirmed').length, rejected: conf.filter((c) => c.verdict === 'rejected').length },
  }
}
