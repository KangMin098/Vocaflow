// apps/web/src/lib/play-video-sources/model.ts
//
// **Play 영상 원천 큐레이션 — 관문 모델(순수 함수).**
//
// 외부 공개 라이선스 원천(VOA·StoryWeaver·Book Dash·NASA·Smithsonian·Blender·Pexels)의
// 개별 자료를 Play 영상 공정에 들이기 전에 거치는 세 관문을 판정한다.
//   ① 권리 관문 — 원천별 함정 확인 목록 전부 + 공식 도메인의 근거 URL + 표기 문구 + 허용된 활용 방식
//   ② 아이 관문 — 연령대 kids · 아이 적합 판정 · V-Level · Play 핵심 낱말 연결
//   ③ 독립 승인 — 등록자와 다른 검수자만 승인한다(자기 검수 금지)
// 판정 근거가 바뀌면(권리 지문 변경) 승인은 무효가 되고 후보로 되돌아간다.
// DB·네트워크·node 모듈 접근은 없다 — 서버 저장소(`server.ts`)와 화면이 같은 판정을 쓴다.
// 권리 지문(SHA-256)은 `fingerprint.ts`(서버 전용)가 계산하고, `decide` 는 서버가 방금 다시 계산한 값을 받는다.

import { PLAY_VIDEO_SOURCES, type PlayVideoSourceId, type PlayVideoUseMode, type PlayVideoMediaKind, sourcePolicy } from './registry'

export type CandidateStatus = 'candidate' | 'rights_ok' | 'approved' | 'held' | 'rejected'
export type KidFit = 'unjudged' | 'fit' | 'unfit'

export const CANDIDATE_STATUSES: readonly CandidateStatus[] = ['candidate', 'rights_ok', 'approved', 'held', 'rejected']
export const STATUS_LABEL: Record<CandidateStatus, string> = {
  candidate: '후보',
  rights_ok: '권리 통과',
  approved: '승인',
  held: '보류',
  rejected: '제외',
}

/** 화면·API 가 주고받는 후보 한 건(저장 행을 정규화한 모양). */
export interface VideoSourceCandidate {
  id: string
  sourceId: PlayVideoSourceId
  externalId: string
  title: string
  series: string | null
  url: string
  mediaKind: PlayVideoMediaKind
  useMode: PlayVideoUseMode
  durationSec: number | null
  license: string
  licenseEvidenceUrl: string
  attribution: string
  rightsChecks: Record<string, boolean>
  ageBand: string | null
  kidFit: KidFit
  vLevel: number | null
  words: string[]
  status: CandidateStatus
  note: string | null
  rightsSha256: string
  createdBy: string
  reviewedBy: string | null
  approvedSha256: string | null
  decisionReason: string | null
  createdAt: string
  updatedAt: string
}

/** 등록·수정 입력(사용자가 적는 칸만). */
export interface CandidateInput {
  sourceId: string
  externalId: string
  title: string
  series?: string | null
  url: string
  mediaKind: string
  useMode: string
  durationSec?: number | null
  license: string
  licenseEvidenceUrl: string
  attribution: string
  rightsChecks?: Record<string, boolean>
  ageBand?: string | null
  kidFit?: string
  vLevel?: number | null
  words?: string[]
  note?: string | null
}

export type NormalizedInput = Omit<VideoSourceCandidate, 'id' | 'status' | 'rightsSha256' | 'createdBy' | 'reviewedBy' | 'approvedSha256' | 'decisionReason' | 'createdAt' | 'updatedAt'>

const EXTERNAL_ID = /^[a-z0-9][a-z0-9._:-]{0,119}$/
const WORD = /^[a-z][a-z' -]{0,39}$/
const KID_FITS: readonly KidFit[] = ['unjudged', 'fit', 'unfit']

function text(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new Error(`${label}을(를) 입력하세요.`)
  const v = value.trim()
  if (v.length < min || v.length > max) throw new Error(`${label}은(는) ${min}~${max}자여야 합니다.`)
  return v
}

function optionalText(value: unknown, label: string, max: number): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw new Error(`${label} 형식을 확인하세요.`)
  const v = value.trim()
  if (v.length > max) throw new Error(`${label}은(는) ${max}자 이하여야 합니다.`)
  return v.length ? v : null
}

/** https 이고 그 원천의 공식 도메인(또는 하위 도메인)인가. */
export function onOfficialDomain(sourceId: PlayVideoSourceId, raw: string): boolean {
  let url: URL
  try { url = new URL(raw) } catch { return false }
  if (url.protocol !== 'https:' || url.username || url.password) return false
  const host = url.hostname.toLowerCase()
  return sourcePolicy(sourceId).domains.some(d => host === d || host.endsWith(`.${d}`))
}

/**
 * 원본 파일을 받아도 되는 주소인가 — 공식 도메인이거나, 그 원천이 등록한 배포 호스트와 호스트명이 정확히 같다.
 * 후보의 자료·근거 주소 판정에는 쓰지 않는다(그것은 `onOfficialDomain`).
 */
export function onMediaHost(sourceId: PlayVideoSourceId, raw: string): boolean {
  if (onOfficialDomain(sourceId, raw)) return true
  let url: URL
  try { url = new URL(raw) } catch { return false }
  if (url.protocol !== 'https:' || url.username || url.password) return false
  const host = url.hostname.toLowerCase()
  return (sourcePolicy(sourceId).mediaHosts ?? []).includes(host)
}

function httpsUrl(value: unknown, label: string): string {
  const v = text(value, label, 12, 600)
  let url: URL
  try { url = new URL(v) } catch { throw new Error(`${label}이(가) 올바른 주소가 아닙니다.`) }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`${label}은(는) https 주소여야 합니다.`)
  return url.toString()
}

/** 입력을 저장 가능한 모양으로 바꾼다. 형식 오류는 던지고, 관문 미충족은 `evaluateGates` 가 말한다. */
export function normalizeCandidateInput(input: CandidateInput): NormalizedInput {
  if (!input || typeof input !== 'object') throw new Error('후보 입력이 필요합니다.')
  const sourceId = input.sourceId as PlayVideoSourceId
  if (!Object.hasOwn(PLAY_VIDEO_SOURCES, sourceId)) throw new Error('지원하지 않는 원천입니다.')
  const policy = sourcePolicy(sourceId)
  const externalId = text(input.externalId, '원천 ID', 1, 120).toLowerCase()
  if (!EXTERNAL_ID.test(externalId)) throw new Error('원천 ID는 영문 소문자·숫자·. _ : - 만 씁니다.')
  const mediaKind = input.mediaKind as PlayVideoMediaKind
  if (!policy.mediaKinds.includes(mediaKind)) throw new Error(`${policy.name}에서 받을 수 없는 자료 종류입니다.`)
  const useMode = input.useMode as PlayVideoUseMode
  if (!policy.useModes.includes(useMode)) throw new Error(`${policy.name} 자료는 이 방식으로 쓸 수 없습니다.`)
  const durationSec = input.durationSec === undefined || input.durationSec === null ? null : Number(input.durationSec)
  if (durationSec !== null && (!Number.isInteger(durationSec) || durationSec < 1 || durationSec > 6 * 3600)) throw new Error('길이(초)는 1~21600 사이 정수입니다.')
  const vLevel = input.vLevel === undefined || input.vLevel === null ? null : Number(input.vLevel)
  if (vLevel !== null && (!Number.isInteger(vLevel) || vLevel < 0 || vLevel > 11)) throw new Error('V-Level은 0~11 정수입니다.')
  const kidFit = (input.kidFit ?? 'unjudged') as KidFit
  if (!KID_FITS.includes(kidFit)) throw new Error('아이 적합 판정 값을 확인하세요.')
  const ageBand = optionalText(input.ageBand, '연령대', 20)
  if (ageBand !== null && !['kids', 'teen', 'adult'].includes(ageBand)) throw new Error('연령대는 kids·teen·adult 중 하나입니다.')
  if (input.words !== undefined && input.words !== null && !Array.isArray(input.words)) throw new Error('Play 낱말은 목록으로 보냅니다.')
  const words = Array.from(new Set((input.words ?? []).map(w => (typeof w === 'string' ? w.trim().toLowerCase() : ''))))
  if (words.length > 20 || words.some(w => !WORD.test(w))) throw new Error('Play 낱말은 영어 소문자로 20개까지입니다.')
  const knownChecks = new Set(policy.rightsChecks.map(c => c.id))
  const rightsChecks: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(input.rightsChecks ?? {})) {
    if (!knownChecks.has(key)) throw new Error('이 원천의 권리 확인 항목이 아닙니다.')
    if (typeof value !== 'boolean') throw new Error('권리 확인 값은 예/아니오입니다.')
    if (value) rightsChecks[key] = true
  }
  return {
    sourceId,
    externalId,
    title: text(input.title, '제목', 1, 200),
    series: optionalText(input.series, '시리즈', 120),
    url: httpsUrl(input.url, '자료 주소'),
    mediaKind,
    useMode,
    durationSec,
    license: text(input.license, '라이선스', 2, 60),
    licenseEvidenceUrl: httpsUrl(input.licenseEvidenceUrl, '라이선스 근거 주소'),
    attribution: optionalText(input.attribution, '출처 표기', 600) ?? '',
    rightsChecks,
    ageBand,
    kidFit,
    vLevel,
    words,
    note: optionalText(input.note, '메모', 2000),
  }
}

export interface GateReport {
  rights: { ok: boolean; issues: string[] }
  kids: { ok: boolean; issues: string[] }
}

/** 두 관문의 현재 미충족 사유. 빈 배열만 통과다(미판정은 통과가 아니다). */
export function evaluateGates(c: NormalizedInput): GateReport {
  const policy = sourcePolicy(c.sourceId)
  const rights: string[] = []
  const missing = policy.rightsChecks.filter(check => !c.rightsChecks[check.id])
  if (missing.length) rights.push(`권리 확인 ${missing.length}개 남음`)
  if (!policy.licenses.includes(c.license)) rights.push(`허용 라이선스가 아님(${policy.licenses.join('·')})`)
  if (!onOfficialDomain(c.sourceId, c.licenseEvidenceUrl)) rights.push('라이선스 근거가 공식 도메인 주소가 아님')
  if (!onOfficialDomain(c.sourceId, c.url)) rights.push('자료 주소가 공식 도메인이 아님')
  if (policy.attributionRequired && c.attribution.trim().length < 8) rights.push('출처 표기 문구 필요')
  if (!policy.useModes.includes(c.useMode)) rights.push('허용되지 않은 활용 방식')

  const kids: string[] = []
  if (c.ageBand !== 'kids') kids.push('연령대 kids 판정 필요')
  if (c.kidFit === 'unjudged') kids.push('아이 적합성 판정 필요')
  if (c.kidFit === 'unfit') kids.push('아이 부적합 판정')
  if (c.vLevel === null) kids.push('V-Level 판정 필요')
  if (c.words.length === 0) kids.push('Play 핵심 낱말 연결 필요')
  if (c.mediaKind === 'video' && c.durationSec === null) kids.push('영상 길이 필요')
  return { rights: { ok: rights.length === 0, issues: rights }, kids: { ok: kids.length === 0, issues: kids } }
}

export type CandidateAction = 'screen' | 'approve' | 'hold' | 'reject' | 'reopen'

export interface DecisionContext {
  actorId: string
  current: Pick<VideoSourceCandidate, 'status' | 'createdBy' | 'approvedSha256' | 'rightsSha256'> & NormalizedInput
  reason?: string | null
}

export interface DecisionResult {
  status: CandidateStatus
  reviewedBy: string | null
  approvedSha256: string | null
  decisionReason: string | null
}

/**
 * 상태 전이. 허용되지 않은 전이는 던진다(조용히 무시하지 않는다).
 *   candidate → rights_ok (screen: 권리 관문 통과 필요 · 등록자도 가능)
 *   rights_ok → approved  (approve: 두 관문 통과 + 등록자와 다른 검수자)
 *   candidate·rights_ok → held / rejected (사유 10자 이상)
 *   held·rejected·approved → candidate (reopen: 사유 10자 이상, 승인 기록 해제)
 */
export function decide(action: CandidateAction, ctx: DecisionContext): DecisionResult {
  const { current, actorId } = ctx
  const gates = evaluateGates(current)
  const reason = typeof ctx.reason === 'string' ? ctx.reason.trim() : ''
  const needReason = () => { if (reason.length < 10 || reason.length > 2000) throw new Error('사유는 10~2000자로 적습니다.') }
  switch (action) {
    case 'screen':
      if (current.status !== 'candidate') throw new Error('후보 상태에서만 권리 관문을 판정합니다.')
      if (!gates.rights.ok) throw new Error(`권리 관문 미통과: ${gates.rights.issues.join(' / ')}`)
      return { status: 'rights_ok', reviewedBy: null, approvedSha256: null, decisionReason: null }
    case 'approve':
      if (current.status !== 'rights_ok') throw new Error('권리 통과 상태에서만 승인합니다.')
      if (actorId === current.createdBy) throw new Error('등록자는 승인할 수 없습니다. 다른 검수 계정이 승인합니다.')
      if (!gates.rights.ok) throw new Error(`권리 관문 미통과: ${gates.rights.issues.join(' / ')}`)
      if (!gates.kids.ok) throw new Error(`아이 관문 미통과: ${gates.kids.issues.join(' / ')}`)
      return { status: 'approved', reviewedBy: actorId, approvedSha256: current.rightsSha256, decisionReason: reason || null }
    case 'hold':
    case 'reject':
      if (current.status !== 'candidate' && current.status !== 'rights_ok') throw new Error('후보·권리 통과 상태에서만 보류·제외합니다.')
      needReason()
      return { status: action === 'hold' ? 'held' : 'rejected', reviewedBy: actorId, approvedSha256: null, decisionReason: reason }
    case 'reopen':
      if (current.status === 'candidate' || current.status === 'rights_ok') throw new Error('이미 검토 중인 후보입니다.')
      needReason()
      return { status: 'candidate', reviewedBy: null, approvedSha256: null, decisionReason: reason }
    default:
      throw new Error('알 수 없는 판정입니다.')
  }
}

/**
 * 내용 수정 뒤 상태. 권리 지문이 바뀌면 권리 통과·승인은 무효 — 후보로 되돌린다.
 * 보류·제외는 재개(reopen) 전에는 수정하지 않는다.
 */
export function statusAfterEdit(current: Pick<VideoSourceCandidate, 'status' | 'rightsSha256'>, nextSha: string): CandidateStatus {
  if (current.status === 'held' || current.status === 'rejected') throw new Error('보류·제외 후보는 재개한 뒤 고칩니다.')
  return nextSha === current.rightsSha256 ? current.status : 'candidate'
}

/** 승인이 현재 내용과 결속돼 있는가(Play 연결 관문이 다시 읽는다). */
export function approvalIsCurrent(c: Pick<VideoSourceCandidate, 'status' | 'approvedSha256' | 'rightsSha256'>): boolean {
  return c.status === 'approved' && !!c.approvedSha256 && c.approvedSha256 === c.rightsSha256
}

/** 공식 출처 표기 문구 초안 — 원천 템플릿에 제목·주소를 채운다. 작업자가 확인 후 저장한다. */
export function draftAttribution(sourceId: PlayVideoSourceId, title: string, url: string): string {
  const template = sourcePolicy(sourceId).attributionTemplate
  return template.replaceAll('{title}', title.trim()).replaceAll('{url}', url.trim())
}
