// apps/web/src/components/kids/papercut/motion/story-theatre/playback.ts
import { watchResult, type WatchStory } from '../../../../../lib/play-content/watch-story'
import intake from './intake.json'

export type Candidate = (typeof intake.stories)[number]
type Edition = Pick<Candidate, 'bookId' | 'bundleId' | 'revision' | 'elementsSha256'>
// Supplied only by the app's separately verified allowlist, never by the player.
export type AcceptedFile = Edition &
  Pick<Candidate, 'object' | 'sha256' | 'bytes'> & {
    publicRights: boolean
    independentPass: boolean
    verifiedGetSha256: string
  }
export type Day = {
  optIn: boolean
  beforeReading: boolean
  independent: boolean
  alreadyShown: boolean
  learningSeconds: number
  presentationSeconds: number
  reduced: boolean
}
export function selectStory(book: Edition | null, approved: AcceptedFile | null, day: Day | null) {
  if (
    !book ||
    !approved ||
    !day ||
    day.optIn !== true ||
    day.beforeReading !== true ||
    day.independent !== false ||
    day.alreadyShown !== false ||
    approved.publicRights !== true ||
    approved.independentPass !== true
  )
    return null
  const item = intake.stories.find((s) => s.bookId === book.bookId)
  if (
    !item ||
    item.release !== 'dev' ||
    !item.r14 ||
    !item.audioMatch ||
    !(['bookId', 'bundleId', 'revision', 'elementsSha256'] as const).every(
      (k) => item[k] === book[k] && item[k] === approved[k]
    ) ||
    item.sha256 !== approved.sha256 ||
    item.sha256 !== approved.verifiedGetSha256 ||
    item.bytes !== approved.bytes ||
    item.object !== approved.object
  )
    return null
  if (
    ![day.learningSeconds, day.presentationSeconds].every((n) => Number.isFinite(n) && n >= 0) ||
    (day.presentationSeconds + item.durationMs / 1000) * 4 > day.learningSeconds
  )
    return null
  // Only return public player fields. Answer pages and audit records stay out of the player.
  const { storyId, title, bookId, file, sha256, bytes, durationMs, sentences } = item
  const story: WatchStory = {
    storyId,
    title,
    bookId,
    file,
    sha256,
    bytes,
    durationMs,
    sentences: structuredClone(sentences),
  }
  return { mode: day.reduced ? 'still-pages' : 'movie', story } as const
}

export type Playback = {
  /** Audible playback only, in media milliseconds. Never use currentTime after a seek. */
  playedMs: readonly (readonly [number, number])[]
  /** Cumulative presentation time including silence and replays. Exclude pauses. */
  displayedMs: number
  reachedEnd: boolean
  exposed?: boolean
  audioFailed?: boolean
}
export function finishStory(story: WatchStory | null, playback: Playback | null) {
  const elapsed = playback?.displayedMs
  const presentationSeconds =
    typeof elapsed === 'number' && Number.isFinite(elapsed) && elapsed >= 0 ? elapsed / 1000 : 0
  const ranges = Array.isArray(playback?.playedMs)
    ? playback.playedMs.filter(
        (pair) =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          pair.every(Number.isFinite) &&
          pair[1] > pair[0]
      )
    : []
  // On failure preserve earlier confirmed audible ranges only.
  const result = story
    ? watchResult(story, ranges, playback?.reachedEnd === true && !playback.audioFailed)
    : { watchedFull: false, listenedSeconds: 0 }
  const exposed = playback?.exposed === true || presentationSeconds > 0 || ranges.length > 0
  return { ...result, presentationSeconds, practiceOnly: exposed, shownToday: exposed }
}
