// apps/web/src/app/kids/_data/__tests__/rewards-sql.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207210000_kids_rewards_guardian.sql'), 'utf8')
describe('Kids rewards migration contract (static, not live DB execution)', () => {
  it('locks the owned child before clock, entitlement, start or usage writes', () => {
    expect(sql).toContain("auth.role() IS DISTINCT FROM 'service_role'")
    expect(sql.indexOf('FOR UPDATE')).toBeLessThan(sql.indexOf('stamp:=clock_timestamp()'))
    expect(sql).toContain('FROM PUBLIC,anon,authenticated')
    expect(sql).toContain('TO service_role;')
    for (const name of ['kids_course_starts', 'kids_guardian_settings', 'kids_room_purchases', 'kids_book_reads', 'kids_usage_sessions', 'kids_usage_receipts']) expect(sql).toContain(`ALTER TABLE public.${name} ENABLE ROW LEVEL SECURITY`)
    expect(sql).not.toMatch(/CREATE POLICY[^;]+FOR (INSERT|UPDATE|DELETE|ALL)/)
  })
  it('deduplicates purchases, first unit passes and book per KST date without stored balance', () => {
    expect(sql).toContain('PRIMARY KEY(child_id,item_id)')
    expect(sql).toContain('count(DISTINCT unit_id)*5')
    expect(sql).toContain("SELECT DISTINCT book_id,(completed_at AT TIME ZONE 'Asia/Seoul')::date")
    expect(sql).toContain("IF earned-spent<cost THEN RAISE EXCEPTION")
    expect(sql).not.toMatch(/\b(balance|mastery_progress|memory_state)\s+(integer|numeric|text)/)
  })
  it('requires canonical course and daily/unit gates before raw start receipt', () => {
    expect(sql).toContain("course_ordinal:=array_position(course_ids,p_key)-1")
    expect(sql).toContain('course_ordinal<>completed_count')
    expect(sql).toContain('One course per KST day')
    expect(sql).toContain('Prior unit pass required')
    expect(sql).toContain('Daily time reached before course entry')
  })
  it('bounds raw server heartbeat intervals and rejects replay conflicts', () => {
    expect(sql).toContain('PRIMARY KEY(session_id,sequence)')
    expect(sql).toContain('Heartbeat replay conflict')
    expect(sql).toContain("stamp-previous_at<=interval '45 seconds'")
    expect(sql).toContain("greatest(previous_at,stamp-interval '30 seconds',coalesce(latest_end,previous_at))")
    expect(sql).not.toMatch(/p_(start|end|timestamp|duration|seconds)\b/)
    expect(sql).not.toMatch(/\b(DROP|TRUNCATE|DELETE FROM)\b/)
  })
})
