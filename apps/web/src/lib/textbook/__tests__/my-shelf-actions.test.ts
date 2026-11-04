// apps/web/src/lib/textbook/__tests__/my-shelf-actions.test.ts
// Catalog-bound server-action tests; the Supabase client is an in-memory mock.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  clientCalls: 0,
  authCalls: 0,
  upserts: [] as Array<{ row: Record<string, unknown>; options: Record<string, unknown> }>,
  deletes: [] as Array<{ filters: Array<[string, unknown]> }>,
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    state.clientCalls++
    return {
      auth: {
        getUser: async () => {
          state.authCalls++
          return { data: { user: { id: 'memory-user' } }, error: null }
        },
      },
      from: () => {
        const query = {
          upsert: async (row: Record<string, unknown>, options: Record<string, unknown>) => {
            state.upserts.push({ row, options })
            return { error: null }
          },
          delete: () => {
            const entry = { filters: [] as Array<[string, unknown]> }
            state.deletes.push(entry)
            return {
              eq: (column: string, value: unknown) => {
                entry.filters.push([column, value])
                return { eq: (nextColumn: string, nextValue: unknown) => {
                  entry.filters.push([nextColumn, nextValue])
                  return { eq: async (lastColumn: string, lastValue: unknown) => {
                    entry.filters.push([lastColumn, lastValue])
                    return { error: null }
                  } }
                } }
              },
            }
          },
        }
        return query
      },
    }
  },
}))

import { addTextbook, removeTextbook } from '../my-shelf-actions'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

beforeEach(() => {
  state.clientCalls = 0
  state.authCalls = 0
  state.upserts.length = 0
  state.deletes.length = 0
})

describe('교재 서가 서버 액션은 정본 카탈로그의 단만 담는다', () => {
  it.each([
    ['reading', 8],
    ['vocab', 1],
    ['syntax', 99],
  ])('존재하지 않는 %s %i단은 인증/저장 요청 전에 거절한다', async (series, step) => {
    expect(SERIES_CATALOG.find((entry) => entry.id === series)?.rungs.some((rung) => rung.step === step)).toBe(false)

    await expect(addTextbook(step, series)).resolves.toEqual({ ok: false, error: '잘못된 교재입니다.' })

    expect(state.clientCalls).toBe(0)
    expect(state.authCalls).toBe(0)
    expect(state.upserts).toEqual([])
  })

  it('정본에 있는 단은 기존 upsert 계약으로 담는다', async () => {
    const series = SERIES_CATALOG.find((entry) => entry.id === 'vocab')!
    const step = series.rungs[0]!.step

    await expect(addTextbook(step, series.id)).resolves.toEqual({ ok: true })

    expect(state.clientCalls).toBe(1)
    expect(state.authCalls).toBe(1)
    expect(state.upserts).toEqual([{
      row: { user_id: 'memory-user', series: series.id, step },
      options: { onConflict: 'user_id,series,step' },
    }])
  })

  it('정본에 없는 옛 선택행도 removeTextbook으로 정리할 수 있다', async () => {
    await expect(removeTextbook(8, 'reading')).resolves.toEqual({ ok: true })

    expect(state.deletes).toEqual([{
      filters: [['user_id', 'memory-user'], ['series', 'reading'], ['step', 8]],
    }])
    expect(state.upserts).toEqual([])
  })
})
