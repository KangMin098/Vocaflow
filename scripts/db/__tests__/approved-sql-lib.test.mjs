// scripts/db/__tests__/approved-sql-lib.test.mjs
// node --test scripts/db/__tests__/approved-sql-lib.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { bodyMismatches, functionBodies, md5, riskyChars } from '../approved-sql-lib.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

test('riskyChars: 역슬래시와 굽은 따옴표를 실행 코드에서 찾는다', () => {
  const sql = [
    "-- 주석의 don’t 와 \\ 는 괜찮다",
    "select translate(x, E'\\u2019', '''');",
    "select 'don’t';",
    "select chr(8217); -- 이 줄 주석의 ’ 는 괜찮다",
  ].join('\n')
  const r = riskyChars(sql)
  assert.deepEqual(r.map((x) => [x.line, x.code]), [[2, '005C'], [3, '2019']])
})

test("riskyChars: 문자열 속 -- 는 주석이 아니다", () => {
  assert.equal(riskyChars("select '--’';").length, 1)
})

test('riskyChars: chr() 와 달러 인용만 쓴 SQL 은 깨끗하다', () => {
  const sql = "create function f() returns text language sql as $f$ select translate('a', chr(8217)||chr(8216), '''''') $f$;"
  assert.deepEqual(riskyChars(sql), [])
})

test('functionBodies: 스키마·이름·본문(달러 인용 사이 그대로)·md5', () => {
  const body = '\nbegin\n  return 1;\nend;\n'
  const sql = `BEGIN;\nCREATE OR REPLACE FUNCTION public.play_x(\n  a uuid\n)\n RETURNS int\n LANGUAGE plpgsql\nAS $function$${body}$function$;\ncreate function g() returns int language sql as $$ select 2 $$;\nCOMMIT;`
  const fns = functionBodies(sql)
  assert.deepEqual(fns.map((f) => [f.schema, f.name]), [['public', 'play_x'], ['public', 'g']])
  assert.equal(fns[0].body, body)
  assert.equal(fns[0].md5, md5(body))
  assert.equal(fns[1].body, ' select 2 ')
})

test('functionBodies: CRLF 는 그대로 둔다(DB prosrc 도 보낸 글자 그대로다)', () => {
  const fns = functionBodies('create or replace function s.f() returns int as $b$\r\nselect 1\r\n$b$ language sql;')
  assert.deepEqual([fns[0].schema, fns[0].name, fns[0].body], ['s', 'f', '\r\nselect 1\r\n'])
})

test('bodyMismatches: 오버로드 중 하나라도 같으면 일치, 없으면 DB 값을 함께 낸다', () => {
  const fns = [{ schema: 'public', name: 'f', md5: 'aa' }, { schema: 'public', name: 'g', md5: 'bb' }]
  const db = [{ schema: 'public', name: 'f', md5: 'zz' }, { schema: 'public', name: 'f', md5: 'aa' }, { schema: 'public', name: 'g', md5: 'cc' }]
  assert.deepEqual(bodyMismatches(fns, db), [{ fn: 'public.g', file: 'bb', db: ['cc'] }])
})

test('17차 파일: 본문 md5 는 DB 에서 확인한 781d0174… 이고, 실행 코드의 역슬래시를 러너가 막는다', () => {
  const p = path.join(here, '..', 'play-method-round17', 'a-book-read-curly-apostrophe.up.sql')
  const sql = fs.readFileSync(p, 'utf8')
  const fns = functionBodies(sql)
  assert.equal(fns.length, 1)
  assert.equal(fns[0].name, 'play_record_book_read')
  assert.equal(fns[0].md5, '781d01740f6569f192e44ad51530c166')
  assert.ok(riskyChars(sql).some((r) => r.code === '005C'))
})
