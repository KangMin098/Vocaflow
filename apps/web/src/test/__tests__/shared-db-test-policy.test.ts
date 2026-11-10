// apps/web/src/test/__tests__/shared-db-test-policy.test.ts
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { allowMutatingSharedDbTests } from '../shared-db-test-policy'
import { probeDbEventAllowlist } from '../db-allowlist-probe'

const RUN = '00000000-0000-4000-8000-000000000001'
const approved = { RUN_MUTATING_DB_TESTS: '1' }
function fake(insertError: string | null = null, cleanupError: string | null = null, missing = false, remaining: number | null = 0) {
  const filters: unknown[][] = []
  const readFilters: unknown[][] = []
  const insert = vi.fn().mockReturnValue({ select: vi.fn().mockResolvedValue({ data: missing ? [] : [{ id: 1 }, { id: 2 }], error: insertError ? { message: insertError } : null }) })
  const query = { eq: (...args: unknown[]) => { filters.push(args); return query }, then: (resolve: (r: unknown) => unknown) => Promise.resolve({ error: cleanupError ? { message: cleanupError } : null }).then(resolve) }
  const remove = vi.fn().mockReturnValue(query)
  const read = { eq: (...args: unknown[]) => { readFilters.push(args); return read }, then: (resolve: (r: unknown) => unknown) => Promise.resolve({ error: null, count: remaining }).then(resolve) }
  const from = vi.fn().mockReturnValue({ insert, delete: remove, select: vi.fn().mockReturnValue(read) })
  return { db: { from } as unknown as SupabaseClient, from, insert, remove, filters, readFilters }
}
describe('shared DB mutation test boundary', () => {
  it.each([{}, { MAP_LIVE_USER: RUN }, { RUN_MUTATING_DB_TESTS: 'true' }, { ...approved, CI: '1' }, { ...approved, CI: 'true' }, { ...approved, CI: '0' }])('defaults and CI cannot enable writes: %j', async env => {
    const f = fake()
    expect(allowMutatingSharedDbTests(env)).toBe(false)
    await expect(probeDbEventAllowlist(f.db, ['a', 'b'], RUN, env)).rejects.toThrow('명시적')
    expect(f.from).not.toHaveBeenCalled()
  })
  it('uses one batch and cleans only this run, preserving other selftest rows', async () => {
    const f = fake()
    await probeDbEventAllowlist(f.db, ['a', 'b'], RUN, approved)
    expect(f.insert).toHaveBeenCalledTimes(1)
    expect(f.insert).toHaveBeenCalledWith(['a', 'b'].map(event => ({ user_id: null, event, surface: 'selftest', meta: { selftest_run_id: RUN } })))
    expect(f.filters).toEqual([['surface', 'selftest'], ['meta->>selftest_run_id', RUN]])
    expect(f.readFilters).toEqual(f.filters)
    expect(f.remove).toHaveBeenCalledTimes(1)
  })
  it('keeps insert and cleanup failures visible and cleanup remains scoped', async () => {
    const f = fake('insert failed', 'cleanup failed')
    await expect(probeDbEventAllowlist(f.db, ['a', 'b'], RUN, approved)).rejects.toThrow('insert failed / 검사 실행 정리 실패: cleanup failed')
    expect(f.filters).toContainEqual(['meta->>selftest_run_id', RUN])
  })
  it('does not call missing response a success', async () => {
    const f = fake(null, null, true)
    await expect(probeDbEventAllowlist(f.db, ['a', 'b'], RUN, approved)).rejects.toThrow('응답 누락')
    expect(f.remove).toHaveBeenCalledTimes(1)
  })
  it.each([['invalid', ['a']], [RUN, []]] as const)('rejects invalid ownership or an empty probe before DB calls', async (id, events) => {
    const f = fake()
    await expect(probeDbEventAllowlist(f.db, events, id, approved)).rejects.toThrow('실행 ID와 이벤트')
    expect(f.from).not.toHaveBeenCalled()
  })
  it.each([null, 1])('does not mistake a silent/unknown delete result for complete cleanup: %s', async remaining => {
    const f = fake(null, null, false, remaining)
    await expect(probeDbEventAllowlist(f.db, ['a', 'b'], RUN, approved)).rejects.toThrow('잔여 확인 실패')
    expect(f.readFilters).toEqual([['surface', 'selftest'], ['meta->>selftest_run_id', RUN]])
  })
})

// T-0244 — teacher 실DB 통합 검사 두 개도 같은 승인 gate 를 AND 로 탄다(자격 증명만으로는 실행하지 않는다).
// 정적 경계: skip 조건에 gate · client 생성 · 로그인 · RPC · INSERT/DELETE · 정리는 모두 그 describe 안(beforeAll/afterAll/it)에만.
describe('teacher 실DB suite 의 승인 gate(T-0244)', () => {
  // 읽자마자 줄바꿈을 LF 로 — CRLF 체크아웃에서도 같은 판정(저장소는 CRLF/LF 혼재)
  const normalize = (src: string) => src.replace(/\r\n/g, '\n')
  const read = async (rel: string) => normalize((await import('node:fs')).readFileSync((await import('node:path')).resolve(__dirname, rel), 'utf8'))
  /**
   * gate 된 describe 앞(파일 맨 위)에서 부작용 호출을 찾는다 — anonClient 함수 정의 안의 createClient 만 허용.
   * `preGate` 가 있으면 그 모양과 **정확히** 일치하는 블록 하나만 더 제외한다(아래 grade-band-is-fit 의 마이그레이션 탐침).
   */
  const outsideCalls = (raw: string, gate: string, preGate?: RegExp) => {
    const src = normalize(raw)
    const head = src.slice(0, src.indexOf(gate))
    const stripped = preGate ? head.replace(preGate, '') : head
    return stripped.replace(/function anonClient\(\)[\s\S]*?\n\}\n/, '').match(/createClient\(|\.rpc\(|signInWithPassword|\.insert\(|\.delete\(|beforeAll\(|afterAll\(/g) ?? []
  }
  // 2026-11-10: 학습자 자격(LEARNER — PLAYWRIGHT_RUNTIME_PASSWORD 또는 qa-withenv 의 H_*)이 skip 조건에 AND 된 공통 모양
  const LEARNER_GATE = (skipName: string) =>
    new RegExp(`const ${skipName} = !SUPABASE_URL \\|\\| !ANON_KEY \\|\\| !SERVICE_KEY \\|\\| !LEARNER \\|\\| !allowMutatingSharedDbTests\\(process\\.env\\)`)
  // grade-band-is-fit 의 모듈 최상위 마이그레이션 탐침 — `it.runIf(migrated)` 가 수집 시점에 값을 읽어야 해서 describe 안으로 못 옮긴다.
  // 첫 줄이 `if (skip) return false` 인 그 IIFE 하나만 gate 밖 호출에서 제외한다 — gate 가 거짓이면 client 를 만들지 않는 모양일 때만.
  const MIGRATION_PROBE = /const migrated = await \(async \(\) => \{\n  if \(skip\) return false\n(?:(?!\n\}\)\(\)\n)[\s\S])*\n\}\)\(\)\n/
  const SUITES: { file: string; cond: RegExp; gate: string; preGate?: RegExp }[] = [
    // 2026-11-09 c92845022: 학급 주인을 합성 개발 계정(VFC_STORY_DEV_PRODUCER_USER_ID)으로 고정하며 `!OWNER_ID` 가 AND 로 들어갔고 줄이 나뉘었다 — gate 는 그대로 AND
    //   2026-11-10: 외부인 자격(OUTSIDER — PLAYWRIGHT_RUNTIME_PASSWORD 또는 qa-withenv 의 H_*)도 skip 조건에 AND — 빈 비밀번호로 FAIL 하지 않게
    { file: '../../lib/teacher/__tests__/assignment-rls.integration.test.ts', cond: /const skip =\s*!SUPABASE_URL \|\| !ANON_KEY \|\| !SERVICE_KEY \|\| !OWNER_ID \|\| !OUTSIDER \|\| !allowMutatingSharedDbTests\(process\.env\)/, gate: 'describe.skipIf(skip)(' },
    { file: '../../lib/teacher/__tests__/invite-rpc.integration.test.ts', cond: /const skipIfNoEnv = !URL_BASE \|\| !ANON \|\| !allowMutatingSharedDbTests\(process\.env\)/, gate: 'describe.skipIf(skipIfNoEnv)(' },
    // 2026-11-10: 공용 dev DB 에 행을 쓰는 실DB suite 네 개를 같은 gate 로 — 자격 증명만으로는 실행하지 않는다
    //   privilege-escalation: 학습자 user_profiles 행 UPDATE(status suspended 등, afterAll 원복) · rls-surface: 시험 학급 INSERT · 가입 RPC · DELETE
    //   copyright-boundary: 발행 분석 행에 학습자 UPDATE 시도(정책이 되돌려져 있으면 고쳐진 채 남는다) · dcp-grade-records: grade_dcp_item 이 attempt INSERT
    { file: '../../lib/auth/__tests__/privilege-escalation.integration.test.ts', cond: LEARNER_GATE('skip'), gate: 'describe.skipIf(skip)(' },
    { file: '../../lib/auth/__tests__/rls-surface.integration.test.ts', cond: LEARNER_GATE('skip'), gate: 'describe.skipIf(skip)(' },
    { file: '../../lib/csat/__tests__/copyright-boundary.integration.test.ts', cond: LEARNER_GATE('skip'), gate: 'describe.skipIf(skip)(' },
    { file: '../../lib/learner/__tests__/dcp-grade-records.integration.test.ts', cond: LEARNER_GATE('skip'), gate: 'describe.skipIf(skip)(' },
    // grade-band-is-fit: grade_dcp_item 이 attempt INSERT · 마이그레이션 탐침은 `if (skip) return false` 뒤에만 client 를 만든다
    { file: '../../lib/learner/__tests__/grade-band-is-fit.integration.test.ts', cond: /const skip = noEnv \|\| !LEARNER \|\| !allowMutatingSharedDbTests\(process\.env\)/, gate: 'describe.skipIf(skip)(', preGate: MIGRATION_PROBE },
  ]
  for (const s of SUITES) {
    it(`${s.file.split('/').pop()}: skip 조건에 gate 를 AND · 부작용 호출은 gate 된 describe 안에만`, async () => {
      const src = await read(s.file)
      expect(src).toContain("import { allowMutatingSharedDbTests } from '@/test/shared-db-test-policy'")
      expect(src).toMatch(s.cond)
      const at = src.indexOf(s.gate)
      expect(at).toBeGreaterThan(0)
      const head = src.slice(0, at)
      // describe 밖(파일 맨 위)에서는 client 를 만들거나 호출하지 않는다 — 함수 정의 안의 createClient 만 허용
      expect(outsideCalls(src, s.gate, s.preGate)).toEqual([])
      // CRLF 로 체크아웃돼도 같은 판정(리뷰 P2) — 안전한 anonClient 정의를 외부 호출로 오판하지 않는다
      expect(outsideCalls(src.replace(/\n/g, '\r\n'), s.gate, s.preGate)).toEqual([])
      // 학습자 자격이 비면 skip — 빈 비밀번호로 로그인해 400 을 FAIL 로 세지 않는다(LEARNER 를 쓰는 suite 만)
      if (/!LEARNER/.test(s.cond.source)) expect(head).toMatch(/const LEARNER = process\.env\.PLAYWRIGHT_RUNTIME_PASSWORD\n\s+\? \{ email: 'runtime-test-0705@vocaflow\.dev'/)
      // gate 된 describe 앞(파일 맨 위)에는 다른 describe · it 이 없다 — 안쪽 describe 는 gate 아래라 함께 건너뛴다
      expect(head).not.toMatch(/\bdescribe\(|\bit\(/)
    })
  }
  it('마이그레이션 탐침 예외는 `if (skip) return false` 가 첫 줄인 IIFE 하나뿐 — 그 줄이 없으면 gate 밖 호출로 잡는다', () => {
    const SAFE = "const migrated = await (async () => {\n  if (skip) return false\n  const probe = createClient(URL_BASE as string, KEY as string, {})\n  const { error } = await probe.rpc('f', {})\n  return !error\n})()\n\ndescribe.skipIf(skip)('x', () => {})\n"
    const BAD = SAFE.replace('  if (skip) return false\n', '  if (noEnv) return false\n')
    for (const eol of ['\n', '\r\n']) {
      expect(outsideCalls(SAFE.replace(/\n/g, eol), 'describe.skipIf(skip)(', MIGRATION_PROBE)).toEqual([])
      expect(outsideCalls(BAD.replace(/\n/g, eol), 'describe.skipIf(skip)(', MIGRATION_PROBE)).toEqual(['createClient(', '.rpc('])
      // 예외를 넘기지 않으면 안전한 모양도 잡힌다 — 예외는 그 suite 에만 적용된다
      expect(outsideCalls(SAFE.replace(/\n/g, eol), 'describe.skipIf(skip)(')).toEqual(['createClient(', '.rpc('])
    }
  })
  it('gate 의미 — credentials 만으로는 거짓 · CI 에서는 opt-in 이어도 거짓 · 승인된 로컬 opt-in 만 참', () => {
    const creds = { NEXT_PUBLIC_SUPABASE_URL: 'http://x', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k', SUPABASE_SERVICE_ROLE_KEY: 's' }
    expect(allowMutatingSharedDbTests(creds)).toBe(false)
    expect(allowMutatingSharedDbTests({ ...creds, RUN_MUTATING_DB_TESTS: '1', CI: '1' })).toBe(false)
    expect(allowMutatingSharedDbTests({ ...creds, RUN_MUTATING_DB_TESTS: '1' })).toBe(true)
  })
})

describe('정적 경계 판정의 CRLF 회귀(T-0244 r2)', () => {
  const normalize = (src: string) => src.replace(/\r\n/g, '\n')
  const outsideCalls = (raw: string, gate: string) => {
    const src = normalize(raw)
    const head = src.slice(0, src.indexOf(gate))
    return head.replace(/function anonClient\(\)[\s\S]*?\n\}\n/, '').match(/createClient\(|\.rpc\(|signInWithPassword|\.insert\(|\.delete\(|beforeAll\(|afterAll\(/g) ?? []
  }
  const SAFE = "function anonClient(): SupabaseClient {\n  return createClient(URL_BASE as string, ANON as string, {})\n}\n\ndescribe.skipIf(skipIfNoEnv)('x', () => {})\n"
  const BAD = "const c = createClient(URL_BASE as string, ANON as string)\n\ndescribe.skipIf(skipIfNoEnv)('x', () => {})\n"
  it('CRLF 픽스처 — 함수 정의 안 createClient 는 허용, 파일 맨 위 호출은 잡는다(LF 와 같은 결과)', () => {
    for (const eol of ['\n', '\r\n']) {
      expect(outsideCalls(SAFE.replace(/\n/g, eol), 'describe.skipIf(skipIfNoEnv)(')).toEqual([])
      expect(outsideCalls(BAD.replace(/\n/g, eol), 'describe.skipIf(skipIfNoEnv)(')).toEqual(['createClient('])
    }
  })
})
