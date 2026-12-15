// apps/web/src/lib/play-factory/curation-board.ts
//
// **Play 큐레이션 파이프라인 보드(순수 함수).**
//
// Play 로 가는 자료는 화면 셋에 흩어져 있었다 — 영상 원천 후보·열린 영상 수업(/admin/video 아래),
// 도서 선반·Play 판·책 꾸러미(/admin/play), 그림책 주문(/admin/curation). 관리자는 「지금 무엇을
// 해야 하나」를 알려고 세 화면을 돌아다녀야 했다. 이 모듈은 DB 에서 읽은 행들을 한 줄의 단계로 놓고
// (원천 → 후보 검토 → 승인 → 제작 → 검수 → 제공 시작 → 제공 중) 단계마다 할 일과 바로 갈 곳을 만든다.
//
// - 판정은 조회 때 계산한다. 단계·할 일을 DB 에 저장하지 않는다.
// - 승인·검수·발행 관문(model.ts · lesson-server.ts · play_book_* RPC)을 대신하지 않는다 —
//   그 화면으로 보낼 뿐이다. 검수는 제작자와 다른 계정이 한다는 규칙도 그 화면이 지킨다.

import { assessStarter, type PlayInventory } from '@/lib/play-video-sources/play-readiness'
import { PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS, type PlayVideoSourceId } from '@/lib/play-video-sources/registry'

import type { BookVerdict } from './book-curation-labels'
import { PLAY_BOOK_SOURCES, type BookSourceCounts, type PlayBookSourceId } from './book-sources'
import type { PlayLoopMeta } from './loop-classify'

export type CurationStage = 'source' | 'screen' | 'approve' | 'make' | 'review' | 'publish' | 'served'

export const CURATION_STAGES: readonly { id: CurationStage; label: string; who: string }[] = [
  { id: 'source', label: '원천 확보', who: '주문·적재' },
  { id: 'screen', label: '후보 검토', who: '권리·아이 적합' },
  { id: 'approve', label: '승인', who: '다른 계정' },
  { id: 'make', label: '제작', who: '수업·판·꾸러미' },
  { id: 'review', label: '검수', who: '다른 계정' },
  { id: 'publish', label: '제공 시작', who: '발행' },
  { id: 'served', label: '제공 중', who: '아이 화면' },
]

/** 허브 화면의 작업 탭. 할 일 링크가 같은 허브의 탭으로 바로 연다. */
export type CurationTab = 'board' | 'video' | 'books' | 'teacher' | 'guide' | 'usage'

export interface BoardVideoCandidate {
  id: string
  sourceId: string
  externalId: string
  title: string
  status: string
  /** 승인 지문이 현재 권리 지문과 같은가(approvalIsCurrent) */
  approvalCurrent: boolean
}
export interface BoardLesson { id: string; candidateId: string; title: string; status: string }
export interface BoardBook {
  id: string
  title: string
  status: string
  vLevel: number | null
  ageBand: string | null
  /** 책 단위 큐레이션 판정(book-curation.ts). 없으면 판정 전으로 보고 진행처럼 다룬다 */
  verdict?: BookVerdict
  /** 판정 이유 첫 줄 */
  why?: string
  /** 원천 이름(book-sources.ts) — 없으면 StoryWeaver */
  sourceName?: string
  /** 판을 만들 수 없게 막는 것(쪽 그림 없음) — 내용 판정과 별개 */
  blocker?: string | null
  /** 고리 유형 판정(curation_metadata.play_loop — loop-classify.ts). 없으면 판정 전 */
  loop?: PlayLoopMeta | null
}
export interface BoardEdition { id: string; bookId: string; status: string }
export interface BoardBundle { id: string; bookId: string; status: string }

export interface CurationBoardInput {
  inventory: PlayInventory | null
  videoCandidates: readonly BoardVideoCandidate[]
  lessons: readonly BoardLesson[]
  /** 은행 그림책(발행·대기) — 원천 목록 book-sources.ts 의 원천 전부 */
  books: readonly BoardBook[]
  /** 원천별 은행·카탈로그 수(book-sources-server.ts). 못 읽었으면 null — 원천 할 일을 만들지 않는다 */
  bookSources?: Readonly<Record<PlayBookSourceId, BookSourceCounts>> | null
  editions: readonly BoardEdition[]
  bundles: readonly BoardBundle[]
}

export interface CurationTask {
  key: string
  stage: CurationStage
  kind: 'source' | 'starter' | 'video' | 'lesson' | 'book'
  title: string
  /** 무엇을 하나 — 한 줄 */
  action: string
  /** 왜 이 단계인가(상태·근거) */
  detail: string
  href: string
}

export interface BookRow extends BoardBook {
  edition: string | null
  bundle: string | null
  stage: CurationStage
  next: string
  href: string
}

export interface CurationBoard {
  counts: Record<CurationStage, number>
  tasks: CurationTask[]
  books: BookRow[]
  /** Play 제외 판정 책 수 — 할 일에 넣지 않는다 */
  excludedBooks: number
  /** 보류·제외로 판정된 시작 후보 — 할 일이 아니라 기록 */
  parked: { title: string; source: string; decision: 'hold' | 'exclude'; why: string }[]
}

/** 같은 허브의 탭으로 가는 주소. 책·꾸러미는 쿼리로 넘겨 그 탭이 바로 연다. */
export function hubHref(tab: CurationTab, extra: Record<string, string> = {}, anchor?: string): string {
  const q = new URLSearchParams({ tab, ...extra })
  return `/admin/play/curation?${q.toString()}${anchor ? `#${anchor}` : ''}`
}

const ORDER_STORYWEAVER = '/admin/curation?view=collect&method=storyweaver'
const AGE_REVIEW = '/admin/curriculum/age-band?asset=play'
const LIVE_LESSON = new Set(['in_review', 'approved', 'published'])

const latestBy = <T extends { status: string }>(rows: readonly T[], key: (r: T) => string) => {
  // 한 책에 여러 개정이 있으면 진행이 가장 앞선 것을 본다(승인 > 검수 대기 > 초안 > 반려 > 내림).
  const rank: Record<string, number> = { approved: 5, in_review: 4, draft: 3, rejected: 2, retired: 1 }
  const out = new Map<string, string>()
  for (const r of rows) {
    const k = key(r)
    const prev = out.get(k)
    if (!prev || (rank[r.status] ?? 0) > (rank[prev] ?? 0)) out.set(k, r.status)
  }
  return out
}

export function bookRow(book: BoardBook, edition: string | null, bundle: string | null): BookRow {
  const base = { ...book, edition, bundle }
  const v = book.vLevel
  if (book.verdict === 'exclude') return { ...base, stage: 'screen', next: `Play 제외 — ${book.why ?? '책 단위 판정'}`, href: hubHref('books', { book: book.id }, 'play-workbench') }
  if (book.blocker && !edition && !bundle) return { ...base, stage: 'source', next: book.blocker, href: hubHref('books', {}, 'play-sources') }
  if (book.ageBand !== 'kids') return { ...base, stage: 'screen', next: '아이 적합성 검수(kids) 먼저', href: AGE_REVIEW }
  if (book.verdict === 'check' && !edition && !bundle) return { ...base, stage: 'screen', next: `내용 확인 — ${book.why ?? '전 쪽 확인'}`, href: hubHref('books', { book: book.id }, 'play-workbench') }
  if (bundle === 'approved') {
    return book.status === 'published'
      ? { ...base, stage: 'served', next: '원작 그림책·꾸러미 제공 중', href: hubHref('books', { bundle: book.id }, 'play-bundle') }
      : { ...base, stage: 'publish', next: '도서 발행(대기 → 발행)', href: `/admin/curation?view=library&selected=${book.id}` }
  }
  if (bundle === 'in_review') return { ...base, stage: 'review', next: '꾸러미 검수(다른 계정)', href: hubHref('books', { bundle: book.id }, 'play-bundle') }
  if (edition === 'in_review') return { ...base, stage: 'review', next: 'Play 판 검수(다른 계정)', href: hubHref('books', {}, 'play-shelf') }
  if (edition === 'approved') return { ...base, stage: 'make', next: bundle ? '꾸러미 고쳐 다시 보내기' : '판 승인됨 — 꾸러미 만들기', href: hubHref('books', { bundle: book.id }, 'play-bundle') }
  if (v !== null && v > 1) {
    return { ...base, stage: 'make', next: `원문 V${v} — Play 판(그림 산책) 먼저${edition === 'rejected' ? ' · 반려 판 고치기' : ''}`, href: hubHref('books', { book: book.id }, 'play-workbench') }
  }
  return { ...base, stage: 'make', next: bundle ? '꾸러미 고쳐 다시 보내기' : '원문 그대로 — 꾸러미 만들기', href: hubHref('books', { bundle: book.id }, 'play-bundle') }
}

export function buildCurationBoard(input: CurationBoardInput): CurationBoard {
  const tasks: CurationTask[] = []
  const parked: CurationBoard['parked'] = []
  const counts = Object.fromEntries(CURATION_STAGES.map(s => [s.id, 0])) as Record<CurationStage, number>
  const push = (t: CurationTask) => { tasks.push(t); counts[t.stage] += 1 }

  // ── 영상: 시작 후보(레지스트리) → 후보 → 승인 → 수업 → 검수 → 제공
  const captured = new Set(input.videoCandidates.map(c => `${c.sourceId}:${c.externalId}`))
  for (const id of PLAY_VIDEO_SOURCE_IDS) {
    const policy = PLAY_VIDEO_SOURCES[id as PlayVideoSourceId]
    for (const s of policy.starters) {
      const a = assessStarter(policy, s, input.inventory)
      if (a.decision === 'hold' || a.decision === 'exclude') { parked.push({ title: s.title, source: policy.name, decision: a.decision, why: a.next }); continue }
      if (a.decision === 'serving' || captured.has(`${id}:${s.externalId}`)) continue
      push({ key: `starter:${id}:${s.externalId}`, stage: 'screen', kind: 'starter', title: s.title, action: a.decision === 'proceed' ? '후보로 담기' : '아이 적합 검토 후 담기', detail: `${policy.name} 시작 후보 · ${a.next}`, href: hubHref('video', {}, 'play-video-sources') })
    }
  }
  const lessonsByCandidate = new Map<string, BoardLesson[]>()
  for (const l of input.lessons) lessonsByCandidate.set(l.candidateId, [...(lessonsByCandidate.get(l.candidateId) ?? []), l])
  for (const c of input.videoCandidates) {
    const href = hubHref('video', {}, 'play-video-sources')
    if (c.status === 'candidate') push({ key: `video:${c.id}`, stage: 'screen', kind: 'video', title: c.title, action: '권리 관문 판정', detail: `${c.sourceId} 후보`, href })
    else if (c.status === 'rights_ok') push({ key: `video:${c.id}`, stage: 'approve', kind: 'video', title: c.title, action: '승인(등록자 아닌 계정)', detail: `${c.sourceId} · 권리 통과`, href })
    else if (c.status === 'approved' && !(lessonsByCandidate.get(c.id) ?? []).some(l => LIVE_LESSON.has(l.status))) {
      push({ key: `video:${c.id}`, stage: 'make', kind: 'video', title: c.title, action: c.approvalCurrent ? '열린 영상 수업 만들기' : '권리 지문이 바뀜 — 다시 승인', detail: `${c.sourceId} · 승인됨, 수업 없음`, href: hubHref('video', {}, c.approvalCurrent ? 'play-open-video-lessons' : 'play-video-sources') })
    }
  }
  for (const l of input.lessons) {
    const href = hubHref('video', {}, 'play-open-video-lessons')
    if (l.status === 'in_review') push({ key: `lesson:${l.id}`, stage: 'review', kind: 'lesson', title: l.title, action: '수업 검수(만든 계정 아닌 계정)', detail: '열린 영상 수업 · 검수 대기', href })
    else if (l.status === 'approved') push({ key: `lesson:${l.id}`, stage: 'publish', kind: 'lesson', title: l.title, action: '제공 시작', detail: '열린 영상 수업 · 검수 통과', href })
    else if (l.status === 'published') counts.served += 1
  }

  // ── 그림책: StoryWeaver 은행 책 → (판) → 꾸러미 → 검수 → 발행
  const editionOf = latestBy(input.editions, e => e.bookId)
  const bundleOf = latestBy(input.bundles, b => b.bookId)
  const books = input.books.map(b => bookRow(b, editionOf.get(b.id) ?? null, bundleOf.get(b.id) ?? null))
  let excludedBooks = 0
  for (const r of books) {
    if (r.stage === 'served') { counts.served += 1; continue }
    if (r.verdict === 'exclude') { excludedBooks += 1; continue }
    // 쪽 그림이 없는 책은 책마다가 아니라 원천 할 일 하나(아래)로 묶는다 — 같은 원인을 n번 적지 않는다.
    if (r.blocker && r.stage === 'source') continue
    push({ key: `book:${r.id}`, stage: r.stage, kind: 'book', title: r.title, action: r.next, detail: `${r.sourceName ?? 'StoryWeaver'} · ${r.status === 'published' ? '발행' : '대기'} · V${r.vLevel ?? '?'}`, href: r.href })
  }

  // ── 원천 확보: Play 원문 수준 책이 없으면 주문이 첫 할 일
  const sw = input.inventory?.storyweaver
  if (sw && sw.booksV01 === 0) {
    push({ key: 'source:storyweaver-v01', stage: 'source', kind: 'source', title: 'StoryWeaver Emergent·Level 1 책', action: '그림책 주문(Emergent·Level 1)', detail: `은행 ${sw.booksPublished + sw.booksReady}권이 모두 V2 이상 · 카탈로그 Emergent ${sw.catalogEmergent.toLocaleString('ko-KR')} · Level 1 ${sw.catalogLevel1.toLocaleString('ko-KR')}`, href: ORDER_STORYWEAVER })
  }

  // ── 다른 그림책 원천: 입고기가 그림을 저장하는가 · 카탈로그만 있는가
  const counts$ = input.bookSources
  if (counts$) {
    for (const src of PLAY_BOOK_SOURCES) {
      if (src.id === 'storyweaver') continue
      const c = counts$[src.id]
      if (!c) continue
      const noPages = c.bank - c.bankWithPages
      const cat = c.catalog === null ? '' : `카탈로그 ${c.catalog.toLocaleString('ko-KR')}권${c.catalogBlocked ? `(권리 보류·거부 ${c.catalogBlocked.toLocaleString('ko-KR')})` : ''}`
      if (noPages > 0) {
        push({ key: `source:${src.id}-pages`, stage: 'source', kind: 'source', title: `${src.name} 은행 ${noPages}권 — 쪽 그림 없음`, action: src.ingest === 'pages' ? '쪽 그림 다시 입고' : '쪽 그림 입고기 필요(지금은 글만 저장)', detail: [src.note, cat].filter(Boolean).join(' · '), href: hubHref('books', {}, 'play-sources') })
      } else if (c.bank === 0 && c.catalog) {
        const why = src.ingest === 'none' ? `입고기 없음 — ${cat}`
          : src.ingest === 'text_only' ? `입고기가 글만 저장 — 그림 입고기 전엔 주문 보류 · ${cat}`
          : c.catalogBlocked && c.catalogBlocked >= c.catalog ? `권리 판정 보류 — ${src.orderLabel} 로 입고 가능, 권리 확인 먼저 · ${cat}`
          : null
        if (why) parked.push({ title: `${src.name} 그림책`, source: src.name, decision: 'hold', why })
        else push({ key: `source:${src.id}`, stage: 'source', kind: 'source', title: `${src.name} 그림책`, action: '그림책 주문', detail: cat, href: src.orderHref ?? hubHref('books', {}, 'play-sources') })
      }
    }
  }

  const order = new Map(CURATION_STAGES.map((s, i) => [s.id, i]))
  tasks.sort((a, b) => (order.get(a.stage)! - order.get(b.stage)!))
  return { counts, tasks, books, parked, excludedBooks }
}
