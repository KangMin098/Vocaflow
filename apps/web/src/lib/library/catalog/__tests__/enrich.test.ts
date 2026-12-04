// apps/web/src/lib/library/catalog/__tests__/enrich.test.ts
import { describe, expect, it } from 'vitest'
import { computePopularity, mergeDrain, mergePopularity, needsDrain, pickSignal, validateDrain } from '../enrich'

const row = (id: string, source: string, rank: number | null, meta: Record<string, unknown> | null = null) => ({
  id,
  source,
  popularity_rank: rank,
  curation_meta: meta,
})

describe('pickSignal', () => {
  it('harvest.signals 를 컬럼보다 우선한다', () => {
    expect(pickSignal(row('a', 'gutenberg', 5, { harvest: { signals: { downloads: 900 } } }))).toEqual({
      raw: 900,
      signal: 'pg_downloads',
      rank: false,
    })
  })
  it('없으면 popularity_rank 를 순위형으로', () => {
    expect(pickSignal(row('a', 'standard_ebooks', 3))).toEqual({ raw: 3, signal: 'se_rank', rank: true })
    expect(pickSignal(row('a', 'librivox', null))).toBeNull()
    expect(pickSignal(row('a', 'gutenberg', 4000))).toEqual({ raw: 4000, signal: 'pg_downloads', rank: false })
  })
})

describe('computePopularity', () => {
  it('순위형은 뒤집고 소스별로 따로 계산한다', () => {
    const m = computePopularity(
      [row('a', 'standard_ebooks', 1), row('b', 'standard_ebooks', 10), row('c', 'gutenberg', null, { harvest: { signals: { downloads: 5 } } })],
      '2026-12-04',
    )
    expect(m.get('a')?.pct).toBe(1)
    expect(m.get('b')?.pct).toBe(0)
    expect(m.get('c')).toMatchObject({ pct: 1, raw: 5, signal: 'pg_downloads' })
  })
})

describe('mergePopularity', () => {
  it('as_of 만 다르면 변경 없음, 다른 value 키 보존', () => {
    const pop = { pct: 0.5, raw: 3, signal: 'se_rank', as_of: '2026-12-01' }
    const meta = { themes: ['x'], value: { appeal: '훅', popularity: pop } }
    expect(mergePopularity(meta, { ...pop, as_of: '2026-12-04' })).toBeNull()
    const next = mergePopularity(meta, { ...pop, pct: 0.7 })
    expect(next).toMatchObject({ themes: ['x'], value: { appeal: '훅', popularity: { pct: 0.7 } } })
  })
})

const good = {
  id: 'a',
  appeal: '무인도에 홀로 남은 사람이 살아남는 과정을 하루하루 따라간다.',
  audience_fit: { child: 0.3, teen: 0.8, adult: 0.7 },
  cautions: ['낡은 표현'],
  known_for: [
    { text: '영화화', url: 'https://en.wikipedia.org/wiki/Robinson_Crusoe' },
    { text: '근거 없음', url: '' },
  ],
}

describe('validateDrain', () => {
  it('정상 항목 — URL 없는 known_for 는 버린다', () => {
    const r = validateDrain(good)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.known_for).toHaveLength(1)
      expect(r.value.known_for_dropped).toBe(1)
    }
  })
  it.each([
    [{ ...good, appeal: '' }, 'appeal_missing'],
    [{ ...good, appeal: '짧다' }, 'appeal_short'],
    [{ ...good, appeal: 'A castaway survives alone on an island for years.' }, 'appeal_not_korean'],
    [{ ...good, audience_fit: { child: 2, teen: 0, adult: 0 } }, 'audience_fit_invalid'],
    [{ ...good, cautions: 'x' }, 'cautions_invalid'],
  ])('거절 %#', (o, reason) => {
    expect(validateDrain(o as never)).toEqual({ ok: false, reason })
  })
})

describe('mergeDrain', () => {
  it('popularity 보존, 재실행 변경 0', () => {
    const r = validateDrain(good)
    if (!r.ok) throw new Error('invalid')
    const pop = { pct: 0.5, raw: 3, signal: 'se_rank', as_of: '2026-12-01' }
    const once = mergeDrain({ value: { popularity: pop } }, r.value, '2026-12-04T00:00:00Z')
    expect(once?.value?.popularity).toEqual(pop)
    expect(once?.value?.drained_at).toBe('2026-12-04T00:00:00Z')
    expect(needsDrain(once)).toBe(false)
    expect(mergeDrain(once, r.value, '2026-12-05T00:00:00Z')).toBeNull()
  })
})
