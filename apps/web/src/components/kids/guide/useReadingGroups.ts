// apps/web/src/components/kids/guide/useReadingGroups.ts
'use client'
import { useState } from 'react'
import type { GuideBook } from './guide-types'

type Cuts = Record<number, number[]>

function read(key: string | null, pages: number): Cuts {
  if (!key) return {}
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}')
    const valid: Cuts = {}
    for (const [page, cuts] of Object.entries(value)) {
      if (Number.isInteger(+page) && +page >= 0 && +page < pages && Array.isArray(cuts) && cuts.every(Number.isInteger)) {
        valid[+page] = cuts
      }
    }
    return valid
  } catch { return {} }
}

/** Only sentence offsets are stored. Source text, history and grading are untouched. */
export function useReadingGroups(book: GuideBook, childId?: string) {
  const key = childId ? JSON.stringify(['everyen-play-groups:v1', childId, book.id, book.revision]) : null
  const identity = JSON.stringify([key, book.id, book.revision])
  const [saved, setSaved] = useState(() => ({ identity, cuts: read(key, book.pages.length) }))
  const cuts = saved.identity === identity ? saved.cuts : read(key, book.pages.length)
  function update(page: number, boundaries: number[]) {
    const next = { ...cuts }
    if (boundaries.length) next[page] = boundaries
    else delete next[page]
    setSaved({ identity, cuts: next })
    if (!key) return
    try {
      if (Object.keys(next).length) localStorage.setItem(key, JSON.stringify(next))
      else localStorage.removeItem(key)
    } catch { /* Continue with in-memory groups while the reader is open. */ }
  }
  return { cuts, update }
}
