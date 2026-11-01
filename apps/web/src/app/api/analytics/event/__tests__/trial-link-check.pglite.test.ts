// apps/web/src/app/api/analytics/event/__tests__/trial-link-check.pglite.test.ts
// @vitest-environment node
// T-0360 CHECK 제안의 오프라인 재현 — PGlite(Postgres 빌드, dev DB 아님)에 스냅숏 원래 정의를 그대로 건 뒤
// proposed.check.sql 전문을 실행해 되읽은 정의가 expected-after 와 바이트 단위로 같은지 본다. 드리프트·재실행은 실패 닫힘.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const DIR = path.resolve(process.cwd(), '../../output/claude-team/r0-trial-link-d2')
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8')
const md5 = (s: string) => createHash('md5').update(s, 'utf8').digest('hex')
const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

const PRE = read('preimage.definition.txt')
const EXPECTED = read('expected-after.definition.txt')
const SQL = read('proposed.check.sql')

async function boot(def: string): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(`create table public.funnel_events (id bigserial primary key, event text not null, constraint funnel_events_event_check ${def})`)
  await db.exec(`insert into public.funnel_events(event) values ('fit_trial_opened'), ('story_reader_action'), ('landing_viewed')`)
  return db
}
async function defOf(db: PGlite): Promise<{ def: string; valid: boolean }> {
  const r = await db.query<{ def: string; valid: boolean }>(
    `select pg_get_constraintdef(c.oid) as def, c.convalidated as valid from pg_constraint c
      where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check'`,
  )
  return r.rows[0]!
}

describe('funnel_events_event_check 상위집합 제안(PGlite)', () => {
  it('원래 정의를 PGlite 가 그대로 되읽는다(md5 af34…)', async () => {
    expect(md5(PRE)).toBe('af34458710b52fdc08ee0ce8554288e9')
    const db = await boot(PRE)
    expect((await defOf(db)).def).toBe(PRE)
    await db.close()
  })

  it('제안 전문 실행 → 되읽은 정의 = expected-after(sha 2f8653c2…) · VALID · 행 보존 · 새 두 이름 허용', async () => {
    expect(sha256(EXPECTED)).toBe('2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b')
    const db = await boot(PRE)
    await db.exec(SQL)
    const after = await defOf(db)
    expect(after.def).toBe(EXPECTED)
    expect(after.valid).toBe(true)
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.funnel_events')).rows[0]!.n).toBe(3)
    await db.exec(`insert into public.funnel_events(event) values ('fit_trial_link_opened'), ('fit_trial_link_action'), ('fit_viewed')`)
    await expect(db.exec(`insert into public.funnel_events(event) values ('fit_trial_link_secret')`)).rejects.toThrow()
    await db.close()
  })

  it('재실행은 거부되고 정의가 바뀌지 않는다', async () => {
    const db = await boot(PRE)
    await db.exec(SQL)
    await expect(db.exec(SQL)).rejects.toThrow(/스냅숏과 다르다/)
    await db.exec('rollback').catch(() => {})
    expect((await defOf(db)).def).toBe(EXPECTED)
    await db.close()
  })

  it('드리프트한 원래 정의에는 적용하지 않는다(전부 되돌림)', async () => {
    const drifted = PRE.replace("'wayfinder_opened'::text", "'wayfinder_opened'::text, 'zz_extra'::text")
    const db = await boot(drifted)
    await expect(db.exec(SQL)).rejects.toThrow(/스냅숏과 다르다/)
    await db.exec('rollback').catch(() => {})
    expect((await defOf(db)).def).toBe(drifted)
    await db.close()
  })
})
