// apps/web/src/lib/learner/__tests__/bank-started-edition.pglite.test.ts
// 마이그레이션 20261119060000 을 격리 Postgres(PGlite)에서 실행해 본다. 개발 DB 무관.
//   ① 닫힌 판은 그 판의 꼭지를 시작한 학습자에게만 열린다(꼭지 · 차례) — 시작 안 한 학습자 · uid 없음은 닫힘 · 초안은 누구에게나 닫힘
//   ② 은행 채점이 vocab_choice 를 받는다 — 판정 = 앱 gradeUnderlineChoice · 기존 선택지 채점은 그대로
//   ③ 되돌리기 파일이 앞 동작(open 만 · vocab_choice = Unknown type)으로 돌린다
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

import { gradeUnderlineChoice } from '../dcp-underline'

const MIG = path.resolve(__dirname, '../../../../../../supabase/migrations')
const SQL = fs.readFileSync(path.join(MIG, '20261119060000_bank_started_closed_edition.sql'), 'utf8')
const ROLLBACK = fs.readFileSync(path.join(MIG, '_rollback_20261119060000_bank_started_closed_edition.sql'), 'utf8')
const STUB = `
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.bank_product (id uuid primary key, state text not null);
create table public.bank_unit (id uuid primary key, product_id uuid not null, no smallint not null, item_type text);
create table public.bank_lesson (id uuid primary key, unit_id uuid not null, no smallint not null, est_minutes smallint);
create table public.bank_lesson_item (lesson_id uuid not null, item_id uuid not null, pos smallint);
create table public.bank_lesson_progress (user_id uuid not null, lesson_id uuid not null, started_at timestamptz default now(), primary key (user_id, lesson_id));
create table public.bank_attempt (id uuid primary key default gen_random_uuid(), user_id uuid, lesson_id uuid, item_id uuid, csat_attempt_id uuid, is_correct boolean);
create table public.csat_dcp_items (id uuid primary key, ref_id uuid, type text, answer_key jsonb);
create table public.csat_item_attempts (id uuid primary key default gen_random_uuid(), user_id uuid, dcp_item_id uuid, text_id uuid, is_correct boolean, item_role text);
create function public.bank_item_is_current(p uuid) returns boolean language sql stable as $$ select true $$;
`
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const STARTED = id(1) // 닫힌 판의 첫 꼭지를 시작한 학습자
const FRESH = id(2) // 시작하지 않은 학습자
const OPEN = id(10)
const CLOSED = id(11)
const DRAFT = id(12)
const L = { open: id(20), closed1: id(21), closed2: id(22), draft: id(23) }
const ITEM = { vocab: id(30), topic: id(31), nopos: id(32) }
const SRC = id(40)
let db: PGlite

const as = (uid: string | null) => db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
const open = async (lesson: string) => (await db.query<{ r: boolean }>(`select public.bank_lesson_open($1) r`, [lesson])).rows[0]!.r
const outline = async (product: string) => (await db.query(`select * from public.bank_product_outline($1)`, [product])).rows.length
const grade = async (lesson: string, item: string, answer: object) =>
  (await db.query<{ r: { correct: boolean; answer_key: Record<string, unknown> } }>(`select public.bank_grade_item($1, $2, $3::jsonb) r`, [lesson, item, JSON.stringify(answer)])).rows[0]!.r
async function err(p: Promise<unknown>): Promise<string | null> {
  try { await p; return null } catch (e) { return (e as Error).message }
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUB)
  await db.exec(SQL)
  await db.query(`insert into public.bank_product values ($1,'open'),($2,'closed'),($3,'draft')`, [OPEN, CLOSED, DRAFT])
  await db.query(`insert into public.bank_unit values ($1,$4,1,'topic'),($2,$5,1,'vocab_choice'),($3,$6,1,'topic')`, [id(50), id(51), id(52), OPEN, CLOSED, DRAFT])
  await db.query(`insert into public.bank_lesson values ($1,$5,1,10),($2,$6,1,10),($3,$6,2,10),($4,$7,1,10)`, [L.open, L.closed1, L.closed2, L.draft, id(50), id(51), id(52)])
  await db.query(`insert into public.csat_dcp_items values
    ($1, $4, 'vocab_choice', '{"position":3,"original":"rise","rationale_ko":"③ 해설"}'),
    ($2, $4, 'topic', '{"answer":2,"rationale_ko":"주제 해설"}'),
    ($3, $4, 'vocab_choice', '{"original":"x"}')`, [ITEM.vocab, ITEM.topic, ITEM.nopos, SRC])
  await db.query(`insert into public.bank_lesson_item values ($1,$4,1),($2,$4,1),($2,$5,2),($3,$6,1),($7,$5,1)`, [L.closed1, L.closed2, L.open, ITEM.vocab, ITEM.topic, ITEM.topic, L.draft])
  await db.query(`update public.bank_lesson_item set item_id = $1 where lesson_id = $2 and pos = 2`, [ITEM.nopos, L.closed2])
  await db.query(`insert into public.bank_lesson_progress (user_id, lesson_id) values ($1, $2)`, [STARTED, L.closed1])
}, 60000)

describe('하던(닫힌) 판은 시작한 학습자에게만', () => {
  it('열린 판은 누구에게나 · 초안은 누구에게도 안 열린다', async () => {
    for (const who of [STARTED, FRESH]) {
      await as(who)
      expect(await open(L.open)).toBe(true)
      expect(await open(L.draft)).toBe(false)
      expect(await outline(DRAFT)).toBe(0)
    }
  })
  it('닫힌 판: 그 판의 한 꼭지라도 시작했으면 모든 꼭지 · 차례가 열린다', async () => {
    await as(STARTED)
    expect(await open(L.closed1)).toBe(true)
    expect(await open(L.closed2)).toBe(true) // 시작하지 않은 다음 꼭지도
    expect(await outline(CLOSED)).toBe(2)
  })
  it('닫힌 판: 시작하지 않은 학습자 · 로그아웃(uid 없음)에게는 닫혀 있다', async () => {
    await as(FRESH)
    expect(await open(L.closed1)).toBe(false)
    expect(await outline(CLOSED)).toBe(0)
    await as(null)
    expect(await open(L.closed1)).toBe(false)
    expect(await outline(CLOSED)).toBe(0)
    expect(await outline(OPEN)).toBe(1)
  })
  it('시작하지 않은 학습자는 닫힌 판의 꼭지를 채점받을 수 없다', async () => {
    await as(FRESH)
    expect(await err(grade(L.closed1, ITEM.vocab, { choice: 3 }))).toMatch(/Lesson not available/)
  })
})

describe('은행 채점 + vocab_choice', () => {
  it('판정 = 앱 gradeUnderlineChoice(1~5 전부) · 기록이 두 표에 남는다', async () => {
    await as(STARTED)
    for (const choice of [1, 2, 3, 4, 5]) {
      const r = await grade(L.closed1, ITEM.vocab, { choice })
      expect(r.correct, `choice ${choice}`).toBe(gradeUnderlineChoice({ position: 3 }, { choice }))
    }
    const n = (await db.query<{ a: number; b: number }>(`select (select count(*)::int from public.bank_attempt where item_id = $1) a, (select count(*)::int from public.csat_item_attempts where dcp_item_id = $1) b`, [ITEM.vocab])).rows[0]!
    expect(n).toEqual({ a: 5, b: 5 })
  })
  it('정답이면 해설만, 오답이면 정답 키 전체(자리 · 원래 낱말)', async () => {
    await as(STARTED)
    expect((await grade(L.closed1, ITEM.vocab, { choice: 3 })).answer_key).toEqual({ rationale_ko: '③ 해설' })
    expect((await grade(L.closed1, ITEM.vocab, { choice: 1 })).answer_key).toMatchObject({ position: 3, original: 'rise' })
  })
  it('잘못된 선택 · 정답 자리 없는 문항은 거절', async () => {
    await as(STARTED)
    expect(await err(grade(L.closed1, ITEM.vocab, { choice: 6 }))).toMatch(/Bad choice/)
    expect(await err(grade(L.closed1, ITEM.vocab, {}))).toMatch(/Bad choice/)
    expect(await err(grade(L.closed2, ITEM.nopos, { choice: 1 }))).toMatch(/no position/)
  })
  it('기존 선택지 유형(answer 열) 채점은 그대로', async () => {
    await as(FRESH)
    expect((await grade(L.open, ITEM.topic, { choice: 2 })).correct).toBe(true)
    expect((await grade(L.open, ITEM.topic, { choice: 4 })).correct).toBe(false)
    expect(await err(grade(L.open, ITEM.topic, {}))).toMatch(/Bad choice/) // 전에는 NULL 로 검사를 지났다
  })
})

describe('되돌리기', () => {
  it('open 만 · vocab_choice 는 Unknown type 으로 돌아간다', async () => {
    const d = new PGlite()
    await d.exec(STUB)
    await d.exec(SQL)
    await d.exec(ROLLBACK)
    await d.query(`insert into public.bank_product values ($1,'closed')`, [CLOSED])
    await d.query(`insert into public.bank_unit values ($1,$2,1,'vocab_choice')`, [id(51), CLOSED])
    await d.query(`insert into public.bank_lesson values ($1,$2,1,10)`, [L.closed1, id(51)])
    await d.query(`insert into public.bank_lesson_progress (user_id, lesson_id) values ($1, $2)`, [STARTED, L.closed1])
    await d.query(`select set_config('request.jwt.claim.sub', $1, false)`, [STARTED])
    expect((await d.query<{ r: boolean }>(`select public.bank_lesson_open($1) r`, [L.closed1])).rows[0]!.r).toBe(false)
    await d.query(`update public.bank_product set state = 'open'`)
    await d.query(`insert into public.csat_dcp_items values ($1, $2, 'vocab_choice', '{"position":3}')`, [ITEM.vocab, SRC])
    await d.query(`insert into public.bank_lesson_item values ($1, $2, 1)`, [L.closed1, ITEM.vocab])
    await expect(d.query(`select public.bank_grade_item($1, $2, '{"choice":3}'::jsonb)`, [L.closed1, ITEM.vocab])).rejects.toThrow(/Unknown type/)
  })
})
