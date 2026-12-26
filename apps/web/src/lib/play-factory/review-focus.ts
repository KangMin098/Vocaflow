// apps/web/src/lib/play-factory/review-focus.ts
// 사람 검수 3분 화면(PLAY_ADMIN_MASTER_DESIGN §4 · 지시 차례 2 P1)의 순수 선택 로직.
// 무엇을 먼저 보일지(AI 검수가 짚은 곳), 어떤 소리만 들을지(연출 대사·이름이 든 문장)를 고른다.
// 관문·검수 규칙(guidePublishGate·canReview·confirmPageNotes)은 바꾸지 않는다 — 보이는 순서만 정한다.

import { MOMENTS, type GuideReview, type GuideVoice, type PageNotes, type PlayGuidePack, type ReviewRole } from './guide-pack'
import { normalizeQuotes } from '../play-content/word-tokens'

export interface AiFlag {
  role: ReviewRole
  decision: GuideReview['decision']
  note?: string
  changed?: string[]
  aiModel?: string
  /** 이 내용 개정에 대한 지적인가(옛 개정이면 이미 고쳤을 수 있다) */
  current: boolean
}

/**
 * AI 검수가 짚은 곳 — reviewer_kind 'ai_review' 중 승인이 아니거나 메모·고칠 칸이 있는 것.
 * 현재 개정 것을 먼저, 그다음 역할 순(영어 → 사실 → 말투·안전), 같은 개정·역할은 최신 먼저.
 */
export function aiFlaggedReviews(g: PlayGuidePack, revision: number): AiFlag[] {
  const order: Record<ReviewRole, number> = { english: 0, fact: 1, tone_safety: 2 }
  return (g.reviews ?? [])
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.reviewer_kind === 'ai_review' && (r.decision !== 'approved' || !!r.note?.trim() || (r.changed?.length ?? 0) > 0))
    .sort((a, b) => Number(b.r.revision === revision) - Number(a.r.revision === revision) || order[a.r.role] - order[b.r.role] || b.i - a.i)
    .map(({ r }) => ({
      role: r.role,
      decision: r.decision,
      ...(r.note?.trim() ? { note: r.note.trim() } : {}),
      ...(r.changed?.length ? { changed: r.changed } : {}),
      ...(r.ai_model ? { aiModel: r.ai_model } : {}),
      current: r.revision === revision,
    }))
}

/** 짚은 곳이 없는 나머지 검수 기록(접어 둘 것) — 사람 검수 전부와 메모 없는 AI 승인. */
export function restReviews(g: PlayGuidePack): GuideReview[] {
  return (g.reviews ?? []).filter((r) => !(r.reviewer_kind === 'ai_review' && (r.decision !== 'approved' || !!r.note?.trim() || (r.changed?.length ?? 0) > 0)))
}

export type ListenReason = 'staged' | 'name'
export interface ListenClip {
  key: keyof GuideVoice
  clipId: string
  text: string
  reason: ListenReason
}

const STOP_CAPS = new Set(['I', 'OK', 'Okay'])
/** 영어 문장 안의 이름 후보 — 문장 첫 낱말이 아닌 대문자 낱말(I 등 제외). */
export function namesIn(en: string): string[] {
  // 겉 꼴 이름 — 굽은 따옴표는 곧은 ' 로, 소유격 's 는 뗀다(Pip’s · Pip's → Pip).
  const words = (normalizeQuotes(en).match(/[A-Za-z][A-Za-z'-]*/g) ?? []).map((w) => w.replace(/'s$/, ''))
  const out: string[] = []
  words.forEach((w, i) => {
    if (i === 0 || STOP_CAPS.has(w)) return
    if (/^[A-Z][a-z]/.test(w) && !out.includes(w)) out.push(w)
  })
  return out
}

/**
 * 들을 소리만 — 연출 대사(핍 대사 pipOpen·pipPoint·pipLink, 「정말일까?」 misconception)와
 * 이름이 든 영어 문장(open·point·link). 클립이 없는 칸은 빼고, 이름 없는 평서문 클립은 듣지 않는다.
 */
export function clipsToListen(g: PlayGuidePack): ListenClip[] {
  const v = g.voice ?? {}
  const out: ListenClip[] = []
  for (const k of MOMENTS) {
    const m = g.moments?.[k]
    const pipKey = (`pip${k[0].toUpperCase()}${k.slice(1)}`) as keyof GuideVoice
    const en = m?.en?.trim() ?? ''
    if (v[k] && en && namesIn(en).length) out.push({ key: k, clipId: v[k]!, text: en, reason: 'name' })
    if (v[pipKey]) out.push({ key: pipKey, clipId: v[pipKey]!, text: m?.pipKo?.trim() || en, reason: 'staged' })
  }
  if (v.misconception) out.push({ key: 'misconception', clipId: v.misconception, text: g.misconception?.childEn ?? '', reason: 'staged' })
  return out
}

/** 클립이 있는 전체 수 — 「N개 중 M개만 듣기」 표시용. */
export function voiceClipCount(g: PlayGuidePack): number {
  return Object.values(g.voice ?? {}).filter(Boolean).length
}

export interface NotesConfirmState {
  needed: boolean
  pointCount: number
  confirmed: boolean
  aiOnly: boolean
  /** 한 번 눌러 확정할 수 있는가(사람 확정이 아직 없고 점이 있음) */
  canConfirmAll: boolean
}

/** 쪽 주석 확정 상태 — 사람 확정은 서버 confirm_page_notes(confirmPageNotes, kind human)가 한다. */
export function notesConfirmState(notes: PageNotes | undefined, needed: boolean): NotesConfirmState {
  const pointCount = notes?.items.length ?? 0
  const confirmed = !!(notes?.confirmed_by && notes.confirmed_at)
  const aiOnly = confirmed && notes?.confirmed_kind === 'ai_review'
  return { needed, pointCount, confirmed: confirmed && !aiOnly, aiOnly, canConfirmAll: needed && pointCount > 0 && (!confirmed || aiOnly) }
}
