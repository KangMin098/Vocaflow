// apps/web/src/app/admin/play/PlayBookShelf.tsx
'use client'
// 「도서 선반」 — 유닛 → 카탈로그 후보 → (은행 책) 아는 낱말 비율·판 추천 → 판 검사·검수 대기 → 검수.
// 주문은 기존 그림책 주문 경로(/admin/curation StoryWeaver ID)로 넘긴다. 비율·추천은 조회 때 계산(저장 없음).
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { track } from '@/lib/analytics/client'
import { curationHref } from '@/lib/admin/curation-view'
import type { ShelfCandidate } from '@/lib/play-factory/book-shelf'
import type { EditionRow, ShelfBookFit } from '@/lib/play-factory/book-shelf-server'
import type { PlayEditionCheck } from '@vocaflow/library-pipeline/story'

const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const UNITS: [string, string][] = [['sky-things', '하늘과 물건'], ['colors', '색깔'], ['numbers', '숫자'], ['animals', '동물']]
const CHOICE: Record<string, string> = { original: '원문', play_edition: 'Play 판', picture_walk: '그림 산책' }
const STATUS: Record<string, string> = { in_review: '검수 대기', approved: '승인', rejected: '반려', retired: '내림' }

function editionTemplate(fit: ShelfBookFit, unit: string) {
  return JSON.stringify({ schema: 'vocaflow/play-edition@1', kind: fit.recommend === 'picture_walk' ? 'picture_walk' : 'play_edition', book_id: fit.bookId, target_unit: unit, title: fit.title, pages: [{ illustration: 0, text: '', point: [] }] }, null, 2)
}

/** initialBookId — 큐레이션 보드의 「Play 판 만들기·검수」 링크가 넘긴 은행 책을 바로 잰다. */
export function PlayBookShelf({ initialBookId = null }: { initialBookId?: string | null } = {}) {
  const [unit, setUnit] = useState('sky-things')
  const [candidates, setCandidates] = useState<ShelfCandidate[] | null>(null)
  const [fit, setFit] = useState<ShelfBookFit | null>(null)
  const [editions, setEditions] = useState<(EditionRow & { book_title: string })[]>([])
  const [editionJson, setEditionJson] = useState('')
  const [check, setCheck] = useState<PlayEditionCheck | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)

  async function guarded(name: 'shelf_search' | 'shelf_measure' | 'check_edition' | 'submit_edition' | 'edition_review', work: () => Promise<void>) {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setNotice('')
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: name } })
    try {
      await work()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : '처리 실패')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  async function getJson(url: string, init?: RequestInit) {
    const r = await fetch(url, { cache: 'no-store', ...init })
    const data = await r.json()
    if (!r.ok && !data.check) throw new Error(data.error ?? '요청 실패')
    return data
  }
  const loadEditions = async () => setEditions((await getJson('/api/admin/play/shelf?editions=1')).editions)
  useEffect(() => { void loadEditions().catch(() => setNotice('판 목록을 읽지 못했습니다. DB 준비 상태를 확인하세요.')) }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 첫 진입 때 한 번만 잰다
  useEffect(() => { if (initialBookId) void measure(initialBookId) }, [initialBookId])

  const loadShelf = () => guarded('shelf_search', async () => {
    setFit(null)
    const data = await getJson(`/api/admin/play/shelf?unit=${encodeURIComponent(unit)}`)
    setCandidates(data.candidates)
  })
  const measure = (bookId: string) => guarded('shelf_measure', async () => {
    const data = await getJson(`/api/admin/play/shelf?unit=${encodeURIComponent(unit)}&book=${bookId}`)
    setFit(data.fit)
    if (data.fit.recommend !== 'original') setEditionJson(editionTemplate(data.fit, unit))
  })
  const post = (action: 'check_edition' | 'submit_edition') => guarded(action, async () => {
    let artifact: unknown
    try { artifact = JSON.parse(editionJson) } catch { throw new Error('판 JSON을 확인하세요.') }
    const data = await getJson('/api/admin/play/shelf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, artifact }) })
    setCheck(data.check)
    if (action === 'submit_edition' && data.edition) { setNotice(`검수 대기로 보냈습니다 · r${data.edition.revision}`); await loadEditions() }
  })
  const review = (id: string, decision: 'approved' | 'rejected') => guarded('edition_review', async () => {
    await getJson('/api/admin/play/shelf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'review_edition', id, decision, note: notes[id] ?? '' }) })
    setNotice(decision === 'approved' ? '판을 승인했습니다.' : '판을 반려했습니다.')
    await loadEditions()
  })

  return (
    <section aria-labelledby="play-shelf" className="space-y-4 rounded-lg border border-[var(--bd)] p-4 break-keep">
      <h2 id="play-shelf" className="text-lg font-semibold">도서 선반</h2>
      <p className="text-sm text-[var(--t2)]">유닛의 낱말·주제·레벨로 StoryWeaver 카탈로그 후보를 봅니다. 은행에 있는 책은 아는 낱말 비율로 판을 추천합니다(조회 때 계산, 저장하지 않음).</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-sm"><span className="block">유닛</span>
          <select className={button} value={unit} disabled={busy} onChange={(e) => { setUnit(e.target.value); setCandidates(null); setFit(null) }}>
            {UNITS.map(([id, label]) => <option key={id} value={id}>{label} ({id})</option>)}
          </select>
        </label>
        <button className={button} disabled={busy} onClick={() => void loadShelf()}>후보 보기</button>
      </div>
      <p role="status" className="min-h-6 text-sm text-[var(--t2)]">{notice}</p>
      {candidates && (candidates.length === 0 ? <p className="text-sm">맞는 후보가 없습니다. 카탈로그 동기화(sw-sync) 결과를 확인하세요.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <caption className="sr-only">유닛 후보 책</caption>
          <thead><tr><th scope="col" className="p-2">책</th><th scope="col" className="p-2">레벨</th><th scope="col" className="p-2">겹치는 낱말</th><th scope="col" className="p-2">주제</th><th scope="col" className="p-2">읽음</th><th scope="col" className="p-2">한국어 판</th><th scope="col" className="p-2">다음</th></tr></thead>
          <tbody>{candidates.map((c) => (
            <tr key={c.sourceId} className="border-t border-[var(--bd)]">
              <td className="p-2"><span className="font-medium">{c.title}</span><span className="block text-xs text-[var(--t2)]">{c.derivation === 'original' ? 'Original' : '파생'} · {c.sourceId}</span></td>
              <td className="p-2">{c.level === '5' ? 'Emergent' : `Level ${c.level}`}</td>
              <td className="p-2">{c.wordHits.join(', ') || '—'}</td>
              <td className="p-2">{c.categoryHits.join(', ') || '—'}</td>
              <td className="p-2 tabular-nums">{c.reads.toLocaleString()}</td>
              <td className="p-2 tabular-nums">{c.koreanEditions}</td>
              <td className="p-2">{c.bookId
                ? <button className={button} disabled={busy} onClick={() => void measure(c.bookId!)}>수준 측정</button>
                : <Link className={button} href={curationHref(new URLSearchParams({ sw: c.sourceId }), 'collect', 'storyweaver')}>주문하기</Link>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ))}
      {fit && (
        <div className="space-y-2 rounded-lg bg-[var(--bg2)] p-4 text-sm">
          <h3 className="font-semibold">{fit.title}</h3>
          <p>아는 낱말 {Math.round(fit.knownRatio * 100)}% ({fit.knownTokens}/{fit.tokens} 내용어 토큰) · 유닛 낱말 {fit.unitHits.join(', ') || '없음'} · 추천 <strong>{CHOICE[fit.recommend]}</strong></p>
          {fit.adaptationBlocked && <p>개작 불가: {fit.adaptationBlocked}</p>}
          {fit.ageBand !== 'kids' && <p>아이 적합성 검수 전입니다. 판 등록 전에 연령 검수를 마치세요.</p>}
          {fit.unknown.length > 0 && <p>모르는 낱말: {fit.unknown.map((u) => `${u.lemma}×${u.frequency}`).join(', ')}</p>}
        </div>
      )}
      <fieldset className="space-y-2 rounded-lg border border-[var(--bd)] p-4">
        <legend className="px-2 font-semibold">판 검사 · 검수 대기</legend>
        <p className="text-sm text-[var(--t2)]">쪽마다 원문 삽화 번호·새로 쓴 글·가리킬 낱말을 적습니다. 원문 문장을 옮기지 않습니다. Play 낱말 범위 밖 낱말이 하나라도 있으면 보낼 수 없습니다.</p>
        <textarea aria-label="판 JSON" className="min-h-48 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] p-3 font-mono text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" value={editionJson} disabled={busy} onChange={(e) => setEditionJson(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={busy || !editionJson} onClick={() => void post('check_edition')}>범위 검사</button>
          <button className={button} disabled={busy || !editionJson} onClick={() => void post('submit_edition')}>검수 대기로 보내기</button>
        </div>
        {check && <p className="text-sm">{check.passed ? `통과 · ${check.wordCount}낱말` : `실패: ${check.issues.join(' / ')}`}</p>}
      </fieldset>
      <div className="space-y-2">
        <h3 className="font-semibold">판 목록</h3>
        {editions.length === 0 ? <p className="text-sm">아직 판이 없습니다.</p> : editions.map((e) => (
          <div key={e.id} className="space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
            <p><strong>{e.book_title}</strong> · {CHOICE[e.kind]} r{e.revision} · {e.target_unit} · {STATUS[e.status] ?? e.status} · {e.artifact.pages.length}쪽</p>
            <ol className="list-decimal pl-5">{e.artifact.pages.map((p, i) => <li key={i}>[{p.illustration}] {p.text || '(글 없음)'}{p.point.length ? ` — ${p.point.join(', ')}` : ''}</li>)}</ol>
            {e.status === 'in_review' && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex-1 space-y-1"><span className="block">검수 근거(제작자와 다른 계정)</span>
                  <input className={`${button} w-full`} value={notes[e.id] ?? ''} disabled={busy} onChange={(ev) => setNotes({ ...notes, [e.id]: ev.target.value })} />
                </label>
                <button className={button} disabled={busy || !(notes[e.id] ?? '').trim()} onClick={() => void review(e.id, 'approved')}>승인</button>
                <button className={button} disabled={busy || !(notes[e.id] ?? '').trim()} onClick={() => void review(e.id, 'rejected')}>반려</button>
              </div>
            )}
            {e.review_note && <p className="text-[var(--t2)]">검수: {e.review_note}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}
