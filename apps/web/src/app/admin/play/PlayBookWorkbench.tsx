// apps/web/src/app/admin/play/PlayBookWorkbench.tsx
'use client'
//
// 「책 작업대」 — StoryWeaver 은행 책을 Play 에 들일지 판정을 보고, 고른 책을 쪽마다 그림을 보며 판으로 만든다.
// 목록: 책 단위 큐레이션 판정(진행 · 내용 확인 · 제외)과 판·꾸러미 상태. 책을 열면 유닛 맞춤이 가장 좋은 유닛과
// 판 종류(그림 산책 · Play 판)로 초안이 채워져 있다. 쪽마다 가리킬 낱말 후보(Play 범위 안)를 눌러 넣고 글을 고친다.
// 저장은 기존 판 관문(범위 검사 → 검수 대기 → 다른 계정 검수)을 그대로 쓴다. 판정·초안은 저장하지 않는다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { track } from '@/lib/analytics/client'
import { BOOK_VERDICT_LABEL, type BookVerdict } from '@/lib/play-factory/book-curation-labels'
import type { WorkbenchBook, WorkbenchBookDetail } from '@/lib/play-factory/book-workbench-server'
import { draftLine } from '@/lib/play-factory/book-workbench'
import type { PlayEditionArtifact, PlayEditionCheck, PlayEditionKind } from '@vocaflow/library-pipeline/story'

const API = '/api/admin/play/shelf'
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const UNIT_LABEL: Record<string, string> = { 'sky-things': '하늘과 물건', colors: '색깔', numbers: '숫자', animals: '동물' }
const KIND_LABEL: Record<PlayEditionKind, string> = { picture_walk: '그림 산책(쪽당 8낱말 · 가리킬 낱말 1+)', play_edition: 'Play 판(쪽당 14낱말)' }
const STATUS: Record<string, string> = { draft: '초안', in_review: '검수 대기', approved: '승인', rejected: '반려', retired: '내림' }
const FILTERS: readonly { id: 'open' | BookVerdict | 'all'; label: string }[] = [
  { id: 'open', label: '진행·확인' }, { id: 'proceed', label: '큐레이션 진행' }, { id: 'check', label: '내용 확인 후' }, { id: 'exclude', label: 'Play 제외' }, { id: 'all', label: '전체' },
]

interface EditPage { illustration: number; image: string; original: string; candidates: string[]; learning: boolean; include: boolean; text: string; point: string }

function editPages(detail: WorkbenchBookDetail): EditPage[] {
  const drafted = new Map(detail.draft.pages.map(p => [p.illustration, p]))
  return detail.pages.map(p => {
    const d = drafted.get(p.illustration)
    return { illustration: p.illustration, image: p.image, original: p.text, candidates: p.candidates, learning: p.learning, include: !!d, text: d?.text ?? '', point: (d?.point ?? []).join(', ') }
  })
}

const splitWords = (v: string) => v.split(/[,\s]+/).map(w => w.trim().toLowerCase()).filter(Boolean)

export function PlayBookWorkbench({ initialBookId = null }: { initialBookId?: string | null } = {}) {
  const [books, setBooks] = useState<WorkbenchBook[] | null>(null)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('open')
  const [detail, setDetail] = useState<WorkbenchBookDetail | null>(null)
  const [pages, setPages] = useState<EditPage[]>([])
  const [kind, setKind] = useState<PlayEditionKind>('picture_walk')
  const [title, setTitle] = useState('')
  const [check, setCheck] = useState<PlayEditionCheck | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)

  const guarded = useCallback(async (name: 'workbench_list' | 'workbench_open' | 'check_edition' | 'submit_edition', work: () => Promise<void>) => {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setNotice('')
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: name } })
    try { await work() } catch (e) { setNotice(e instanceof Error ? e.message : '처리 실패') } finally { sending.current = false; setBusy(false) }
  }, [])
  const getJson = async (url: string, init?: RequestInit) => {
    const r = await fetch(url, { cache: 'no-store', ...init })
    const data = await r.json()
    if (!r.ok && !data.check) throw new Error(data.error ?? '요청 실패')
    return data
  }
  const loadList = () => guarded('workbench_list', async () => { setBooks((await getJson(`${API}?workbench=1`)).books) })
  const open = (id: string, unit?: string) => guarded('workbench_open', async () => {
    const q = new URLSearchParams({ workbench_book: id, ...(unit ? { unit } : {}) })
    const d: WorkbenchBookDetail = (await getJson(`${API}?${q.toString()}`)).book
    setDetail(d); setPages(editPages(d)); setKind(d.kind); setTitle(d.draft.title); setCheck(null)
  })
  useEffect(() => {
    void (async () => { await loadList(); if (initialBookId) await open(initialBookId) })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 첫 진입 때 한 번만 읽고 넘겨받은 책을 연다
  }, [initialBookId])

  const shown = useMemo(() => (books ?? []).filter(b => filter === 'all' || (filter === 'open' ? b.review.verdict !== 'exclude' : b.review.verdict === filter)), [books, filter])
  const counts = useMemo(() => {
    const c: Record<string, number> = { proceed: 0, check: 0, exclude: 0 }
    for (const b of books ?? []) c[b.review.verdict] += 1
    return c
  }, [books])

  const artifact = (): PlayEditionArtifact | null => detail && ({
    schema: 'vocaflow/play-edition@1', kind, book_id: detail.id, target_unit: detail.unit, title: title.trim(),
    pages: pages.filter(p => p.include).map(p => ({ illustration: p.illustration, text: p.text.trim(), point: splitWords(p.point) })),
  })
  const post = (action: 'check_edition' | 'submit_edition') => guarded(action, async () => {
    const a = artifact()
    if (!a) return
    const data = await getJson(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, artifact: a }) })
    setCheck(data.check)
    if (action === 'submit_edition' && data.edition) {
      setNotice(`검수 대기로 보냈습니다 · r${data.edition.revision}. 다른 계정이 아래 「판 목록」에서 검수합니다.`)
      await getJson(`${API}?workbench=1`).then(d => setBooks(d.books))
    }
  })
  const setPage = (i: number, patch: Partial<EditPage>) => { setPages(ps => ps.map((p, j) => (j === i ? { ...p, ...patch } : p))); setCheck(null) }
  const addPoint = (i: number, word: string) => {
    const p = pages[i]
    const words = splitWords(p.point)
    if (words.includes(word)) return
    const next = [...words, word]
    setPage(i, { point: next.join(', '), include: true, text: p.text || draftLine(kind, next) })
  }

  const excluded = detail?.review.verdict === 'exclude'
  const blocked = detail?.review.blocker ?? null
  const included = pages.filter(p => p.include).length

  return <section aria-labelledby="play-workbench" id="play-workbench" className="scroll-mt-4 space-y-4 rounded-lg border border-[var(--bd)] p-4 break-keep">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="play-workbench" className="text-lg font-semibold">책 작업대</h2>
      <p className="text-sm text-[var(--t2)]">은행 그림책 {books?.length ?? '—'}권 · 진행 {counts.proceed} · 확인 {counts.check} · 제외 {counts.exclude}</p>
    </div>
    <p className="text-sm text-[var(--t2)]">원천(StoryWeaver·Book Dash·GDL·Bloom·Room to Read·Gutenberg 그림책)마다 출판사·원천 레벨·분류·본문 신호로 Play 에 들일지 판정합니다(조회 때 계산). 책을 열면 쪽마다 가리킬 낱말 후보와 판 초안이 채워져 있습니다 — 그림을 보며 고치고 범위 검사 뒤 검수 대기로 보냅니다.</p>
    <div role="group" aria-label="판정 거르기" className="flex flex-wrap gap-2">
      {FILTERS.map(f => <button key={f.id} type="button" className={`${button} ${filter === f.id ? 'border-[var(--p)] font-semibold' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>)}
    </div>
    <p role="status" className="min-h-6 text-sm text-[var(--t2)]">{notice}</p>

    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <ul aria-label="책 목록" className="max-h-[70vh] space-y-1 overflow-y-auto pr-1">
        {books === null ? <li className="text-sm">불러오는 중…</li> : shown.length === 0 ? <li className="text-sm">이 판정의 책이 없습니다.</li> : shown.map(b => (
          <li key={b.id}>
            <button type="button" data-book-verdict={b.review.verdict} aria-current={detail?.id === b.id ? 'true' : undefined} disabled={busy} onClick={() => void open(b.id)}
              className={`w-full rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] ${detail?.id === b.id ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`}>
              <span lang="en" className="block font-medium">{b.title}</span>
              <span className="block text-xs text-[var(--t2)]">{BOOK_VERDICT_LABEL[b.review.verdict]} · {b.review.planLabel} · <span lang="en">{b.sourceName}</span>{b.source === 'storyweaver' ? (b.emergent ? ' Emergent' : ` L${b.swLevel ?? '?'}`) : ''} · V{b.vLevel ?? '?'} · {b.pageCount}쪽</span>
              <span className="block text-xs text-[var(--t2)]">판 {STATUS[b.edition ?? ''] ?? '없음'} · 꾸러미 {STATUS[b.bundle ?? ''] ?? '없음'}{b.review.learningPages.length ? ` · 학습 쪽 ${b.review.learningPages.length}` : ''}{b.review.communityBook ? ' · 커뮤니티' : ''}</span>
              {b.review.blocker ? <span data-book-blocked className="block text-xs font-semibold">쪽 그림 없음 — 판 불가</span> : null}
            </button>
          </li>
        ))}
      </ul>

      <div className="min-w-0 space-y-4">
        {!detail ? <p className="text-sm text-[var(--t2)]">왼쪽에서 책을 고르세요.</p> : <>
          <div className="space-y-1">
            <h3 className="text-lg font-semibold"><span lang="en">{detail.title}</span> · <span data-detail-verdict={detail.review.verdict}>{BOOK_VERDICT_LABEL[detail.review.verdict]}</span></h3>
            <ul className="list-disc pl-5 text-sm">{detail.review.reasons.map(r => <li key={r}>{r}</li>)}</ul>
            <p className="text-xs text-[var(--t2)]"><span lang="en">{detail.sourceName}</span> · {detail.license ?? '라이선스 미상'} · {detail.status === 'published' ? '도서 발행' : '도서 대기'} · 원천 쓰임 {detail.review.planLabel}</p>
          </div>
          {excluded ? <p role="alert" className="text-sm">Play 제외 판정 책입니다. 판·꾸러미를 만들지 않습니다. 판정이 틀렸다고 보면 연령 적합성 검수에서 내용을 확인한 뒤 다시 여세요.</p>
          : blocked ? <p role="alert" data-detail-blocked className="text-sm">{blocked}. 쪽 그림이 들어오기 전에는 판을 편집하지 않습니다 — 위 「그림책 원천」 표에서 입고 경로를 확인하세요.</p> : <>
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1 text-sm"><span className="block">유닛</span>
                <select className={button} value={detail.unit} disabled={busy} onChange={e => void open(detail.id, e.target.value)}>
                  {detail.fits.map(f => <option key={f.unit} value={f.unit}>{UNIT_LABEL[f.unit] ?? f.unit} — 유닛 낱말 {f.unitHits.length}{f.unitHits.length ? `(${f.unitHits.join(', ')})` : ''}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm"><span className="block">판 종류</span>
                <select className={button} value={kind} disabled={busy} onChange={e => { setKind(e.target.value as PlayEditionKind); setCheck(null) }}>
                  {(Object.keys(KIND_LABEL) as PlayEditionKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </select>
              </label>
              <label className="min-w-60 flex-1 space-y-1 text-sm"><span className="block">판 제목</span>
                <input className={input} lang="en" value={title} disabled={busy} onChange={e => { setTitle(e.target.value); setCheck(null) }} />
              </label>
            </div>
            <p className="text-sm">아는 낱말 비율 {Math.round((detail.fits.find(f => f.unit === detail.unit)?.knownRatio ?? 0) * 100)}% · 넣은 쪽 {included}/{pages.length} · 원문 문장은 옮기지 않습니다 — 낱말만 고르고 글은 새로 씁니다.</p>
            <ol aria-label="쪽별 편집" className="space-y-3">
              {pages.map((p, i) => (
                <li key={p.illustration} data-page={p.illustration} className={`grid gap-3 rounded-lg border p-3 md:grid-cols-[160px_1fr] ${p.include ? 'border-[var(--p)]' : 'border-[var(--bd)]'}`}>
                  <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.image ? <img src={p.image} alt={`${i + 1}쪽 원문 삽화`} className="h-28 w-40 rounded object-cover" /> : <span className="block text-xs">삽화 없음</span>}
                    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={p.include} disabled={busy} onChange={e => setPage(i, { include: e.target.checked })} /> {i + 1}쪽 넣기</label>
                    {p.learning ? <span className="block rounded border border-[var(--bd)] px-2 py-0.5 text-xs">책 속 학습 쪽 — 꾸러미 재료</span> : null}
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p lang="en" className="line-clamp-3 text-xs text-[var(--t2)]">원문: {p.original || '(글 없음)'}</p>
                    <div className="flex flex-wrap gap-1" aria-label={`${i + 1}쪽 가리킬 낱말 후보`}>
                      {p.candidates.length === 0 ? <span className="text-xs text-[var(--t2)]">Play 범위 안 낱말이 없습니다</span> : p.candidates.map(w => (
                        <button key={w} type="button" lang="en" disabled={busy} className="min-h-11 rounded-full border border-[var(--bd)] px-3 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={() => addPoint(i, w)}>+ {w}</button>
                      ))}
                    </div>
                    <label className="block space-y-1 text-sm"><span className="block">가리킬 낱말(쉼표)</span>
                      <input className={input} lang="en" value={p.point} disabled={busy} onChange={e => setPage(i, { point: e.target.value })} />
                    </label>
                    <label className="block space-y-1 text-sm"><span className="block">새로 쓴 글</span>
                      <input className={input} lang="en" value={p.text} disabled={busy} onChange={e => setPage(i, { text: e.target.value })} />
                    </label>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={busy} onClick={() => void open(detail.id, detail.unit)}>초안 다시 만들기</button>
              <button type="button" className={button} disabled={busy || included === 0} onClick={() => void post('check_edition')}>범위 검사</button>
              <button type="button" className={button} disabled={busy || included === 0 || detail.review.verdict !== 'proceed' && !check?.passed} onClick={() => void post('submit_edition')}>검수 대기로 보내기</button>
              <Link className={`${button} inline-flex items-center`} href={`/admin/play/curation?tab=books&bundle=${detail.id}#play-bundle`}>이 책 꾸러미 만들기</Link>
            </div>
            {detail.review.verdict === 'check' ? <p className="text-sm">내용 확인 판정 책은 범위 검사를 통과하고 이유를 직접 확인한 뒤 보냅니다.</p> : null}
            {check ? <p className="text-sm" data-edition-check={check.passed ? 'pass' : 'fail'}>{check.passed ? `통과 · ${check.wordCount}낱말` : `실패: ${check.issues.join(' / ')}`}</p> : null}
          </>}
        </>}
      </div>
    </div>
  </section>
}
