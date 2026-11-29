// apps/web/src/components/admin/curation/BookIllustrationProduction.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import {
  blankIllustrationCheckpoint,
  createIllustrationBatch,
  illustrationFilmDirection,
  illustrationPageKey,
  illustrationProfile,
  illustrationTypesetLayout,
  ILLUSTRATION_AGE_REFERENCE_LIMIT,
  ILLUSTRATION_BATCH_LIMIT,
  ILLUSTRATION_QUALITY_STANDARD,
  parseIllustrationCheckpoint,
  printedIllustrationPage,
  removeIllustrationCharacter,
  saveIllustrationCharacter,
  saveIllustrationReview,
  savePrintedIllustrationPage,
  savedPrintedIllustrationPages,
  type IllustrationBook,
  type IllustrationCharacter,
  type IllustrationCheckpoint,
} from '@/lib/library/illustration-production'
import type { ChapterContent } from '@/lib/library/reader-queries'

const inputClass = 'block min-h-11 w-full rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
const buttonClass = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-semibold text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] aria-pressed:border-[var(--p)] aria-pressed:bg-[var(--bg2)] disabled:cursor-not-allowed disabled:opacity-50'
const emptyCast: IllustrationCharacter = { id: '', name: '', traits: '', wardrobe: '', reference: '' }

const castFields = [
  { field: 'id', label: '인물 ID', hint: 'watson', limit: 40 },
  { field: 'name', label: '이름', hint: '왓슨', limit: 80 },
  { field: 'traits', label: '기본 나이대·식별 특징', hint: '30대 초반, 긴 얼굴, 짙은 콧수염, 물결 머리', limit: 420 },
  { field: 'wardrobe', label: '복장·시기', hint: '1장, 갈색 재킷과 와인색 크라바트', limit: 200 },
  { field: 'reference', label: '기준 이미지 경로', hint: 'assets/cast/watson-v1.webp', limit: 240 },
] as const

const ageReferenceFields = [
  { field: 'stage', label: '원문 시점과 나이대', hint: '어린 시절 회상 · 10대', limit: 80 },
  { field: 'sourceBasis', label: '원문 근거', hint: '2장 회상. 나이는 원문에 명시되지 않아 추정.', limit: 240 },
  { field: 'reference', label: '시점별 이미지 경로', hint: 'assets/cast/childhood.webp', limit: 240 },
] as const

function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function BookIllustrationProduction({ book, chapter }: { book: IllustrationBook; chapter: ChapterContent }) {
  const [open, setOpen] = useState(false)
  return (
    <details id="illustration-production" onToggle={(event) => setOpen(event.currentTarget.open)} className="scroll-mt-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)]">
      <summary className="min-h-11 cursor-pointer rounded-[var(--r-lg)] px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--p)]">
        삽화 제작
      </summary>
      {open && (chapter.content_hash ? <ProductionFields key={book.id} book={book} chapter={chapter} /> : (
        <p role="status" className="px-4 pb-4 text-sm text-[var(--t2)]">원문 버전을 확인할 수 없습니다. 장을 다시 불러오세요.</p>
      ))}
    </details>
  )
}

function ProductionFields({ book, chapter }: { book: IllustrationBook; chapter: ChapterContent }) {
  const storageKey = `vocaflow:illustration-production:${book.id}`
  const [checkpoint, setCheckpoint] = useState(() => blankIllustrationCheckpoint(book.id))
  const [loaded, setLoaded] = useState(false)
  const [basis, setBasis] = useState<'typeset' | 'print'>('print')
  const [castDraft, setCastDraft] = useState(emptyCast)
  const ageReferences = castDraft.ageReferences ?? []
  const [editing, setEditing] = useState<string | null>(null)
  const [withoutCast, setWithoutCast] = useState(false)
  const [printDraft, setPrintDraft] = useState({ label: '', first: '', last: '' })
  const [selection, setSelection] = useState<{ scope: string; keys: string[] } | null>(null)
  const [preview, setPreview] = useState('')
  const [reviewAsset, setReviewAsset] = useState('')
  const [readerValue, setReaderValue] = useState('')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const typesetLayout = useMemo(() => basis === 'typeset' ? illustrationTypesetLayout(book, chapter, checkpoint) : null, [basis, book, chapter, checkpoint])
  const profile = typesetLayout?.profile ?? illustrationProfile(book.level!, book.genre!, book.tags ?? [])
  const printPages = useMemo(() => savedPrintedIllustrationPages(checkpoint, chapter), [checkpoint, chapter])
  const pages = basis === 'print' ? printPages : typesetLayout?.pages ?? []
  const scope = `${chapter.content_hash}:${chapter.chapter_idx}:${basis}:${checkpoint.castVersion}`
  const reviewed = new Map(checkpoint.reviewed.map(record => [record.key, record]))
  const entries = pages.map((page) => ({ page, key: illustrationPageKey(chapter, page, checkpoint.castVersion) }))
  const pending = entries.filter(({ key }) => !reviewed.has(key))
  const viewed = entries.find(({ key }) => key === preview) ?? pending[0] ?? entries[0]
  const selected = selection?.scope === scope
    ? pending.filter(({ key }) => selection.keys.includes(key))
    : pending.slice(0, ILLUSTRATION_BATCH_LIMIT)

  useEffect(() => { setReviewAsset(''); setReaderValue('') }, [viewed?.key])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) setCheckpoint(parseIllustrationCheckpoint(saved, book.id))
    } catch {
      setMessage({ error: true, text: '이 브라우저의 작업 기록을 열 수 없습니다. 백업 JSON을 불러올 수 있습니다.' })
    }
    setLoaded(true)
  }, [book.id, storageKey])

  function report(error: unknown) {
    setMessage({ error: true, text: error instanceof Error ? error.message : '작업을 마치지 못했습니다.' })
  }

  function save(next: IllustrationCheckpoint, text: string) {
    setCheckpoint(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setMessage({ text, error: false })
    } catch {
      setMessage({ text: '브라우저 저장에 실패했습니다. 현재 작업 기록을 JSON으로 내려받으세요.', error: true })
    }
  }

  function addPrintPage(event: React.FormEvent) {
    event.preventDefault()
    try {
      const page = printedIllustrationPage(chapter, printDraft.label, printDraft.first, printDraft.last)
      const next = savePrintedIllustrationPage(checkpoint, chapter, page)
      save(next, `${page.label} · ${page.words.toLocaleString()}단어를 확인했습니다.`)
      setPreview(illustrationPageKey(chapter, page, checkpoint.castVersion))
      setPrintDraft({ label: '', first: '', last: '' })
    } catch (error) {
      report(error)
    }
  }

  function updateCast(event: React.FormEvent) {
    event.preventDefault()
    try {
      const next = saveIllustrationCharacter(checkpoint, castDraft)
      save(next, '인물 기준을 저장했습니다.')
      setCastDraft(emptyCast)
      setEditing(null)
    } catch (error) {
      report(error)
    }
  }

  function exportBatch() {
    try {
      const batch = createIllustrationBatch(book, chapter, selected.map(({ page }) => page), checkpoint, withoutCast && checkpoint.cast.length === 0)
      downloadJson(`illustration-${book.id}-ch${chapter.chapter_idx}.json`, batch)
      setMessage({ text: `${batch.jobs.length}쪽의 Codex 작업 파일을 내려받았습니다.`, error: false })
    } catch (error) {
      report(error)
    }
  }

  function recordReview(event: React.FormEvent) {
    event.preventDefault()
    try {
      if (!viewed) return
      save(saveIllustrationReview(checkpoint, chapter, viewed.page, reviewAsset, readerValue), `${viewed.page.label}의 검수를 기록했습니다.`)
      setReviewAsset('')
      setReaderValue('')
    } catch (error) {
      report(error)
    }
  }

  if (!loaded) return <p className="px-4 pb-4 text-sm text-[var(--t2)]">작업 기록 확인 중</p>

  return (
    <div className="flex flex-col gap-5 border-t border-[var(--bd)] p-4 text-sm text-[var(--t1)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-semibold">{chapter.chapter_idx}장 · {book.genre} · V{book.level}</p>
          <p className="break-keep text-[var(--t2)]">정적 {profile.diagram ? 'SVG 도표' : '회화 삽화'} · {profile.genreFocus.label} · 쪽당 한 그림</p>
          <p className="break-keep text-[var(--t2)]">왼쪽 전면 삽화 · 오른쪽 원문. {profile.style}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} onClick={() => downloadJson(`illustration-${book.id}-checkpoint.json`, checkpoint)}>작업 기록 백업</button>
          <label className={buttonClass + ' cursor-pointer focus-within:ring-2 focus-within:ring-[var(--p)]'}>
            작업 기록 불러오기
            <input
              className="sr-only" type="file" accept=".json,application/json"
              onChange={async (event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (!file) return
                try {
                  if (file.size > 2_000_000) throw new Error('작업 기록 파일이 너무 큽니다.')
                  save(parseIllustrationCheckpoint(await file.text(), book.id), '이 도서의 작업 기록을 불러왔습니다.')
                  setSelection(null)
                  setPreview('')
                } catch (error) {
                  report(error)
                }
              }}
            />
          </label>
        </div>
      </div>

      <details className="rounded-[var(--r-md)] border border-[var(--bd)] p-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">삽화 생성·검수 기준</summary>
        <p className="break-keep text-[var(--t2)]">{ILLUSTRATION_QUALITY_STANDARD.goal}</p>
        <dl className="mt-3 space-y-3">
          {ILLUSTRATION_QUALITY_STANDARD.criteria.map(criterion => (
            <div key={criterion.id}><dt className="font-semibold">{criterion.title}</dt><dd className="break-keep text-[var(--t2)]">{criterion.direction}</dd></div>
          ))}
        </dl>
        {!profile.diagram && (
          <p className="mt-3 break-keep text-[var(--t2)]">{illustrationFilmDirection(checkpoint)}</p>
        )}
        <p className="mt-3 break-keep text-[var(--t2)]">{ILLUSTRATION_QUALITY_STANDARD.sourceRecovery}</p>
        <p className="mt-2 break-keep text-[var(--t2)]">{ILLUSTRATION_QUALITY_STANDARD.workflow}</p>
      </details>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">페이지 기준</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} aria-pressed={basis === 'print'} onClick={() => setBasis('print')}>인쇄 쪽</button>
          <button type="button" className={buttonClass} aria-pressed={basis === 'typeset'} onClick={() => setBasis('typeset')}>페이지 표시 없는 원문의 조판</button>
        </div>
        <p className="break-keep text-[var(--t2)]">{basis === 'print'
          ? '판본의 처음·끝 구절로 쪽을 고정합니다.'
          : `${profile.label} · 목표 ${profile.target}단어 · 편집 범위 ${profile.min}–${profile.max}단어. 실제 글의 문단·문장이나 운문 단위를 우선합니다.`}</p>
        {typesetLayout?.preserved && <p role="status" className="break-keep text-[var(--t2)]">이 원문 버전에서 검수한 쪽이 있어 이전 조판을 이어갑니다.</p>}
        {basis === 'print' && (
          <form onSubmit={addPrintPage} className="grid items-end gap-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
            {([{ field: 'label', label: '판본·쪽', hint: '1891 Ward, Lock · 14쪽', limit: 160 }, { field: 'first', label: '첫 원문 구절', hint: '본문에서 복사', limit: 400 }, { field: 'last', label: '끝 원문 구절', hint: '본문에서 복사', limit: 400 }] as const).map(({ field, label, hint, limit }) => (
              <label key={field} className="space-y-1">{label}<input className={inputClass} value={printDraft[field]} onChange={(event) => setPrintDraft({ ...printDraft, [field]: event.target.value })} placeholder={hint} maxLength={limit} required /></label>
            ))}
            <button type="submit" className={buttonClass}>쪽 저장</button>
          </form>
        )}
      </fieldset>

      <details className="rounded-[var(--r-md)] border border-[var(--bd)] p-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">반복 인물 기준 · {checkpoint.cast.length}명</summary>
        {checkpoint.cast.length > 0 && (
          <ul className="mb-3 divide-y divide-[var(--bd)]">
            {checkpoint.cast.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="font-semibold">{entry.name} · {entry.id}</p><p className="break-all text-[var(--t2)]">{entry.reference}</p>
                  {!!entry.ageReferences?.length && <p className="break-keep text-[var(--t2)]">{entry.ageReferences.map(({ stage }) => stage).join(' · ')}</p>}
                </div>
                <div className="flex gap-2">
                  <button className={buttonClass} type="button" onClick={() => { setCastDraft(entry); setEditing(entry.id) }} aria-label={`${entry.name} 기준 수정`}>수정</button>
                  <button className={buttonClass} type="button" onClick={() => {
                    save(removeIllustrationCharacter(checkpoint, entry.id), '인물 기준에서 제외했습니다.')
                    if (editing === entry.id) { setCastDraft(emptyCast); setEditing(null) }
                  }} aria-label={`${entry.name} 기준 제외`}>제외</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form className="grid items-end gap-2 md:grid-cols-2" onSubmit={updateCast}>
          {castFields.map(({ field, label, hint, limit }) => (
            <label key={field} className="space-y-1">{label}
              <input className={inputClass} value={castDraft[field]} onChange={(event) => setCastDraft({ ...castDraft, [field]: event.target.value })}
                placeholder={hint} maxLength={limit} required readOnly={field === 'id' && editing != null} />
            </label>
          ))}
          <details className="md:col-span-2">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">나이대별 참조 · {ageReferences.length}개</summary>
            <div className="space-y-2">
              <p className="break-keep text-[var(--t2)]">회상이나 성장으로 나이가 뚜렷이 달라질 때 같은 인물에 시점별 이미지를 연결합니다.</p>
              {ageReferences.map((variant, index) => (
                <div key={index} className="grid items-end gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] p-2 sm:grid-cols-[1fr_2fr_2fr_auto]">
                  {ageReferenceFields.map(({ field, label, hint, limit }) => (
                    <label key={field} className="space-y-1">{label}
                      <input className={inputClass} value={variant[field]} onChange={(event) => setCastDraft({ ...castDraft, ageReferences: ageReferences.map((item, position) => position === index ? { ...item, [field]: event.target.value } : item) })}
                        placeholder={hint} maxLength={limit} />
                    </label>
                  ))}
                  <button type="button" className={buttonClass} aria-label={`나이대 참조 ${index + 1} 제외`} onClick={() => setCastDraft({ ...castDraft, ageReferences: ageReferences.filter((_, position) => index !== position) })}>제외</button>
                </div>
              ))}
              <button type="button" className={buttonClass} disabled={ageReferences.length >= ILLUSTRATION_AGE_REFERENCE_LIMIT}
                onClick={() => setCastDraft({ ...castDraft, ageReferences: [...ageReferences, { stage: '', sourceBasis: '', reference: '' }] })}>시점 추가</button>
            </div>
          </details>
          <div className="flex gap-2">
            <button type="submit" className={buttonClass}>{editing ? '인물 기준 갱신' : '인물 기준 저장'}</button>
            {editing && <button type="button" className={buttonClass} onClick={() => { setCastDraft(emptyCast); setEditing(null) }}>취소</button>}
          </div>
        </form>
      </details>

      {entries.length > 0 && (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
          <section className="space-y-2" aria-label="작업할 페이지">
            <p className="font-semibold">미검수 {pending.length}쪽 · 선택 {selected.length}쪽</p>
            <div className="max-h-64 overflow-auto rounded-[var(--r-sm)] border border-[var(--bd)]">
              {entries.map(({ page, key }) => {
                const done = reviewed.has(key)
                const checked = selected.some((entry) => entry.key === key)
                return (
                  <div key={key} className="flex items-center gap-2 border-b border-[var(--bd)] px-2 last:border-0">
                    <label className="grid min-h-11 w-11 shrink-0 place-items-center">
                      <input type="checkbox" aria-label={`${page.label} 작업 선택`} checked={checked}
                        disabled={done || (!checked && selected.length >= ILLUSTRATION_BATCH_LIMIT)}
                        onChange={() => setSelection({ scope, keys: checked ? selected.filter((entry) => entry.key !== key).map((entry) => entry.key) : [...selected.map((entry) => entry.key), key] })}
                        className="size-4 accent-[var(--p)] focus-visible:ring-2 focus-visible:ring-[var(--p)]" />
                    </label>
                    <button type="button" aria-pressed={viewed?.key === key} onClick={() => setPreview(key)}
                      className="min-h-11 min-w-0 flex-1 break-keep text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{page.label} · {page.words}단어{done && ' · 검수 완료'}</button>
                  </div>
                )
              })}
            </div>
            {pending.length > 0 && <button type="button" className={buttonClass} onClick={() => setSelection(null)}>다음 미검수 쪽 선택</button>}
          </section>
          {viewed && (
            <section className="min-w-0 space-y-2" aria-label="선택 페이지의 원문과 검수">
              <p className="font-semibold">{viewed.page.label} · {viewed.page.words.toLocaleString()}단어</p>
              <div className="grid gap-2 xl:grid-cols-2">
                <ReviewArtwork key={viewed.key} />
                <div tabIndex={0} aria-label="선택 페이지 원문" lang="en" className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg2)] p-3 font-english focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{viewed.page.text}</div>
              </div>
              {reviewed.has(viewed.key) ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all text-[var(--t2)]">{reviewed.get(viewed.key)?.asset}</span>
                  {reviewed.get(viewed.key)?.review && <p className="w-full break-keep text-[var(--t2)]">책에 더하는 매력·재미: {reviewed.get(viewed.key)?.review?.readerValue}</p>}
                  <button type="button" className={buttonClass} onClick={() => save({ ...checkpoint, reviewed: checkpoint.reviewed.filter(({ key }) => key !== viewed.key) }, '미검수로 되돌렸습니다.')}>검수 취소</button>
                </div>
              ) : (
                <form onSubmit={recordReview} className="space-y-2">
                  <label className="block space-y-1">책에 더하는 매력·재미
                    <textarea className={inputClass} value={readerValue} onChange={event => setReaderValue(event.target.value)} maxLength={400} rows={2} placeholder="인물의 시선·관계, 긴장이나 유머 등 그림에서 보이는 요소를 한 문장으로" required />
                  </label>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-0 flex-1 space-y-1">검수한 삽화 경로
                      <input className={inputClass} placeholder="assets/scenes/ch1-p14.webp" value={reviewAsset} onChange={(event) => setReviewAsset(event.target.value)} maxLength={240} required />
                    </label>
                    <button type="submit" className={buttonClass}>검수 완료 기록</button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--bd)] pt-3">
        {!profile.diagram && checkpoint.cast.length === 0 && (
          <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" checked={withoutCast} onChange={(event) => setWithoutCast(event.target.checked)} className="accent-[var(--p)] focus-visible:ring-2 focus-visible:ring-[var(--p)]" />선택한 장면에 반복 인물이 없음</label>
        )}
        <button type="button" className={buttonClass + ' border-[var(--p)]'} onClick={exportBatch} disabled={selected.length === 0}>Codex 작업 파일 내려받기</button>
        {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'break-keep text-[var(--learn-error-ink)]' : 'break-keep text-[var(--t2)]'}>{message.text}</p>}
      </div>
    </div>
  )
}

function ReviewArtwork() {
  const [asset, setAsset] = useState<{ url: string; size: number } | null>(null)
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => {
    if (asset) URL.revokeObjectURL(asset.url)
  }, [asset])

  return (
    <div className="min-w-0 space-y-2 rounded-[var(--r-sm)] border border-[var(--bd)] p-2">
      <label className={buttonClass + ' w-full cursor-pointer focus-within:ring-2 focus-within:ring-[var(--p)]'}>
        왼쪽 삽화 열기
        <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!file) return
          if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type) || file.size > 12_000_000) {
            setError('12 MB 이하의 PNG, JPEG, WebP, SVG 파일을 선택하세요.')
            return
          }
          setImageSize(null)
          setError(null)
          setAsset({ url: URL.createObjectURL(file), size: file.size })
        }} />
      </label>
      {asset && (
        <div className="relative mx-auto aspect-[2/3] w-full max-w-[13rem] overflow-hidden rounded-[var(--r-sm)] bg-[var(--bg2)]">
          <Image src={asset.url} alt="선택한 왼쪽 삽화 검수본" fill sizes="208px" unoptimized className="object-cover"
            onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setError('그림을 표시할 수 없습니다. 파일을 확인하세요.')} />
        </div>
      )}
      {asset && imageSize && <p className="text-xs text-[var(--t2)]">{imageSize.width}×{imageSize.height} · {(asset.size / 1024).toFixed(1)} KiB
        {imageSize.width * 3 !== imageSize.height * 2 && ' · 세로 2:3 면에 맞춰 잘려 보입니다.'}</p>}
      {error && <p role="alert" className="break-keep text-xs text-[var(--learn-error-ink)]">{error}</p>}
    </div>
  )
}
