// scripts/play-world-c/reading.mjs
// C handoff only. The caller owns book navigation and daily totals.
export function offer(movie, book, day) {
  const fits = ['book_id', 'bundle_id', 'revision', 'elements_sha256'].every(
    (k) => movie[k] != null && movie[k] === book[k]
  )
  const seconds = movie.timeline.at(-1)?.sceneEnd
  if (
    !fits ||
    day.optIn !== true ||
    day.alreadyShown !== false ||
    day.independent !== false ||
    day.beforeReading !== true ||
    ![seconds, day.learningSeconds, day.presentationSeconds].every(
      (n) => Number.isFinite(n) && n >= 0
    ) ||
    !seconds ||
    (day.presentationSeconds + seconds) * 4 > day.learningSeconds
  )
    return 'book'
  return day.reduced ? 'still-pages' : 'movie'
}

export function leave(movie, seconds, destination = 'book') {
  if (!['book', 'home'].includes(destination) || !Number.isFinite(seconds)) throw new RangeError()
  const listened = Math.max(0, Math.min(seconds, movie.timeline.at(-1).sceneEnd))
  return { destination, book_id: movie.book_id, listened, practiceOnly: listened > 0 }
}
