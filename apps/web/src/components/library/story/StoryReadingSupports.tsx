// apps/web/src/components/library/story/StoryReadingSupports.tsx
// 발행된 문구만 접힌 읽기 도움으로 표시한다. 펼침/닫힘은 위치·읽음·활동을 기록하지 않는다.
import type { StoryContextNotesView, StoryReadingSupportsView } from '@/lib/library/story/learner-types'

import { StoryContextNotes } from './StoryContextNotes'
import styles from './story.module.css'

export function readingSupportContext(
  view: StoryReadingSupportsView | null | undefined,
  fallback: StoryContextNotesView | null,
  releaseKey: string,
  unitIndex: number,
): StoryContextNotesView | null {
  if (!view || view.status === 'unavailable') return fallback
  if (view.releaseKey !== releaseKey || view.unitIndex !== unitIndex) return { status: 'unavailable', reason: 'invalid' }
  return { status: 'ready', releaseKey, unitIndex, notes: view.contextNotes }
}

export function StoryReadingSupports({
  view, fallback = null, releaseKey, unitIndex, contextOpen, onContextOpenChange, onContextReturn,
}: {
  view: StoryReadingSupportsView | null | undefined
  fallback?: StoryContextNotesView | null
  releaseKey: string
  unitIndex: number
  contextOpen?: boolean
  onContextOpenChange?: (open: boolean) => void
  onContextReturn?: () => void
}) {
  const context = readingSupportContext(view, fallback, releaseKey, unitIndex)
  const contextElement = <StoryContextNotes view={context} releaseKey={releaseKey} unitIndex={unitIndex} open={contextOpen} onOpenChange={onContextOpenChange} onReturn={onContextReturn} />
  // 이전 서버/하네스 상태에는 새 필드가 없을 수 있다. 기존 맥락 도움의 동작을 보존한다.
  if (!view) return contextElement
  const invalidBinding = view.status === 'ready' && (view.releaseKey !== releaseKey || view.unitIndex !== unitIndex)
  if (view.status === 'unavailable' || invalidBinding) {
    const reason = invalidBinding ? 'invalid' : view.status === 'unavailable' ? view.reason : 'invalid'
    return <section aria-label="읽기 도움" data-story-reading-supports="unavailable" data-story-reading-supports-reason={reason}>
      <p className={styles.meta}>{reason === 'not_ready' ? '풀이 등 추가 읽기 도움은 아직 준비되지 않았어요.' : reason === 'invalid' ? '이 회차의 풀이 등 추가 읽기 도움을 확인하지 못했어요.' : '풀이 등 추가 읽기 도움을 불러오지 못했어요. 다시 열어 주세요.'}</p>
      {contextElement}
    </section>
  }
  if (view.glosses.length === 0 && view.contextNotes.length === 0) return null
  return <section aria-label="읽기 도움" data-story-reading-supports="ready">
    {view.glosses.length > 0 ? <details className={`${styles.cautions} ${styles.contextNotes}`} data-story-glosses={view.glosses.length}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return
        event.preventDefault()
        event.currentTarget.open = false
        event.currentTarget.querySelector<HTMLElement>('summary')?.focus()
      }}>
      <summary>낱말·표현 풀이 {view.glosses.length}개</summary>
      <ul>{view.glosses.map(note => <li key={note.id} data-story-gloss={note.id}>{note.text}</li>)}</ul>
    </details> : null}
    {contextElement}
  </section>
}
