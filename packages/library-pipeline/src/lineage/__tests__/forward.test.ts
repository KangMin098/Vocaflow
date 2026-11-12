// packages/library-pipeline/src/lineage/__tests__/forward.test.ts
import { describe, expect, it } from 'vitest'

import {
  LINEAGE_UNDERIVABLE,
  bookHasFetchLineage,
  bookSourceFetchedAt,
  withRunLineage,
  wordSetHasRunReference,
  wordSetRunLineage,
} from '../forward'

const T = '2026-11-12T01:02:03.000Z'

describe('wordSetRunLineage', () => {
  it('참조·생산자·ISO 시각을 만든다', () => {
    expect(wordSetRunLineage({ producer: ' p ', runRef: ' r:1 ', recordedAt: new Date(T) })).toEqual({
      run_ref: 'r:1', producer: 'p', recorded_at: T,
    })
  })
  it('빈 참조·빈 생산자·깨진 시각은 던진다', () => {
    expect(() => wordSetRunLineage({ producer: 'p', runRef: '  ', recordedAt: T })).toThrow(/runRef/)
    expect(() => wordSetRunLineage({ producer: '', runRef: 'r', recordedAt: T })).toThrow(/producer/)
    expect(() => wordSetRunLineage({ producer: 'p', runRef: 'r', recordedAt: 'nope' })).toThrow(/유효한 시각/)
  })
})

describe('withRunLineage', () => {
  it('기존 lineage 의 다른 키(도출 불가 표식 등)를 보존하고 원본은 바꾸지 않는다', () => {
    const cq = { book_id: 'b', lineage: { source_run_id_status: 'underivable', underivable_marked: '20261112' } }
    const out = withRunLineage(cq, wordSetRunLineage({ producer: 'p', runRef: 'r', recordedAt: T }))
    expect(out.book_id).toBe('b')
    expect(out.lineage).toEqual({
      source_run_id_status: 'underivable', underivable_marked: '20261112', run_ref: 'r', producer: 'p', recorded_at: T,
    })
    expect(cq.lineage).not.toHaveProperty('run_ref')
  })
  it('lineage 가 객체가 아니면 새로 만든다', () => {
    const out = withRunLineage({ lineage: [1] as unknown }, wordSetRunLineage({ producer: 'p', runRef: 'r', recordedAt: T }))
    expect(out.lineage).toEqual({ run_ref: 'r', producer: 'p', recorded_at: T })
  })
})

describe('bookSourceFetchedAt', () => {
  it('Date·문자열을 ISO 로', () => {
    expect(bookSourceFetchedAt({ fetched_at: new Date(T) })).toBe(T)
    expect(bookSourceFetchedAt({ fetched_at: T })).toBe(T)
  })
  it('없거나 깨진 값은 기록하지 않고 던진다', () => {
    expect(() => bookSourceFetchedAt({ fetched_at: null })).toThrow(/fetched_at/)
    expect(() => bookSourceFetchedAt({})).toThrow(/fetched_at/)
    expect(() => bookSourceFetchedAt({ fetched_at: 'x' })).toThrow(/유효한 시각/)
  })
})

describe('술어 — DB 트리거와 같은 정의', () => {
  it('세트: source_run_id · run_ref · 도출 불가 표식 중 하나', () => {
    expect(wordSetHasRunReference({ source_run_id: 7 })).toBe(true)
    expect(wordSetHasRunReference({ curation_query: { lineage: { run_ref: 'r' } } })).toBe(true)
    expect(wordSetHasRunReference({ curation_query: { lineage: { source_run_id_status: LINEAGE_UNDERIVABLE } } })).toBe(true)
    expect(wordSetHasRunReference({ curation_query: { lineage: { run_ref: '  ' } } })).toBe(false)
    expect(wordSetHasRunReference({ curation_query: null })).toBe(false)
    expect(wordSetHasRunReference({ source_run_id: null, curation_query: { blueprint: 'x' } })).toBe(false)
  })
  it('도서: source_fetched_at 또는 도출 불가 표식', () => {
    expect(bookHasFetchLineage({ source_fetched_at: T })).toBe(true)
    expect(bookHasFetchLineage({ curation_metadata: { lineage: { source_fetched_at_status: 'underivable' } } })).toBe(true)
    expect(bookHasFetchLineage({ curation_metadata: { lineage: { revision_hash: 'h' } } })).toBe(false)
    expect(bookHasFetchLineage({})).toBe(false)
  })
})
