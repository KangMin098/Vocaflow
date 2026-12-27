// scripts/play-world-c/motion-check.mjs
// Decode every frame. Per-utterance luminance changes flag static scenes
// for inspection. Motion energy cannot certify anatomy or meaning.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
const { stories } = JSON.parse(
  readFileSync('apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json')
)
const area = 192 * 128
let total = 0
for (const s of stories) {
  assert.equal(sha(readFileSync(s.source)), s.sha256)
  const probe = JSON.parse(
    execFileSync('ffprobe', [
      '-loglevel',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=avg_frame_rate,nb_frames',
      '-of',
      'json',
      s.source,
    ])
  ).streams[0]
  const [n, d] = probe.avg_frame_rate.split('/').map(Number)
  const pixels = execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-threads',
      '2',
      '-i',
      s.source,
      '-an',
      '-vf',
      'scale=192:128:flags=area',
      '-pix_fmt',
      'gray',
      '-fps_mode',
      'passthrough',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: 64000000 }
  )
  assert.equal(pixels.length, area * Number(probe.nb_frames))
  total += pixels.length / area
  const motion = s.sentences.map((line) => {
    const start = Math.ceil((line.speechStartMs * n) / (1000 * d))
    const end = Math.floor((line.speechEndMs * n) / (1000 * d))
    assert(end > start && end * area <= pixels.length)
    let max = 0
    for (let i = start + 1; i < end; i++) {
      let change = 0
      for (let k = i * area; k < (i + 1) * area; k++)
        if (Math.abs(pixels[k] - pixels[k - area]) >= 6) change++
      max = Math.max(max, change)
    }
    if (max === 0) {
      const unit = s.storyId.slice('unit-fit-'.length)
      const { timeline } = JSON.parse(readFileSync('scripts/play-world-c/' + unit + '.time.json'))
      const cue = timeline[line.n - 1]
      assert.equal(cue.id, line.id)
      assert(cue.accent >= cue.start && cue.accent <= cue.end)
      const sample = (t) =>
        execFileSync(
          'ffmpeg',
          [
            '-v',
            'error',
            '-ss',
            String(t),
            '-i',
            s.source,
            '-frames:v',
            '1',
            '-pix_fmt',
            'gray',
            '-f',
            'rawvideo',
            '-',
          ],
          { maxBuffer: 8000000 }
        )
      const a = sample(cue.start),
        b = sample(cue.accent)
      assert(a.length && a.length === b.length)
      let changed = 0
      for (let j = 0; j < a.length; j++) if (Math.abs(a[j] - b[j]) >= 6) changed++
      console.log('native start to accent', unit, line.n, changed)
    }
    return max
  })
  console.log(s.storyId, probe.nb_frames, motion.join(','))
}
console.log('decoded', total)
