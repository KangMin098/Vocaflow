// scripts/play-world-c/reading.mjs
import { require as loadTS } from 'tsx/cjs/api'
const { finishStory } = loadTS(
  '../../apps/web/src/components/kids/papercut/motion/story-theatre/playback.ts',
  import.meta.url
)
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { readFileSync } from 'node:fs'

// Load separately from the caller. An absent or corrupt entry disables only that title.
const editions = new Map()
const pins = {
  numbers: 'e16260695637e39a32d5193e6b5feb55b29715ac7f87c3dcd838c7829d34b93e',
  animals: 'b8d409b2642534bb3f671ed5a8ac1946ef684276201c33fad84154486c95e69e',
  breakfast: '2c6271050f3f2058db6c60d52e73c4667493af39a1d0e59cde5e1f31daac802f',
  'hands-help': '013864d5aad14923afd028fb15e6a0dfad86e47d161892ede966c52af4a4c94a',
  colors: 'b06aea3f782467d2c72da22b629bca7ffcaf2ceae3f2aec2c91d69c5c0f4141c',
  'feet-go': 'c5d6b0251177aa90843557407e275dc9b16e5dfec28a53acab3b0384262dc0bc',
  'sky-things': '0fd8ea10ecd6762dfb211fc7412dc3e6f467f7e93b11701587b75ca70071bc7c',
  'my-room': '8eb1af6504731d1b1f037f858ada5d47747437561e0288afe7b5405b94d64055',
  'body-friends': 'aecc613b34c9274a397c652be2bf7f211cdcc35eac45ad47992402ed2e0826fe',
}
for (const [unit, digest] of Object.entries(pins)) {
  try {
    const movie = JSON.parse(readFileSync(new URL('./' + unit + '.time.json', import.meta.url)))
    if (createHash('sha256').update(JSON.stringify(movie)).digest('hex') === digest)
      editions.set(movie.book_id, movie)
  } catch {
    /* No reviewed timeline, no preview. */
  }
}
const keys = ['book_id', 'bundle_id', 'revision', 'elements_sha256']
function edition(book) {
  const ref = editions.get(book?.book_id)
  return ref && keys.every((k) => ref[k] === book[k]) ? ref : null
}

function checked(movie, book) {
  const ref = edition(book)
  if (!ref || edition(movie) !== ref || !isDeepStrictEqual(movie.timeline, ref.timeline))
    return null
  if ('sentences' in book) {
    const lines = book.sentences
    if (
      !Array.isArray(lines) ||
      lines.length !== ref.timeline.length ||
      !ref.timeline.every((s, i) => {
        const v = lines[i]
        return (
          v?.id === s.id &&
          v.page === s.page &&
          v.text === s.text &&
          v.clear?.sha256 === s.sha256 &&
          Number.isFinite(v.clear.seconds) &&
          Math.abs(v.clear.seconds - (s.end - s.start)) < 0.005
        )
      })
    )
      return null
  }
  return ref
}

// C handoff only. The caller owns book navigation and daily totals.
export function offer(movie, book, day) {
  const seconds = checked(movie, book)?.timeline.at(-1)?.sceneEnd
  if (
    !seconds ||
    day?.optIn !== true ||
    day.alreadyShown !== false ||
    day.independent !== false ||
    day.beforeReading !== true ||
    ![day.learningSeconds, day.presentationSeconds].every((n) => Number.isFinite(n) && n >= 0) ||
    (day.presentationSeconds + seconds) * 4 > day.learningSeconds
  )
    return 'book'
  return day.reduced ? 'still-pages' : 'movie'
}

// A number is a continuous prefix in seconds. Seeking callers pass Playback.
export function leave(movie, progress, destination = 'book', book = movie) {
  const ref = checked(movie, book)
  const story = ref
    ? {
        durationMs: ref.timeline.at(-1).sceneEnd * 1000,
        sentences: ref.timeline.map((s) => ({
          speechStartMs: s.start * 1000,
          speechEndMs: s.end * 1000,
        })),
      }
    : null
  const prefix = Number.isFinite(progress)
    ? Math.min(story?.durationMs ?? Infinity, Math.max(0, progress * 1000))
    : 0
  const playback =
    progress && typeof progress === 'object'
      ? progress
      : {
          displayedMs: prefix,
          playedMs: prefix ? [[0, prefix]] : [],
          reachedEnd: !!story && prefix === story.durationMs,
        }
  const { listenedSeconds, watchedFull, presentationSeconds, practiceOnly } = finishStory(
    story,
    playback
  )
  return {
    destination: destination === 'home' ? 'home' : 'book',
    book_id: edition(book)?.book_id ?? null,
    listened: listenedSeconds,
    watchedFull,
    presentationSeconds,
    practiceOnly,
  }
}
