// apps/web/src/lib/library/catalog/__tests__/enrich.test.ts
import { describe, expect, it } from 'vitest'
import { computePopularity, mergeDrain, mergeOpenLibrary, mergePopularity, needsDrain, pickOlDoc, pickSignal, validateDrain, notAWorkReason, mergeNotAWork } from '../enrich'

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
  it('SE 대표 행은 같은 작품 PG 판본의 다운로드 수를 넘겨 쓴다(PG 와 한 척도)', () => {
    const work = (primary: boolean, alternates: Array<{ source: string; source_id: string }>) => ({ key: 'k|a', primary, alternates, owned_book_id: null })
    const m = computePopularity(
      [
        { ...row('se', 'standard_ebooks', 3, { work: work(true, [{ source: 'gutenberg', source_id: '11' }]) }), source_id: 'a/b' },
        { ...row('pg', 'gutenberg', null, { harvest: { signals: { downloads: 900 } }, work: work(false, [{ source: 'standard_ebooks', source_id: 'a/b' }]) }), source_id: '11' },
        { ...row('pg2', 'gutenberg', null, { harvest: { signals: { downloads: 10 } } }), source_id: '12' },
      ],
      '2026-12-04',
    )
    expect(m.get('se')).toMatchObject({ raw: 900, signal: 'pg_downloads' })
    expect(m.get('se')!.pct).toBe(m.get('pg')!.pct)
    expect(m.get('pg2')!.pct).toBeLessThan(m.get('se')!.pct)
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

describe('Open Library 신호', () => {
  const docs = [
    { key: '/works/OL1W', title: 'Treasure Island', author_name: ['Robert Louis Stevenson'], ratings_count: 120, want_to_read_count: 900 },
    { key: '/works/OL2W', title: 'Treasure Island Retold', author_name: ['Someone Else'], ratings_count: 5 },
  ]
  it('제목 정규화 일치 + 저자 성 포함만 매칭(느슨한 포함은 안 함)', () => {
    expect(pickOlDoc(docs, 'Treasure Island', 'Robert Louis Stevenson')?.key).toBe('/works/OL1W')
    expect(pickOlDoc(docs, 'Treasure', 'Robert Louis Stevenson')).toBeNull()
    expect(pickOlDoc(docs, 'Treasure Island', 'Jane Austen')).toBeNull()
  })
  it('as_of 만 다르면 변경 0 · 다른 키 보존', () => {
    const ol = { work: '/works/OL1W', ratings_count: 120, want_to_read: 900, as_of: '2026-12-01' }
    const meta = { value: { appeal: '훅' }, openlibrary: ol } as never
    expect(mergeOpenLibrary(meta, { ...ol, as_of: '2026-12-04' })).toBeNull()
    expect(mergeOpenLibrary({ value: { appeal: '훅' } } as never, ol)).toMatchObject({ value: { appeal: '훅' }, openlibrary: ol })
  })
  it('하베스트 신호가 없을 때만 want-to-read → 소스 구분 없이 한 묶음 백분위', () => {
    const ol = (n: number) => ({ openlibrary: { work: '/works/X', ratings_count: null, want_to_read: n, as_of: '2026-12-04' } })
    expect(pickSignal(row('a', 'librivox', null, ol(50)))).toMatchObject({ signal: 'ol_want_to_read', raw: 50 })
    expect(pickSignal(row('b', 'gutenberg', null, { harvest: { signals: { downloads: 7 } }, ...ol(50) }))?.signal).toBe('pg_downloads')
    const m = computePopularity([row('l', 'librivox', null, ol(10)), row('s', 'standard_ebooks', null, ol(900))], '2026-12-04')
    expect(m.get('s')!.pct).toBeGreaterThan(m.get('l')!.pct)
  })
})

describe('작품 아님 표시(⑨)', () => {
  it('not_a_work=true 항목은 사유를 돌려주고 일반 항목은 null', () => {
    expect(notAWorkReason({ id: 'a', not_a_work: true, why: '사이트 공지' })).toBe('사이트 공지')
    expect(notAWorkReason({ id: 'a', not_a_work: true })).toBe('작품 아님')
    expect(notAWorkReason({ id: 'a', appeal: '소개' })).toBeNull()
    expect(notAWorkReason({ id: '', not_a_work: true })).toBeNull()
  })

  it('표시는 value 에 더하고 인기 신호를 보존하며, 같은 사유면 변경 없음', () => {
    const meta = { value: { popularity: { pct: 0.5, raw: 3, signal: 'x', as_of: '2026-12-05' } } }
    const next = mergeNotAWork(meta, '명단', '2026-12-05T00:00:00Z')
    expect(next?.value?.not_a_work).toEqual({ why: '명단', at: '2026-12-05T00:00:00Z' })
    expect(next?.value?.popularity?.pct).toBe(0.5)
    expect(mergeNotAWork(next, '명단', '2026-12-06T00:00:00Z')).toBeNull()
    expect(needsDrain(next)).toBe(false)
  })

  it('소개 자리에 숫자가 들어오면 거부한다', () => {
    expect(validateDrain({ id: 'a', appeal: 0.7, audience_fit: { child: 0, teen: 0, adult: 0 }, cautions: [] })).toEqual({ ok: false, reason: 'appeal_missing' })
  })
})
