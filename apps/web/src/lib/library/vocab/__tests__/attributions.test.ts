// apps/web/src/lib/library/vocab/__tests__/attributions.test.ts
import { describe, expect, it } from 'vitest'

import { parseSourceAttributions } from '../attributions'

const ngsl = {
  kind: 'word_list',
  title: 'New General Service List 1.2',
  author: 'Browne, C., Culligan, B., & Phillips, J.',
  license: 'CC BY-SA 4.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  url: 'https://www.newgeneralservicelist.com/new-general-service-list',
  modified: true,
  modification_note: '일부를 골라 재배열',
  rights_status: 'attribution_required_share_alike',
}

describe('parseSourceAttributions', () => {
  it('검토 끝난 항목을 출처로 좁힌다', () => {
    const r = parseSourceAttributions([ngsl])
    expect(r.unreviewedCount).toBe(0)
    expect(r.reviewed).toEqual([
      expect.objectContaining({ title: ngsl.title, license: 'CC BY-SA 4.0', modified: true, rightsStatus: 'attribution_required_share_alike' }),
    ])
  })

  it('rights_status 가 없거나 모르는 값이면 출처로 싣지 않고 개수만 센다', () => {
    const legacy = { kind: 'library_book', license: 'Public domain in the USA.', source_url: 'https://www.gutenberg.org/x' }
    const r = parseSourceAttributions([legacy, { ...ngsl, rights_status: 'unclear' }, { ...ngsl, license: '' }])
    expect(r.reviewed).toHaveLength(0)
    expect(r.unreviewedCount).toBe(3)
  })

  it('jsonb 모양이 어긋나도 던지지 않는다 · http(s) 아닌 링크는 버린다', () => {
    expect(parseSourceAttributions(null)).toEqual({ reviewed: [], unreviewedCount: 0 })
    expect(parseSourceAttributions({})).toEqual({ reviewed: [], unreviewedCount: 0 })
    const r = parseSourceAttributions([null, 3, { ...ngsl, url: 'javascript:alert(1)', license_url: 42 }])
    expect(r.reviewed[0]?.url).toBeNull()
    expect(r.reviewed[0]?.licenseUrl).toBeNull()
  })
})
