// apps/web/src/app/admin/play/curation/page.tsx
//
// 「Play 큐레이션」 허브 — Play 로 가는 자료(영상 원천·열린 영상 수업·그림책 원천 전부(StoryWeaver·Book Dash·
// GDL·Bloom·Room to Read …)·Play 판·책 꾸러미)를
// 한 줄의 단계(원천 확보 → 후보 검토 → 승인 → 제작 → 검수 → 제공 시작 → 제공 중)로 보고, 할 일을 누르면
// 같은 화면의 작업 탭(영상 · 그림책)이 그 항목을 연 채로 열린다. 단계 판정은 조회 때 계산한다(저장 없음).

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { CURATION_STAGES, buildCurationBoard, hubHref, type CurationStage, type CurationTab } from '@/lib/play-factory/curation-board'
import { loadCurationBoardInput } from '@/lib/play-factory/curation-board-server'
import { LOOP_KINDS } from '@/lib/play-factory/guide-pack'
import { LOOP_KIND_KO, matchesLoopFilter, type LoopFilter } from '@/lib/play-factory/loop-classify'

import { PlayBookBundleEditor } from '../PlayBookBundleEditor'
import { PlayBookSources } from '../PlayBookSources'
import { PlayBookShelf } from '../PlayBookShelf'
import { PlayBookWorkbench } from '../PlayBookWorkbench'
import { PlayPublishReadiness } from '../PlayPublishReadiness'
import { PlayTeacherResources } from '../PlayTeacherResources'
import { PlayVideoSourceCuration } from '../PlayVideoSourceCuration'

import { GuideBoards } from './GuideBoards'
import { UsageBoard } from './UsageBoard'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TABS: readonly { id: CurationTab; label: string }[] = [
  { id: 'board', label: '할 일 보드' },
  { id: 'video', label: '영상 원천·수업' },
  { id: 'books', label: '그림책·Play 판·꾸러미' },
  { id: 'teacher', label: '교사용 자료' },
  { id: 'guide', label: '이끎 파이프라인' },
  { id: 'usage', label: '쓰임 판정·덮음 판' },
]
const tabClass = (on: boolean) => `inline-flex min-h-11 items-center rounded-lg border px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] ${on ? 'border-[var(--p)] font-semibold' : 'border-[var(--bd)]'}`
const linkClass = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const isStage = (v: string | undefined): v is CurationStage => CURATION_STAGES.some(s => s.id === v)

type Search = { tab?: string; stage?: string; book?: string; bundle?: string; kind?: string; bank?: string; loop?: string; island?: string; usageBook?: string; newWords?: string; pictureOnly?: string; confirm?: string }

export default async function PlayCurationPage({ searchParams = {} }: { searchParams?: Search }) {
  const admin = await requireAdmin('/admin/play/curation')
  const tab: CurationTab = TABS.some(t => t.id === searchParams.tab) ? (searchParams.tab as CurationTab) : 'board'
  const book = searchParams.book && UUID.test(searchParams.book) ? searchParams.book : null
  const bundle = searchParams.bundle && UUID.test(searchParams.bundle) ? searchParams.bundle : null

  return <main className="mx-auto max-w-6xl space-y-5 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play</p><h1 className="text-2xl font-semibold">Play 큐레이션</h1></div>
      <div className="flex flex-wrap gap-2"><Link className={linkClass} href="/admin/play">콘텐츠 공장(유닛 조립)</Link><Link className={linkClass} href="/admin/play/stem">STEM 색인·탐험 유닛</Link><Link className={linkClass} href="/admin/play/kid-judge">아이용 판정</Link><Link className={linkClass} href="/admin/play/words">이야기 낱말·책 사다리</Link><AdminScreenHelp screen="play-curation" tab={TABS.find(t => t.id === tab)!.label} /></div>
    </header>
    <nav aria-label="큐레이션 작업 탭" className="flex flex-wrap gap-2">
      {TABS.map(t => <Link key={t.id} className={tabClass(t.id === tab)} aria-current={t.id === tab ? 'page' : undefined} href={hubHref(t.id)}>{t.label}</Link>)}
    </nav>
    {tab === 'board' ? <Board stage={isStage(searchParams.stage) ? searchParams.stage : null} loopFilter={parseLoopFilter(searchParams)} /> : null}
    {tab === 'video' ? <PlayVideoSourceCuration /> : null}
    {tab === 'books' ? <div className="space-y-6"><PlayBookSources /><PlayBookWorkbench initialBookId={book} /><PlayBookBundleEditor initialBookId={bundle} /><PlayBookShelf /></div> : null}
    {tab === 'teacher' ? <PlayTeacherResources kind={searchParams.kind} bank={searchParams.bank} /> : null}
    {tab === 'guide' ? <GuideBoards /> : null}
    {tab === 'usage' ? <UsageBoard sp={searchParams} actor={admin.id} /> : null}
  </main>
}

const LOOP_FILTER_VALUES = new Set<string>([...LOOP_KINDS, 'none', 'draft', 'confirmed'])
function parseLoopFilter(sp: Search): LoopFilter {
  const island = Number(sp.island)
  return { loop: sp.loop && LOOP_FILTER_VALUES.has(sp.loop) ? sp.loop : null, island: Number.isInteger(island) && island >= 1 && island <= 6 ? island : null }
}

async function Board({ stage, loopFilter }: { stage: CurationStage | null; loopFilter: LoopFilter }) {
  let loaded: Awaited<ReturnType<typeof loadCurationBoardInput>>
  try {
    loaded = await loadCurationBoardInput()
  } catch (e) {
    return <p role="alert">큐레이션 보드를 읽지 못했습니다 — {e instanceof Error ? e.message : '알 수 없는 오류'}. 작업 탭은 그대로 쓸 수 있습니다.</p>
  }
  const board = buildCurationBoard(loaded.input)
  const tasks = stage ? board.tasks.filter(t => t.stage === stage) : board.tasks
  const books = board.books.filter(b => matchesLoopFilter(b.loop, loopFilter))
  const stageLabel = (id: CurationStage) => CURATION_STAGES.find(s => s.id === id)!.label

  return <div className="space-y-6" data-curation-board>
    <ol aria-label="큐레이션 단계" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {CURATION_STAGES.map((s, i) => <li key={s.id}>
        <Link data-stage={s.id} aria-current={stage === s.id ? 'true' : undefined} className={`flex min-h-16 flex-col justify-center rounded-lg border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] ${stage === s.id ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`} href={stage === s.id ? hubHref('board') : hubHref('board', { stage: s.id })}>
          <span className="text-xs text-[var(--t2)]">{i + 1}. {s.who}</span>
          <span className="font-semibold">{s.label} <span className="tabular-nums">{board.counts[s.id]}</span></span>
        </Link>
      </li>)}
    </ol>

    <section aria-labelledby="curation-tasks" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="curation-tasks" className="text-lg font-semibold">지금 할 일{stage ? ` · ${stageLabel(stage)}` : ''} <span className="tabular-nums">{tasks.length}</span></h2>
        {stage ? <Link className={linkClass} href={hubHref('board')}>전체 단계 보기</Link> : null}
      </div>
      {tasks.length === 0 ? <p className="text-sm text-[var(--t2)]">이 단계에 남은 할 일이 없습니다.</p> : <ul className="divide-y divide-[var(--bd)] rounded-lg border border-[var(--bd)]">
        {tasks.map(t => <li key={t.key} data-task={t.kind} data-task-stage={t.stage} className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="mr-2 rounded border border-[var(--bd)] px-2 py-0.5 text-xs">{stageLabel(t.stage)}</span><strong>{t.title}</strong></p>
            <p className="text-xs text-[var(--t2)]">{t.detail}</p>
          </div>
          <Link className={linkClass} href={t.href}>{t.action}</Link>
        </li>)}
      </ul>}
    </section>

    <section aria-labelledby="curation-books" className="space-y-2">
      <h2 id="curation-books" className="text-lg font-semibold">은행 그림책 <span className="tabular-nums">{books.length}</span>{books.length !== board.books.length ? <span className="text-sm font-normal text-[var(--t2)]"> / 전체 {board.books.length}</span> : null}{board.excludedBooks ? <span className="text-sm font-normal text-[var(--t2)]"> · Play 제외 {board.excludedBooks}권(할 일에서 뺌)</span> : null}</h2>
      <p className="text-sm text-[var(--t2)]">원문 수준이 V2 이상이면 V0 아이에게는 원문 그대로가 아니라 Play 판(그림 산책)부터 만듭니다. 꾸러미가 승인되고 책이 발행되면 제공 중입니다.</p>
      <form method="get" action="/admin/play/curation" aria-label="고리 유형 필터" className="flex flex-wrap items-end gap-3 text-sm">
        <input type="hidden" name="tab" value="board" />
        {stage ? <input type="hidden" name="stage" value={stage} /> : null}
        <label className="flex flex-col gap-1">고리 유형
          <select name="loop" defaultValue={loopFilter.loop ?? ''} className="min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">
            <option value="">전체</option>
            <option value="draft">초안만</option>
            <option value="confirmed">확정만</option>
            <option value="none">판정 없음</option>
            {LOOP_KINDS.map(k => <option key={k} value={k}>{LOOP_KIND_KO[k]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">가장 낮은 섬
          <select name="island" defaultValue={loopFilter.island ? String(loopFilter.island) : ''} className="min-h-11 rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">
            <option value="">전체</option>
            {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>섬 {n}</option>)}
          </select>
        </label>
        <button type="submit" className={linkClass}>거르기</button>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">책</th><th scope="col" className="py-2 pr-3">원천</th><th scope="col" className="py-2 pr-3">도서</th><th scope="col" className="py-2 pr-3">원문</th><th scope="col" className="py-2 pr-3">Play 판</th><th scope="col" className="py-2 pr-3">꾸러미</th><th scope="col" className="py-2 pr-3">고리 유형</th><th scope="col" className="py-2">다음</th></tr></thead>
          <tbody>{books.map(b => <tr key={b.id} data-book-stage={b.stage} data-loop-kind={b.loop?.kind ?? 'none'} className="border-b border-[var(--bd)] align-top">
            <th scope="row" className="py-2 pr-3 font-medium" lang="en">{b.title}</th>
            <td className="py-2 pr-3" lang="en">{b.sourceName ?? 'StoryWeaver'}</td>
            <td className="py-2 pr-3">{b.status === 'published' ? '발행' : '대기'}</td>
            <td className="py-2 pr-3">V{b.vLevel ?? '?'}</td>
            <td className="py-2 pr-3">{STATUS_KO[b.edition ?? ''] ?? '없음'}</td>
            <td className="py-2 pr-3">{STATUS_KO[b.bundle ?? ''] ?? '없음'}</td>
            <td className="py-2 pr-3">{b.loop?.kind ? <>{LOOP_KIND_KO[b.loop.kind]} · 섬 {b.loop.lowest_island ?? '?'}~ <span className="text-xs text-[var(--t2)]">({b.loop.status === 'confirmed' ? '확정' : '초안'})</span></> : <span className="text-[var(--t2)]">판정 전</span>}</td>
            <td className="py-2"><Link className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={b.href}>{b.next}</Link></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>

    <PlayPublishReadiness inventory={loaded.input.inventory} error={loaded.inventoryError} />

    {board.parked.length ? <details className="rounded-lg border border-[var(--bd)] p-3 text-sm">
      <summary className="cursor-pointer py-2 font-semibold">보류·제외한 시작 후보·원천 {board.parked.length}</summary>
      <ul className="space-y-1">{board.parked.map(p => <li key={`${p.source}:${p.title}`}><strong>{p.title}</strong> · {p.source} · {p.decision === 'hold' ? '보류' : '제외'} — {p.why}</li>)}</ul>
    </details> : null}
  </div>
}

const STATUS_KO: Record<string, string> = { draft: '초안', in_review: '검수 대기', approved: '승인', rejected: '반려', retired: '내림' }
