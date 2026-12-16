// apps/web/src/lib/play-factory/review-sheet.ts
// 검수 한 장(CLAUDE_CODE_PLAY_ADMIN_ROUND2_INSTRUCTION §6) — 개발 발행 꾸러미마다 사람이 3분에 볼 것만 모은다.
// ① 근거 쪽 그림과 주석 수 ② AI 검수가 짚은 곳과 고친 칸 ③ 들을 소리 셋(첫 쪽 · 연출 문장 · 이름).
// 순수 함수(DB 없음) — 읽기는 review-sheet-server.ts. 사람 검수를 대신하지 않고 보이는 순서만 정한다.

import { confirmRecords, type ConfirmRecord } from './dev-release-action'
import type { PlayGuidePack } from './guide-pack'
import { aiFlaggedReviews, namesIn, type AiFlag } from './review-focus'
import { readNarrationV2, type BookNarrationV2, type NarrationSentenceAudio } from '@/lib/play-content/narration'
import { guideContentRevision } from './guide-review'

export type SheetSoundKind = 'first_page' | 'directed' | 'name'
export const SHEET_SOUND_KO: Record<SheetSoundKind, string> = { first_page: '첫 쪽', directed: '연출 문장', name: '이름' }

export interface SheetSound {
  kind: SheetSoundKind
  /** 들을 문장(없으면 null — 낭독 판 2가 없거나 그런 문장이 없음) */
  text: string | null
  page: number | null
  /** 소리 주소(story 우선, 없으면 clear). null = 아직 없음 */
  url: string | null
  why?: string
}

export interface SheetPage { illustration: number; image: string }

export interface ReviewSheet {
  bundleId: string
  bookId: string
  title: string
  revision: number
  evidence: { page: number | null; image: string | null; noteCount: number; confirmed: 'human' | 'ai_review' | 'none'; aiConfirmations: number; rejections: number }
  flags: AiFlag[]
  /** 쪽 주석 확인 기록 중 거부·메모가 있는 것 */
  noteRecords: ConfirmRecord[]
  sounds: SheetSound[]
}

const clipUrl = (s: NarrationSentenceAudio | undefined): string | null => s?.story?.url ?? s?.clear?.url ?? null

/** 근거 쪽 그림 — illustration 번호가 같은 쪽, 없으면 그 순번. */
export function evidenceImage(pages: readonly SheetPage[], page: number | null): string | null {
  if (page === null) return null
  const hit = pages.find((p) => p.illustration === page) ?? pages[page]
  return hit?.image || null
}

/** 들을 소리 셋. 낭독 판 2가 없으면 셋 다 「아직 없음」(text·url null). */
export function pickSheetSounds(n: BookNarrationV2 | null, guideNames: readonly string[] = []): SheetSound[] {
  if (!n || !n.sentences.length) return (['first_page', 'directed', 'name'] as const).map((kind) => ({ kind, text: null, page: null, url: null }))
  const audio = new Map(n.sentences.map((s) => [s.id, s]))
  const ordered = [...n.sentences].sort((a, b) => a.page - b.page || a.id.localeCompare(b.id))
  const first = ordered[0]

  const dirSentences = n.direction?.sentences ?? []
  const directed = dirSentences.find((d) => d.speaker !== 'narrator' && audio.has(d.id)) ?? dirSentences.find((d) => !!d.style?.trim() && audio.has(d.id))
  const directedWhy = directed ? (directed.speaker !== 'narrator' ? `인물 ${n.direction.characters?.find((c) => c.id === directed.speaker)?.name ?? directed.speaker}` : `연출: ${directed.style}`) : undefined

  const names = [...new Set([...(n.direction?.characters ?? []).map((c) => c.name), ...guideNames].filter(Boolean))]
  const hasName = (t: string) => names.find((nm) => new RegExp(`\\b${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t))
  let nameHit = ordered.find((s) => hasName(s.text))
  let nameWhy = nameHit ? hasName(nameHit.text) : undefined
  if (!nameHit) {
    nameHit = ordered.find((s) => namesIn(s.text).length > 0)
    nameWhy = nameHit ? `${namesIn(nameHit.text)[0]}(추정)` : undefined
  }

  const mk = (kind: SheetSoundKind, s: NarrationSentenceAudio | undefined, why?: string): SheetSound => ({ kind, text: s?.text ?? null, page: s?.page ?? null, url: clipUrl(s), ...(why ? { why } : {}) })
  return [mk('first_page', first), mk('directed', directed ? audio.get(directed.id) : undefined, directedWhy), mk('name', nameHit, nameWhy)]
}

/** 꾸러미 한 행 + 책 쪽 그림 → 검수 한 장. */
export function buildReviewSheet(row: { id: string; book_id: string; title: string; revision: number; elements: Record<string, unknown> }, pages: readonly SheetPage[]): ReviewSheet {
  const g = row.elements.guide as PlayGuidePack | undefined
  const notes = g?.page_notes
  const page = notes?.page ?? g?.loop?.evidence_page ?? null
  const conf = notes?.confirmations ?? []
  const records = confirmRecords(g, row.elements).filter((r) => (r.source === 'page_notes_confirmation') && (r.verdict === 'rejected' || !!r.note?.trim()))
  return {
    bundleId: row.id,
    bookId: row.book_id,
    title: row.title,
    revision: row.revision,
    evidence: {
      page,
      image: evidenceImage(pages, page),
      noteCount: notes?.items.length ?? 0,
      confirmed: notes?.confirmed_by ? (notes.confirmed_kind === 'ai_review' ? 'ai_review' : 'human') : 'none',
      aiConfirmations: conf.filter((c) => c.kind === 'ai_review' && c.verdict === 'confirmed').length,
      rejections: conf.filter((c) => c.verdict === 'rejected').length,
    },
    flags: g ? aiFlaggedReviews(g, guideContentRevision(g, row.revision)) : [],
    noteRecords: records,
    sounds: pickSheetSounds(readNarrationV2(row.elements), g?.names ?? []),
  }
}
