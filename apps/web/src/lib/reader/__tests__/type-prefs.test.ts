// apps/web/src/lib/reader/__tests__/type-prefs.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ILLUSTRATED_READER_TYPE_DEFAULT, readReaderTypePrefs, READER_TYPE_DEFAULT } from '../type-prefs'

afterEach(() => { vi.unstubAllGlobals() })
function saved(value: string | null) { vi.stubGlobal('window', { localStorage: { getItem: () => value } }) }
describe('reader typography defaults', () => {
  it('uses the existing default for ordinary reading and a larger book default for focus spreads', () => {
    saved(null)
    expect(readReaderTypePrefs()).toEqual(READER_TYPE_DEFAULT)
    expect(readReaderTypePrefs(ILLUSTRATED_READER_TYPE_DEFAULT)).toEqual({ fontSize: 19, lineHeight: 1.55 })
  })
  it('honors the reader’s saved choice in either layout', () => {
    saved(JSON.stringify({ fontSize: 17, lineHeight: 1.85 }))
    expect(readReaderTypePrefs(ILLUSTRATED_READER_TYPE_DEFAULT)).toEqual({ fontSize: 17, lineHeight: 1.85 })
  })
  it('uses the layout default for invalid or missing settings', () => {
    for (const value of ['broken', 'null', '{"fontSize":99}', '{}']) {
      saved(value)
      expect(readReaderTypePrefs(ILLUSTRATED_READER_TYPE_DEFAULT)).toEqual(ILLUSTRATED_READER_TYPE_DEFAULT)
    }
  })
})
