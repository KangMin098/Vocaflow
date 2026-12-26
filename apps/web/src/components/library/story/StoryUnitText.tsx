// apps/web/src/components/library/story/StoryUnitText.tsx
//
// 단위 본문 + 요청형 단어 뜻. 기본은 본문만(문단 = 텍스트 노드 · HTML 해석 없음).
// 「단어 뜻 보기」를 켜면 지금 단위 본문의 영어 낱말이 버튼이 되고(로빙 초점 — 본문에 탭 정지 하나 · 화살표 · Home · End 로 이동),
// 고른 낱말 하나에 대해서만 기존 사전 툴팁(WordLookupPopover — 읽기 전용 조회)을 연다.
// D4-UX03(Stories 만 켜는 비모달 초점): 창이 열리면 창으로 초점이 가고(스크롤 없이), Esc · 닫기 단추로 닫으면 창을 연 조작
// (그 낱말 또는 아래 44px 「뜻 보기」 단추)으로 초점이 돌아온다(preventScroll). 바깥을 누르거나 Tab 으로 창 밖에 나가면 초점은
// 사용자가 옮긴 곳에 둔다. 초점 가두기 · aria-modal 없음.
// 44px 대체 조작: 낱말 모드에서 도구 줄에 「지금 고른 낱말」 단추(44px)를 둔다 — 화살표로 고른 낱말의 뜻을 큰 단추로도 연다.
// 본문 낱말 간격 · 줄 높이는 넓히지 않는다(문장을 흩지 않는다).
// D5-I01: save 를 넘기면 뜻 창 아래에 「내 단어장에 담기」(StoryWordSave)가 붙는다 — 고른 낱말 번호 · 글자만 서버로 보낸다. 창을 다른 낱말로
//   다시 열면(key) 저장 상태도 새로 시작한다(다른 낱말의 결과를 적용하지 않는다).
// U03: returnWordIndex 를 넘기면(같은 탭에서 단어장에 다녀옴 — story-return-anchor.ts) 그 낱말이 든 문장을 한 번 화면 가운데로 옮기고
//   초점(tabIndex -1 · 스크롤 없이) · 조용한 강조를 둔다. 순간 이동(부드러운 스크롤 없음)이라 reduced-motion 과 무관하다. 문장 북마크가 아니다.
// - 고른 낱말은 기록하지 않는다: 이벤트 · URL · 저장소 · 로그 없음. 단어장 등록 · FSRS · 완료 · 숙달 근거를 만들지 않는다.
// - 단위 · 발행본이 바뀌거나 인증이 무효 · 서버 거부가 되면 이 조각이 내려가므로 도움 상태도 함께 사라진다(부모가 key 로 묶는다).

'use client'

import { Fragment, useEffect, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import Image from 'next/image'
import dynamic from 'next/dynamic'

import type { WordLookupCloseReason } from '@/components/library/reader/WordLookupPopover'
import type { WordLookup } from '@/lib/library/reader-queries'
import type { StoryIllustration, StoryUnitMedia } from '@/lib/library/story/learner-types'

import styles from './story.module.css'
import { StoryWordSave, type StoryWordSaveCall } from './StoryWordSave'
import { ACTIVITY_LABELS } from './story-activity-view'
import { sentenceRange, shouldMoveToReturn } from './story-return-anchor'
import { nextWordIndex, splitUnitParagraphs, tokenizeWords, type StoryTextPiece } from './story-view'

export interface StoryWordLookupProps {
  surface: string
  anchorRect: DOMRect
  onClose: (reason?: WordLookupCloseReason) => void
  desktopLearner?: boolean
  nonmodalFocus?: boolean
  footer?: (lookup: WordLookup | null) => ReactNode
}

// 사전과 배지 코드는 본문을 여는 데 필요하지 않다. 단어 모드를 켤 때부터 준비한다.
const loadLookup = () => import('@/components/library/reader/WordLookupPopover').then(m => m.WordLookupPopover)
const WordLookupPopover = dynamic<StoryWordLookupProps>(loadLookup, {
  ssr: false,
  loading: ({ error, retry }) => error ? (
    <button type="button" className={styles.toolButton} onClick={retry}>사전 다시 불러오기</button>
  ) : <span role="status">사전 불러오는 중</span>,
})

export interface StoryUnitTextProps {
  text: string
  media?: StoryUnitMedia | null
  mediaUnavailable?: boolean
  /** 원문 대응 인용을 고른 동안 본문 옆 대응 표시. */
  tracing: boolean
  /** 사전 툴팁 주입(기본 WordLookupPopover) — 시험 · 하네스용. */
  lookup?: ComponentType<StoryWordLookupProps>
  /** 처음부터 낱말 고르기를 켠 채로(시험용 · 기본 false). */
  defaultWordMode?: boolean
  /** 같은 도구 줄에 함께 둘 조작(예: 이 단위의 맥락 설명 진입 — D4-UX02). */
  tools?: ReactNode
  /** D5-I01 — 뜻 창 아래 「내 단어장에 담기」(긍정 확인된 본인 화면에서만 넘긴다 · 없으면 저장 조작 없음). */
  save?: { call: StoryWordSaveCall; vaultHref: string; onLeave?: () => void }
  /** U03 — 단어장에서 돌아온 경우 담은 낱말 번호(그 문장을 보여 준다 · 없으면 단위 첫머리 그대로). */
  returnWordIndex?: number | null
  /** T-0228 — 근거 활동의 「본문에서 다시 확인」: 그 낱말이 든 문장을 같은 강조로 보여 주고 누를 때마다(nonce) 그 문장으로 옮긴다. */
  revisit?: { wordIndex: number; nonce: number } | null
  /** T-0246 — 활동에서 다시 확인으로 온 경우에만 그 문장 곁 「근거 비교로 돌아가기」(같은 비교 조작으로 초점을 돌린다). */
  onRevisitReturn?: () => void
}

type Opener = 'word' | 'picker'

export function StoryUnitText({ text, media, mediaUnavailable, tracing, lookup: Lookup = WordLookupPopover, defaultWordMode = false, tools, save, returnWordIndex = null, revisit = null, onRevisitReturn }: StoryUnitTextProps) {
  const [wordMode, setWordMode] = useState(defaultWordMode)
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState<{ surface: string; rect: DOMRect; index: number; opener: Opener } | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLButtonElement>(null)

  const paragraphs: StoryTextPiece[][] = []
  const words: string[] = []
  let count = 0
  for (const paragraph of splitUnitParagraphs(text)) {
    const { pieces, next } = tokenizeWords(paragraph, count)
    paragraphs.push(pieces)
    for (const piece of pieces) if (piece.type === 'word') words.push(piece.text)
    count = next
  }
  const returnRef = useRef<HTMLSpanElement>(null)
  // 복귀 번호는 부모가 effect 에서 늦게 줄 수 있다 — 번호가 생기고 문장 span 이 붙은 뒤 한 번만 옮긴다.
  // 같은 번호의 단순 재렌더에서는 다시 옮기지 않는다(사용자가 옮긴 초점 · 스크롤을 빼앗지 않는다).
  const movedFor = useRef<number | null>(null)
  useEffect(() => {
    const el = returnRef.current
    if (!el || !shouldMoveToReturn(movedFor.current, returnWordIndex, true)) return
    movedFor.current = returnWordIndex
    el.scrollIntoView?.({ block: 'center' })
    el.focus({ preventScroll: true })
  }, [returnWordIndex])
  // 근거 다시 확인 — 누를 때마다 한 번(같은 문장이어도) · 순간 이동 · 초점은 스크롤 없이
  const revisitNonce = revisit?.nonce ?? null
  useEffect(() => {
    const el = returnRef.current
    if (!el || revisitNonce === null) return
    el.scrollIntoView?.({ block: 'center' })
    el.focus({ preventScroll: true })
  }, [revisitNonce])
  const markIndex = revisit?.wordIndex ?? returnWordIndex

  const activeWord = words[Math.min(active, Math.max(words.length - 1, 0))] ?? null

  const wordEl = (index: number) => bodyRef.current?.querySelector<HTMLButtonElement>(`[data-word-index="${index}"]`) ?? null
  const focusWord = (index: number, preventScroll = false) => {
    wordEl(index)?.focus({ preventScroll })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!wordMode) return
    const target = event.target as HTMLElement
    const current = Number(target.dataset.wordIndex)
    if (!Number.isInteger(current)) return
    const next = nextWordIndex(event.key, current, count)
    if (next === null) return
    event.preventDefault()
    setActive(next)
    focusWord(next)
  }

  const close = (reason?: WordLookupCloseReason) => {
    const was = open
    setOpen(null)
    // Esc · 닫기 단추로 닫았을 때만 창을 연 조작으로 초점을 돌린다(스크롤 없이). 바깥 누름 · Tab 이탈 · 스크롤은 사용자가 옮긴 곳에 둔다.
    if (!was || (reason !== undefined && reason !== 'escape' && reason !== 'button')) return
    requestAnimationFrame(() => {
      if (was.opener === 'picker') pickerRef.current?.focus({ preventScroll: true })
      else focusWord(was.index, true)
    })
  }

  const openPicker = () => {
    const picker = pickerRef.current
    if (activeWord === null || !picker) return
    // 창의 기준 위치는 **누른 단추**다(D4 독립 검토 D4-UX03-PICKER-OFFSCREEN) — 고른 낱말은 화면 밖(본문 끝 · End)일 수 있어
    // 그 낱말 옆에 띄우면 보이지 않는 창으로 초점이 간다. 본문 낱말을 직접 누른 경우는 그대로 그 낱말 옆에 띄운다.
    setOpen({ surface: activeWord, rect: picker.getBoundingClientRect(), index: active, opener: 'picker' })
  }

  return (
    <>
      {media?.format === 'timed_captions' ? (
        <p className={styles.captionNotice}>원문 CC · 25fps 시간코드 · 종료 프레임 포함. 다른 영상 마스터와의 동기화는 확인하지 않았어요.</p>
      ) : null}
      {count > 0 || tools ? (
        <div className={styles.wordTools} data-story-tools>
          {count > 0 ? (
            <button
              type="button"
              className={styles.toolButton}
              aria-pressed={wordMode}
              onClick={() => {
                if (!wordMode) void loadLookup().catch(() => undefined)
                setWordMode((on) => !on)
                setOpen(null)
              }}
              data-story-word-mode={wordMode ? 'on' : 'off'}
            >
              {wordMode ? '단어 뜻 보기 끄기' : '단어 뜻 보기'}
            </button>
          ) : null}
          {wordMode && activeWord !== null ? (
            <button
              ref={pickerRef}
              type="button"
              className={styles.toolButton}
              aria-haspopup="dialog"
              aria-expanded={open?.opener === 'picker'}
              onClick={openPicker}
              data-story-word-picker
            >
              뜻 보기 · <span lang="en">{activeWord}</span>
            </button>
          ) : null}
          {tools}
          {wordMode ? (
            <span className={styles.meta} data-story-word-hint>
              낱말을 누르거나, 본문에서 화살표 · Home · End 로 고른 뒤 Enter 를 누르세요.
            </span>
          ) : null}
        </div>
      ) : null}
      {mediaUnavailable ? (
        <div className={styles.wordTools} role="status">
          <span className={styles.meta}>삽화를 확인하지 못했어요. 본문은 계속 읽을 수 있어요.</span>
          <button type="button" className={styles.toolButton} onClick={() => window.location.reload()}>
            이 회차 다시 불러오기
          </button>
        </div>
      ) : null}
      <div
        ref={bodyRef}
        className={styles.unitBody}
        lang="en"
        data-story-body
        data-story-captions={media?.format === 'timed_captions' ? 'true' : undefined}
        data-tracing={tracing ? 'true' : 'false'}
        onKeyDown={onKeyDown}
      >
        {media?.illustrations.filter((image) => image.afterParagraph === -1).map((image) => <IllustrationFigure key={image.assetId} image={image} />)}
        {paragraphs.map((pieces, p) => {
          const render = (part: StoryTextPiece[], offset: number) =>
            wordMode
              ? part.map((piece, j) => {
                  const i = offset + j
                  return piece.type === 'text' ? (
                    piece.text
                  ) : (
                    <button
                      key={i}
                      type="button"
                      className={styles.wordButton}
                      tabIndex={piece.index === active ? 0 : -1}
                      aria-haspopup="dialog"
                      aria-expanded={open?.opener === 'word' && open.index === piece.index}
                      data-word-index={piece.index}
                      onFocus={() => setActive(piece.index)}
                      onClick={(event) =>
                        setOpen({ surface: piece.text, rect: event.currentTarget.getBoundingClientRect(), index: piece.index, opener: 'word' })
                      }
                    >
                      {piece.text}
                    </button>
                  )
                })
              : part.map((piece) => piece.text).join('')
          const range = markIndex === null ? null : sentenceRange(pieces, markIndex)
          const cue = media?.cues[p]
          const clock = cue ? (
            <div className={styles.captionClock} lang="ko" data-story-caption={cue.cue}>
              <span>캡션 {cue.cue}</span> <code>{cue.timecodeIn} → {cue.timecodeOut}</code>
            </div>
          ) : null
          const images = media?.illustrations.filter((image) => image.afterParagraph === p).map((image) => <IllustrationFigure key={image.assetId} image={image} />)
          if (!range) return <Fragment key={p}>{clock}<p>{render(pieces, 0)}</p>{images}</Fragment>
          return (
            <Fragment key={p}>{clock}<p>
              {render(pieces.slice(0, range.start), 0)}
              <span ref={returnRef} tabIndex={-1} className={styles.returnSentence} data-story-return-sentence>
                {render(pieces.slice(range.start, range.end), range.start)}
              </span>
              {revisit && onRevisitReturn ? (
                <>
                  {' '}
                  <button type="button" className={styles.ctaQuiet} onClick={onRevisitReturn} data-story-revisit-return>
                    {ACTIVITY_LABELS.returnToCompare}
                  </button>
                </>
              ) : null}
              {render(pieces.slice(range.end), range.end)}
            </p>{images}</Fragment>
          )
        })}
      </div>
      {media?.attribution ? <p className={styles.mediaAttribution} lang="ko">{media.attribution}</p> : null}
      {open ? (
        <Lookup
          key={`${open.index}:${open.opener}`}
          surface={open.surface}
          anchorRect={open.rect}
          onClose={close}
          desktopLearner
          nonmodalFocus
          footer={
            save
              ? (lookup) => <StoryWordSave lookup={lookup} surface={open.surface} wordIndex={open.index} onSave={save.call} vaultHref={save.vaultHref} onLeave={save.onLeave} />
              : undefined
          }
        />
      ) : null}
    </>
  )
}

function IllustrationFigure({ image }: { image: StoryIllustration }) {
  const [failed, setFailed] = useState(false)
  return (
    <figure className={image.role === 'cover' ? styles.illustrationCover : styles.illustration} lang="ko" data-story-illustration={image.assetId}>
      {failed ? (
        <div role="status" className={styles.mediaAttribution}>
          삽화를 불러오지 못했어요.{' '}
          <button type="button" className={styles.toolButton} onClick={() => setFailed(false)}>삽화 다시 불러오기</button>
        </div>
      ) : (
        <Image src={image.url} alt={image.altKo} width={image.width} height={image.height} loading={image.inherited ? 'eager' : 'lazy'} unoptimized onError={() => setFailed(true)} />
      )}
      <figcaption>{image.inherited ? '원서 삽화 · ' : image.role === 'character_reference' ? '인물 기준화 · ' : '새로 제작한 삽화 · '}{image.altKo}</figcaption>
    </figure>
  )
}
