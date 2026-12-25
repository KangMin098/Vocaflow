// apps/web/src/lib/play-content/watch-story.ts
// 「보는 이야기」(책 앞 애니메이션) 규칙 — 그리는 도구를 모른다.
// R15: 읽은 책 · 읽은 낱말 · 계단 · 보상에 넣지 않는다. 들은 시간에만 넣는다. 그래서 여기서 돌려주는 것은
// { watchedFull, listenedSeconds } 둘뿐이고, 책 읽기 기록(play_record_book_read)으로 가는 길이 없다.
// 들은 시간을 서버에 남기는 길은 지금 책 읽기 기록 한 줄(way 'listen')뿐이라 — 그것은 「이미 읽은 책」만 받고 길이도
// 책 낭독으로 다시 정한다 — 보는 이야기는 기기에만 남긴다(recordWatchListen). 서버 기록 길이 생기면 그때 옮긴다.
// 문장 시간표 정본: art-src/game/story-anim/stories.json (사본 watch-stories.json — 시험이 정본과 대조한다).
import manifest from './watch-stories.json'

export type WatchSentence = { n: number; text: string; sceneStartMs: number; speechStartMs: number; speechEndMs: number; sceneEndMs: number }
export type WatchStory = { storyId: string; title: string; bookId: string; file: string; sha256: string; bytes: number; durationMs: number; sentences: readonly WatchSentence[] }
/** 보는 이야기가 앱에 돌려주는 것 — 이것뿐이다(R15) */
export type WatchResult = { watchedFull: boolean; listenedSeconds: number }

export const WATCH_STORIES: readonly WatchStory[] = (manifest as { stories: WatchStory[] }).stories

/** 그 책의 보는 이야기(없으면 null — 그 책 앞에는 아무것도 놓지 않는다) */
export function watchStoryFor(bookId: string | null | undefined, stories: readonly WatchStory[] = WATCH_STORIES): WatchStory | null {
  return (bookId && stories.find(story => story.bookId === bookId)) || null
}

/**
 * 영상 주소. base 가 없거나 이상하면 null — 그때 화면은 아무것도 그리지 않는다(mp4 를 둘 곳은 아직 정하지 않았다).
 * base 는 https 주소이거나 같은 사이트의 / 로 시작하는 길만 받는다.
 */
export function watchStoryUrl(story: WatchStory | null, base: string | null | undefined): string | null {
  if (!story) return null
  const root = (base ?? '').trim().replace(/\/+$/, '')
  if (!root) return null
  if (!/^https:\/\/[^\s/]+/.test(root) && !/^\/[^/\s]/.test(root)) return null
  return `${root}/${encodeURIComponent(story.file)}`
}

/** 지금 보여 줄 문장(자막) — 말이 시작한 때부터 그 장면이 끝날 때까지 */
export function sentenceAt(story: WatchStory, ms: number): WatchSentence | null {
  return story.sentences.find(s => ms >= s.speechStartMs && ms < s.sceneEndMs) ?? null
}

type Range = readonly [startMs: number, endMs: number]
function merged(ranges: readonly Range[]): Range[] {
  const sorted = ranges.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a).map(([a, b]) => [Math.max(0, a), b] as const).sort((x, y) => x[0] - y[0])
  const out: [number, number][] = []
  for (const [a, b] of sorted) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]) }
  return out
}

/**
 * 실제로 재생된 구간(video.played) 가운데 말이 나온 시간만 센다(초, 내림). 같은 곳을 되감아 다시 봐도 한 번만 센다.
 * 장면만 흐른 시간·건너뛴 시간은 들은 시간이 아니다.
 */
export function heardSpeechSeconds(story: WatchStory, played: readonly Range[]): number {
  const ranges = merged(played)
  let ms = 0
  for (const s of story.sentences) for (const [a, b] of ranges) ms += Math.max(0, Math.min(b, s.speechEndMs) - Math.max(a, s.speechStartMs))
  return Math.floor(Math.min(ms, story.durationMs) / 1000)
}

/** 끝까지 봤는가 — 끝에 닿았고 모든 문장의 말을 다 들었을 때만 */
export function watchedAll(story: WatchStory, played: readonly Range[], reachedEnd: boolean): boolean {
  if (!reachedEnd) return false
  const ranges = merged(played)
  return story.sentences.every(s => ranges.some(([a, b]) => a <= s.speechStartMs + 50 && b >= s.speechEndMs - 50))
}

export function watchResult(story: WatchStory, played: readonly Range[], reachedEnd: boolean): WatchResult {
  return { watchedFull: watchedAll(story, played, reachedEnd), listenedSeconds: heardSpeechSeconds(story, played) }
}

/* ── 기기에만 남기는 들은 시간 ─────────────────────────────────────────── */
type KeyValue = Pick<Storage, 'getItem' | 'setItem'>
/** 날짜(YYYY-MM-DD, KST) → 이야기 id → 들은 초. 같은 날 같은 이야기는 가장 긴 한 번만(되풀이로 부풀지 않게) */
export type WatchLedger = Record<string, Record<string, number>>
const KEEP_DAYS = 60
export const watchLedgerKey = (childId: string) => `everyen-play-watch:${childId}`

export function readWatchLedger(storage: KeyValue | null | undefined, childId: string): WatchLedger {
  try {
    const raw = JSON.parse(storage?.getItem(watchLedgerKey(childId)) ?? '{}') as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const out: WatchLedger = {}
    for (const [day, row] of Object.entries(raw as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !row || typeof row !== 'object') continue
      const clean = Object.fromEntries(Object.entries(row as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0).map(([k, v]) => [k, Math.floor(v as number)]))
      if (Object.keys(clean).length) out[day] = clean
    }
    return out
  } catch { return {} }
}

/** 들은 시간을 기기에 더한다. 이야기 길이를 넘지 않는다. 저장하지 못하면 false(이번만 사라진다 — 다른 기록을 막지 않는다) */
export function recordWatchListen(storage: KeyValue | null | undefined, childId: string, day: string, story: WatchStory, seconds: number): boolean {
  if (!storage || !childId || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const value = Math.max(0, Math.min(Math.floor(seconds) || 0, Math.floor(story.durationMs / 1000)))
  if (!value) return false
  const ledger = readWatchLedger(storage, childId)
  const row = ledger[day] ?? {}
  row[story.storyId] = Math.max(row[story.storyId] ?? 0, value)
  ledger[day] = row
  const kept = Object.fromEntries(Object.entries(ledger).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, KEEP_DAYS))
  try { storage.setItem(watchLedgerKey(childId), JSON.stringify(kept)); return true } catch { return false }
}

/** 그날 보는 이야기로 들은 초(보호자 보고에 더할 때 — 읽은 책 · 낱말 수에는 넣지 않는다) */
export function watchListenedSeconds(ledger: WatchLedger, day: string): number {
  return Object.values(ledger[day] ?? {}).reduce((sum, v) => sum + v, 0)
}

/* ── 처음 펼칠 때 한 번만(M5 · 27차 조율 22:40) ─────────────────────────────── */
// 보는 이야기는 그 책을 처음 펼칠 때 한 번만 튼다. 다시 읽는 날에는 바로 책이다.
// 이야기가 나오는 날(처음 트는 날)에는 그날의 낱말 뜻 장면을 0 으로, 유닛 마침을 짧은 판으로 줄인다 — 보는 시간이 학습 시간의 4분의 1을 넘지 않게.
// 기기에만 남긴다(다른 기기에서는 한 번 더 나올 수 있다). 저장소를 못 쓰면 지금처럼 매번 튼다 — 막지 않는다.
/** 이야기 id → 처음 튼 날(YYYY-MM-DD, KST) */
export type WatchSeen = Record<string, string>
export const watchSeenKey = (childId: string) => `everyen-play-watch-seen:${childId}`

export function readWatchSeen(storage: KeyValue | null | undefined, childId: string): WatchSeen {
  try {
    const raw = JSON.parse(storage?.getItem(watchSeenKey(childId)) ?? '{}') as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry[1])))
  } catch { return {} }
}

/** 처음 튼 날을 적는다(이미 있으면 그대로 — 가장 이른 날). 저장하지 못하면 false */
export function markWatchSeen(storage: KeyValue | null | undefined, childId: string, storyId: string, day: string): boolean {
  if (!storage || !childId || !storyId || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const seen = readWatchSeen(storage, childId)
  if (seen[storyId]) return true
  seen[storyId] = day
  try { storage.setItem(watchSeenKey(childId), JSON.stringify(seen)); return true } catch { return false }
}

/** 이 책을 펼칠 때 이야기를 틀까 — 아직 한 번도 틀지 않았을 때만 */
export function watchFirstTime(story: WatchStory | null, seen: WatchSeen): boolean {
  return !!story && !seen[story.storyId]
}

/** 오늘이 「이야기가 나오는 날」인가 — 오늘의 책 이야기를 아직 틀지 않았거나(곧 튼다) 오늘 처음 틀었다 */
export function isStoryDay(story: WatchStory | null, seen: WatchSeen, today: string): boolean {
  return !!story && (!seen[story.storyId] || seen[story.storyId] === today)
}
