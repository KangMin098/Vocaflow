// scripts/play-world-b/blend/intake.mjs
import { audit, snapshot, media, inspect, wav } from './audit.mjs'
import { eligible, resolvePicture } from './scope.mjs'
import { isDeepStrictEqual as equal } from 'node:util'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'

// Explicit owner snapshots. A caller cannot elevate an arbitrary commit or decision via CLI.
export const r48Pins = Object.freeze({
  factory: '30139ece4a13e758a0eb599f7bb212315bbc81f4',
  art: '0d4611f9e90e5212aaef97f432680fe794b2a794',
  audio: '44261b1942eff23a5d2b16693564b5995c076d3b',
  app: '922441f6103d21e7f525372c951828a9192663c2',
})
export const r55Pins = Object.freeze({ ...r48Pins, art: 'e1c6ab9d14196f6afc6610f744804a41c84cfdfa' })
export const pins = Object.freeze({ ...r55Pins, art: 'c36feab0a157f1fb07d11c17b2ae7969f113d541' })
const stageCommit = '9419dd62d075e5a5de4810baaad431f63b7da044'
const folders = { factory: 'world', art: 'papercut', audio: 'method-admin', app: 'integration' }
const hash = (b) => (b ? createHash('sha256').update(b).digest('hex') : null)
const lib = 'apps/web/src/lib/play-content/'
const files = ['SoundMill.tsx', 'round.ts'].map(
  (p) => 'apps/web/src/components/kids/papercut/motion/blend/' + p
)
const courseFile = 'scripts/kids/phonics-island/phonics-island-release.bundle.json'
const root = 'scripts/play/reviews/blend/'
function decision(repo, path, expected) {
  const bytes = repo.read(path)
  if (!bytes) return false
  try {
    return equal(JSON.parse(bytes.toString()), expected)
  } catch {
    return false
  }
}
export function frameEvidence(card) {
  const f = card.display
  return {
    word: card.word,
    ko: card.ko,
    original: card.original.picture,
    file: media(f.picture.src),
    sheetSha256: f.hash,
    frame: f.picture,
    cellSha256: f.cellHash,
  }
}
export function reviewedCell(repo, card) {
  if (!card.display?.ink || !card.display.cellHash || !card.display.picture || !card.original?.picture)
    return false
  const frame = frameEvidence(card)
  return (
    decision(repo, root + card.word + '.picture.json', {
      ...frame,
      meaning: 'PASS',
      rights: 'PLAY',
      face: 'NONE',
      scope: 'cell',
      quality: 'R41',
      judgments: ['sol', 'terra'].map((name) => name + '.json'),
    }) &&
    ['sol', 'terra'].every((name) =>
      decision(repo, root + card.word + '/' + name + '.json', {
        ...frame,
        judge: name,
        verdict: 'PASS',
        standard: 'R41',
      })
    )
  )
}
// Compare authored data at source and at consumption. Display substitutions belong to the app.
export function matchesActivity(courses, row) {
  const matches = courses.filter((c) => c.id === row.id)
  return (
    matches.length === 1 &&
    matches[0].revision === row.revision &&
    equal(matches[0].activities?.[row.slot - 1], row.activity)
  )
}

export async function runtimeFrame(app, word, card) {
  const binding = resolvePicture(word, app.bindings)
  if (!binding) return null
  const actual = await inspect(app.read(media(binding.picture.src)), binding.picture, binding.expected)
  return actual.ink &&
    equal(actual.picture, card.display.picture) &&
    actual.hash === card.display.hash &&
    actual.cellHash === card.display.cellHash
    ? actual
    : null
}

export async function intake() {
  const { report } = await audit(pins)
  const repos = Object.fromEntries(
    Object.entries(folders).map(([key, folder]) => [key, snapshot('../Vocaflow-play-' + folder, pins[key])])
  )
  const { factory, art, audio, app } = repos
  const evidence = Object.fromEntries(files.map((path) => [path, hash(factory.read(path))]))
  const parts = [
    ...[
      'Instrument.tsx',
      'Kitchen.tsx',
      'Workshop.tsx',
      'kitchen-motion.ts',
      'instrument.css',
      'stage.css',
      'SoundMeaning.tsx',
      'session.ts',
      'listen.ts',
    ].map((name) => 'apps/web/src/components/kids/papercut/motion/blend-b/' + name),
    ...['stage-stump-island1', 'home1-front', 'friends/squirrel-atlas'].map(
      (name) => 'apps/web/public/kids/papercut/' + name + '.webp'
    ),
  ]
  parts.push(
    ...[
      'motion/PixiStage.tsx',
      'motion/rig/friend-rig.ts',
      'motion/rig/joints.ts',
      'motion/rig/friends.json',
      'game-art/hold.ts',
    ].map((name) => 'apps/web/src/components/kids/papercut/' + name)
  )
  const stageFiles = Object.fromEntries(parts.map((path) => [path, hash(app.read(path))]))
  const sourceStage = snapshot('.', stageCommit)
  const expectedStage = Object.fromEntries(parts.map((path) => [path, hash(sourceStage.read(path))]))
  const stageDifferences = parts.filter(
    (path) => !expectedStage[path] || stageFiles[path] !== expectedStage[path]
  )
  const voiceMap = app.read(lib + 'voice-g1.json') ? app.data(lib + 'voice-g1.json').swap : null
  const course = app.read(courseFile) ? app.data(courseFile).courses : []
  const sourceCourses = factory.read(courseFile) ? factory.data(courseFile).courses : []
  const mapPath = lib + 'reviewed-phonics-pictures.ts'
  const appMapping = app.read(mapPath)
  const voiceCode = app.read(lib + 'voice.ts')
  const accepted = []
  for (const row of report.rows) {
    const reasons = new Set()
    const refuse = (reason) => reasons.add(reason)
    row.reasons = []
    if (!row.matched || !row.complete) {
      row.reasons = ['course-mismatch']
      continue
    }
    if (stageDifferences.length) refuse('stage-not-received')
    if (!matchesActivity(sourceCourses, row)) refuse('A-activity')
    if (!matchesActivity(course, row)) refuse('app-activity')
    if (!appMapping || hash(appMapping) !== hash(art.read(mapPath))) refuse('app-picture-resolver')
    if (!voiceCode || hash(voiceCode) !== hash(factory.read(lib + 'voice.ts')) || !voiceMap)
      refuse('app-voice-resolver')
    if (files.some((path) => !evidence[path] || hash(app.read(path)) !== evidence[path]))
      refuse('mill-not-received')
    const item = {
      course: row.id,
      revision: row.revision,
      activity: row.activity,
      spelling: row.cards.map((c) => c.spelling),
      mill: evidence,
    }
    if (
      !decision(factory, root + row.id + '.course.json', {
        ...item,
        priorLearning: 'PASS',
        contrast: 'PASS',
        assessment: 'PRACTICE',
      })
    )
      refuse('course-review')
    if (
      Object.values(stageFiles).some((sha) => !sha) ||
      !decision(art, root + row.id + '.stage.json', {
        stageFiles,
        ...item,
        stage: 'PASS',
        standard: 'R41',
        sizes: ['1180x820', '1024x768'],
      })
    )
      refuse('stage-review')
    if (row.pattern === 'split') refuse('other-action-not-reviewed')
    if (row.pattern === 'split') refuse('split-vowel-link-required')
    if (row.pattern === 'rhotic') refuse('dialect-check')
    if (row.cards[0].word === 'name') refuse('naming-context')
    const cards = []
    const runtime = []
    for (const [index, c] of row.cards.entries()) {
      const key = c.word
      const w = index ? row.activity.target : row.activity.from
      if (!c.display.ink) refuse(key + ':empty')
      if (
        ['sing', 'hike'].includes(key) &&
        [
          '80fe0ae0a5d694579e5cf91eaa077623b2d450a3a94d3464c024e2642909005a',
          'eab0156e401775aaaa268acfa8e5b8422fe175e2dee08da0f4f98596cea7adea',
        ].includes(c.display.hash)
      )
        refuse(key + ':face')
      const reviewed = reviewedCell(art, c)
      c.reviewedCell = reviewed
      if (!reviewed) refuse(key + ':cell-review')
      if (!c.original.ink || !equal(c.original.picture, w.picture)) refuse(key + ':A-original')
      const actual = await runtimeFrame(app, w, c)
      if (!actual) refuse(key + ':app-frame')
      c.appFrame = actual
      const src = voiceMap?.[w.audio] ?? w.audio
      const path = media(src),
        bytes = app.read(path),
        sha = hash(bytes)
      if (!wav(bytes)) refuse(key + ':app-audio')
      if (c.voice.hash && c.voice.src === src && c.voice.hash !== sha) refuse(key + ':audio-conflict')
      c.appVoice = { src, hash: sha, playable: wav(bytes) }
      runtime.push({ ...c, current: actual, voice: c.appVoice })
      const r14 =
        !!sha &&
        decision(audio, root + key + '.voice.json', {
          word: key,
          ko: c.ko,
          path,
          sha256: sha,
          source: w.audio,
          verdict: 'PASS',
          review: 'R14',
          rights: 'PLAY',
          speaker: 'approved',
        })
      if (!r14) refuse(key + ':voice-review')
      cards.push({
        word: key,
        ko: c.ko,
        imageHash: c.display.hash,
        clipHash: sha,
        picture: c.display.picture,
        original: c.original.picture,
        audio: src,
        meaningReviewed: reviewed,
        rights: reviewed && r14,
        r14,
      })
    }
    if (
      !reasons.size &&
      !eligible(
        { ...row, cards: runtime },
        { ...item, cards, millCommit: pins.factory, r41: 'PASS', courseApproved: true }
      )
    )
      refuse('binding')
    row.reasons = [...reasons]
    row.allowed = !reasons.size
    if (row.allowed)
      accepted.push({
        course: row.id,
        revision: row.revision,
        activity: row.activity.id,
        audio: Object.fromEntries(cards.map((c) => [c.word, { src: c.audio, sha256: c.clipHash }])),
      })
  }
  report.summary.allowed = accepted.length
  return { pins, root, evidence, stageFiles, stageCommit, expectedStage, stageDifferences, accepted, ...report }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await intake()
  const dir = fileURLToPath(new URL('../../../output/play-world-b/blend/', import.meta.url))
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    resolve(dir, 'intake.json'),
    JSON.stringify(report, (k, v) => (k === 'thumbnail' ? undefined : v), 2) + '\n'
  )
  console.log(report.summary)
  for (const row of report.rows) console.log(row.id, row.reasons.join(','))
  if (report.summary.matched !== 150 || report.summary.selected !== 11 || report.summary.changes !== 30)
    process.exitCode = 1
}
