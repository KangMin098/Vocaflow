// apps/web/src/app/kids/_data/__tests__/first-read-stars-sql.pglite.test.ts
// @vitest-environment node
// R10 — 앱 bookStars 와 DB 구매 확인(play_book_stars)이 같은 별을 센다. 승인 대기 SQL 을 격리된 WASM PostgreSQL 에서만 돌린다(Supabase 에 붙지 않는다).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BOOK_STARS_FROZEN_AT, bookStars, FIRST_READ_STARS_FROM, type KidsBookReceipt } from '../rewards'

const dir = resolve(process.cwd(), '../../scripts/db/r10-first-read-stars')
const read = (name: string) => readFileSync(resolve(dir, name), 'utf8')
// R64 — 지금 DB 의 helper 는 r64(완독 별 얼림). R10 파일은 기록·되돌리기용으로 남는다.
const r64 = (name: string) => readFileSync(resolve(dir, '../r64-book-stars-freeze', name), 'utf8')
const UP = ['up.sql', 'up-after-dev-channel.sql'] as const
const DOWN = ['down.sql', 'down-after-dev-channel.sql'] as const
/** 승인 러너(approved-sql-lib functionBodies)와 같은 자르기: AS $tag$ … $tag$ 사이 글자. */
function body(sql: string, name: string): string {
  const start = sql.indexOf(`FUNCTION public.${name}(`)
  if (start < 0) throw new Error(`${name} missing`)
  const as = /\bAS\s+(\$[A-Za-z_]*\$)/.exec(sql.slice(start))!
  const from = start + as.index + as[0].length
  return sql.slice(from, sql.indexOf(as[1], from))
}
const statement = (sql: string, name: string) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`)
  const end = sql.indexOf('$function$;', sql.indexOf('AS $function$', start) + 13)
  return sql.slice(start, end + '$function$;'.length)
}
const md5 = (text: string) => createHash('md5').update(text).digest('hex')
const OLD_COUNT = "SELECT DISTINCT book_id,(completed_at AT TIME ZONE 'Asia/Seoul')::date FROM public.kids_book_reads"

describe('R10 cutoff has one source on each side and both sides agree', () => {
  it('the DB date literal equals the app constant, once per up file', () => {
    for (const file of UP) {
      const sql = read(file)
      const dates = [...sql.matchAll(/DATE '(\d{4}-\d{2}-\d{2})'/g)].map(match => match[1])
      expect(dates, file).toEqual([FIRST_READ_STARS_FROM])
      expect(body(sql, 'play_book_stars')).toContain(`DATE '${FIRST_READ_STARS_FROM}'`)
    }
    expect(statement(read('up.sql'), 'play_book_stars')).toBe(statement(read('up-after-dev-channel.sql'), 'play_book_stars'))
  })
  it('both purchase checks call the helper and no longer count book×day pairs', () => {
    for (const file of UP) for (const fn of ['kids_rewards_write', 'play_rewards_write']) {
      const text = body(read(file), fn)
      expect(text, `${file} ${fn}`).toContain('+public.play_book_stars(p_child,p_guardian) INTO earned;')
      expect(text, `${file} ${fn}`).not.toContain(OLD_COUNT)
    }
    expect(body(read('up-after-dev-channel.sql'), 'play_rewards_write')).toContain('public.play_active_manifest(p_child)')
  })
  it('rollbacks restore the exact bodies they replace', () => {
    expect(md5(body(read('down.sql'), 'kids_rewards_write'))).toBe('ed6cc7bf168e88d66033ccc2cd5654e4')
    expect(md5(body(read('down.sql'), 'play_rewards_write'))).toBe('964687af2faeeacd32e5d8d5a676205e')
    expect(md5(body(read('down-after-dev-channel.sql'), 'kids_rewards_write'))).toBe('ed6cc7bf168e88d66033ccc2cd5654e4')
    expect(md5(body(read('down-after-dev-channel.sql'), 'play_rewards_write'))).toBe('a9eb675ba7c60da7b90ef03e9dff5066')
    for (const file of DOWN) expect(read(file)).toContain('DROP FUNCTION public.play_book_stars(uuid,uuid);')
  })
})

const guardian = '11111111-1111-4111-8111-111111111111'
const children = Array.from({ length: 40 }, (_, i) => `${String(i + 1).padStart(8, '0')}-0000-4000-8000-000000000000`)
// 기준일 앞뒤 KST 자정 경계(UTC 15:00)를 꼭 넣는다
const fixed = ['2026-12-25T14:59:59.999Z', '2026-12-25T15:00:00.000Z', '2026-12-24T15:00:00.000Z', '2026-12-26T14:59:59.000Z', '2026-12-01T01:00:00.000Z', '2027-01-10T01:00:00.000Z', '2026-12-28T14:59:59.999Z', '2026-12-28T15:00:00.000Z']
let seed = 20261226
const rand = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }
const at = () => rand(3) === 0 ? fixed[rand(fixed.length)] : new Date(Date.parse('2026-12-20T00:00:00Z') + rand(14 * 24) * 3600000 + rand(60) * 60000).toISOString()
const receipt = (i: number, child: number, book: string, completed: string | null): KidsBookReceipt & { child: string } =>
  ({ child: children[child], read_id: `r${i}`, course_id: 'c', revision: '1', book_id: book, page_count: 1, page_receipts: [], opened_at: completed ?? '2026-12-20T00:00:00Z', completed_at: completed })

describe('R64 freeze — DB and app share one cutover instant', () => {
  it('the TIMESTAMPTZ literal equals the app constant and the date rule is unchanged', () => {
    const helper = statement(r64('up.sql'), 'play_book_stars')
    expect([...helper.matchAll(/TIMESTAMPTZ '([^']+)'/g)].map(m => m[1])).toEqual([BOOK_STARS_FROZEN_AT])
    expect(helper).toContain(`DATE '${FIRST_READ_STARS_FROM}'`)
    expect(r64('up.sql')).not.toMatch(/(DELETE|TRUNCATE|DROP)/)
    expect(r64('down.sql')).not.toMatch(/(DELETE|TRUNCATE|DROP)/)
  })
})

describe('R10 DB helper counts the same stars as bookStars', () => {
  let db: PGlite
  beforeAll(async () => {
    db = new PGlite()
    await db.exec('CREATE TABLE public.kids_book_reads(read_id text PRIMARY KEY,child_id uuid NOT NULL,guardian_id uuid NOT NULL,book_id text NOT NULL,completed_at timestamptz)')
    await db.exec(statement(r64('up.sql'), 'play_book_stars'))
  })
  afterAll(async () => { await db.close() })
  it('agrees for every child on random and KST-boundary fixtures', async () => {
    const rows = Array.from({ length: 400 }, (_, i) => receipt(i, rand(children.length), `book-${rand(5)}`, rand(8) === 0 ? null : at()))
    for (const row of rows) await db.query('INSERT INTO public.kids_book_reads VALUES($1,$2,$3,$4,$5)', [row.read_id, row.child, guardian, row.book_id, row.completed_at])
    // 다른 보호자 줄은 세지 않는다(앱도 그 아이·보호자 줄만 읽는다)
    await db.query('INSERT INTO public.kids_book_reads VALUES($1,$2,$3,$4,$5)', ['other', children[0], '99999999-9999-4999-8999-999999999999', 'book-x', '2026-12-30T00:00:00Z'])
    let compared = 0
    for (const child of children) {
      const app = bookStars(rows.filter(row => row.child === child))
      const sql = await db.query<{ n: string }>('SELECT public.play_book_stars($1,$2)::text AS n', [child, guardian])
      expect(Number(sql.rows[0].n), child).toBe(app)
      compared++
    }
    expect(compared).toBe(children.length)
  })
  it('matches the hand cases: KST midnight boundary, reread, finished-before-cutoff', async () => {
    const cases: [string[], number][] = [
      [['2026-12-25T14:59:59.999Z', '2026-12-25T15:00:00.000Z'], 1], // 12-25 KST(옛 규칙 별) → 12-26 KST 다시 읽기(별 0)
      [['2026-12-25T15:00:00.000Z', '2026-12-26T15:00:00.000Z'], 1], // 기준일 첫 완독 한 번
      [['2026-12-01T01:00:00.000Z', '2026-12-01T05:00:00.000Z', '2026-12-02T01:00:00.000Z'], 2], // 옛 규칙: 하루 한 번
      [['2026-12-28T15:00:00.000Z'], 0], // R64 얼림 시각부터는 별 0
      [['2026-12-28T14:59:59.999Z', '2026-12-28T15:00:00.000Z'], 1],
      [[], 0],
    ]
    let i = 0
    for (const [times, expected] of cases) {
      const child = `aaaaaaaa-0000-4000-8000-${String(++i).padStart(12, '0')}`
      const rows = times.map((time, j) => ({ ...receipt(1000 + i * 10 + j, 0, 'solo', time), child }))
      for (const row of rows) await db.query('INSERT INTO public.kids_book_reads VALUES($1,$2,$3,$4,$5)', [row.read_id, child, guardian, row.book_id, row.completed_at])
      const sql = await db.query<{ n: string }>('SELECT public.play_book_stars($1,$2)::text AS n', [child, guardian])
      expect(bookStars(rows)).toBe(expected)
      expect(Number(sql.rows[0].n)).toBe(expected)
    }
  })
})
