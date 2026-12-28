// apps/web/src/app/kids/_data/__tests__/island6-dev-walk.pglite.test.ts
// @vitest-environment node
// M6 섬 6 닫는 조건의 코드 쪽: 개발 채널을 지금과 같이(섬 2 release → 섬 3 · 4 · 5 release) 연 위에 섬 6 release-island6.sql 을
// 격리 WASM PostgreSQL 에 넣고, 섬 6 첫 레벨(story-level-1)에 배치한 검사 아이가 30유닛(코스 150 · 퀴즈 30)을 끝까지 걷는다.
// 섬 2 를 걷던 아이는 꾸러미가 바뀌어도 같은 코스를 이어 간다(앞부분 본문 그대로). 개발 DB 에는 닿지 않는다.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))

type Activity = { id: string; kind: string; [k: string]: unknown }
type Manifest = {
  id: string
  islands: { id: string; levels: { id: string; order: number; unitIds: string[] }[] }[]
  units: { id: string; courseIds: string[]; quizId: string }[]
  courses: { id: string; revision: string; activities: Activity[] }[]
  quizzes: { id: string; unitId: string; revision: string; questions: { id: string; answer: string; choices: { word: string }[] }[] }[]
}

const root = resolve(process.cwd(), '../..')
const dev = (name: string) => readFileSync(resolve(root, 'scripts/play/bundle/dev-channel', name), 'utf8')
const migration = (name: string) => readFileSync(resolve(root, 'supabase/migrations', name), 'utf8')
const manifest = JSON.parse(dev('story-island-release.manifest.json')) as Manifest
const island5 = JSON.parse(dev('sentence-island-release.manifest.json')) as Manifest
const missingAssets = JSON.parse(readFileSync(resolve(root, 'scripts/kids/story-island/missing-assets.json'), 'utf8')) as { audio: { path: string }[]; borrowedAudio: string[]; picture: string[] }
const island4Missing = JSON.parse(readFileSync(resolve(root, 'scripts/kids/word-island/missing-assets.json'), 'utf8')) as { audio: { path: string }[]; picture: string[] }
const island5Missing = JSON.parse(readFileSync(resolve(root, 'scripts/kids/sentence-island/missing-assets.json'), 'utf8')) as { audio: { path: string }[]; borrowedAudio: string[]; picture: string[] }
const island3Missing = JSON.parse(readFileSync(resolve(root, 'scripts/kids/phonics-island/missing-assets.json'), 'utf8')) as { audio: { path: string }[] }
const guardian = '4820844c-7887-4209-9d0f-e66be804a8c5'
const islandTwoChild = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381'
const child = '6a6a6a6a-0000-4000-8000-000000000006'
const firstIsland6 = manifest.courses.findIndex(course => course.id.startsWith('i6-'))
let db: PGlite

async function run(label: string, sql: string) {
  try { await db.exec(sql) } catch (error) {
    const e = error as { message?: string; code?: string; where?: string }
    throw new Error(`${label}: ${e.code ?? ''} ${e.message ?? 'SQL failed'}; ${e.where ?? ''}`)
  }
}
const write = (who: string, op: string, ordinal: number, revision: string, index: number | null, attempt: number | null, answers: unknown, score: number | null) =>
  db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)', [guardian, who, op, ordinal, revision, index, attempt, JSON.stringify(answers), score])
/** 하루 한 코스 규칙을 넘기려고 방금 마친 코스의 완료 시각만 지난 날(순서대로 서로 다른 날)로 옮긴다. */
const previousDay = (who: string, ordinal: number) => db.query("UPDATE public.kids_curriculum_progress SET completed_at = timestamptz '2020-01-01 12:00+09' + ($2::integer * interval '1 day') WHERE child_id=$1 AND ordinal=$2", [who, ordinal])
function mediaPaths(value: unknown, out: Set<string>) {
  if (typeof value === 'string') { if (/^\/kids\/.+\.(wav|mp3|m4a|png|webp|jpg|svg)$/.test(value)) out.add(value); return }
  if (Array.isArray(value)) { for (const v of value) mediaPaths(v, out); return }
  if (value && typeof value === 'object') for (const v of Object.values(value)) mediaPaths(v, out)
}
async function walkCourse(who: string, ordinal: number) {
  const course = manifest.courses[ordinal]
  for (const [i, activity] of course.activities.entries()) {
    await write(who, 'course', ordinal, course.revision, i + 1, null, { activityId: activity.id, kind: activity.kind, firstResponse: null, assisted: false, correct: null }, null)
  }
  await previousDay(who, ordinal)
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
 INSERT INTO public.kids_child_profiles VALUES('${islandTwoChild}','${guardian}'),('${child}','${guardian}');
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
  await run('dev ddl', dev('ddl.sql'))
  await run('dev functions', dev('functions.sql'))
  await run('release history', dev('release-history.sql'))
  await run('level boundary fix', readFileSync(resolve(root, 'scripts/db/play-level-boundary/up.sql'), 'utf8'))
  await run('island 2 release', dev('release.sql'))
  await run('dev children', dev('dev-children.sql'))
  await run('assign da', dev('assign-da.sql'))
  // 섬 2 아이가 첫 코스를 마친 상태에서 섬 3 꾸러미로 바뀐다(개발 DB 의 지금과 같다).
  await walkCourse(islandTwoChild, 155)
  await run('island 3 release', dev('release-island3.sql'))
  await run('island 4 release', dev('release-island4.sql'))
  await run('island 5 release', dev('release-island5.sql'))
  await run('island 6 release', dev('release-island6.sql'))
  await db.query("INSERT INTO public.play_dev_channel_children(child_id,note) VALUES($1,'island 6 walk test')", [child])
  await db.query("SELECT public.play_expansion_write($1,$2,'level','story-level-1',gen_random_uuid())", [guardian, child])
}, 300000)
afterAll(async () => { await db?.close() })

describe('island 6 dev channel walk (exact release SQL, isolated PostgreSQL)', () => {
  it('release-island6.sql points dev at the story bundle, keeps islands 1 to 5 byte-for-byte, and records automated checks only', async () => {
    const rows = await db.query<{ channel: string; bundle_id: string }>("SELECT channel,bundle_id FROM public.play_bundle_releases WHERE channel='dev'")
    expect(rows.rows).toEqual([{ channel: 'dev', bundle_id: 'story-island-release' }])
    for (const key of ['units', 'courses', 'quizzes'] as const) {
      expect(manifest[key].slice(0, island5[key].length)).toEqual(island5[key])
    }
    const review = await db.query<{ kind: string; pending: string; missing: number }>("SELECT review->>'kind' kind, review->>'independent_review' pending, (review->>'media_missing')::int missing FROM public.play_content_bundles WHERE id='story-island-release'")
    // 꾸러미 전체의 빠진 파일 = 섬 3 소리 + 섬 4 소리 · 그림 + 섬 5 소리(빌린 소리 포함) · 그림.
    // 출시 때 센 빠진 파일 수는 그대로 남고, 그 뒤 파일이 오면 지금 목록은 줄어든다(54차 — 섬 4·5·6 그림이 왔다). 그래서 지금 목록 이하인지만 본다.
    expect(review.rows[0]).toMatchObject({ kind: 'automated_checks', pending: 'pending' })
    expect(review.rows[0].missing).toBeGreaterThanOrEqual(island3Missing.audio.length + island4Missing.audio.length + island4Missing.picture.length + island5Missing.audio.length + island5Missing.borrowedAudio.length + island5Missing.picture.length + missingAssets.audio.length + missingAssets.borrowedAudio.length + missingAssets.picture.length)
  })

  it('30 island 6 units, five courses each with a book, unique quiz answers; every missing file is on the request list', () => {
    const units = manifest.units.filter(u => u.id.startsWith('i6-'))
    expect(units).toHaveLength(30)
    const media = new Set<string>()
    for (const unit of units) {
      const courses = unit.courseIds.map(id => manifest.courses.find(c => c.id === id)!)
      expect(courses.filter(Boolean)).toHaveLength(5)
      for (const course of courses) expect(course.activities.some(a => a.kind === 'book'), course.id).toBe(true)
      for (const c of courses) mediaPaths(c.activities, media)
      const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
      mediaPaths(quiz, media)
      for (const question of quiz.questions) expect(question.choices.filter(choice => choice.word === question.answer), question.id).toHaveLength(1)
    }
    const missing = [...media].filter(p => !existsSync(resolve(process.cwd(), 'public', p.slice(1)))).sort()
    const listed = new Set([...missingAssets.audio.map(a => a.path), ...missingAssets.borrowedAudio, ...missingAssets.picture, ...island5Missing.audio.map(a => a.path), ...island5Missing.borrowedAudio, ...island5Missing.picture, ...island4Missing.audio.map(a => a.path), ...island3Missing.audio.map(a => a.path)])
    for (const p of missing) expect(listed.has(p), p).toBe(true)
    // 그림 빠짐은 섬 6 낱말 그림 · 낱말판 · 차례 놓기 장면뿐이다(판 요청) — 앞 섬 그림을 새로 빠뜨리지 않는다.
    expect(missingAssets.picture.every(p => /^\/kids\/media\/story-island\/(pics\/|scenes\/|words-\d\d\.webp$)/.test(p))).toBe(true)
    // 다시 말하기 · 다시 쓰기가 차례 놓기 뒤에 실렸다(가르치는 유닛 2일 · 되짚기 1일).
    const courses = units.flatMap(u => u.courseIds).map(id => manifest.courses.find(c => c.id === id)!)
    const endings = courses.filter(c => c.activities.slice(-3).map(a => a.kind).join(',') === 'scene-order,say-frame,write-frame')
    expect(endings).toHaveLength(55)
    for (const c of courses) expect(c.activities.length, c.id).toBeLessThanOrEqual(7)
  })

  it('the island 2 child continues on the next island 2 course after the bundle switch', async () => {
    const active = await db.query<{ id: string }>("SELECT public.play_active_manifest($1)->>'id' AS id", [islandTwoChild])
    expect(active.rows[0].id).toBe('story-island-release')
    await walkCourse(islandTwoChild, 156)
    const done = await db.query<{ n: number }>("SELECT count(*)::int n FROM public.kids_curriculum_progress WHERE child_id=$1 AND completed_at IS NOT NULL AND course_id LIKE 'i2-%'", [islandTwoChild])
    expect(done.rows[0].n).toBe(2)
  })

  it('a test child placed at story level 1 walks all 30 units — 150 courses and 30 passed quizzes', async () => {
    expect(firstIsland6).toBe(755)
    const island6 = manifest.units.filter(u => u.id.startsWith('i6-'))
    for (const [u, unit] of island6.entries()) {
      for (let day = 0; day < 5; day++) {
        const ordinal = firstIsland6 + u * 5 + day
        expect(manifest.courses[ordinal].id).toBe(unit.courseIds[day])
        await walkCourse(child, ordinal)
      }
      const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
      const answers = quiz.questions.map(q => ({ questionId: q.id, choiceWord: q.answer }))
      await write(child, 'quiz', firstIsland6 + u * 5 + 4, quiz.revision, null, 1, answers, 5)
      const level = manifest.islands.flatMap(i => i.levels).find(l => l.unitIds[l.unitIds.length - 1] === unit.id)
      if (level) await db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)', [guardian, child, 'assessment', `promotion:${level.id}:${quiz.revision}:1`, JSON.stringify(answers)])
    }
    const done = await db.query<{ courses: number; quizzes: number }>(
      "SELECT (SELECT count(*)::int FROM public.kids_curriculum_progress WHERE child_id=$1 AND completed_at IS NOT NULL AND course_id LIKE 'i6-%') courses, (SELECT count(*)::int FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1 AND score=5 AND unit_id LIKE 'i6-%') quizzes", [child])
    expect(done.rows[0]).toEqual({ courses: 150, quizzes: 30 })
  }, 600000)
})
