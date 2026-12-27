// apps/web/src/components/kids/papercut/motion/story-theatre/playback.ts
import type { WatchStory } from '../../../../../lib/play-content/watch-story'
export type Day = {
  optIn: boolean
  beforeReading: boolean
  independent: boolean
  alreadyShown: boolean
  learningSeconds: number
  presentationSeconds: number
  reduced: boolean
}
// A value import from watch-story.ts would also ship the old six-title catalogue.
// Compare against the app implementation in playback.test.ts.
function watchResult(story: WatchStory, played: Playback['playedMs'], ended: boolean) {
  const union: [number, number][] = []
  for (const [start, end] of [...played].sort((a, b) => a[0] - b[0])) {
    const last = union.at(-1)
    if (last && last[1] >= start) last[1] = Math.max(last[1], end)
    else union.push([Math.max(start, 0), end])
  }
  let heard = 0
  let full = ended && story.sentences.length > 0
  for (const { speechStartMs: a, speechEndMs: b } of story.sentences) {
    full = full && union.some(([x, y]) => x <= a + 50 && y >= b - 50)
    for (const [x, y] of union) heard += Math.max(0, Math.min(b, y) - Math.max(a, x))
  }
  return {
    watchedFull: full,
    listenedSeconds: Math.floor(Math.min(heard, story.durationMs) / 1000),
  }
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
