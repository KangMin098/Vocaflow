// apps/web/src/lib/library/story/__tests__/story-unit-media.test.ts
import { describe, expect, it } from 'vitest'
import { parseStoryUnitMedia } from '../learner'
import type { StoryUnitBody } from '../learner-types'

const key = `lsr_${'a'.repeat(32)}`
const hash = 'b'.repeat(64)
const body: StoryUnitBody = { releaseKey: key, unitIndex: 2, unitCount: 6, unitTitle: 'Witness', text: '[man] What did he say?\n\n[thunder rumbling]' }
const media = () => ({ release_key: key, unit_index: 2, format: 'timed_captions', fps: 25, attribution: 'Meridian · Netflix Open Content · CC BY 4.0',
  cues: [{ cue: 38, timecode_in: '00:01:54:18', timecode_out: '00:01:55:19', text: '[man] What did he say?' },
    { cue: 39, timecode_in: '00:01:55:20', timecode_out: '00:01:59:23', text: '[thunder rumbling]' }],
  illustrations: [{ asset_id: 'witness', url: `/reading-illustrations/${hash}.webp`, sha256: hash, alt_ko: '폭풍 속 바위 위의 여자.', width: 1536, height: 1024, role: 'scene', after_paragraph: 1 }],
})

describe('published unit media', () => {
  it('keeps source captions and 25fps clocks exact, returns only allowlisted fields', () => {
    const parsed = parseStoryUnitMedia({ ...media(), private_actor: 'not public' }, body, 'source_reader')
    expect(parsed).toMatchObject({ releaseKey: key, unitIndex: 2, format: 'timed_captions', fps: 25,
      cues: [{ cue: 38, text: '[man] What did he say?', timecodeIn: '00:01:54:18' }, { cue: 39, text: '[thunder rumbling]' }],
      illustrations: [{ altKo: '폭풍 속 바위 위의 여자.', afterParagraph: 1 }] })
    expect(parsed).not.toHaveProperty('private_actor')
  })

  it('rejects another release or unit and source text that was shortened or relabelled', () => {
    expect(parseStoryUnitMedia({ ...media(), release_key: `lsr_${'c'.repeat(32)}` }, body, 'source_reader')).toBeNull()
    expect(parseStoryUnitMedia({ ...media(), unit_index: 0 }, body, 'source_reader')).toBeNull()
    const changed = media(); changed.cues[0]!.text = 'What did he say?'
    expect(parseStoryUnitMedia(changed, body, 'source_reader')).toBeNull()
    expect(parseStoryUnitMedia({ ...media(), cues: media().cues.slice(1) }, body, 'source_reader')).toBeNull()
  })

  it('rejects wrong fps, invalid or reversed frame clocks and repeated cue IDs', () => {
    expect(parseStoryUnitMedia({ ...media(), fps: 24 }, body, 'source_reader')).toBeNull()
    for (const values of [{ timecode_in: '00:01:54:25' }, { timecode_out: '00:01:54:17' }]) {
      const invalid = media(); Object.assign(invalid.cues[0]!, values)
      expect(parseStoryUnitMedia(invalid, body, 'source_reader')).toBeNull()
    }
    const repeat = media(); repeat.cues[1]!.cue = 38
    expect(parseStoryUnitMedia(repeat, body, 'source_reader')).toBeNull()
  })

  it('rejects unbound image bytes, unsupported URLs and placement outside the current text', () => {
    for (const values of [{ url: 'javascript:alert(1)' }, { url: '/reading-illustrations/../other.webp' },
      { url: `/reading-illustrations/${'c'.repeat(64)}.webp` }, { alt_ko: '' }, { after_paragraph: 2 }, { after_paragraph: -2 }]) {
      const invalid = media(); Object.assign(invalid.illustrations[0]!, values)
      expect(parseStoryUnitMedia(invalid, body, 'source_reader')).toBeNull()
    }
  })

  it('permits an empty legacy text media payload, but source readers cannot lose cue metadata', () => {
    const empty = { release_key: key, unit_index: 2, format: null, fps: null, attribution: null, cues: [], illustrations: [] }
    expect(parseStoryUnitMedia(empty, body, 'story_edition')).toMatchObject({ cues: [], illustrations: [] })
    expect(parseStoryUnitMedia(empty, body, 'source_reader')).toBeNull()
  })
})
