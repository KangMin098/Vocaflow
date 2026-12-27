// scripts/play-world-b/blend/measure.mjs
import { isDeepStrictEqual as same } from 'node:util'
// Input is a pair of foreground traces, never an estimate based on animation duration.
// Registry is the verified word list for that lesson from intake, not a flag supplied by a page.
// Presentation overlaps (e.g. a reaction over a line) must not inflate time.
function presentationMs(intervals) {
  if (!Array.isArray(intervals)) return null
  let total = 0,
    until = 0
  if (
    intervals.some(
      (v) =>
        !v ||
        !Number.isFinite(v.start) ||
        !Number.isFinite(v.end) ||
        v.start < 0 ||
        v.start >= 300000 ||
        v.end <= v.start
    )
  )
    return null
  for (const { start, end } of [...intervals].sort((a, b) => a.start - b.start)) {
    const stop = Math.min(end, 300000)
    total += Math.max(0, stop - Math.max(start, until))
    until = Math.max(until, stop)
  }
  return total
}
export function compareWindow(lesson, game, baseline) {
  const missing = { status: 'unmeasured' }
  if (
    !lesson?.audio ||
    !game ||
    !baseline ||
    game.kind !== 'meaning' ||
    baseline.kind !== 'listen-pick' ||
    typeof game.condition?.device !== 'string' ||
    !game.condition.device.trim() ||
    typeof game.condition.material !== 'string' ||
    !game.condition.material.trim() ||
    !Number.isFinite(game.condition.responseMs) ||
    game.condition.responseMs < 0 ||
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
    const animationMs = presentationMs(trace.presentation)
    if (animationMs === null) return null
    let initialWaitMs = 300000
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
        e.end < e.start ||
        (e.end === e.start && e.outcome !== 'failed' && e.outcome !== 'muted') ||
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
      if (e.outcome === 'ended' || e.outcome === 'interrupted') initialWaitMs = Math.min(initialWaitMs, e.start)
      if (e.outcome === 'failed' || e.end > 300000 || e.outcome === 'muted') {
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
    return {
      words,
      replays,
      interrupted,
      initialWaitMs,
      animationMs,
      spokenMs: spoken,
      silentMs: 300000 - spoken,
    }
  }
  const a = count(game),
    b = count(baseline)
  if (!a || !b?.words) return missing
  return { game: a, baseline: b, status: a.words >= b.words ? 'pass' : 'short' }
}
