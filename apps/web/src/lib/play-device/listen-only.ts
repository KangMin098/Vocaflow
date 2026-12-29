// apps/web/src/lib/play-device/listen-only.ts
// 듣기만(PLAY_METHOD_ALIGNMENT_DESIGN §3.6) 기기 설정 — 보호자 화면에서 켠다(기본 끔), 잠자리 타이머 15·30분.
// 이 기기에만 둔다(listen-speed 와 같은 방식). 저장소를 쓸 수 없으면 이번 실행에서만 기억한다.
import { useSyncExternalStore } from 'react'
import type { RereadBook } from '@/lib/play-content/book-reads'

export const LISTEN_ONLY_KEY = 'everyen-play-listen-only'
export type ListenOnlyMinutes = 15 | 30
export interface ListenOnlySetting { on: boolean; minutes: ListenOnlyMinutes }
const OFF: ListenOnlySetting = { on: false, minutes: 15 }

/** 저장 값 → 설정(순수). 꼴이 맞지 않으면 끔. */
export function parseListenOnly(raw: string | null): ListenOnlySetting {
  if (raw === 'on:15') return { on: true, minutes: 15 }
  if (raw === 'on:30') return { on: true, minutes: 30 }
  return OFF
}

const listeners = new Set<() => void>()
let cached: ListenOnlySetting | null = null

function read(): ListenOnlySetting {
  if (cached === null) { try { cached = parseListenOnly(localStorage.getItem(LISTEN_ONLY_KEY)) } catch { cached = OFF } }
  return cached
}

export function setListenOnly(next: ListenOnlySetting): void {
  cached = next.on ? { on: true, minutes: next.minutes } : OFF
  try { if (next.on) localStorage.setItem(LISTEN_ONLY_KEY, `on:${next.minutes}`); else localStorage.removeItem(LISTEN_ONLY_KEY) } catch { /* 이번 실행에서만 기억 */ }
  listeners.forEach(listener => listener())
}

export function useListenOnly(): [ListenOnlySetting, (next: ListenOnlySetting) => void] {
  const value = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, read, () => OFF)
  return [value, setListenOnly]
}

/** 듣기만으로 이어 틀 이야기 낭독 클립(쪽·문장 순서, 이야기 소리가 없으면 또렷한 소리). 문장 소리가 없는 쪽이 있으면 빈 목록 — 새로 합성하지 않는다. */
export function storyClips(book: Pick<RereadBook, 'pages'>): string[] {
  const out: string[] = []
  for (const page of book.pages) {
    if (!page.voice?.length) return []
    for (const sentence of page.voice) {
      const url = sentence.story?.url ?? sentence.clear?.url
      if (!url) return []
      out.push(url)
    }
  }
  return out
}

/** 듣기만 목록: 이미 읽은 책 가운데 이 기기에 보관된 책(보관 색인 id)이고 낭독이 다 있는 책만, 읽은 차례대로. */
export function listenOnlyBooks(books: readonly RereadBook[], storedIds: ReadonlySet<string>): RereadBook[] {
  return books.filter(book => (storedIds.has(book.id) || storedIds.has(`today:${book.id}`)) && storyClips(book).length > 0)
}
