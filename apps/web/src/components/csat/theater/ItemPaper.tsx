// apps/web/src/components/csat/theater/ItemPaper.tsx
'use client'
//
// **해설 극장 왼쪽 열 — 기출문제 원본(발문 · 지문 · 선지).** (2026-09-25 재설계)
//
// ⚠️ 원문은 서버에서 오지 않는다(DECISIONS D15 · 78행). 세션 화면과 같은 길을 쓴다 —
//    학습자가 놓은 공개 문제지를 이 브라우저가 뽑아 기기에 남긴 추출본(`lib/csat/reflow`)을 읽는다.
//    한 번 놓으면 같은 회차의 다른 문항에서도 바로 보인다. 추출에 실패한 문항은 종이 그대로(크롭)다.
//
// 개발 기간(2026-09-25 사용자 지시): 개발 서버에서는 기기에 추출본이 없으면 이 PC 의 로컬 문제지를
//    `/api/csat/dev-paper` 로 받아 **놓은 파일과 똑같이** 뽑는다. 프로덕션 빌드에서는 이 분기가 사라진다
//    (`process.env.NODE_ENV` 는 빌드 때 상수로 박힌다) — 학습자는 본인이 받은 PDF 를 놓는다.

import { RotateCcw } from 'lucide-react'
import { Fragment, useEffect, useState, useRef, type ReactNode } from 'react'

import { PaperDrop } from '@/components/csat/session/PaperDrop'
import { cropEntryOf, readPaper } from '@/lib/csat/reflow/read-paper'
import { cropMarkView, type CropMarkRequest } from '@/lib/csat/reflow/crop-mark-view'
import { REFLOW_VERSION } from '@/lib/csat/reflow/reflow'
import type { CachedPaper } from '@/lib/csat/reflow/types'
import type { LearnerCatalog } from '@/lib/csat/session/catalog'
import { loadPaper, savePaper } from '@/lib/csat/session/store'
import { isKiceExam } from '@/lib/csat/exam-id'
import { CIRCLED } from '@/lib/csat/theater'
import { splitSentences } from '@/lib/csat/passage-skeleton'
import { highlightParts, type TextRange } from '@/lib/csat/reflow/text-highlights'

import styles from './theater.module.css'
import toneStyles from './paper-tones.module.css'
import { OriginalPaperReader } from './OriginalPaperReader'

/**
 * 판단 단계 — 지문 문장마다 단추 하나(data-sentence = 1부터 문제지 문장 순서). 누르기 · Enter · Space 로 고른다(button 기본 동작).
 * 정답 근거는 모른다 — 고른 표시(aria-pressed)만 화면이 내려 준 범위로 그린다.
 */
export function PaperSentencePassage({ passage, isSelected, onSelect, renderText }: {
  passage: string
  isSelected: (span: TextRange) => boolean
  onSelect: (span: TextRange) => void
  renderText: (start: number, end: number) => ReactNode
}) {
  return (
    <div className={styles.paperPassage} lang="en" data-testid="paper-sentence-pick">
      {splitSentences(passage).map((span, i) => (
        <button type="button" className={styles.paperSentence} key={span.start} data-sentence={i + 1} aria-label={`${i + 1}번 문장 · ${passage.slice(span.start, span.end)}`} aria-pressed={isSelected(span)} onClick={() => onSelect(span)}>
          {renderText(span.start, span.end)}
        </button>
      ))}
    </div>
  )
}

const DEV = process.env.NODE_ENV === 'development'

/** 개발 서버 전용 — 로컬 문제지를 받아 놓은 파일과 같은 길로 뽑는다. 없으면 null. */
async function devPaper(catalog: LearnerCatalog, examId: string): Promise<CachedPaper | null> {
  const res = await fetch(`/api/csat/dev-paper?exam=${encodeURIComponent(examId)}`, { cache: 'no-store' })
  if (!res.ok) return null
  const file = new File([await res.blob()], `${examId}.pdf`, { type: 'application/pdf' })
  const opt = {
    typeOf: (e: string, n: number) => catalog.items.find((i) => i.exam_id === e && i.no === n)?.type_id ?? null,
    wanted: (e: string) => catalog.items.filter((i) => i.exam_id === e).map((i) => i.no),
    exams: Object.keys(catalog.exams),
  }
  let r = await readPaper(file, opt)
  // 회차는 이미 안다 — 고르라고 하면 이 회차로 답한다
  if (r.kind === 'choose') r = await r.finish(examId)
  if (r.kind !== 'ok' || r.paper.exam_id !== examId) return null
  await savePaper(r.paper)
  return r.paper
}

/**
 * 회차마다 한 번만 뽑는다(이 탭) — 문항 · 단계가 바뀔 때마다 ItemPaper 가 다시 서면서 같은 PDF 를 통째로
 * 다시 받아 읽던 것이 「문제지를 여는 중…」 첫 열기 지연의 원인이었다(샘플 3차 §1). 실패는 담지 않는다.
 */
const devPaperMemo = new Map<string, Promise<CachedPaper | null>>()
function devPaperOnce(catalog: LearnerCatalog, examId: string): Promise<CachedPaper | null> {
  let p = devPaperMemo.get(examId)
  if (!p) {
    p = devPaper(catalog, examId).catch(() => null)
    devPaperMemo.set(examId, p)
    void p.then((x) => {
      if (!x) devPaperMemo.delete(examId)
    })
  }
  return p
}

/** 기기 추출본으로 이 문항들을 바로 열 수 있나(원본 크롭이 필요한 문항은 이 탭에 크롭이 있어야) */
function cachedCovers(cached: CachedPaper | null, examId: string, nos: readonly number[]): boolean {
  if (!cached) return false
  return nos.every((no) => {
    const it = cached.items.find((i) => i.no === no)
    if (!it || (it.ok && !it.needsOriginal)) return true
    const image = cropEntryOf(examId, no)
    return Boolean(image && image.sha === cached.sha256)
  })
}

/** 이 기기에 그 회차 문제지가 이미 놓였나 — 내려받거나 뽑지 않는다(묶음 목록의 「시험지 준비」 · 지시문 8 §3) */
export async function paperOnDevice(examId: string, nos: readonly number[]): Promise<boolean> {
  return cachedCovers(await loadPaper(examId, REFLOW_VERSION), examId, nos)
}

/**
 * 회차 문제지를 미리 연다 — 묶음 시작 화면이 필요한 회차를 한 번에 준비한다. 기기에 있으면 그대로,
 * 개발 서버면 로컬 문제지를 한 번 뽑는다. 열 수 있으면 true(문항 화면 동작은 바뀌지 않는다 — 같은 길을 먼저 탈 뿐).
 */
export async function warmExamPaper(catalog: LearnerCatalog, examId: string, nos: readonly number[]): Promise<boolean> {
  const cached = await loadPaper(examId, REFLOW_VERSION)
  if (cachedCovers(cached, examId, nos)) return true
  if (!DEV) return false
  return (await devPaperOnce(catalog, examId)) != null
}

export interface PaperPassage {
  itemId: string
  passage: string | null
  /** 여는 중 · 문제지 없음 · 글자를 못 뽑음 · 글자 있음 — v3.1 원문 대조가 「아직」과 「없음」을 가른다 */
  status?: 'loading' | 'missing' | 'unreadable' | 'ready'
}

/** 대조 단계 지문 위 표시(3차 ⑦) — 범위는 모두 지문 문자열 위치. flashKey 가 바뀔 때마다 flash 자리가 한 번 깜빡인다 */
export interface PaperTones {
  answer: TextRange[]
  lure: TextRange[]
  flash: TextRange[]
  flashKey: number
  /** 판단에서 내가 짚은 문장 — 대조에서는 옅은 테만(근거 · 끌린 구절과 겹치면 그쪽이 이긴다) */
  mine?: TextRange[]
}

const inRanges = (rs: readonly TextRange[], a: number, b: number) => rs.some((r) => r.start <= a && r.end >= b)

/** 여러 갈래 범위를 겹치지 않는 조각으로 — 잘못된 범위는 버린다(highlightParts 와 같은 규칙) */
export function toneParts(text: string, start: number, end: number, tones: PaperTones) {
  const ok = (rs: readonly TextRange[]) => rs.filter((r) => Number.isInteger(r.start) && Number.isInteger(r.end) && r.start >= 0 && r.end <= text.length && r.end > r.start && r.start < end && r.end > start)
  const answer = ok(tones.answer)
  const lure = ok(tones.lure)
  const flash = ok(tones.flash)
  const mine = ok(tones.mine ?? [])
  const cuts = [...new Set([start, end, ...[...answer, ...lure, ...flash, ...mine].flatMap((r) => [Math.max(start, r.start), Math.min(end, r.end)])])].sort((x, y) => x - y)
  return cuts.slice(0, -1).map((at, i) => {
    const to = cuts[i + 1]
    // 한 자리에 표시 하나 — 근거 초록 > 끌린 빨강 > 내 짚음 옅은 테
    const isAnswer = inRanges(answer, at, to)
    const isLure = !isAnswer && inRanges(lure, at, to)
    const isMine = !isAnswer && !isLure && inRanges(mine, at, to)
    return { start: at, text: text.slice(at, to), answer: isAnswer, lure: isLure, flash: inRanges(flash, at, to), mine: isMine }
  })
}

export function ItemPaper({ catalog, examId, no, onPassageChange, highlight = null, highlights, onSentenceSelect, autoScroll = true, mark = null, tones = null }: {
  catalog: LearnerCatalog
  examId: string
  no: number
  onPassageChange?: (value: PaperPassage) => void
  /** v3.1 원문 대조로 찾은 구절(지문 문자열 범위) — 기기 문제지 글자 위에만 표시한다 */
  highlight?: { start: number; end: number } | null
  highlights?: TextRange[]
  autoScroll?: boolean
  onSentenceSelect?: (range: TextRange) => void
  /** F08 — 원본 크롭 위에 짚을 밑줄: 고른 선지(choice) 또는 함축 밑줄 어구(implied). 대응이 확실할 때만 그린다 */
  mark?: CropMarkRequest | null
  /** 대조 단계(지문이 열려 있을 때) — 정답 근거 · 끌린 구절 · 깜빡일 자리. 있으면 highlights 대신 이것으로 그린다 */
  tones?: PaperTones | null
}) {
  // null = 여는 중 · 'missing' = 기기에 이 회차 추출본이 없다
  const [paper, setPaper] = useState<CachedPaper | 'missing' | null>(null)
  const [fromDev, setFromDev] = useState(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      const cached = await loadPaper(examId, REFLOW_VERSION)
      const cachedItem = cached?.items.find(i => i.no === no)
      const image = cropEntryOf(examId, no)
      // Text is cached on the device, but original images live only in this tab.
      // Rebuild a required image from the local PDF after refresh instead of asking for it again.
      const needsImage = cachedItem && (!cachedItem.ok || cachedItem.needsOriginal)
      const missingImage = needsImage && (!image || image.sha !== cached?.sha256)
      if ((cached && !missingImage) || !DEV) {
        if (alive) setPaper(cached ?? 'missing')
        return
      }
      const local = await devPaperOnce(catalog, examId)
      if (!alive) return
      setFromDev(local != null)
      setPaper(local ?? cached ?? 'missing')
    })()
    return () => {
      alive = false
    }
  }, [catalog, examId, no])

  const item = !paper || paper === 'missing' || paper.exam_id !== examId
    ? null : paper.items.find((i) => i.no === no) ?? null
  const passage = item?.ok ? item.passage : null
  const status: PaperPassage['status'] = paper === null ? 'loading' : !item ? 'missing' : !item.ok || item.needsOriginal ? 'unreadable' : 'ready'
  useEffect(() => {
    onPassageChange?.({ itemId: `${examId}#${no}`, passage, status })
  }, [examId, no, passage, status, onPassageChange])
  const markRef = useRef<HTMLElement>(null)
  const underlineRef = useRef<HTMLSpanElement>(null)
  const markKey = mark ? (mark.kind === 'choice' ? `c${mark.n}` : 'i') : ''
  useEffect(() => {
    if (autoScroll) underlineRef.current?.scrollIntoView({ block: 'nearest' })
  }, [markKey, paper, autoScroll])
  useEffect(() => {
    if (autoScroll) markRef.current?.scrollIntoView({ block: 'nearest' })
  }, [highlight?.start, highlight?.end, autoScroll])
  // 문장 표시(판단 칸에서 짚은 문장 · 대조에서 고른 선지의 근거 문장)가 바뀌면 그 문장을 열 가운데로 옮긴다 —
  // 'nearest' 는 문장 끝이 아래 행동 줄 뒤로 잘린 채 멈춘다(화면 검증 2026-11-14 결함 20)
  const firstRange = highlights?.[0]
  useEffect(() => {
    if (autoScroll && firstRange) markRef.current?.scrollIntoView({ block: 'center' })
  }, [firstRange?.start, firstRange?.end, highlights?.length, autoScroll]) // eslint-disable-line react-hooks/exhaustive-deps
  // 대조 카드에서 선지를 누르면 그 자리를 열 가운데로 옮긴다
  const flashRef = useRef<HTMLElement>(null)
  const flashKey = tones?.flash.length ? tones.flashKey : null
  useEffect(() => {
    if (!autoScroll || flashKey == null) return
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    flashRef.current?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [flashKey, autoScroll])

  if (paper === null) {
    return (
      <p className={styles.quiet} aria-busy="true">
        문제지를 여는 중…
      </p>
    )
  }

  if (!item) {
    return (
      <div className={styles.paperDrop} data-testid="item-paper-missing">
        <p className={styles.quiet}>
          {/* 학력평가는 교육청 출제·공개 문제지 링크가 없다 — 출처를 맞게 말한다 */}
          원문(발문·지문·선지)은 {isKiceExam(examId) ? '평가원' : '교육청'} 저작물이라 서버가 보내지 않아요.{' '}
          {isKiceExam(examId) ? '공개' : '받아 둔'} 문제지 PDF 를 한 번 놓으면 이 기기에서 글자를 뽑아 이 회차 모든 문항에 보여 줘요.
        </p>
        {/* 원문 없이 되는 것 · 안 되는 것을 가른다(2026-10-10 · D17 정책 유지 — 서버는 원문을 보내지 않는다) */}
        <p className={styles.quiet} data-testid="paper-missing-scope">
          문제지 없이도 지문 지도(문장 막대) · 정답 근거와 오답 함정 설명 · 강의는 볼 수 있어요. 지문 글자를 읽으며 근거 문장을 직접 고르는 연습은 문제지를 놓은 뒤에 열려요.
        </p>
        <PaperDrop
          catalog={catalog}
          needed={[examId]}
          compact
          onLoaded={(p) => {
            if (p.exam_id === examId) setPaper(p)
          }}
        />
      </div>
    )
  }

  const again = (
    <button type="button" className={styles.paperAgain} onClick={() => {
      onPassageChange?.({ itemId: `${examId}#${no}`, passage: null, status: 'missing' })
      setPaper('missing')
    }}>
      <RotateCcw size={12} aria-hidden /> 문제지 다시 놓기
    </button>
  )
  const selectedRanges = highlights ?? (highlight ? [highlight] : [])
  const sentenceSpans = splitSentences(item.passage)
  const isSelected = (span: TextRange) => selectedRanges.some(r => r.start < span.end && r.end > span.start)
  const renderText = (start: number, end: number) => tones
    ? toneParts(item.passage, start, end, tones).map((part, i, all) => part.answer || part.lure || part.flash || part.mine
      ? <mark key={part.flash ? `${part.start}:${tones.flashKey}` : part.start} ref={part.flash && !all.slice(0, i).some((x) => x.flash) ? flashRef : undefined} className={toneStyles.tone} data-answer={part.answer || undefined} data-lure={part.lure || undefined} data-flash={part.flash || undefined} data-mine={part.mine || undefined} data-testid="paper-tone">{part.text}</mark>
      : <Fragment key={part.start}>{part.text}</Fragment>)
    : highlightParts(item.passage, start, end, selectedRanges).map((part, i) => part.marked
    ? <mark key={part.start} ref={i === 0 || part.start === selectedRanges[0]?.start ? markRef : undefined} className={styles.paperMark} data-testid="paper-highlight">{part.text}</mark>
    : <Fragment key={part.start}>{part.text}</Fragment>)

  if (!item.ok || item.needsOriginal) {
    // 크롭과 밑줄 위치는 같은 PDF(해시)에서 함께 만든 것만 — 다른 문제지의 좌표를 이 크롭에 얹지 않는다
    const entry = cropEntryOf(examId, no)
    const crop = entry && paper !== 'missing' && entry.sha === paper.sha256 ? entry : null
    const view = cropMarkView(crop?.marks ?? null, mark, item.choices)
    return (
      <div data-testid="item-paper-crop">
        {crop ? (
          <OriginalPaperReader no={no} crop={crop} view={view} underlineRef={underlineRef} />
        ) : (
          <p className={styles.quiet}>{item.originalUnavailable
            ? '원본 문제 영역을 표시하지 못했어요. PDF를 직접 열어 확인하거나 다른 문제지를 놓아 주세요.'
            : item.needsOriginal
              ? '밑줄·도표를 원본으로 확인하려면 문제지를 다시 놓아 주세요.'
              : '이 문항은 글자를 온전히 뽑지 못했어요. 문제지를 다시 놓으면 종이 그대로 보여 줘요.'}</p>
        )}
        {crop && view.label ? (
          <p className={view.rects.length ? styles.paperMarkNote : styles.quiet} data-testid="paper-underline-note" data-state={view.state} role="status">
            {view.label}
          </p>
        ) : null}
        {onSentenceSelect && item.passage ? (
          <details className={styles.paperSentencePicker}>
            <summary>문장으로 근거 찾기</summary>
            <div role="group" aria-label="원문 문장 선택">{sentenceSpans.map((span, i) => <button key={span.start} type="button" data-sentence={i + 1} aria-label={`${i + 1}번 문장 · ${item.passage.slice(span.start, span.end)}`} aria-pressed={isSelected(span)} onClick={() => onSentenceSelect(span)}>{i + 1}</button>)}</div>
            {selectedRanges.length ? <p lang="en">{selectedRanges.filter(r => r.start >= 0 && r.end <= item.passage.length).map(r => item.passage.slice(r.start, r.end)).join(' ')}</p> : null}
          </details>
        ) : null}
        {again}
      </div>
    )
  }

  return (
    <article className={styles.paper} data-testid="item-paper" data-source={fromDev ? 'dev-local' : 'device'}>
      <p className={styles.paperStem}>
        <b>{no}.</b> {item.stem}
      </p>
      {tones && (tones.answer.length || tones.lure.length) ? (
        <p className={toneStyles.legend} data-testid="paper-tone-legend">
          {tones.answer.length ? <span className={toneStyles.legendAnswer}>정답 근거</span> : null}
          {tones.lure.length ? <span className={toneStyles.legendLure}>내가 끌린 구절</span> : null}
        </p>
      ) : null}
      {onSentenceSelect ? <PaperSentencePassage passage={item.passage} isSelected={isSelected} onSelect={onSentenceSelect} renderText={renderText} />
        : <p className={styles.paperPassage} lang="en">{renderText(0, item.passage.length)}</p>}
      {item.notes.length ? (
        <p className={styles.paperNotes} lang="en">
          {item.notes.join('\n')}
        </p>
      ) : null}
      {item.inline ? (
        <p className={styles.quiet}>선지 ①~⑤ 는 지문 속에 표시돼 있어요.</p>
      ) : (
        <ol className={styles.paperChoices}>
          {item.choices.map((c, i) => (
            <li key={i}>
              <span aria-hidden>{CIRCLED[i + 1]}</span>
              <span>{c}</span>
            </li>
          ))}
        </ol>
      )}
      {again}
    </article>
  )
}
