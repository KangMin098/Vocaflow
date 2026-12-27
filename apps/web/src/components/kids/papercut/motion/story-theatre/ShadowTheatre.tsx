// apps/web/src/components/kids/papercut/motion/story-theatre/ShadowTheatre.tsx
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { retellStepsFor, retellWriteFrame, type TodayBook } from '@/lib/play-content/book-reads'
import './theatre.css'

type Book = Pick<
  TodayBook,
  'id' | 'revision' | 'pages' | 'retell' | 'patterns' | 'allowedSentences'
>
type Stage = 'order' | 'show' | 'say' | 'write' | 'bookmark'
type Props = {
  fallback?: ReactNode
  book: Book
  island: number
  source: 'today' | 'more' | 'shelf'
  readFinished: boolean
  completed: { bookId: string; revision: number } | null
  // From the curriculum, never inferred from book difficulty.
  lateIslandSix?: boolean
  reduced: boolean
  priorExposure: boolean
  assembly?: { pageImage: string; lineIndex: number }
  question?: { pageImage: string; prompt: string; sceneLines?: readonly string[] }
  // Only provide when the app has a verified starter recording.
  starter?: { play: () => void; stop: () => void }
  onExit: (result: {
    skipped: boolean
    assisted: boolean
    replayed: boolean
    starterUsed: boolean
    priorExposure: boolean
    tilesUsed: boolean
    retried: boolean
  }) => void
}
// The parent supplies its normal book ending. Missing evidence must not
// consume a retell attempt or wait on a network response.
export function TodayBookTheatre({
  plan,
  fallback,
  ...props
}: Omit<Props, 'assembly' | 'question' | 'fallback'> & {
  plan: {
    bookId: string
    revision: number
    images: readonly string[]
    assembly?: Props['assembly']
  } | null
  fallback: ReactNode
}) {
  const { book } = props
  if (
    !plan ||
    plan.bookId !== book.id ||
    plan.revision !== book.revision ||
    !Array.isArray(plan.images) ||
    plan.images.length !== 3 ||
    plan.images.some((src, i) => src !== book.retell?.[i]?.image)
  )
    return <>{fallback}</>
  return <ShadowTheatre {...props} fallback={fallback} assembly={plan.assembly} />
}

export function ShadowTheatre(props: Props) {
  const { book, island, source, readFinished } = props
  if (
    readFinished !== true ||
    !book.id ||
    !Number.isSafeInteger(book.revision) ||
    (book.revision ?? 0) < 1 ||
    props.completed?.bookId !== book.id ||
    props.completed?.revision !== book.revision ||
    !Array.isArray(book.pages) ||
    ![5, 6, 7].includes(island) ||
    !retellStepsFor(book, island, source).includes('order')
  )
    return props.fallback ?? null
  const pages = book.retell!.map((s) =>
    book.pages.filter((p) => p?.image === s.image).length === 1
      ? book.pages.findIndex((p) => p?.image === s.image)
      : -1
  )
  if (pages.some((p, i) => p < 0 || (i > 0 && p <= pages[i - 1]))) return props.fallback ?? null
  return (
    <Performance
      key={JSON.stringify([
        book.id,
        book.revision,
        island,
        pages,
        props.lateIslandSix,
        props.assembly?.pageImage,
        props.assembly?.lineIndex,
        props.question?.pageImage,
        props.question?.prompt,
        props.priorExposure,
      ])}
      {...props}
    />
  )
}

function Performance({
  book,
  island,
  lateIslandSix,
  reduced,
  priorExposure,
  starter,
  onExit,
  question,
  assembly,
}: Props) {
  const scenes = book.retell!
  const typing = island === 7 || lateIslandSix === true
  const assemblyOnly = !typing && assembly !== undefined
  const selectedLine = assemblyOnly ? book.allowedSentences?.[assembly.lineIndex] : undefined
  const lines = assemblyOnly ? (selectedLine ? [selectedLine] : []) : question?.sceneLines
  const tiles = retellWriteFrame({
    ...book,
    allowedSentences: book.allowedSentences?.filter((line) => lines?.includes(line)),
  })
  const [stage, setStage] = useState<Stage>('order')
  const [choices] = useState(() => {
    const shuffled = [
      [2, 0, 1],
      [1, 2, 0],
      [2, 1, 0],
      [0, 2, 1],
      [1, 0, 2],
    ]
    const seed = Array.from(book.id).reduce(
      (n, c) => (n * 31 + c.charCodeAt(0)) % 65521,
      book.revision ?? 0
    )
    return shuffled[seed % shuffled.length]
  })
  const [order, setOrder] = useState<number[]>([])
  const [position, setPosition] = useState(0)
  const [words, setWords] = useState<number[]>([])
  const [side, setSide] = useState(0)
  const [draft, setDraft] = useState('')
  const [help, setHelp] = useState(false)
  const [replayed, setReplayed] = useState(false)
  const [retried, setRetried] = useState(false)
  const [tilesUsed, setTilesUsed] = useState(false)
  const [failed, setFailed] = useState(false)
  const finished = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const stop = starter?.stop
  useEffect(() => () => stop?.(), [stop])
  useEffect(() => {
    heading.current?.focus()
  }, [stage, failed])
  function exit(skipped: boolean) {
    if (finished.current) return
    finished.current = true
    stop?.()
    onExit({
      skipped,
      assisted: help || priorExposure || replayed || tilesUsed || retried,
      replayed,
      starterUsed: help,
      priorExposure,
      tilesUsed,
      retried,
    })
  }
  const target = scenes.findIndex(
    (s) => s.image === (assemblyOnly ? assembly.pageImage : question?.pageImage)
  )
  const canWrite =
    target >= 0 &&
    (assemblyOnly ||
      (typeof question?.prompt === 'string' &&
        /^[A-Za-z][A-Za-z '’,-]*\?$/.test(question.prompt.trim()) &&
        !book.allowedSentences?.some(
          (s) => s.trim().toLowerCase() === question.prompt.trim().toLowerCase()
        ))) &&
    (typing || !!tiles)
  const text = typing ? draft : words.map((i) => tiles?.pieces[i]).join(' ')
  const chronological = order.every((n, i) => n === i)
  const performed =
    stage === 'bookmark' &&
    book.allowedSentences?.includes(text.trim()) &&
    lines?.includes(text.trim())
  const line =
    stage === 'order'
      ? 'What happened first?'
      : stage === 'show'
        ? 'Your story'
        : stage === 'say'
          ? 'Tell it in your own words.'
          : stage === 'write'
            ? assemblyOnly
              ? 'Build your sentence.'
              : question?.prompt
            : 'My bookmark'
  function picture(n: number) {
    const scene = scenes[n]
    // Imported alt can contain the full narration. Use short picture labels only.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={scene.image}
        alt={
          /^[a-zA-Z -]{1,24}$/.test(scene.imageAlt)
            ? scene.imageAlt
            : 'Picture ' + String.fromCharCode(65 + choices.indexOf(n))
        }
        draggable={false}
        onError={() => setFailed(true)}
      />
    )
  }
  function begin(next: Stage) {
    stop?.()
    setPosition(next === 'write' ? target : 0)
    setStage(next)
  }
  const spotlight = stage === 'show' ? order[position] : position
  return (
    <section
      className="c-theatre"
      lang="en"
      data-reduced={reduced}
      data-stage={stage}
      aria-label="Story theatre"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          exit(true)
        }
      }}
    >
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {failed ? 'Back to the book' : line}
        </h2>
        <button type="button" onClick={() => exit(true)}>
          {failed ? 'Back' : 'Skip'}
        </button>
      </header>
      {!failed && (
        <>
          {stage === 'order' ? (
            <>
              <ol className="ct-strip" aria-label="Your order" aria-live="polite">
                {[0, 1, 2].map((i) => (
                  <li key={i}>
                    {order[i] === undefined ? <span>{i + 1}</span> : picture(order[i])}
                  </li>
                ))}
              </ol>
              <div className="ct-row">
                {choices.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="ct-card"
                    disabled={order.includes(n)}
                    onClick={() => setOrder([...order, n])}
                  >
                    {picture(n)}
                  </button>
                ))}
              </div>
              <div className="ct-row">
                <button
                  type="button"
                  disabled={!order.length}
                  onClick={() => {
                    setRetried(true)
                    setOrder(order.slice(0, -1))
                  }}
                >
                  Undo
                </button>
                <button type="button" disabled={order.length !== 3} onClick={() => begin('show')}>
                  Play my story
                </button>
              </div>
            </>
          ) : (
            <>
              <figure className="ct-light" aria-live="polite" data-performed={!!performed}>
                <div
                  className="ct-slide"
                  data-side={stage === 'say' ? side : 0}
                  key={String(spotlight) + String(!!performed)}
                >
                  {picture(spotlight)}
                </div>
                {stage === 'bookmark' && <figcaption>{text}</figcaption>}
              </figure>
              {stage === 'show' && (
                <div className="ct-row">
                  <button
                    type="button"
                    onClick={() => {
                      setReplayed(true)
                      setRetried(true)
                      setOrder([])
                      begin('order')
                    }}
                  >
                    Arrange again
                  </button>
                  {position < 2 ? (
                    <button type="button" onClick={() => setPosition(position + 1)}>
                      Next scene
                    </button>
                  ) : chronological && island >= 6 ? (
                    <button type="button" onClick={() => begin('say')}>
                      Tell it
                    </button>
                  ) : (
                    <button type="button" onClick={() => exit(!chronological)}>
                      Back to book
                    </button>
                  )}
                </div>
              )}
              {stage === 'say' && (
                <div className="ct-row">
                  {scenes.map((s, i) => (
                    <button
                      key={s.image}
                      type="button"
                      aria-pressed={position === i}
                      onClick={() => {
                        setSide(0)
                        setPosition(i)
                      }}
                    >
                      Scene {i + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSide(side === 0 ? 1 : side === 1 ? -1 : 0)}
                  >
                    Move picture
                  </button>
                  {starter && (
                    <button
                      type="button"
                      onClick={() => {
                        setHelp(true)
                        starter.play()
                      }}
                    >
                      Hear a starter
                    </button>
                  )}
                  <button type="button" onClick={() => (canWrite ? begin('write') : exit(false))}>
                    {canWrite ? (assemblyOnly ? 'Build it' : 'Write it') : 'Done'}
                  </button>
                </div>
              )}
              {stage === 'write' && (
                <>
                  {typing ? (
                    <label>
                      My sentence{' '}
                      <input
                        value={draft}
                        autoComplete="off"
                        maxLength={240}
                        onChange={(e) => setDraft(e.target.value)}
                      />
                    </label>
                  ) : (
                    <>
                      <output aria-live="polite">{text}</output>
                      <div className="ct-row">
                        {tiles?.shown.map((i) => (
                          <button
                            type="button"
                            key={i}
                            disabled={words.includes(i)}
                            onClick={() => {
                              setTilesUsed(true)
                              setWords([...words, i])
                            }}
                          >
                            {tiles.pieces[i]}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={!words.length}
                          onClick={() => {
                            setRetried(true)
                            setWords(words.slice(0, -1))
                          }}
                        >
                          Undo
                        </button>
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={!text.trim()}
                    onClick={() => {
                      setStage('bookmark')
                    }}
                  >
                    Keep my sentence
                  </button>
                </>
              )}
              {stage === 'bookmark' && (
                <div className="ct-row">
                  <button
                    type="button"
                    onClick={() => {
                      setRetried(true)
                      begin('write')
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => exit(false)}>
                    Done
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
