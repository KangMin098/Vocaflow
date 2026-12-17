// apps/web/src/app/admin/play/PlayBookBundleEditor.tsx
'use client'
// 「책 꾸러미」 편집 — 설계서 3.1 일곱 요소. 원문 책 글은 바꾸지 않고, 꾸러미 글(질문·미션·카드)은 자체 집필한다.
// 수업안 본문을 불러오거나 붙이는 기능은 두지 않는다. 검사 → 저장 → 검수 대기 → 다른 계정 검수.
import { useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics/client'
import { TRY_KINDS, bundleTemplate, type BundleCheck, type PlayBookBundleElements } from '@/lib/play-factory/book-bundle'
import type { BundleRow } from '@/lib/play-factory/book-shelf-server'
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { carryNotesConfirmation } from '@/lib/play-factory/guide-review'
import { GuideEditor } from './guide/GuideEditor'
import { GuidePreview } from './guide/GuidePreview'
import { DevReleasePanel } from './guide/DevReleasePanel'
import { GuideReviewPanel } from './guide/GuideReviewPanel'

type Interaction = 'bundle_book' | 'check_bundle' | 'save_bundle' | 'submit_bundle' | 'bundle_review'

/** 서버가 정한 제작자·검수 기록·내용 개정만 편집 중인 guide 에 옮긴다(내용은 편집 중인 값 유지). */
function withServerGuideMeta(local: PlayGuidePack | undefined, saved: PlayGuidePack | undefined): PlayGuidePack | undefined {
  if (!local) return saved
  if (!saved) return local
  // 쪽 주석 확정은 서버 기록 — 편집 중인 주석이 저장된 것과 같을 때만 잇는다.
  const notes = carryNotesConfirmation(saved.page_notes, local.page_notes)
  return { ...local, producer: saved.producer, reviews: saved.reviews, contentRevision: saved.contentRevision, ...(notes ? { page_notes: notes } : {}) }
}
interface BookPages { replaceAudio?: boolean; proposedQuestions?: PlayBookBundleElements['motto_questions']; id: string; title: string; ageBand: string | null; pages: { image: string; text: string }[]; storyWords?: string[] }

const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const TRY_LABEL: Record<string, string> = { hidden_picture: '숨은그림', order: '순서 놓기', repeat: '따라 말하기' }
const STATUS: Record<string, string> = { draft: '초안', in_review: '검수 대기', approved: '승인', rejected: '반려', retired: '내림' }

/** initialBookId — 큐레이션 보드의 「꾸러미 만들기·검수」 링크가 넘긴 책을 바로 연다(기존 개정이 있으면 그 개정). */
export function PlayBookBundleEditor({ initialBookId = null }: { initialBookId?: string | null } = {}) {
  const [bookId, setBookId] = useState(initialBookId ?? '')
  const [book, setBook] = useState<BookPages | null>(null)
  const [el, setEl] = useState<PlayBookBundleElements>(bundleTemplate())
  const [revision, setRevision] = useState(0)
  const [check, setCheck] = useState<BundleCheck | null>(null)
  const [bundles, setBundles] = useState<(BundleRow & { book_title: string })[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)

  async function guarded(name: Interaction, work: () => Promise<void>) {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setNotice('')
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: name } })
    try { await work() } catch (e) { setNotice(e instanceof Error ? e.message : '처리 실패') } finally { sending.current = false; setBusy(false) }
  }
  async function getJson(url: string, init?: RequestInit) {
    const r = await fetch(url, { cache: 'no-store', ...init })
    const data = await r.json()
    if (!r.ok && !data.check) throw new Error(data.error ?? '요청 실패')
    return data
  }
  const loadBundles = async () => {
    const list: (BundleRow & { book_title: string })[] = (await getJson('/api/admin/play/shelf?bundles=1')).bundles
    setBundles(list)
    return list
  }
  useEffect(() => {
    void loadBundles().then((list) => {
      if (!initialBookId) return
      const mine = list.filter((b) => b.book_id === initialBookId && !b.edition_id).sort((x, y) => y.revision - x.revision)[0]
      void openBook(initialBookId, mine)
    }).catch(() => setNotice('꾸러미 목록을 읽지 못했습니다.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 첫 진입 때 한 번만 연다
  }, [initialBookId])

  const openBook = (id: string, existing?: BundleRow) => guarded('bundle_book', async () => {
    const data = await getJson(`/api/admin/play/shelf?bundle_book=${encodeURIComponent(id.trim())}`)
    setBook({ ...data.book, replaceAudio: data.replaceAudio, proposedQuestions: data.proposedQuestions })
    setBookId(data.book.id)
    const current: BundleRow | null = existing?.edition_id ? existing : data.bundle
    if (!existing?.edition_id) setBundles(prev => [
      ...(current ? [{ ...current, book_title: data.book.title }] : []),
      ...prev.filter(row => row.book_id !== data.book.id || row.edition_id),
    ])
    setEl(current?.elements ?? bundleTemplate())
    setRevision(current?.revision ?? 0)
    setCheck(null)
  })
  const post = (action: 'check_bundle' | 'save_bundle' | 'submit_bundle') => guarded(action, async () => {
    const data = await getJson('/api/admin/play/shelf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, book_id: book?.id, revision, elements: el }) })
    setCheck(data.check)
    if (data.bundle) {
      setRevision(data.bundle.revision)
      setEl((prev) => ({ ...prev, ...(prev.guide || data.bundle.elements?.guide ? { guide: withServerGuideMeta(prev.guide, data.bundle.elements?.guide) } : {}) }))
      setNotice(action === 'submit_bundle' ? `검수 대기로 보냈습니다 · r${data.bundle.revision}` : `초안을 저장했습니다 · r${data.bundle.revision}`)
      await loadBundles()
    }
  })
  const review = (b: BundleRow, decision: 'approved' | 'rejected') => guarded('bundle_review', async () => {
    await getJson('/api/admin/play/shelf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'review_bundle', id: b.id, revision: b.revision, decision, note: notes[b.id] ?? '' }) })
    setNotice(decision === 'approved' ? '꾸러미를 승인했습니다.' : '꾸러미를 반려했습니다.')
    await loadBundles()
  })

  const set = (patch: Partial<PlayBookBundleElements>) => setEl({ ...el, ...patch })
  const needsReplacement = !!book?.proposedQuestions && !!book?.replaceAudio && el.motto_questions !== book.proposedQuestions
  const savedRow = book ? bundles.find((b) => b.book_id === book.id && !b.edition_id && b.revision === revision) : undefined
  const afterGuideReview = async () => {
    const list = await loadBundles()
    const row = list.find((b) => b.id === savedRow?.id)
    if (!row) return
    setRevision(row.revision)
    setEl((prev) => ({ ...prev, guide: withServerGuideMeta(prev.guide, row.elements.guide) }))
  }
  const confirmNotes = async () => {
    if (!savedRow) throw new Error('초안을 먼저 저장하세요')
    await getJson('/api/admin/play/shelf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirm_page_notes', id: savedRow.id, revision: savedRow.revision }) })
    await afterGuideReview()
  }
  const pageCount = book?.pages.length ?? 0
  const pageOptions = Array.from({ length: pageCount }, (_, i) => <option key={i} value={i}>{i + 1}쪽</option>)

  return (
    <section aria-labelledby="play-bundle" className="space-y-4 rounded-lg border border-[var(--bd)] p-4 break-keep">
      <h2 id="play-bundle" className="text-lg font-semibold">책 꾸러미</h2>
      <p className="text-sm text-[var(--t2)]">책 한 권을 일곱 요소로 씁니다. 이야기는 원문 그대로이고, 질문·미션·대화 카드는 새로 씁니다. 수업안 문장은 옮기지 않습니다.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-72 flex-1 space-y-1 text-sm"><span className="block">책 id(은행 library_books)</span>
          <input className={input} value={bookId} disabled={busy} onChange={(e) => setBookId(e.target.value)} />
        </label>
        <button className={button} disabled={busy || !bookId.trim()} onClick={() => void openBook(bookId)}>책 불러오기</button>
      </div>
      <p role="status" className="min-h-6 text-sm text-[var(--t2)]">{notice}</p>

      {book && (
        <div className="space-y-4">
          <h3 className="font-semibold">{book.title} · {pageCount}쪽 · r{revision}{book.ageBand !== 'kids' && ' · 아이용 지정 전(저장 불가)'}</h3>
          {book.replaceAudio && !book.proposedQuestions && <p role="status">검수에서 반려된 질문이 있습니다. 새 음성 검사 후 교체할 수 있습니다.</p>}
          {(el.motto_questions ?? book.proposedQuestions)?.length === 3 && (
            <details className="rounded-lg border border-[var(--bd)] p-3 text-sm">
              <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">오늘의 책 · 영어 질문 3개 {needsReplacement ? '교체안 검토' : el.motto_questions ? '편집 중' : '제안 검토'}</summary>
              {(needsReplacement ? book.proposedQuestions : el.motto_questions ?? book.proposedQuestions)?.map((q, i) => (
                <div key={i} className="my-3 space-y-1">
                  <p lang="en">{i + 1}. {q.prompt}</p>
                  <audio controls preload="none" src={q.promptAudio} aria-label={q.prompt} />
                  <p>{q.choices.map(c => (book.pages.findIndex(p => p.image === c.image) + 1) + '쪽' + (q.answer === c.image ? ' (정답)' : '')).join(' · ')}</p>
                </div>
              ))}
              {(!el.motto_questions || needsReplacement) && <button type="button" className={button} disabled={busy} onClick={() => set({ motto_questions: book.proposedQuestions })}>세 질문을 편집본에 담기</button>}
            </details>
          )}
          <ol className="flex gap-2 overflow-x-auto pb-2" aria-label="원문 쪽">
            {book.pages.map((p, i) => (
              <li key={i} className="w-32 shrink-0 text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt={`${i + 1}쪽 원문 삽화`} className="h-20 w-32 rounded object-cover" />
                <span className="block font-semibold">{i + 1}쪽</span>
                <span lang="en" className="line-clamp-3 block">{p.text}</span>
              </li>
            ))}
          </ol>

          <fieldset className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
            <legend className="px-2 font-semibold">1. 여는 장면 · 2. 이야기</legend>
            <label className="space-y-1 text-sm"><span className="block">가렸다 보여 줄 쪽</span>
              <select className={input} value={el.opening.illustration} onChange={(e) => set({ opening: { ...el.opening, illustration: Number(e.target.value) } })}>{pageOptions}</select>
            </label>
            <label className="space-y-1 text-sm"><span className="block">그 쪽의 물건 낱말(책에 나온 낱말)</span>
              <input className={input} lang="en" value={el.opening.word} onChange={(e) => set({ opening: { ...el.opening, word: e.target.value } })} />
            </label>
            <p className="text-sm md:col-span-2">이야기: 원문 그대로 씁니다(개작 없음).</p>
          </fieldset>

          <fieldset className="space-y-2 rounded-lg border border-[var(--bd)] p-3">
            <legend className="px-2 font-semibold">3. 낱말 (3~6개, 쉼표로)</legend>
            <input aria-label="낱말 목록" className={input} lang="en" value={el.words.join(', ')} onChange={(e) => set({ words: e.target.value.split(',').map((w) => w.trim()).filter(Boolean) })} />
          </fieldset>

          <fieldset className="space-y-3 rounded-lg border border-[var(--bd)] p-3">
            <legend className="px-2 font-semibold">4. 이해 질문 (그림 고르기 2~3개)</legend>
            {el.questions.map((q, qi) => {
              const update = (patch: Partial<typeof q>) => set({ questions: el.questions.map((x, i) => (i === qi ? { ...x, ...patch } : x)) })
              return (
                <div key={qi} className="grid gap-2 md:grid-cols-[2fr_repeat(3,1fr)_auto]">
                  <label className="space-y-1 text-sm"><span className="block">질문 {qi + 1}(한국어)</span><input className={input} value={q.prompt_ko} onChange={(e) => update({ prompt_ko: e.target.value })} /></label>
                  {[0, 1, 2].map((ci) => (
                    <label key={ci} className="space-y-1 text-sm"><span className="block">그림 {ci + 1}{ci === q.answer ? ' (정답)' : ''}</span>
                      <select className={input} value={q.choices[ci] ?? ''} onChange={(e) => { const next = [...q.choices]; if (e.target.value === '') next.splice(ci); else next[ci] = Number(e.target.value); update({ choices: next.filter((n) => n !== undefined), answer: Math.min(q.answer, Math.max(0, next.length - 1)) }) }}>
                        {ci === 2 && <option value="">없음</option>}{pageOptions}
                      </select>
                    </label>
                  ))}
                  <label className="space-y-1 text-sm"><span className="block">정답</span>
                    <select className={input} value={q.answer} onChange={(e) => update({ answer: Number(e.target.value) })}>{q.choices.map((_, ci) => <option key={ci} value={ci}>그림 {ci + 1}</option>)}</select>
                  </label>
                </div>
              )
            })}
            <div className="flex gap-2">
              <button className={button} disabled={el.questions.length >= 3} onClick={() => set({ questions: [...el.questions, { prompt_ko: '', choices: [0, 1], answer: 0 }] })}>질문 추가</button>
              <button className={button} disabled={el.questions.length <= 2} onClick={() => set({ questions: el.questions.slice(0, -1) })}>마지막 질문 빼기</button>
            </div>
          </fieldset>

          <fieldset className="grid gap-3 rounded-lg border border-[var(--bd)] p-3 md:grid-cols-2">
            <legend className="px-2 font-semibold">5. 해 보기 · 6. 우리 집에서 · 7. 대화 카드</legend>
            <label className="space-y-1 text-sm"><span className="block">해 보기 종류</span>
              <select className={input} value={el.try.kind} onChange={(e) => set({ try: { ...el.try, kind: e.target.value as PlayBookBundleElements['try']['kind'] } })}>{TRY_KINDS.map((k) => <option key={k} value={k}>{TRY_LABEL[k]}</option>)}</select>
            </label>
            <label className="space-y-1 text-sm"><span className="block">해 보기 설명</span><input className={input} value={el.try.note_ko} onChange={(e) => set({ try: { ...el.try, note_ko: e.target.value } })} /></label>
            <label className="space-y-1 text-sm md:col-span-2"><span className="block">우리 집에서(보호자 한 줄 미션)</span><input className={input} value={el.home_mission_ko} onChange={(e) => set({ home_mission_ko: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="block">대화 카드 — 보호자 질문(한국어)</span><input className={input} value={el.talk_card.question_ko} onChange={(e) => set({ talk_card: { ...el.talk_card, question_ko: e.target.value } })} /></label>
            <label className="space-y-1 text-sm"><span className="block">대화 카드 — 아이 답(영어 한 문장)</span><input className={input} lang="en" value={el.talk_card.answer_en} onChange={(e) => set({ talk_card: { ...el.talk_card, answer_en: e.target.value } })} /></label>
          </fieldset>

          <GuideEditor guide={el.guide} onChange={(guide) => set({ guide })} pageCount={pageCount} pages={book.pages} storyWords={book.storyWords} savedGuide={savedRow?.elements.guide} onConfirmNotes={savedRow ? confirmNotes : undefined} guardian={el.guardian} level={el.level} disabled={busy} />
          {el.guide && (
            <div className="space-y-3 rounded-lg border border-[var(--bd)] p-3">
              <h3 className="font-semibold">세 판 미리보기</h3>
              <GuidePreview guide={el.guide} pageCount={pageCount} pages={book.pages} />
              {savedRow?.elements.guide
                ? <GuideReviewPanel bundleId={savedRow.id} bundleRevision={savedRow.revision} status={savedRow.status} guide={savedRow.elements.guide} elements={savedRow.elements} pages={book.pages} onReviewed={afterGuideReview} />
                : <p className="text-sm text-[var(--t2)]">이끎 검수는 초안을 저장한 뒤 다른 계정이 합니다.</p>}
              {savedRow?.elements.guide && <DevReleasePanel bundleId={savedRow.id} bundleRevision={savedRow.revision} onChanged={afterGuideReview} />}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={busy} onClick={() => void post('check_bundle')}>검사</button>
            <button className={button} disabled={busy} onClick={() => void post('save_bundle')}>초안 저장</button>
            <button className={button} disabled={busy} onClick={() => void post('submit_bundle')}>검수 대기로 보내기</button>
          </div>
          {check && <p className="text-sm" role="note">{check.passed ? '검사 통과' : `검사 실패: ${check.issues.join(' / ')}`}</p>}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold">꾸러미 목록</h3>
        {bundles.length === 0 ? <p className="text-sm">아직 꾸러미가 없습니다.</p> : bundles.map((b) => (
          <div key={b.id} className="space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
            <p><strong>{b.book_title}</strong> · r{b.revision} · {STATUS[b.status] ?? b.status} · 낱말 {b.elements.words.join(', ')}</p>
            <p>질문 {b.elements.questions.length}개 · 해 보기 {TRY_LABEL[b.elements.try.kind] ?? b.elements.try.kind} · 미션 「{b.elements.home_mission_ko}」 · 카드 「{b.elements.talk_card.question_ko}」 → <span lang="en">{b.elements.talk_card.answer_en}</span></p>
            <div className="flex flex-wrap gap-2">
              <button className={button} disabled={busy} onClick={() => void openBook(b.book_id, b)}>편집</button>
            </div>
            {b.status === 'in_review' && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex-1 space-y-1"><span className="block">검수 근거(제작자와 다른 계정{b.elements.guide ? ' · 이끎 발행 관문을 넘어야 승인됩니다' : ''})</span>
                  <input className={input} value={notes[b.id] ?? ''} disabled={busy} onChange={(ev) => setNotes({ ...notes, [b.id]: ev.target.value })} />
                </label>
                <button className={button} disabled={busy || !(notes[b.id] ?? '').trim()} onClick={() => void review(b, 'approved')}>승인</button>
                <button className={button} disabled={busy || !(notes[b.id] ?? '').trim()} onClick={() => void review(b, 'rejected')}>반려</button>
              </div>
            )}
            {b.review_note && <p className="text-[var(--t2)]">검수: {b.review_note}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}
