// apps/web/src/lib/csat/diagnosis/__tests__/reading-only.test.ts
// 독해만 넣은 응답지(v5 입력 · scope = reading)는 기존(v4) 진단 · 시험 기록 · 지도의 입력에 들어가지 않는다(S8 완료 기준 4).
// 범위 표시가 없는 기존 기록(부가 정보 행이 없거나 scope = full)은 영향이 없다.

import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { dropReadingOnly, loadReadingOnlySessionIds } from '../reading-only'

interface Meta { session_id: string; user_id: string; scope: string }
/** 조회 한 번을 흉내 낸다 — 걸린 조건(표 · 열 · 값)을 그대로 적용한다 */
function fakeDb(metas: Meta[], error: { code?: string; message: string } | null = null) {
  const calls: { table: string; filters: [string, unknown][]; limit: number | null }[] = []
  const db = {
    from(table: string) {
      const call = { table, filters: [] as [string, unknown][], limit: null as number | null }
      calls.push(call)
      const q = {
        select: () => q,
        eq: (col: string, v: unknown) => { call.filters.push([col, v]); return q },
        limit: (n: number) => {
          call.limit = n
          if (error) return Promise.resolve({ data: null, error })
          const rows = metas.filter((m) => call.filters.every(([c, v]) => (m as unknown as Record<string, unknown>)[c] === v)).map((m) => ({ session_id: m.session_id }))
          return Promise.resolve({ data: rows.slice(0, n), error: null })
        },
      }
      return q
    },
  }
  return { db: db as unknown as SupabaseClient, calls }
}

const sessions = [{ id: 's-old' }, { id: 's-full' }, { id: 's-reading' }, { id: 's-other-user' }]
const metas: Meta[] = [
  { session_id: 's-full', user_id: 'u1', scope: 'full' },
  { session_id: 's-reading', user_id: 'u1', scope: 'reading' },
  { session_id: 's-other-user', user_id: 'u2', scope: 'reading' },
]

describe('독해만 넣은 응답지를 v4 입력에서 뺀다', () => {
  it('scope = reading 인 본인 기록만 빠진다 — 부가 정보가 없는 기존 기록과 전체를 넣은 기록은 그대로다', async () => {
    const { db, calls } = fakeDb(metas)
    const ids = await loadReadingOnlySessionIds(db, 'u1')
    expect([...ids]).toEqual(['s-reading'])
    expect(calls).toEqual([{ table: 'csat_goal_session_meta', filters: [['user_id', 'u1'], ['scope', 'reading']], limit: 1000 }])
    expect(dropReadingOnly(sessions, ids).map((s) => s.id)).toEqual(['s-old', 's-full', 's-other-user'])
  })
  it('독해만 넣은 기록이 없으면 받은 목록이 그대로 나온다(기존 기록은 영향 없음)', async () => {
    const { db } = fakeDb(metas.filter((m) => m.scope === 'full'))
    const ids = await loadReadingOnlySessionIds(db, 'u1')
    expect(ids.size).toBe(0)
    expect(dropReadingOnly(sessions, ids)).toBe(sessions) // 같은 배열 — 순서 · 내용 무변경
  })
  it('부가 정보 표가 아직 없는 환경에서는 뺄 기록이 없다(v4 가 깨지지 않는다)', async () => {
    for (const code of ['42P01', 'PGRST205']) expect((await loadReadingOnlySessionIds(fakeDb([], { code, message: 'missing' }).db, 'u1')).size, code).toBe(0)
  })
  it('그 밖의 조회 실패는 「뺄 것 없음」 으로 삼키지 않는다', async () => {
    await expect(loadReadingOnlySessionIds(fakeDb([], { code: '57014', message: 'timeout' }).db, 'u1')).rejects.toThrow('응답지 범위 조회 실패')
    const many = Array.from({ length: 1000 }, (_, i) => ({ session_id: `s${i}`, user_id: 'u1', scope: 'reading' }))
    await expect(loadReadingOnlySessionIds(fakeDb(many).db, 'u1')).rejects.toThrow('잘렸어요')
  })
})

describe('v4 의 입력 경로 네 곳이 모두 거른다', () => {
  const root = path.resolve(__dirname, '../..')
  const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8')
  it.each([
    ['diagnosis/server.ts', '진단 계산 입력(loadSessionsWithWatermark)'],
    ['diagnosis/report.ts', '시험 기록 화면(loadExamReport)'],
    ['diagnosis/learner.ts', '홈 카드(loadHomeDiagnosis)'],
    ['map/load.ts', '기존 학습지도(loadLearnerSessions)'],
  ])('%s — %s', (file) => {
    expect(read(file)).toMatch(/dropReadingOnly\([\s\S]{0,200}?await loadReadingOnlySessionIds\(db, userId\)\)/)
  })
  it('v5 로더는 이 거름을 쓰지 않는다 — 범위를 읽어 듣기 문항만 뺀다', () => {
    const v5 = read('map/v5/load.ts')
    expect(v5).not.toMatch(/reading-only/)
    expect(v5).toMatch(/scope === 'full' \|\| \(r\.item_no as number\) >= 18/)
  })
})
