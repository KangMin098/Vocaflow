// apps/web/src/lib/library/story/__tests__/story-reading-supports.test.ts
import { describe, expect, it } from 'vitest'
import { parseStoryReadingSupports, mapStoryLearnerRpcError } from '../learner'

const releaseKey = `lsr_${'a'.repeat(32)}`
const expected = { releaseKey, unitIndex: 0 }
const raw = () => ({ release_key: releaseKey, unit_index: 0, glosses: [{ id: 'gloss-one', text: '  保存された 풀이 <b>그대로</b>  ' }], context_notes: [{ id: 'context-one', text: '이 회차에 나오는 맥락입니다.' }] })

describe('published reading supports parser', () => {
  it('preserves stored wording and distinguishes valid absence', () => {
    expect(parseStoryReadingSupports(raw(), expected)).toEqual({ status: 'ready', releaseKey, unitIndex: 0, glosses: raw().glosses, contextNotes: raw().context_notes })
    expect(parseStoryReadingSupports({ ...raw(), glosses: [], context_notes: [] }, expected)).toMatchObject({ status: 'ready', glosses: [], contextNotes: [] })
  })
  it('rejects wrong edition/unit binding, duplicate ids, blank words and unknown fields', () => {
    const invalid = [null, {}, { ...raw(), release_key: `lsr_${'b'.repeat(32)}` }, { ...raw(), unit_index: 1 }, { ...raw(), unit_index: '0' }, { ...raw(), glosses: null }, { ...raw(), glosses: [{ id: 'g', text: ' ' }] }, { ...raw(), glosses: [{ id: '', text: '뜻' }] }, { ...raw(), glosses: [{ id: 'g', text: '뜻' }, { id: 'g', text: '다른 뜻' }] }, { ...raw(), context_notes: [{ id: 'gloss-one', text: '중복 ID' }] }, { ...raw(), glosses: [{ id: 'g', text: '뜻', solution: true }] }, { ...raw(), raw_artifact: 'private' }]
    for (const data of invalid) expect(parseStoryReadingSupports(data, expected)).toBeNull()
  })
  it('maps missing RPC and mismatch separately from temporary errors', () => {
    expect(mapStoryLearnerRpcError({ code: 'PGRST202' }, 'story_unit_reading_supports').code).toBe('reader_not_ready')
    expect(mapStoryLearnerRpcError({ message: 'story:reading_supports_mismatch' }, 'story_unit_reading_supports').code).toBe('reader_data_invalid')
    expect(mapStoryLearnerRpcError({ message: 'network' }, 'story_unit_reading_supports').code).toBe('temporary')
  })
})
