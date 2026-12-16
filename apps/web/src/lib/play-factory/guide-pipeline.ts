// apps/web/src/lib/play-factory/guide-pipeline.ts
// 이끎 파이프라인 판(L7)·되먹임 판(L8) — 순수 판정. 정본 docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md §3·§4·§8.
// 책 한 권이 단계 1~10 중 어디에 멈춰 있는지 조회 때 계산한다(저장 없음). 단계는 「아직 못 넘은 첫 관문」이다.

import type { PlayBookBundleElements } from './book-bundle'
import { GUIDE_DEFAULTS, LOOP_RULES, feedbackStatus, guidePublishGate, guideReadiness, type FeedbackStatus, type GuideFeedbackAggregate, type GuideGrade, type LoopKind } from './guide-pack'
import type { PlayLoopMeta } from './loop-classify'

export const GUIDE_STAGES = [
  { n: 1, label: '후보' },
  { n: 2, label: '권리' },
  { n: 3, label: '쓰임·등급' },
  { n: 4, label: '낱말' },
  { n: 5, label: '본문 재료' },
  { n: 6, label: '이끎 초안' },
  { n: 7, label: '이끎 검수' },
  { n: 8, label: '소리' },
  { n: 9, label: '발행' },
  { n: 10, label: '되먹임' },
] as const
export type GuideStage = (typeof GUIDE_STAGES)[number]['n']

export interface GuidePipelineBook {
  id: string
  title: string
  status: string // library_books.status
  license: string | null
  ageBand: string | null
  vLevel: number | null
  verdict: 'proceed' | 'check' | 'exclude'
  blocker: string | null
  pageCount: number
  edition: string | null // 가장 앞선 Play 판 상태
  /** 책의 고리 유형 판정(curation_metadata.play_loop) — 재고 판의 「후보」 수 */
  loop?: PlayLoopMeta | null
  /** 책 쪽 글(illustrations[].alt) — 섬 1~3 영어 검사의 이야기 낱말. 꾸러미가 있는 책만 채운다. */
  bookWords?: string[]
  /** 이야기 낱말 관문을 통과한 그 책 낱말(dictionary_kid_core). */
  storyWords?: string[]
}
export interface GuidePipelineBundle {
  status: string
  revision: number
  elements: Partial<PlayBookBundleElements>
}
export interface GuideStageResult { stage: GuideStage; why: string }

/** 개작·재배포 허용 권리(CC BY 계열·CC0·퍼블릭 도메인). NC·ND 는 Play 판에 쓸 수 없다. */
export function guideRightsOk(license: string | null): boolean {
  if (!license) return false
  if (/\b(nc|nd)\b|noncommercial|noderiv/i.test(license)) return false
  return /cc[\s-]?by|cc0|public[\s-]?domain/i.test(license)
}

const isReview = (r: string) => r.startsWith('review.') || r.startsWith('self_review.') || r === 'english_equals_fact'
const isVoice = (r: string) => r.startsWith('voice.') || r.startsWith('variant.')

/** 책 + 꾸러미 → 단계 1~10. 앞 관문이 열려 있으면 뒤 재료가 있어도 앞 단계에 둔다. */
export function guidePipelineStage(book: GuidePipelineBook, bundle: GuidePipelineBundle | null): GuideStageResult {
  if (book.verdict === 'exclude') return { stage: 1, why: 'Play 제외 판정 — 후보 아님' }
  if (book.blocker) return { stage: 1, why: book.blocker }
  if (!guideRightsOk(book.license)) return { stage: 2, why: `권리 ${book.license ?? '미상'} — 개작 허용 권리 필요` }
  if (book.verdict === 'check') return { stage: 3, why: '내용 확인 판정 전' }
  if (book.ageBand !== 'kids') return { stage: 3, why: '아이 적합성(kids) 판정 전' }
  if ((book.vLevel ?? 0) >= 2 && book.edition !== 'approved') return { stage: 3, why: `원문 V${book.vLevel} — Play 판 승인 전` }
  const e = bundle?.elements
  const guide = e?.guide
  if (!bundle || !e || !guide) return { stage: 3, why: '등급(A/B/C) 미배정 — 이끎 꾸러미 없음' }
  if (!Array.isArray(e.words) || e.words.length < 3) return { stage: 4, why: '새 낱말 3개 이상 필요' }
  if (!e.narration?.length || !e.page_words?.length || e.motto_questions?.length !== 3) return { stage: 5, why: '낭독 소리·쪽별 글·내용 질문 3개 필요' }
  const rd = guideReadiness(guide, { pageCount: book.pageCount, bookWords: book.bookWords, storyWords: book.storyWords })
  const loopFirst = (m: string) => (m.startsWith('loop') || m.startsWith('page_notes') ? 0 : 1)
  // 주석 확정은 사람 단계 — 초안이 아니라 검수(7)에 둔다. AI 확정만 있으면 그렇다고 밝힌다.
  const notesHuman = rd.missing.filter((m): m is 'page_notes.unconfirmed' | 'page_notes.ai_confirmed_only' => m === 'page_notes.unconfirmed' || m === 'page_notes.ai_confirmed_only')
  const draftMissing = rd.missing.filter((m) => !isVoice(m) && !(notesHuman as string[]).includes(m)).sort((a, b) => loopFirst(a) - loopFirst(b))
  if (draftMissing.length) return { stage: 6, why: `초안 부족: ${draftMissing.slice(0, 3).join(', ')}${draftMissing.length > 3 ? ' 외' : ''}` }
  if (notesHuman.length) return { stage: 7, why: notesHuman.includes('page_notes.ai_confirmed_only') ? '사람 쪽 주석 확정 대기 — AI 확정만 있음' : '사람 쪽 주석 확정 대기' }
  const gate = guidePublishGate({ guide, revision: bundle.revision, pageCount: book.pageCount, bookWords: book.bookWords, storyWords: book.storyWords, rightsOk: true, usageOk: true, wordsOk: true })
  const review = gate.reasons.filter(isReview)
  if (review.length) return { stage: 7, why: `검수 남음: ${review.join(', ')}` }
  const voice = rd.missing.filter(isVoice)
  if (voice.length) return { stage: 8, why: `소리 부족: ${voice.slice(0, 3).join(', ')}${voice.length > 3 ? ' 외' : ''}` }
  if (!gate.ok) return { stage: 9, why: `발행 관문: ${gate.reasons.slice(0, 3).join(', ')}` }
  if (bundle.status !== 'approved' || book.status !== 'published') return { stage: 9, why: '꾸러미 승인·도서 발행 전' }
  return { stage: 10, why: '제공 중 — 되먹임 대기' }
}

/** 레벨(섬) — guide.island 우선, 없으면 elements.level. */
export function guideLevel(bundle: GuidePipelineBundle | null): number | null {
  const v = bundle?.elements.guide?.island ?? bundle?.elements.level
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 6 ? v : null
}

export interface GuidePipelineRow { id: string; title: string; grade: GuideGrade | null; level: number | null; linkKind: string | null; loopKind: LoopKind | null; stage: GuideStage; why: string }
export interface LevelStock { level: number; A: { served: number; inPipe: number; target: number }; B: { served: number; inPipe: number; target: number } }
/** 고리 유형별 재고(C6) — 섬 1 찾기·세기, 섬 2 모으기·잇기, 섬 3 견주기·차례. 목표는 그 섬의 A+B 목표. */
export const STOCK_LOOP_KINDS = ['find_count', 'sort_pattern', 'compare_order'] as const satisfies readonly LoopKind[]
export interface LoopStock { kind: LoopKind; island: number; candidates: number; inPipe: number; served: number; target: number; shortage: number }
export interface GuidePipelineBoard { rows: GuidePipelineRow[]; counts: Record<GuideStage, number>; stock: LevelStock[]; loopStock: LoopStock[] }

export function buildGuidePipelineBoard(items: readonly { book: GuidePipelineBook; bundle: GuidePipelineBundle | null }[]): GuidePipelineBoard {
  const counts = Object.fromEntries(GUIDE_STAGES.map((s) => [s.n, 0])) as Record<GuideStage, number>
  const stock: LevelStock[] = [1, 2, 3, 4, 5, 6].map((level) => ({
    level,
    A: { served: 0, inPipe: 0, target: GUIDE_DEFAULTS.levelTargets.A },
    B: { served: 0, inPipe: 0, target: GUIDE_DEFAULTS.levelTargets.B },
  }))
  const loopStock: LoopStock[] = STOCK_LOOP_KINDS.map((kind) => ({ kind, island: LOOP_RULES[kind].lowestIsland, candidates: 0, inPipe: 0, served: 0, target: GUIDE_DEFAULTS.levelTargets.A + GUIDE_DEFAULTS.levelTargets.B, shortage: 0 }))
  const rows = items.map(({ book, bundle }) => {
    const r = guidePipelineStage(book, bundle)
    const g = bundle?.elements.guide
    const level = guideLevel(bundle)
    counts[r.stage]++
    // 꾸러미 고리가 있으면 그것을, 없으면 책 판정(초안·확정)을 후보로 센다. 제외·권리 막힘(1·2단계)은 세지 않는다.
    const packKind = g?.loop?.kind
    const ls = loopStock.find((x) => x.kind === (packKind ?? book.loop?.kind))
    if (ls && r.stage >= 3) {
      if (packKind && r.stage === 10) ls.served++
      else if (packKind) ls.inPipe++
      else ls.candidates++
    }
    if (g && level && (g.grade === 'A' || g.grade === 'B')) {
      const slot = stock[level - 1][g.grade]
      if (r.stage === 10) slot.served++
      else slot.inPipe++
    }
    return { id: book.id, title: book.title, grade: g?.grade ?? null, level, linkKind: g?.linkKind ?? null, loopKind: g?.loop?.kind ?? null, stage: r.stage, why: r.why }
  })
  rows.sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title))
  for (const ls of loopStock) ls.shortage = Math.max(0, ls.target - ls.served - ls.inPipe - ls.candidates)
  return { rows, counts, stock, loopStock }
}

/** 되먹임 판(§8) — 책별·유형별·레벨별 칸. 집계가 없으면 「아직 재지 않음」. */
export const FEEDBACK_METRICS = [
  { key: 'leadShare', label: '이끈 이 비율' },
  { key: 'openChoiceShare', label: '열기 답 분포' },
  { key: 'estimateDiffShare', label: '어림과 확인이 달랐던 비율' },
  { key: 'checkFirstTryShare', label: '확인을 한 번에 맞힌 비율' },
  { key: 'pointChangedShare', label: '답을 바꾼 비율(까닭 이상 유형만)' },
  { key: 'linkDidItShare', label: '잇기 「해 봤어요」' },
  { key: 'parentReplyShare', label: '돌려준 말' },
  { key: 'finishedShare', label: '끝까지 본 비율' },
] as const
export const FEEDBACK_STATUS_KO: Record<FeedbackStatus, string> = { unmeasured: '아직 재지 않음', too_few: `아이 ${GUIDE_DEFAULTS.feedbackMinChildren}명 미만 — 판단 안 함`, ok: '판단 가능', skewed: '열기 보기 쏠림' }

export interface FeedbackSlot { key: string; label: string; status: FeedbackStatus }
export interface FeedbackBoard { byBook: FeedbackSlot[]; byType: FeedbackSlot[]; byLoop: FeedbackSlot[]; byLevel: FeedbackSlot[] }

/** 지금은 Play 가 보내는 집계가 없다 — aggregates 가 비면 모든 칸이 unmeasured. 유형·레벨 칸은 아직 합산 규칙을 정하지 않아 집계가 생길 때 채운다. */
export function buildFeedbackBoard(rows: readonly GuidePipelineRow[], aggregates: ReadonlyMap<string, GuideFeedbackAggregate> = new Map()): FeedbackBoard {
  const byBook = rows.filter((r) => r.grade).map((r) => ({ key: r.id, label: r.title, status: feedbackStatus(aggregates.get(r.id)) }))
  const types = [...new Set(rows.map((r) => r.linkKind).filter((k): k is string => !!k))].sort()
  const loops = [...new Set(rows.map((r) => r.loopKind).filter((k): k is LoopKind => !!k))].sort()
  const levels = [...new Set(rows.map((r) => r.level).filter((l): l is number => l !== null))].sort((a, b) => a - b)
  return {
    byBook,
    byType: types.map((t) => ({ key: t, label: t, status: feedbackStatus(undefined) })),
    byLoop: loops.map((k) => ({ key: k, label: k, status: feedbackStatus(undefined) })),
    byLevel: levels.map((l) => ({ key: String(l), label: `섬 ${l}`, status: feedbackStatus(undefined) })),
  }
}
