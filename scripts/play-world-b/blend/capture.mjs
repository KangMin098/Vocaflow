// scripts/play-world-b/blend/capture.mjs
// Attach before the first prompt to the foreground app document, not a preview iframe.
// No persistence or learner identifiers. Both players use the document performance clock.
export function captureWindow(doc, registry, source, kind, condition) {
  const matches = registry.filter(
    (lesson) =>
      lesson.course === source.course &&
      lesson.activity === source.activity &&
      lesson.revision === source.revision
  )
  if (matches.length !== 1 || doc.hidden !== false || !['meaning', 'listen-pick'].includes(kind)) return null
  const lesson = matches[0]
  const win = doc.defaultView
  const now = () => win.performance.now()
  const origin = now()
  const events = [],
    presentation = []
  const setup = Object.freeze({ ...condition })
  let invalid = false,
    closed = false
  const invalidate = () => {
    invalid = true
  }
  doc.addEventListener('visibilitychange', invalidate)
  win.addEventListener('pagehide', invalidate)
  function record(sample, playback) {
    if (closed || invalid) return
    if (
      !sample ||
      doc.hidden ||
      !Number.isFinite(sample.start) ||
      !Number.isFinite(sample.end) ||
      sample.start < origin ||
      sample.end < sample.start ||
      sample.end > now()
    )
      return invalidate()
    const start = sample.start - origin,
      end = sample.end - origin
    if (start >= 300000) return
    if (!playback) {
      presentation.push({ start, end })
      return
    }
    const { word, src, sha256, outcome, replay } = sample
    if (
      !Object.hasOwn(lesson.audio, word) ||
      lesson.audio[word].src !== src ||
      lesson.audio[word].sha256 !== sha256
    )
      return invalidate()
    events.push({ start, end, word, src, sha256, outcome, replay })
  }
  function close() {
    closed = true
    doc.removeEventListener('visibilitychange', invalidate)
    win.removeEventListener('pagehide', invalidate)
  }
  return {
    onPlayback: (e) => record(e, true),
    onPresentation: (e) => record(e, false),
    cancel: close,
    // Finish after clips spanning the boundary have settled, so partial audio is accounted for.
    finish() {
      if (closed) return null
      close()
      if (invalid || doc.hidden || now() - origin < 300000) return null
      const { course, revision, activity } = lesson
      return {
        course,
        revision,
        activity,
        kind,
        condition: setup,
        mode: 'live',
        duration: 300000,
        hidden: false,
        events,
        presentation,
      }
    },
  }
}
