// scripts/play-world-b/blend/measure.mjs
import { isDeepStrictEqual as same } from 'node:util'
// Input is a pair of foreground traces, never an estimate based on animation duration.
// Registry is the verified word list for that lesson from intake, not a flag supplied by a page.
export function compareWindow(lesson, game, baseline) {
  const missing = { status: 'unmeasured' }
  if (
    !lesson ||
    !game ||
    !baseline ||
    game.kind !== 'meaning' ||
    baseline.kind !== 'listen-pick' ||
    !game.condition ||
    !same(game.condition, baseline.condition)
  )
    return missing
  function count(trace) {
    if (
      trace.duration !== 300000 ||
      trace.course !== lesson.course ||
      trace.activity !== lesson.activity ||
      trace.revision !== lesson.revision ||
      trace.hidden !== false ||
      trace.mode !== 'live' ||
      !Array.isArray(trace.events)
    )
      return null
    let last = 0,
      spoken = 0,
      interrupted = 0,
      words = 0,
      replays = 0
    for (const e of trace.events) {
      if (
        !e ||
        !Number.isFinite(e.start) ||
        !Number.isFinite(e.end) ||
        e.start < last ||
        e.end <= e.start ||
        e.start >= 300000 ||
        !Object.hasOwn(lesson.audio, e.word) ||
        !lesson.audio[e.word] ||
        e.sha256 !== lesson.audio[e.word].sha256 ||
        e.src !== lesson.audio[e.word].src ||
        !['ended', 'interrupted', 'muted', 'failed'].includes(e.outcome) ||
        typeof e.replay !== 'boolean'
      )
        return null
      last = e.end
      if (e.outcome === 'failed' || e.outcome === 'muted' || e.end > 300000) {
        interrupted++
        if (e.end > 300000 && ['interrupted', 'ended'].includes(e.outcome)) spoken += 300000 - e.start
        continue
      }
      spoken += e.end - e.start
      if (e.outcome === 'interrupted') {
        interrupted++
        continue
      }
      words++
      if (e.replay) replays++
    }
    return { words, replays, interrupted, spokenMs: spoken, silentMs: 300000 - spoken }
  }
  const a = count(game),
    b = count(baseline)
  if (!a || !b?.words) return missing
  return { game: a, baseline: b, status: a.words >= b.words ? 'pass' : 'short' }
}
