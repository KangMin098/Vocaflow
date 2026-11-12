// apps/web/src/lib/library/__tests__/r0-csat-persona-gate.pglite.test.ts
// R0 VG-L3-C1-02 — CSAT 분석 발행 게이트(SQL 트리거 csat_guard_published)가 서로 다른 페르소나 3인의 pass 없이는
// status='published' 를 거부하는지 격리 Postgres(PGlite)에서 확인한다. 함수 본문은 최신 정의 마이그레이션에서 그대로 읽는다.
// 평가원(비 학평) 분기만 본다 — 학평 분기는 독립 검수 원장 스키마 전체가 필요하다. 개발 DB 무관.
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const MIG = path.resolve(__dirname, '../../../../../../supabase/migrations')
const src = fs.readFileSync(path.join(MIG, '20261004234255_csat_chart_review_assets.sql'), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('create or replace function public.csat_guard_published()')
const end = src.indexOf('end $$;', start)
const GUARD = src.slice(start, end + 'end $$;'.length)

const STUB = `
create table public.csat_item_analyses (id uuid primary key, item_id text not null, status text not null,
  analyst_run text, units_hash text, units_version int, created_at timestamptz default now());
create table public.csat_analysis_reviews (analysis_id uuid, persona text, verdict text, unique (analysis_id, persona));
create function public.csat_is_hakpyeong_item(p text) returns boolean language sql stable as $$ select false $$;
`
const TRIGGER = `create trigger csat_guard_published_trg before insert or update of status, analyst_run, units_hash, units_version on public.csat_item_analyses
  for each row execute function public.csat_guard_published();`

let db: PGlite
let n = 0
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`

async function err(p: Promise<unknown>): Promise<string | null> {
  try { await p; return null } catch (e) { return (e as Error).message }
}

async function draftWith(reviews: [string, string][]): Promise<string> {
  const id = uuid()
  await db.query(`insert into public.csat_item_analyses (id, item_id, status) values ($1, $2, 'draft')`, [id, `item-${n}`])
  for (const [persona, verdict] of reviews) {
    await db.query(`insert into public.csat_analysis_reviews values ($1, $2, $3)`, [id, persona, verdict])
  }
  return id
}
const publish = (id: string) => db.query(`update public.csat_item_analyses set status = 'published' where id = $1`, [id])

beforeAll(async () => {
  expect(start).toBeGreaterThan(-1)
  db = new PGlite()
  await db.exec(STUB)
  await db.exec(GUARD)
  await db.exec(TRIGGER)
})

describe('CSAT 분석 발행 게이트 csat_guard_published (평가원 분기)', () => {
  it('검수가 없으면 발행을 거부한다', async () => {
    expect(await err(publish(await draftWith([])))).toMatch(/페르소나 3인의 pass/)
  })
  it('pass 2인 + fail 1인이면 거부한다', async () => {
    const id = await draftWith([['learner', 'pass'], ['teacher', 'pass'], ['examiner', 'fail']])
    expect(await err(publish(id))).toMatch(/현재 2/)
  })
  it('곧바로 published 로 insert 해도 거부한다', async () => {
    const e = await err(db.query(`insert into public.csat_item_analyses (id, item_id, status) values ($1, 'direct', 'published')`, [uuid()]))
    expect(e).toMatch(/페르소나 3인의 pass/)
  })
  it('서로 다른 페르소나 3인이 pass 하면 발행을 허용한다', async () => {
    const id = await draftWith([['learner', 'pass'], ['teacher', 'pass'], ['examiner', 'pass']])
    expect(await err(publish(id))).toBeNull()
    const r = await db.query<{ status: string }>(`select status from public.csat_item_analyses where id = $1`, [id])
    expect(r.rows[0]!.status).toBe('published')
  })
})
