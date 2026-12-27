// scripts/play-world-b/verbs/course.mjs
import { snapshot, media, wav } from '../blend/audit.mjs'
import { pins } from '../blend/intake.mjs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { actions } from './motion.mjs'
const tasks = [
  ['i3-l11-u1-day-1', 1, 'picture-card', '밀다'],
  ['i3-l12-u4-day-2', 4, 'missing-letter', '멈추다'],
  ['i3-l15-u3-day-1', 1, 'picture-card', '돌다'],
]
export function verifyVerbSources() {
  const repo = snapshot('../Vocaflow-play-integration', pins.app)
  const { courses } = repo.data('scripts/kids/phonics-island/phonics-island-release.bundle.json')
  const swap = repo.data('apps/web/src/lib/play-content/voice-g1.json').swap
  const days = courses.filter((c) => c.id.startsWith('i3-'))
  assert.equal(days.length, 150)
  assert.equal(days[134].id, 'i3-l15-u3-day-5')
  return actions.map((word, i) => {
    const [id, slot, kind, ko] = tasks[i]
    const course = days.slice(0, 134).filter((c) => c.id === id)
    assert.equal(course.length, 1)
    assert.equal(course[0].revision, '1')
    const task = course[0].activities[slot - 1]
    assert.equal(task.id, id + '-activity-' + slot)
    assert.equal(task.kind, kind)
    const target = (task.words ?? [task.target]).find((w) => w.word === word)
    assert.equal(target.ko, ko)
    assert.equal(target.audio, '/kids/media/phonics-island/words/' + word + '.wav')
    const src = swap[target.audio] ?? target.audio
    const bytes = repo.read(media(src))
    return {
      word,
      ko,
      task: task.id,
      src,
      pcm: wav(bytes),
      sha256: bytes ? createHash('sha256').update(bytes).digest('hex') : null,
    }
  })
}
