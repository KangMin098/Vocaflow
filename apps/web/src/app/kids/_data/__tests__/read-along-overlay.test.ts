// apps/web/src/app/kids/_data/__tests__/read-along-overlay.test.ts
import { describe, expect, it } from 'vitest'
import { applyReadAlong, withReadAlong } from '../read-along-overlay'
import type { KidsCourse } from '@/components/kids/contracts'

const course = { id: 'c', activities: [
  { id: 'b', kind: 'book', pages: [{ image: '/kids/media/x.webp', imageAlt: 'x', audio: '/kids/media/a.wav', words: [], hotspots: [] }] },
  { id: 'q', kind: 'choice' },
] } as unknown as KidsCourse
const row = { audio: '/kids/media/a.wav', audio_sha256: 'h1', line: { text: 'The red car.', cues: [0, 0.3, 0.6] } }
const page = (c: KidsCourse[]) => (c[0].activities[0] as { pages: { line?: unknown }[] }).pages[0]

describe('read-along overlay', () => {
  it('attaches the line only when the public audio hash matches', () => {
    expect(page(applyReadAlong([course], [row], () => 'h1')).line).toEqual(row.line)
    expect(page(applyReadAlong([course], [row], () => 'other')).line).toBeUndefined()
    expect(page(applyReadAlong([course], [row], () => null)).line).toBeUndefined()
  })
  it('rejects invalid alignments (token count or falling cues)', () => {
    expect(page(applyReadAlong([course], [{ ...row, line: { text: 'The red car.', cues: [0, 0.3] } }], () => 'h1')).line).toBeUndefined()
    expect(page(applyReadAlong([course], [{ ...row, line: { text: 'The red car.', cues: [0, 0.6, 0.3] } }], () => 'h1')).line).toBeUndefined()
  })
  it('leaves courses untouched when the source fails', async () => {
    const out = await withReadAlong([course], async () => { throw new Error('down') })
    expect(page(out).line).toBeUndefined()
    const errored = await withReadAlong([course], async () => ({ from: () => ({ select: () => ({ in: async () => ({ data: null, error: 'x' }) }) }) }))
    expect(errored).toEqual([course])
  })
})
