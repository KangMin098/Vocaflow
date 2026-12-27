// scripts/play-world-c/supply.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { evidence, verify, sha, audio } from './audit.mjs'

const json = (p) => JSON.parse(readFileSync(p))
const lock = readFileSync('scripts/play-world-c/supply-lock.json', 'utf8').replace(/\r\n/g, '\n')
assert.equal(sha(lock), 'cc80c9893a630901e390743db92710bcacd4191cf26521af83dcdd35e5d3e91a')
const { sources, intakeSha, bucket, bytes_limit } = JSON.parse(lock)
const pins = json('scripts/play-world-c/dev-editions.json')
const app = json('apps/web/src/lib/play-content/watch-stories.json')
const stories = []

// Compare decoded AAC with the verified PCM. Legacy starts are in rounded
// milliseconds. Search within 2 ms and report a mismatch instead of retiming.
function correlation(decoded, wav, ms) {
  const pcm = wav.subarray(wav.indexOf('data') + 8)
  let best = -1
  for (let delta = -48; delta <= 48; delta++) {
    const offset = 2 * (Math.round(ms * 24) + delta)
    let a = 0,
      b = 0,
      c = 0
    for (let i = 0; i < pcm.length; i += 38) {
      const x = pcm.readInt16LE(i),
        y = decoded.readInt16LE(i + offset)
      a += x * x
      b += y * y
      c += x * y
    }
    best = Math.max(best, c / Math.sqrt(a * b))
  }
  return +best.toFixed(4)
}

for (const f of sources) {
  const unit = f.unit ?? f.storyId.slice(9)
  const e = evidence(unit),
    { t, row, pages } = e
  const pin = pins[unit]
  const snapshot = [
    unit,
    t.book_id,
    t.bundle_id,
    t.revision,
    t.elements_sha256,
    row.bundle.status,
    row.bundle.release,
    t.sentences.map((s) => [
      s.id,
      String(s.page),
      s.text,
      s.clear?.sha256,
      s.clear?.seconds?.toString(),
    ]),
    pages.map((x) => x.webp_sha256),
    pin.questionPages,
  ]
  assert.equal(sha(JSON.stringify(snapshot)), pin.digest, unit)
  if (unit !== 'my-family') verify(e)
  for (const priorCut of [f.board42, f.board50Draft, f.strideDraft, f.beforeReveal].filter(
    Boolean
  )) {
    const prior = readFileSync(priorCut.source)
    assert.equal(sha(prior), priorCut.sha256)
    assert.equal(prior.length, priorCut.bytes)
    assert.notEqual(priorCut.object, f.object)
  }
  if (f.intermediate) {
    const draft = readFileSync(f.intermediate.source)
    assert.equal(sha(draft), f.intermediate.sha256)
    assert.equal(draft.length, f.intermediate.bytes)
    assert.notEqual(f.intermediate.object, f.object)
  }
  if (f.previous) {
    const previous = readFileSync(f.previous.source)
    assert.equal(sha(previous), f.previous.sha256)
    assert.equal(previous.length, f.previous.bytes)
    assert.notEqual(f.previous.object, f.object)
  }
  const bytes = readFileSync(f.source)
  assert.equal(sha(bytes), f.sha256)
  assert.equal(bytes.length, f.bytes)
  assert(f.bytes <= bytes_limit)
  assert.equal(f.book_id, t.book_id)
  const durationMs = Math.round(f.seconds * 1000)
  const probe = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,duration',
      '-of',
      'json',
      f.source,
    ])
  )
  for (const type of ['audio', 'video'])
    assert(
      Math.abs(probe.streams.find((s) => s.codec_type === type).duration * 1000 - durationMs) < 45
    )
  const decoded = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', f.source, '-ac', '1', '-ar', '24000', '-f', 's16le', '-'],
    { maxBuffer: 3000000 }
  )
  let lines
  if (f.time_source) {
    const raw = readFileSync(f.time_source)
    // Check both checkout and LF-normalised Git bytes on Windows.
    assert(
      [
        sha(raw),
        sha(raw.toString().replace(/\r?\n/g, '\r\n')),
        sha(raw.toString().replace(/\r\n/g, '\n')),
      ].includes(f.time_file_sha256)
    )
    const m = JSON.parse(raw)
    assert.equal(m.book_id, t.book_id)
    for (const [i, s] of m.timeline.entries()) {
      assert.equal(s.id, t.sentences[i].id)
      assert.equal(s.art, pages[i].webp_sha256)
      assert.equal(s.sha256, t.sentences[i].clear.sha256)
    }
    assert.equal(m.elements_sha256, t.elements_sha256)
    assert.equal(m.bundle_id, t.bundle_id)
    assert.equal(m.revision, t.revision)
    lines = m.timeline.map((s) => ({
      n: s.page,
      text: s.text,
      sceneStartMs: s.sceneStart * 1000,
      speechStartMs: s.start * 1000,
      speechEndMs: s.end * 1000,
      sceneEndMs: s.sceneEnd * 1000,
    }))
  } else {
    const m = app.stories.find((s) => s.storyId === t.story_id)
    assert.equal(m.sha256, f.previous?.sha256 ?? f.sha256)
    if (f.previous) {
      const audioPackets = (file) =>
        sha(
          execFileSync('ffmpeg', [
            '-v',
            'error',
            '-i',
            file,
            '-vn',
            '-c:a',
            'copy',
            '-f',
            'adts',
            '-',
          ])
        )
      assert.equal(audioPackets(f.source), audioPackets(f.previous.source))
    }
    assert.equal(m.bookId, t.book_id)
    assert.equal(m.durationMs, durationMs)
    lines = m.sentences
  }
  assert.equal(lines.length, t.sentences.length)
  assert(pin.questionPages.every((p) => Number.isInteger(p) && p > 0 && p <= lines.length))
  const sentences = await Promise.all(
    lines.map(async (s, i) => {
      const clip = t.sentences[i],
        art = pages[i]
      assert.equal(s.n, i + 1)
      assert.equal(s.text, clip.text)
      assert.equal(art.text, s.text)
      assert.equal(art.verdict, 'pass')
      assert.equal(
        sha(
          readFileSync('apps/web/public/kids/papercut/story/' + t.story_id + '/p' + s.n + '.webp')
        ),
        art.webp_sha256
      )
      assert(
        s.sceneStartMs === (lines[i - 1]?.sceneEndMs ?? 0) &&
          s.speechStartMs >= s.sceneStartMs &&
          s.speechEndMs > s.speechStartMs &&
          s.speechEndMs <= s.sceneEndMs
      )
      const score = clip.clear
        ? correlation(decoded, await audio(clip.clear), s.speechStartMs)
        : null
      return {
        ...s,
        id: clip.id,
        artSha256: art.webp_sha256,
        clipSha256: clip.clear?.sha256 ?? null,
        correlation: score,
      }
    })
  )
  assert.equal(sentences.at(-1).sceneEndMs, durationMs)
  const object = f.object
  const audioMatch = sentences.every((s) => s.correlation >= 0.98)
  console.log(unit, sentences.length, audioMatch ? 'match' : sentences.map((s) => s.correlation))
  stories.push({
    storyId: t.story_id,
    title: t.title,
    bookId: t.book_id,
    bundleId: t.bundle_id,
    revision: t.revision,
    elementsSha256: t.elements_sha256,
    status: row.bundle.status,
    release: row.bundle.release,
    source: f.source,
    sourceGroup: f.unit ? 'C' : 'legacy',
    object,
    file: object.split('/').at(-1),
    bytes: f.bytes,
    sha256: f.sha256,
    durationMs,
    sentences,
    questionPages: pin.questionPages,
    r14: e.audit
      ? { model: e.audit.served_models, clipsSha: e.audit.clips_sha, heard: e.audit.heard }
      : null,
    audioMatch,
    videoReview: 'NEW_FLOOR_PENDING',
    publicRights: 'unconfirmed',
    approved: false,
  })
}
for (const key of ['bookId', 'storyId', 'file', 'object', 'sha256', 'bundleId'])
  assert.equal(new Set(stories.map((s) => s[key])).size, 15, key)
const output = {
  intakeSha,
  bucket,
  contentType: 'video/mp4',
  overwrite: false,
  adminCommit: '44261b1942eff23a5d2b16693564b5995c076d3b',
  artCommit: '922441f6103d21e7f525372c951828a9192663c2',
  stories,
}
const path = 'apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json'
if (process.argv.includes('--generate')) writeFileSync(path, JSON.stringify(output, null, 2) + '\n')
else assert.deepEqual(json(path), output)
