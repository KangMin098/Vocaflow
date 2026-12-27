// apps/web/src/app/kids/_data/__tests__/island2-dev-walk.pglite.test.ts
// @vitest-environment node
// M2 섬 2 닫는 조건의 코드 쪽: 개발 채널 SQL(ddl · functions · release-history)과 채운 release.sql 을
// 격리된 WASM PostgreSQL 에 그대로 넣고, 검사 아이가 섬 2 의 30유닛(코스 150 · 퀴즈 30)을 서버 함수로 끝까지 걷는다.
// 개발 DB 에는 닿지 않는다. 하루 한 코스 규칙은 매 코스 뒤 그 아이 기록을 하루 당겨 넘긴다(scripts/play/walk-days 와 같은 생각).
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

type Activity = { id: string; kind: string; [k: string]: unknown }
type Manifest = {
  islands: { id: string; levels: { id: string; order: number; unitIds: string[] }[] }[]
  units: { id: string; courseIds: string[]; quizId: string }[]
  courses: { id: string; unitId?: string; revision: string; activities: Activity[] }[]
  quizzes: { id: string; unitId: string; revision: string; questions: { id: string; answer: string }[] }[]
}

const root = resolve(process.cwd(), '../..')
const dev = (name: string) => readFileSync(resolve(root, 'scripts/play/bundle/dev-channel', name), 'utf8')
const migration = (name: string) => readFileSync(resolve(root, 'supabase/migrations', name), 'utf8')
const manifest = JSON.parse(dev('letter-island-release.sense-fix.manifest.json')) as Manifest
const guardian = '4820844c-7887-4209-9d0f-e66be804a8c5', child = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381'
const firstIsland2 = manifest.courses.findIndex(course => course.id.startsWith('i2-'))
let db: PGlite, defaultBefore = ''

async function run(label: string, sql: string) {
  try { await db.exec(sql) } catch (error) {
    const e = error as { message?: string; code?: string; where?: string }
    throw new Error(`${label}: ${e.code ?? ''} ${e.message ?? 'SQL failed'}; ${e.where ?? ''}`)
  }
}
const write = (op: string, ordinal: number, revision: string, index: number | null, attempt: number | null, answers: unknown, score: number | null) =>
  db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)', [guardian, child, op, ordinal, revision, index, attempt, JSON.stringify(answers), score])
/** 하루 한 코스 규칙을 넘기려고 방금 마친 코스의 완료 시각만 지난 날(순서대로 서로 다른 날)로 옮긴다. 다른 열 · 다른 아이 불변. */
const previousDay = (ordinal: number) => db.query("UPDATE public.kids_curriculum_progress SET completed_at = timestamptz '2020-01-01 12:00+09' + ($2::integer * interval '1 day') WHERE child_id=$1 AND ordinal=$2", [child, ordinal])

/** 활동 안에서 미디어 경로(/kids/…)를 모두 모은다. */
function mediaPaths(value: unknown, out: Set<string>) {
  if (typeof value === 'string') { if (/^\/kids\/.+\.(wav|mp3|m4a|png|webp|jpg|svg)$/.test(value)) out.add(value); return }
  if (Array.isArray(value)) { for (const v of value) mediaPaths(v, out); return }
  if (value && typeof value === 'object') for (const v of Object.values(value)) mediaPaths(v, out)
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('test.role',true)$$;
 GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
 CREATE TABLE public.user_profiles(user_id uuid PRIMARY KEY,role text,status text);
 CREATE TABLE public.shared_dictionary(word text PRIMARY KEY,kid_safe boolean);
 CREATE TABLE public.dictionary_kid_core(word text PRIMARY KEY,kid_v_level integer);
 CREATE TABLE public.kids_child_profiles(id uuid PRIMARY KEY,guardian_id uuid NOT NULL,UNIQUE(id,guardian_id));
 CREATE TABLE public.kids_course_progress(child_id uuid,guardian_id uuid,course_id text,revision text,activity_index smallint,updated_at timestamptz);
 INSERT INTO auth.users VALUES('${guardian}');
 INSERT INTO public.user_profiles VALUES('${guardian}','admin','active');
 INSERT INTO public.kids_child_profiles VALUES('${child}','${guardian}');
 SELECT set_config('test.uid','${guardian}',false);SELECT set_config('test.role','service_role',false);`)
  const seed = migration('20261208110000_play_island_one_seed.sql')
  const payload = JSON.parse(seed.match(/\$payload\$([\s\S]*?)\$payload\$/)![1]) as { words: { word: string }[] }
  for (const word of new Set(payload.words.map(w => w.word))) {
    await db.query('INSERT INTO public.dictionary_kid_core VALUES($1,0)', [word])
    await db.query('INSERT INTO public.shared_dictionary VALUES($1,true)', [word])
  }
  await run('kids curriculum', migration('20261207200000_kids_curriculum.sql'))
  await run('kids rewards', migration('20261207210000_kids_rewards_guardian.sql'))
  await run('expansion', migration('20261208090000_play_expansion.sql'))
  await run('word reviews', migration('20261208100000_play_word_reviews.sql'))
  await run('island one seed', seed)
  defaultBefore = (await db.query<{ id: string }>("SELECT bundle_id id FROM public.play_bundle_releases WHERE channel='default'")).rows[0].id
  await run('dev ddl', dev('ddl.sql'))
  await run('dev functions', dev('functions.sql'))
  await run('release history', dev('release-history.sql'))
  // 승인 묶음의 레벨 경계 고침(scripts/db/play-level-boundary/up.sql) — 없으면 배치 아이가 2일째에서 막힌다.
  await run('level boundary fix', readFileSync(resolve(root, 'scripts/db/play-level-boundary/up.sql'), 'utf8'))
  await run('release', dev('release.sql'))
  await run('dev children', dev('dev-children.sql'))
  await run('assign da', dev('assign-da.sql'))
}, 300000)
afterAll(async () => { await db?.close() })

describe('island 2 dev channel walk (exact release SQL, isolated PostgreSQL)', () => {
  it('release.sql points only dev at the fixed-sense bundle and leaves default unchanged', async () => {
    const rows = await db.query<{ channel: string; bundle_id: string }>('SELECT channel,bundle_id FROM public.play_bundle_releases ORDER BY channel')
    expect(rows.rows).toEqual([{ channel: 'default', bundle_id: defaultBefore }, { channel: 'dev', bundle_id: 'letter-island-release' }])
    const active = await db.query<{ id: string }>('SELECT public.play_active_manifest($1)->>\'id\' AS id', [child])
    expect(active.rows[0].id).toBe('letter-island-release')
    const review = await db.query<{ kind: string; pending: string }>("SELECT review->>'kind' kind, review->>'independent_review' pending FROM public.play_content_bundles WHERE id='letter-island-release'")
    expect(review.rows[0]).toEqual({ kind: 'automated_checks', pending: 'pending' })
  })

  it('every island 2 unit has five courses with a book, and every referenced sound and picture file exists', () => {
    const units = manifest.units.filter(u => u.id.startsWith('i2-'))
    expect(units).toHaveLength(30)
    const missing = new Set<string>()
    for (const unit of units) {
      const courses = unit.courseIds.map(id => manifest.courses.find(c => c.id === id)!)
      expect(courses.filter(Boolean)).toHaveLength(5)
      expect(courses.some(c => c.activities.some(a => a.kind === 'book')), unit.id).toBe(true)
      const media = new Set<string>()
      for (const c of courses) mediaPaths(c.activities, media)
      mediaPaths(manifest.quizzes.find(q => q.unitId === unit.id), media)
      for (const p of media) if (!existsSync(resolve(process.cwd(), 'public', p.slice(1)))) missing.add(p)
    }
    expect([...missing]).toEqual([])
  })

  it('a test child walks all 30 units — 150 courses and 30 passed quizzes — through the server writer', async () => {
    expect(firstIsland2).toBe(155)
    const island2 = manifest.units.filter(u => u.id.startsWith('i2-'))
    for (const [u, unit] of island2.entries()) {
      for (let day = 0; day < 5; day++) {
        const ordinal = firstIsland2 + u * 5 + day, course = manifest.courses[ordinal]
        expect(course.id).toBe(unit.courseIds[day])
        for (const [i, activity] of course.activities.entries()) {
          await write('course', ordinal, course.revision, i + 1, null, { activityId: activity.id, kind: activity.kind, firstResponse: null, assisted: false, correct: null }, null)
        }
        await previousDay(ordinal)
      }
      const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
      const answers = quiz.questions.map(q => ({ questionId: q.id, choiceWord: q.answer }))
      await write('quiz', firstIsland2 + u * 5 + 4, quiz.revision, null, 1, answers, 5)
      // 레벨 마지막 유닛이면 다음 레벨로 가는 승급 확인을 본다(아이가 실제로 보는 길과 같다).
      const level = manifest.islands.flatMap(i => i.levels).find(l => l.unitIds[l.unitIds.length - 1] === unit.id)
      if (level) await db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)', [guardian, child, 'assessment', `promotion:${level.id}:${quiz.revision}:1`, JSON.stringify(answers)])
    }
    const done = await db.query<{ courses: number; quizzes: number }>(
      "SELECT (SELECT count(*)::int FROM public.kids_curriculum_progress WHERE child_id=$1 AND completed_at IS NOT NULL AND course_id LIKE 'i2-%') courses, (SELECT count(*)::int FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1 AND score=5 AND unit_id LIKE 'i2-%') quizzes", [child])
    expect(done.rows[0]).toEqual({ courses: 150, quizzes: 30 })
  }, 600000)
})
