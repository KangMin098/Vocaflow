// apps/web/src/components/kids/guide/useListeningPlace.ts
import { useState } from 'react'
import type { GuideBook } from './guide-types'
import { lastIncompletePage, readerModes } from './reader-modes'

interface Place { page: number; sentence: number }

function placeKey(book: GuideBook, childId?: string) {
  return childId ? JSON.stringify(['everyen-play-listen:v1', childId, book.id, book.revision]) : null
}

export function shelfListeningPlace(book: GuideBook, childId: string) {
  const place = loadPlace(placeKey(book, childId), book)
  if (!place || place.page <= lastIncompletePage(book.pages)) return null
  const allows = readerModes(book, book.guide?.island ?? book.level)
  return allows('listen') || allows('together') ? place : null
}

function loadPlace(key: string | null, book: GuideBook): Place | null {
  if (!key) return null
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!Number.isInteger(value?.page) || !Number.isInteger(value?.sentence)) return null
    const { page, sentence } = value
    const scene = book.pages[page]
    if (!scene || sentence < 0) return null
    const line = scene.voice?.[sentence]
    if (scene.voice?.length ? !(line?.story || line?.clear) : !scene.audio || sentence !== 0) return null
    return { page, sentence }
  } catch { return null }
}

// 완독·학습 기록과 독립된 연속 재생 위치. 쪽 단위 음성은 해당 쪽 처음부터 듣는다.
export function useListeningPlace(book: GuideBook, childId?: string) {
  const key = placeKey(book, childId)
  const [stored, setStored] = useState(() => ({ key, place: loadPlace(key, book) }))
  function remember(place: Place | null) {
    if (!key) return
    setStored({ key, place })
    try {
      if (place) localStorage.setItem(key, JSON.stringify(place))
      else localStorage.removeItem(key)
    } catch { /* 이 책을 닫기 전까지만 기억한다. */ }
  }
  return { place: stored.key === key ? stored.place : loadPlace(key, book), remember }
}
