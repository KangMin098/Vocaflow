// scripts/play-world-c/storage-plan.mjs
// Offline, pre-upload only. No service client, credential or approval mutation.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
const read = (p) => JSON.parse(readFileSync(p))
const ledger = read('apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json')
const reviews = read('scripts/play-world-c/reviews-50b.json')
const nonblank = (x) => typeof x === 'string' && x.trim().length > 0
function qualified(film, item) {
  const pair = film?.reviews
  return (
    film?.release === true &&
    film.first === 'PASS' &&
    film.second === 'PASS' &&
    nonblank(film.rightsRef) &&
    film.publicRights === true &&
    item.release === 'dev' &&
    ['bookId', 'bundleId', 'revision', 'elementsSha256'].every(
      (k) => item[k] && film.edition?.[k] === item[k]
    ) &&
    Array.isArray(item.sentences) &&
    item.audioMatch === true &&
    item.r14?.heard === item.sentences.length &&
    item.sentences.length > 0 &&
    item.sentences.every(
      (l) => l?.clipSha256 && l.artSha256 && Number.isFinite(l.correlation) && l.correlation >= 0.98
    ) &&
    film.object === item.object &&
    film.sha256 === item.sha256 &&
    Array.isArray(pair) &&
    pair.length === 2 &&
    pair.every(
      (r) =>
        nonblank(r?.model) &&
        nonblank(r.ref) &&
        r.pass === true &&
        r.heardFull === true &&
        r.watchedFull === true &&
        r.sha256 === item.sha256
    ) &&
    pair[0].model.trim().toLowerCase() !== pair[1].model.trim().toLowerCase() &&
    pair[0].ref.trim() !== pair[1].ref.trim()
  )
}
// First handoff is limited to the two agreed titles. Later batches need
// their own exact scope. A successful GET is still required by server/select.
export function plan(stories, films, approvedFiles) {
  assert(Array.isArray(approvedFiles))
  const objects = []
  for (const unit of ['numbers', 'dress-up']) {
    const key = 'unit-fit-' + unit
    const rows = stories.filter((s) => s.storyId === key)
    const evidence = films.filter((f) => f.storyId === key)
    if (rows.length !== 1 || evidence.length !== 1) continue
    const item = rows[0],
      film = evidence[0]
    if (!qualified(film, item)) continue
    const { bookId, bundleId, revision, elementsSha256, source, object, sha256, bytes } = item
    assert.match(object, /^v1\/[a-z0-9-]+\.mp4$/)
    assert.equal(object, 'v1/' + item.file)
    assert.equal(object, 'v1/' + unit + '-r' + revision + '-' + sha256.slice(0, 16) + '.mp4')
    const data = readFileSync(source)
    assert.equal(sha(data), sha256)
    assert(bytes === data.length && bytes > 0 && bytes <= 10485760)
    const uploaded = approvedFiles.filter((f) => f.object === object || f.sha256 === sha256)
    if (uploaded.length) {
      assert(
        uploaded.every((f) => f.sha256 === sha256 && f.bytes === bytes),
        'conflicting remote bytes'
      )
      continue
    }
    assert(!objects.some((o) => o.sha256 === sha256 || o.object === object))
    objects.push({
      bookId,
      bundleId,
      revision,
      elementsSha256,
      source,
      object,
      sha256,
      bytes,
      rightsRef: film.rightsRef,
      reviews: film.reviews,
    })
  }
  return { bucket: ledger.bucket, contentType: ledger.contentType, overwrite: false, objects }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sources } = read('scripts/play-world-c/supply-lock.json')
  for (const item of ledger.stories) {
    const source = sources.find((s) => s.storyId === item.storyId)
    assert(source && ['source', 'sha256', 'bytes', 'object'].every((k) => item[k] === source[k]))
  }
  const { approvedFiles } = read(
    'apps/web/src/components/kids/papercut/motion/story-theatre/server/approvals.json'
  )
  console.log(JSON.stringify(plan(ledger.stories, reviews.films, approvedFiles), null, 2))
}
