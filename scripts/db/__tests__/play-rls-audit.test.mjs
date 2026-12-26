// scripts/db/__tests__/play-rls-audit.test.mjs
// node --test scripts/db/__tests__/play-rls-audit.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { judge } from '../play-rls-audit/judge.mjs'
import { unwrap } from '../play-rls-audit/run.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const OWNER = '(guardian_id = ( SELECT auth.uid() AS uid))'
const table = (name, grants = [], policies = [], extra = {}) => ({ name, kind: 'r', rls: true, force_rls: false, grants: grants.map(([grantee, privilege]) => ({ grantee, privilege })), policies, ...extra })
const read = (qual = OWNER, roles = ['authenticated']) => ({ name: 'read', cmd: 'r', roles, qual, check: null })

test('직접 권한 없고 RLS 켜짐 · 함수 실행 권한 없음 → PASS', () => {
  const r = judge({ tables: [table('play_a'), table('kids_b')], functions: [{ name: 'play_w', args: '', security_definer: true, anon_exec: false, auth_exec: false }] })
  assert.equal(r.verdict, 'PASS')
  assert.equal(r.findings.length, 0)
})

test('RLS 꺼짐 · anon/PUBLIC 권한 · authenticated 쓰기 · anon 정책 · anon 함수 실행 → high', () => {
  const r = judge({
    tables: [
      table('play_off', [], [], { rls: false }),
      table('play_anon', [['anon', 'SELECT'], ['PUBLIC', 'SELECT']]),
      table('play_w', [['authenticated', 'INSERT'], ['authenticated', 'DELETE']]),
      table('play_pol', [], [read('true', ['anon'])]),
    ],
    functions: [{ name: 'play_x', args: 'p uuid', security_definer: true, anon_exec: true, auth_exec: true }],
  })
  const rules = r.findings.filter(f => f.level === 'high').map(f => f.rule).sort()
  assert.deepEqual(rules, ['anon_exec', 'anon_grant', 'anon_grant', 'anon_policy', 'auth_write', 'rls_off'])
  assert.equal(r.verdict, 'FAIL')
})

test('authenticated SELECT: 소유자 정책이면 low, true 정책이면 medium, REFERENCES·TRIGGER 는 low', () => {
  const r = judge({
    tables: [
      table('play_own', [['authenticated', 'SELECT'], ['authenticated', 'TRIGGER']], [read()]),
      table('play_open', [['authenticated', 'SELECT']], [read('true')]),
    ],
    functions: [],
  })
  assert.deepEqual(r.findings.map(f => `${f.level}:${f.rule}:${f.target}`), ['low:auth_read:play_own', 'low:auth_other:play_own', 'medium:auth_read_open:play_open'])
  assert.equal(r.verdict, 'FAIL') // 기준은 「직접 권한 없음」이라 low 도 위반이다
})

test('unwrap: MCP 배열 · {audit} · 문자열 audit · 맨 객체를 받고 꼴이 아니면 던진다', () => {
  const audit = { tables: [], functions: [] }
  assert.deepEqual(unwrap([{ audit }]), audit)
  assert.deepEqual(unwrap({ audit: JSON.stringify(audit) }), audit)
  assert.deepEqual(unwrap(audit), audit)
  assert.throws(() => unwrap([{ x: 1 }]))
})

test('2026-12-26 결과 파일: 표 32 모두 RLS · anon 0 · authenticated 직접 권한 28 · 쓰기 4', () => {
  const saved = JSON.parse(fs.readFileSync(path.join(here, '../play-rls-audit/result-20261226.json'), 'utf8'))
  const again = judge(saved.audit)
  assert.deepEqual(again.summary, saved.summary)
  assert.equal(saved.summary.tables, 32)
  assert.equal(saved.summary.rls_on, 32)
  assert.equal(saved.summary.tables_with_anon, 0)
  assert.equal(saved.summary.tables_with_authenticated, 28)
  assert.deepEqual(saved.findings.filter(f => f.rule === 'auth_write').map(f => f.target), ['kids_course_progress', 'kids_play_hub_state', 'play_guide_moments', 'play_output_confirmations'])
})
