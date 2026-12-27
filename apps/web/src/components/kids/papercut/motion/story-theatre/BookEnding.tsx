// apps/web/src/components/kids/papercut/motion/story-theatre/BookEnding.tsx
'use client'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { TodayBookTheatre } from './ShadowTheatre'
type Slot = ComponentProps<typeof TodayBookTheatre>
type Receipt = { bookId: string; revision: number; readAt: string; source: 'today'; saved: true }
type Props = Omit<Slot, 'completed' | 'onExit'> & {
  readAt: string
  receipt: unknown
  onPerformed: Slot['onExit']
}
// Only a confirmed save for this turn is evidence. recordTodayBookRead's
// legacy {recorded:true} also covers skips and cannot authorize a retell.
function matches(props: Props) {
  const { readAt, book, receipt, source, readFinished, plan } = props
  if (!receipt || typeof receipt !== 'object' || !plan || !readFinished || source !== 'today')
    return false
  const result = receipt as Partial<Receipt>
  return (
    [5, 6, 7].includes(props.island) &&
    plan.bookId === book.id &&
    plan.revision === book.revision &&
    Array.isArray(plan.images) &&
    plan.images.length === 3 &&
    plan.images.every((src, i) => src === book.retell?.[i]?.image) &&
    result.saved === true &&
    result.source === source &&
    result.bookId === book.id &&
    result.revision === book.revision &&
    result.readAt === readAt &&
    typeof readAt === 'string' &&
    Number.isFinite(Date.parse(readAt))
  )
}
// Mount at the ordinary ending, before the parent marks any retell as
// started. No new write, no wait, and a late response cannot reopen it.
export function BookEnding(props: Props) {
  return (
    <Turn key={JSON.stringify([props.book.id, props.book.revision, props.readAt])} {...props} />
  )
}
function Turn(props: Props) {
  const { receipt, onPerformed, readAt, ...slot } = props
  const [initial] = useState(() => ({
    island: props.island,
    late: props.lateIslandSix,
    admitted: matches(props),
  }))
  const admitted =
    initial.admitted &&
    initial.island === props.island &&
    initial.late === props.lateIslandSix &&
    matches(props)
  const [closed, setClosed] = useState(false)
  const ended = useRef(false)
  useEffect(() => {
    if (!admitted) setClosed(true)
  }, [admitted])
  if (closed || !admitted || !readAt) return <>{slot.fallback}</>
  const { bookId, revision } = receipt as Receipt
  return (
    <TodayBookTheatre
      {...slot}
      completed={{ bookId, revision }}
      onExit={(result) => {
        if (ended.current) return
        ended.current = true
        setClosed(true)
        if (!result.skipped) onPerformed(result)
      }}
    />
  )
}
