// apps/web/src/components/kids/papercut/motion/story-theatre/server/select.ts
import 'server-only'
import type { WatchStory } from '@/lib/play-content/watch-story'
import type { Day } from '../playback'
import approvals from './approvals.json'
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
type Release = AcceptedFile & {
  rightsRef: string
  verifiedGetBytes: number
  mime: string
  rangeVerified: boolean
  reviews: { model: string; sha256: string; pass: boolean; ref: string }[]
}
function verifiedRelease(file: Release) {
  const reviews = file.reviews
  const valid = (x: unknown) => typeof x === 'string' && x.trim().length > 0
  return (
    valid(file.rightsRef) &&
    file.verifiedGetBytes === file.bytes &&
    file.mime === intake.contentType &&
    file.rangeVerified === true &&
    Array.isArray(reviews) &&
    reviews.length === 2 &&
    reviews.every(
      (r) => valid(r?.model) && valid(r.ref) && r.sha256 === file.sha256 && r.pass === true
    ) &&
    reviews[0].model.trim().toLowerCase() !== reviews[1].model.trim().toLowerCase() &&
    reviews[0].ref !== reviews[1].ref
  )
}
// Only the application server calls this entry. No caller-provided authorization.
export function forSelectedBook(book: Edition | null, day: Day | null) {
  if (!book || !Array.isArray(approvals.approvedFiles)) return null
  const matches = (approvals.approvedFiles as Release[]).filter((f) => f?.bookId === book.bookId)
  if (matches.length !== 1 || !verifiedRelease(matches[0])) return null
  return selectStory(book, matches[0], day)
}

// Internal policy check for the separately verified server allowlist.
function selectStory(book: Edition | null, approved: AcceptedFile | null, day: Day | null) {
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
  const records = intake.stories.filter((s) => s?.bookId === book.bookId)
  if (records.length !== 1) return null
  const item = records[0]
  if (
    !item ||
    item.release !== 'dev' ||
    !item.r14 ||
    !item.audioMatch ||
    item.object !== 'v1/' + item.file ||
    !/^[a-z0-9-]+\.mp4$/.test(item.file) ||
    !Number.isSafeInteger(item.bytes) ||
    item.bytes <= 0 ||
    item.bytes > 10485760 ||
    !Array.isArray(item.sentences) ||
    item.sentences.length !== item.r14.heard ||
    item.sentences.some(
      (s, i) =>
        !s?.clipSha256 ||
        !s.artSha256 ||
        s.n !== i + 1 ||
        !s.correlation ||
        s.correlation < 0.98 ||
        s.sceneStartMs !== (i === 0 ? 0 : item.sentences[i - 1].sceneEndMs) ||
        !(
          s.sceneStartMs <= s.speechStartMs &&
          s.speechStartMs < s.speechEndMs &&
          s.speechEndMs <= s.sceneEndMs
        )
    ) ||
    item.sentences.at(-1)?.sceneEndMs !== item.durationMs ||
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
    sentences: sentences.map(
      ({ n, text, sceneStartMs, speechStartMs, speechEndMs, sceneEndMs }) => ({
        n,
        text,
        sceneStartMs,
        speechStartMs,
        speechEndMs,
        sceneEndMs,
      })
    ),
  }
  return { mode: day.reduced ? 'still-pages' : 'movie', story } as const
}
