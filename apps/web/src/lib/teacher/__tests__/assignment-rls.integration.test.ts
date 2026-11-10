// apps/web/src/lib/teacher/__tests__/assignment-rls.integration.test.ts
//
// 학급 과제 권한 회귀 (마이그레이션 `class_assignments`, 2026-08-17 적용).
//
// 왜 이 테스트가 필요한가:
//   `assignment-actions.ts` 는 권한 필터를 **손으로 걸지 않는다** — 전부 RLS 에 맡긴다.
//   그 선택이 옳으려면 정책이 실제로 막아야 한다. 손으로 건 필터와 정책이 어긋나면
//   조용히 새는 쪽은 늘 손으로 건 쪽인데, 여기서는 아예 정책 하나만 두고 그걸 검증한다.
//
// ⚠️ 이 테스트가 실패하면 = 누군가 정책을 되돌려 놨다는 뜻이다.
//    "테스트를 고치지" 말고 권한을 원복할 것.
//
// 데이터는 전부 service_role 로 만들고 finally 에서 지운다 — 공용 DB 를 더럽히지 않는다.
// SERVICE_ROLE_KEY · VFC_STORY_DEV_PRODUCER_USER_ID 없으면 자동 skip.

import { randomBytes } from 'node:crypto'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { allowMutatingSharedDbTests } from '@/test/shared-db-test-policy'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

// 외부인(어느 학급에도 속하지 않은 로그인 학습자) 자격 — 둘 중 하나. 비밀값은 process.env 에서만 읽고 어디에도 출력하지 않는다.
//   ① 기존 검증 계정 runtime-test-0705 + PLAYWRIGHT_RUNTIME_PASSWORD
//   ② AI-Control `bin/qa-withenv.mjs` 가 싣는 QA 학습자(H_EMAIL · H_PASSWORD) — ①의 비밀번호가 env 에 없을 때(2026-11-10 실측: apps/web/.env.local 에 미설정)
//   둘 다 없으면 skip(빈 비밀번호로 400 을 맞고 FAIL 하지 않는다).
const OUTSIDER = process.env.PLAYWRIGHT_RUNTIME_PASSWORD
  ? { email: 'runtime-test-0705@vocaflow.dev', password: process.env.PLAYWRIGHT_RUNTIME_PASSWORD }
  : process.env.H_EMAIL && process.env.H_PASSWORD
    ? { email: process.env.H_EMAIL, password: process.env.H_PASSWORD }
    : null

// 학급 주인은 **명시적으로 설정한 합성 개발 계정**만 쓴다(dev-mode.json development_account_configurations ·
// .env.lcp-story-dev-e2e.local 의 VFC_STORY_DEV_PRODUCER). 실제 계정에 시험 학급을 붙이지 않도록
// 임의 사용자를 고르지 않는다 — 없으면 skip.
const OWNER_ID = process.env.VFC_STORY_DEV_PRODUCER_USER_ID?.trim() ?? ''
// 주인 **로그인** 자격(같은 합성 계정) — 있으면 「주인은 자기 학급에 과제를 보낼 수 있다」 양성 검사를 돈다. 2026-11-10 실환경 검증에서
// RLS 를 통과하는 주인의 INSERT 가 CHECK 함수 EXECUTE 권한 누락으로 403 이 나던 결함은 service_role 로 만든 주인 행으로는 잡히지 않았다.
const OWNER_LOGIN =
  process.env.VFC_STORY_DEV_PRODUCER_EMAIL && process.env.VFC_STORY_DEV_PRODUCER_PASSWORD
    ? { email: process.env.VFC_STORY_DEV_PRODUCER_EMAIL, password: process.env.VFC_STORY_DEV_PRODUCER_PASSWORD }
    : null

// 실행마다 고유한 식별자 — 남은 행이 있어도 UNIQUE(invite_code) 충돌이 나지 않고, 이름으로 찾아낼 수 있다.
const RUN_ID = randomBytes(4).toString('hex')
const PROBE_PREFIX = `_rls_probe_${RUN_ID}`
// invite_code: text NOT NULL UNIQUE(CHECK 없음). 가입 RPC 가 upper() 비교하므로 대문자 영숫자로.
const INVITE_CODE = `RLS${randomBytes(5).toString('hex').toUpperCase()}`

// 자격 증명만으로는 실행하지 않는다(T-0244) — 공유 DB 를 쓰는 검사는 승인된 명시적 로컬 실행(RUN_MUTATING_DB_TESTS=1, CI 아님)에서만.
//   skip 이면 client 생성 · 로그인 · INSERT/DELETE · 정리 모두 아래 describe 안(beforeAll/afterAll/it)이라 하나도 돌지 않는다
const skip =
  !SUPABASE_URL || !ANON_KEY || !SERVICE_KEY || !OWNER_ID || !OUTSIDER || !allowMutatingSharedDbTests(process.env)

describe.skipIf(skip)('학급 과제 권한 (실 DB)', () => {
  let svc: SupabaseClient
  let anon: SupabaseClient
  /** 로그인한 학습자 — 이 사람은 어느 학급에도 속하지 않는다(외부인 역할). */
  let outsider: SupabaseClient
  let outsiderId: string

  /** service_role 로 만든 남의 학급·과제. */
  let classId: string | undefined
  let assignmentId: string
  const ownerId = OWNER_ID

  beforeAll(async () => {
    svc = createClient(SUPABASE_URL!, SERVICE_KEY!, { auth: { persistSession: false } })
    anon = createClient(SUPABASE_URL!, ANON_KEY!, { auth: { persistSession: false } })

    outsider = createClient(SUPABASE_URL!, ANON_KEY!, { auth: { persistSession: false } })
    const { data: auth, error: authErr } = await outsider.auth.signInWithPassword({
      email: OUTSIDER!.email,
      password: OUTSIDER!.password,
    })
    // 로그인 실패는 「권한이 막혔다」가 아니라 전제 실패다 — 원인(코드·문구)만 남기고 비밀값은 남기지 않는다
    if (authErr || !auth.user) throw new Error(`외부인 로그인 실패(전제): ${authErr?.message ?? 'no user'}`)
    outsiderId = auth.user.id

    // 과제의 주인은 **다른 사람**이어야 한다 — 검증 계정이 주인이면 "남의 것" 을 못 만든다.
    if (ownerId === outsiderId) throw new Error('합성 주인 계정이 외부인 로그인 계정과 같다')

    const { data: cls, error: clsErr } = await svc
      .from('classes')
      .insert({ teacher_id: ownerId, name: PROBE_PREFIX, invite_code: INVITE_CODE })
      .select('id')
      .single()
    if (clsErr || !cls) throw new Error(`시험 학급 생성 실패: ${clsErr?.message ?? 'no row'}`)
    classId = (cls as { id: string }).id

    const { data: asg } = await svc
      .from('class_assignments')
      .insert({
        class_id: classId,
        created_by: ownerId,
        title: `${PROBE_PREFIX}_assignment`,
        words: [{ w: 'contingent', m: '~에 달려 있는', v: 8 }],
      })
      .select('id')
      .single()
    assignmentId = (asg as { id: string }).id

    // 남의 학급의 구성원·진도 행 — 「담당이 아닌 계정은 학습자 기록을 못 본다」를 확인할 대상(J09/B04).
    await svc.from('class_members').insert({ class_id: classId, user_id: ownerId })
    await svc
      .from('class_assignment_progress')
      .insert({ assignment_id: assignmentId, user_id: ownerId })
  })

  afterAll(async () => {
    if (!svc) return
    // FK 는 ON DELETE CASCADE(class_members·class_assignments → classes, progress → class_assignments)지만,
    // beforeAll 이 중간에 실패해도 남지 않도록 이번 실행의 행을 이름·코드로 찾아 자식→부모 순으로 지운다.
    const { data: classes } = await svc
      .from('classes')
      .select('id')
      .or(`invite_code.eq.${INVITE_CODE},name.eq.${PROBE_PREFIX}`)
    const classIds = [...new Set([...(classes ?? []).map((c: { id: string }) => c.id), ...(classId ? [classId] : [])])]
    if (classIds.length === 0) return
    const { data: asgs } = await svc.from('class_assignments').select('id').in('class_id', classIds)
    const asgIds = (asgs ?? []).map((a: { id: string }) => a.id)
    if (asgIds.length > 0) {
      await svc.from('class_assignment_progress').delete().in('assignment_id', asgIds)
      await svc.from('class_assignments').delete().in('id', asgIds)
    }
    await svc.from('class_members').delete().in('class_id', classIds)
    await svc.from('classes').delete().in('id', classIds)
  })

  describe('과제 읽기 — 소속이 유일한 열쇠다', () => {
    it('anon 은 과제를 하나도 못 읽는다', async () => {
      const { data } = await anon.from('class_assignments').select('id')
      expect(data ?? []).toEqual([])
    })

    it('소속되지 않은 로그인 사용자도 못 읽는다 — id 를 알아도 마찬가지다', async () => {
      const { data } = await outsider.from('class_assignments').select('id').eq('id', assignmentId)
      expect(data ?? []).toEqual([])
    })
  })

  describe('담당 학급 밖 조회 — 다른 교사·외부인은 학습자 기록을 못 본다 (J09/B04)', () => {
    it('남의 학급 행을 id 로도 못 읽는다', async () => {
      const { data } = await outsider.from('classes').select('id').eq('id', classId)
      expect(data ?? []).toEqual([])
    })

    it('남의 학급 구성원 목록을 못 읽는다', async () => {
      const { data } = await outsider.from('class_members').select('user_id').eq('class_id', classId)
      expect(data ?? []).toEqual([])
    })

    it('남의 과제 진도를 못 읽는다', async () => {
      const { data } = await outsider
        .from('class_assignment_progress')
        .select('user_id')
        .eq('assignment_id', assignmentId)
      expect(data ?? []).toEqual([])
    })

    it('anon 은 구성원·진도를 못 읽는다', async () => {
      const m = await anon.from('class_members').select('user_id').eq('class_id', classId)
      const p = await anon.from('class_assignment_progress').select('user_id').eq('assignment_id', assignmentId)
      expect(m.data ?? []).toEqual([])
      expect(p.data ?? []).toEqual([])
    })

    it('남의 학급 구성원을 강제로 빼낼 수 없다', async () => {
      await outsider.from('class_members').delete().eq('class_id', classId)
      const { data } = await svc.from('class_members').select('user_id').eq('class_id', classId)
      expect((data ?? []).length).toBe(1)
    })
  })

  describe.skipIf(!OWNER_LOGIN)('과제 쓰기 — 주인은 자기 학급에 보낼 수 있다(양성 · 주인 로그인 세션)', () => {
    it('주인이 authenticated 세션으로 과제를 만들면 거부되지 않는다(RLS WITH CHECK + CHECK 함수 실행 권한)', async () => {
      const owner = createClient(SUPABASE_URL!, ANON_KEY!, { auth: { persistSession: false } })
      const { data: auth, error: authErr } = await owner.auth.signInWithPassword({ email: OWNER_LOGIN!.email, password: OWNER_LOGIN!.password })
      if (authErr || !auth.user) throw new Error(`주인 로그인 실패(전제): ${authErr?.message ?? 'no user'}`)
      expect(auth.user.id, '로그인한 주인이 VFC_STORY_DEV_PRODUCER_USER_ID 와 다르다').toBe(ownerId)
      const { data, error } = await owner
        .from('class_assignments')
        .insert({ class_id: classId, created_by: ownerId, title: `${PROBE_PREFIX}_owner`, words: [{ w: 'granted', m: '허용됨', v: 5 }] })
        .select('id')
        .single()
      // 거부되면 그 사유를 그대로 남긴다 — 「permission denied for function …」 는 RLS 가 아니라 CHECK 함수 권한 결함이다
      expect(error?.message ?? null, '주인의 INSERT 가 거부됐다').toBeNull()
      expect((data as { id: string } | null)?.id).toBeTruthy()
      await owner.auth.signOut()
    })
  })

  describe('과제 쓰기 — 남의 학급에 보낼 수 없다', () => {
    it('외부인이 남의 학급에 과제를 만들 수 없다', async () => {
      const { error } = await outsider.from('class_assignments').insert({
        class_id: classId,
        created_by: outsiderId,
        title: '침입',
        words: [{ w: 'intrusion' }],
      })
      expect(error, 'INSERT 가 거부돼야 한다').not.toBeNull()
    })

    it('교사 자신을 사칭해도 막힌다 — created_by 를 남의 id 로 적어도 소용없다', async () => {
      const { error } = await outsider.from('class_assignments').insert({
        class_id: classId,
        created_by: ownerId,
        title: '사칭',
        words: [{ w: 'impersonation' }],
      })
      expect(error).not.toBeNull()
    })

    it('남의 과제를 수정·삭제할 수 없다', async () => {
      await outsider.from('class_assignments').update({ title: '변조' }).eq('id', assignmentId)
      await outsider.from('class_assignments').delete().eq('id', assignmentId)

      const { data } = await svc
        .from('class_assignments')
        .select('title')
        .eq('id', assignmentId)
        .single()
      expect((data as { title: string }).title).toBe(`${PROBE_PREFIX}_assignment`)
    })
  })

  describe('진도 — 소속 학급의 과제에만 기록을 남길 수 있다', () => {
    it('소속되지 않은 과제에 진도를 못 쓴다', async () => {
      const { error } = await outsider
        .from('class_assignment_progress')
        .insert({ assignment_id: assignmentId, user_id: outsiderId })
      expect(error, '남의 학급 과제에 진도가 써졌다').not.toBeNull()
    })

    it('남의 이름으로 진도를 못 쓴다', async () => {
      const { error } = await outsider
        .from('class_assignment_progress')
        .insert({ assignment_id: assignmentId, user_id: ownerId })
      expect(error).not.toBeNull()
    })

    it('anon 은 진도를 읽지도 쓰지도 못한다', async () => {
      const { data } = await anon.from('class_assignment_progress').select('user_id')
      expect(data ?? []).toEqual([])

      const { error } = await anon
        .from('class_assignment_progress')
        .insert({ assignment_id: assignmentId, user_id: outsiderId })
      expect(error).not.toBeNull()
    })
  })

  describe('형태 제약 — 지문을 넣는 우회가 DB 에서 막힌다', () => {
    // RLS 가 아니라 CHECK 다 — service_role 로도 막혀야 한다.
    it('문장을 표면형으로 넣을 수 없다', async () => {
      const { error } = await svc.from('class_assignments').insert({
        class_id: classId,
        created_by: ownerId,
        title: '지문 우회',
        words: [{ w: 'Scientists have long assumed that memory decays', m: 'x' }],
      })
      expect(error, '지문이 저장됐다').not.toBeNull()
    })

    it('뜻 자리에 문단을 넣을 수 없다', async () => {
      const { error } = await svc.from('class_assignments').insert({
        class_id: classId,
        created_by: ownerId,
        title: '뜻 우회',
        words: [{ w: 'memory', m: '가'.repeat(201) }],
      })
      expect(error).not.toBeNull()
    })

    it('정상 낱말 목록은 통과한다 — 제약이 기능을 막지는 않는다', async () => {
      const { data, error } = await svc
        .from('class_assignments')
        .insert({
          class_id: classId,
          created_by: ownerId,
          title: `${PROBE_PREFIX}_ok`,
          words: [{ w: 'retrieval', m: '인출', v: 9 }],
        })
        .select('id')
        .single()

      expect(error).toBeNull()
      expect(data).not.toBeNull()
    })
  })
})
