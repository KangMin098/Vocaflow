// apps/web/src/lib/reader/__tests__/sentence-spans.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { locateReaderSentences } from '../sentence-spans'

describe('static illustration source mapping', () => {
  it('preserves reader IDs and locates repeated text in source order', () => {
    const spans = locateReaderSentences('Repeat. Then repeat. Repeat.', [{ sentences: [
      { id: 9, parts: [{ text: 'Repeat.' }] },
      { id: 20, parts: [{ text: 'Then ' }, { text: 'repeat.' }] },
      { id: 42, parts: [{ text: 'Repeat.' }] },
    ] }])
    expect(spans.map(({ id, start, end }) => ({ id, start, end }))).toEqual([
      { id: 9, start: 0, end: 7 }, { id: 20, start: 8, end: 20 }, { id: 42, start: 21, end: 28 },
    ])
  })
  it('has no animation package or specification endpoint to reactivate', () => {
    const root = new URL('../../../../../../', import.meta.url)
    expect(existsSync(new URL('packages/lineart/package.json', root))).toBe(false)
    expect(existsSync(new URL('apps/web/src/app/api/lineart/spec/route.ts', root))).toBe(false)
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('apps/web/package.json', root)), 'utf8'))
    expect(manifest.dependencies).not.toHaveProperty('@vocaflow/lineart')
    expect(readFileSync(fileURLToPath(new URL('apps/web/next.config.mjs', root)), 'utf8')).not.toContain('@vocaflow/lineart')
  })
})
