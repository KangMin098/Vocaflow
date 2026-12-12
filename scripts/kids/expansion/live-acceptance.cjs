// scripts/kids/expansion/live-acceptance.cjs
// Opt-in development acceptance. Retains synthetic records; never changes accounts or roles.
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { randomUUID } = require('node:crypto')
const { createRequire } = require('node:module')
const assert = require('node:assert/strict')
const root = resolve(__dirname, '../../..')
const { createClient } = createRequire(resolve(root, 'apps/web/package.json'))('@supabase/supabase-js')
function envFile(path) {
  const result = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match) continue
    let value = match[2]
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    result[match[1]] = value
  }
  return result
}
const checks = [], children = []
let stage = 'preflight'
function pass(name) { checks.push(name); console.log(`PASS ${name}`) }
async function ok(query) {
  const result = await query
  if (result.error) { const error = new Error(`Database operation rejected (${result.error.code ?? 'unknown'})`); error.code = result.error.code; error.constraint = result.error.message?.match(/constraint "([a-z_0-9]+)"/i)?.[1]; throw error }
  return result
}
async function denied(query, name, code = 'P0001') { const result = await query; assert.ok(result.error, name); assert.equal(result.error.code, code, `${name}: expected intentional rejection, not a transport failure`); pass(name) }
async function main() {
  assert.ok(process.argv.includes('--run-dev-write'), 'Explicit --run-dev-write is required; synthetic records are retained')
  const config = { ...envFile(resolve(root, 'apps/web/.env.local')), ...envFile(resolve(root, '../Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local')) }
  const url = config.NEXT_PUBLIC_SUPABASE_URL, anon = config.NEXT_PUBLIC_SUPABASE_ANON_KEY, key = config.SUPABASE_SERVICE_ROLE_KEY
  assert.equal(new URL(url).hostname, 'jajenrevcbmrpaliomxv.supabase.co', 'Development project only')
  assert.ok(anon && key)
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  const client = () => createClient(url, anon, options)
  const a = client(), b = client(), service = createClient(url, key, options)
  stage = 'real learner sign-in'
  for (const [db, suffix] of [[a, 'A'], [b, 'B']]) {
    const prefix = `VFC_STORY_DEV_LEARNER_${suffix}`
    assert.ok(config[`${prefix}_EMAIL`] && config[`${prefix}_PASSWORD`], `Private learner ${suffix} configuration required`)
    await ok(db.auth.signInWithPassword({ email: config[`${prefix}_EMAIL`], password: config[`${prefix}_PASSWORD`] }))
    const user = await ok(db.auth.getUser()); assert.ok(user.data.user)
  }
  const guardian = (await ok(a.auth.getUser())).data.user.id
  pass('real learner A/B password authentication')
  const release = (await ok(service.from('play_bundle_releases').select('*').eq('channel', 'default').single())).data
  const bundle = (await ok(service.from('play_content_bundles').select('manifest').eq('id', release.bundle_id).eq('revision', release.bundle_revision).single())).data.manifest
  assert.equal(bundle.units.length, 30); assert.equal(bundle.courses.length, 150); assert.equal(bundle.quizzes.length, 30)
  pass('active published 30-unit/150-course/30-quiz bundle')
  stage = 'synthetic profile'
  async function child(label) {
    const name = `自動-${label}-${Date.now().toString(36)}`.slice(0, 20)
    const result = await ok(a.rpc('create_kids_child_profile', { p_display_name: name, p_avatar: 'seed', p_guardian_consent: true }))
    assert.match(result.data, /^[a-f0-9-]{36}$/i); children.push(result.data)
    return result.data
  }
  const id = await child('PlayDB')
  const own = (await ok(a.from('kids_child_profiles').select('id,guardian_consent_at').eq('id', id))).data
  assert.equal(own.length, 1); assert.ok(own[0].guardian_consent_at)
  assert.equal((await ok(b.from('kids_child_profiles').select('id').eq('id', id))).data.length, 0)
  await denied(a.from('play_content_bundles').select('manifest'), 'authenticated learner cannot read raw answer bundle', '42501')
  await denied(a.rpc('play_expansion_write', { p_guardian: guardian, p_child: id, p_operation: 'favorite', p_key: 'sun-moon', p_value: true }), 'authenticated learner cannot invoke server writer', '42501')
  pass('normal profile RPC consent and foreign guardian RLS isolation')
  stage = 'primary learner raw placement before first course'
  const initialLevel = bundle.islands[0].levels[0]
  const initialQuiz = bundle.quizzes.find(quiz => quiz.unitId === initialLevel.unitIds.at(-1))
  const wrongPlacement = initialQuiz.questions.map(question => ({ questionId: question.id, choiceWord: question.choices.find(choice => choice.word !== question.answer).word }))
  await ok(service.rpc('play_expansion_write', { p_guardian: guardian, p_child: id, p_operation: 'assessment', p_key: `placement:${initialLevel.id}:${initialQuiz.revision}:1`, p_answers: wrongPlacement }))
  assert.deepEqual((await ok(a.from('play_assessment_receipts').select('score,kind').eq('child_id', id))).data, [{ score: 0, kind: 'placement' }])
  assert.equal((await ok(a.from('play_level_assignments').select('start_ordinal').eq('child_id', id))).data[0].start_ordinal, 0)
  pass('same primary learner raw placement starts level one before its later promotion')
  const progress = childId => a.from('kids_curriculum_progress').select('*').eq('child_id', childId).order('ordinal')
  const receipt = activity => ({ activityId: activity.id, kind: activity.kind, firstResponse: null, assisted: false, correct: null })
  const courseWrite = (childId, ordinal, index) => {
    const course = bundle.courses[ordinal]
    return service.rpc('play_curriculum_write', { p_guardian: guardian, p_child: childId, p_operation: 'course', p_ordinal: ordinal, p_revision: course.revision, p_activity_index: index, p_answers: receipt(course.activities[index - 1]) })
  }
  // Only these freshly-created synthetic children may receive an injected completion timestamp.
  // This is not an actual elapsed UI day or a user-provided clock supported by the product.
  async function syntheticPreviousDay(childId, ordinal, days = 1) {
    assert.ok(children.includes(childId)); assert.ok(Number.isInteger(days) && days > 0)
    await ok(service.from('kids_curriculum_progress').update({ completed_at: new Date(Date.now() - days * 86400000).toISOString() }).eq('child_id', childId).eq('guardian_id', guardian).eq('ordinal', ordinal))
  }
  stage = 'activity deduplication and resume'
  await ok(courseWrite(id, 0, 1)); await ok(courseWrite(id, 0, 1))
  assert.equal((await ok(a.from('play_activity_receipts').select('activity_id').eq('child_id', id))).data.length, 1)
  const resumed = (await ok(progress(id))).data; assert.equal(resumed[0].activity_index, 1); assert.equal(resumed[0].revision, bundle.courses[0].revision)
  assert.equal((await ok(b.from('play_activity_receipts').select('activity_id').eq('child_id', id))).data.length, 0)
  await denied(courseWrite(id, 0, 3), 'out-of-order activity rejected')
  for (let index = 2; index <= bundle.courses[0].activities.length; index++) await ok(courseWrite(id, 0, index))
  await denied(courseWrite(id, 1, 1), 'same KST day cannot advance next course')
  await syntheticPreviousDay(id, 0, 4)
  await ok(courseWrite(id, 1, 1))
  const next = (await ok(progress(id))).data
  assert.equal(next.length, 2); assert.equal(next[1].ordinal, 1); assert.equal(next[1].activity_index, 1)
  pass('same-attempt deduplication, pinned resume and synthetic four-day gap advances one course only')
  await syntheticPreviousDay(id, 0, 40)
  const answers = unitIndex => bundle.quizzes[unitIndex].questions.map(q => ({ questionId: q.id, choiceWord: q.answer }))
  const quizWrite = (unitIndex, score) => service.rpc('play_curriculum_write', { p_guardian: guardian, p_child: id, p_operation: 'quiz', p_ordinal: unitIndex * 5 + 4, p_revision: bundle.quizzes[unitIndex].revision, p_attempt_no: 1, p_answers: answers(unitIndex), p_score: score })
  stage = 'fifteen synthetic daily courses and three independent quizzes'
  for (let ordinal = 1; ordinal < 15; ordinal++) {
    const start = ordinal === 1 ? 2 : 1
    for (let index = start; index <= bundle.courses[ordinal].activities.length; index++) { stage = `synthetic daily course ordinal ${ordinal}, activity ${index}`; await ok(courseWrite(id, ordinal, index)) }
    if (ordinal % 5 === 4) {
      const unitIndex = Math.floor(ordinal / 5)
      if (unitIndex === 0) await denied(quizWrite(unitIndex, 4), 'forged unit quiz score rejected by raw canonical grading')
      await ok(quizWrite(unitIndex, 5)); await ok(quizWrite(unitIndex, 5))
    }
    await syntheticPreviousDay(id, ordinal, 40 - ordinal)
  }
  const quizzes = (await ok(a.from('kids_curriculum_quiz_receipts').select('score,assisted,attempt_no').eq('child_id', id))).data
  assert.equal(quizzes.length, 3); assert.ok(quizzes.every(q => q.score === 5 && q.attempt_no === 1 && q.assisted === false))
  const expansion = (childId, operation, extra = {}) => service.rpc('play_expansion_write', { p_guardian: guardian, p_child: childId, p_operation: operation, ...extra })
  const levels = bundle.islands.flatMap(island => island.levels)
  const lastUnitIndex = level => bundle.units.findIndex(unit => unit.id === level.unitIds.at(-1))
  const promotionKey = `promotion:${levels[0].id}:${bundle.quizzes[lastUnitIndex(levels[0])].revision}:1`
  await ok(expansion(id, 'assessment', { p_key: promotionKey, p_answers: answers(lastUnitIndex(levels[0])) }))
  await ok(expansion(id, 'assessment', { p_key: promotionKey, p_answers: answers(lastUnitIndex(levels[0])) }))
  const promoted = (await ok(a.from('play_assessment_receipts').select('score,kind').eq('child_id', id).eq('kind', 'promotion'))).data
  assert.deepEqual(promoted, [{ score: 5, kind: 'promotion' }])
  const assignments = (await ok(a.from('play_level_assignments').select('start_ordinal,source,level_id').eq('child_id', id).eq('source', 'promotion'))).data
  assert.equal(assignments.length, 1); assert.equal(assignments[0].start_ordinal, 30); assert.equal(assignments[0].source, 'promotion')
  assert.equal((await ok(progress(id))).data.length, 15)
  pass('three independent server-graded quizzes and replay-safe early promotion without fabricated skipped courses')
  stage = 'placement and variable activity course'
  const placed = await child('Place')
  const placementKey = `placement:${levels[0].id}:${bundle.quizzes[lastUnitIndex(levels[0])].revision}:1`
  const raw = answers(lastUnitIndex(levels[0]))
  await ok(expansion(placed, 'assessment', { p_key: placementKey, p_answers: raw }))
  const changed = raw.map(answer => ({ ...answer }))
  changed[0].choiceWord = bundle.quizzes[lastUnitIndex(levels[0])].questions[0].choices.find(choice => choice.word !== changed[0].choiceWord).word
  await denied(expansion(placed, 'assessment', { p_key: placementKey, p_answers: changed }), 'assessment first response immutable')
  const placement = (await ok(a.from('play_assessment_receipts').select('score').eq('child_id', placed))).data
  assert.deepEqual(placement, [{ score: 5 }]); assert.equal(bundle.courses[30].activities.length, 6)
  for (let index = 1; index <= 5; index++) await ok(courseWrite(placed, 30, index))
  assert.equal((await ok(progress(placed))).data[0].completed_at, null)
  await ok(courseWrite(placed, 30, 6)); assert.ok((await ok(progress(placed))).data[0].completed_at)
  pass('raw-response placement grading and six-activity completion boundary')
  stage = 'favorites praise and raw report evidence'
  const request = randomUUID()
  await ok(expansion(id, 'favorite', { p_key: 'sun-moon', p_value: true }))
  await ok(expansion(id, 'favorite', { p_key: 'sun-moon', p_value: false }))
  await ok(expansion(id, 'praise', { p_key: 'heart', p_request: request })); await ok(expansion(id, 'praise', { p_key: 'heart', p_request: request }))
  await ok(expansion(id, 'praise_open', { p_request: request }))
  const favorite = (await ok(a.from('play_book_favorites').select('favorite').eq('child_id', id))).data
  assert.deepEqual(favorite, [{ favorite: false }])
  const praise = (await ok(a.from('play_praise').select('kind,opened_at').eq('child_id', id))).data
  assert.equal(praise.length, 1); assert.equal(praise[0].kind, 'heart'); assert.ok(praise[0].opened_at)
  for (const table of ['kids_curriculum_progress', 'kids_curriculum_quiz_receipts', 'play_activity_receipts', 'play_assessment_receipts', 'play_level_assignments', 'play_book_favorites', 'play_praise']) {
    const mine = await ok(a.from(table).select('*', { count: 'exact', head: true }).eq('child_id', id))
    const foreign = await ok(b.from(table).select('*', { count: 'exact', head: true }).eq('child_id', id))
    assert.ok(mine.count > 0); assert.equal(foreign.count, 0)
  }
  pass('favorites, replay-safe opened praise, owner raw report counts and cross-guardian RLS')
  // Keep other agents' real browser sessions for these shared development accounts valid.
  await a.auth.signOut({ scope: 'local' }); await b.auth.signOut({ scope: 'local' })
  console.log(JSON.stringify({ status: 'PASS', checks: checks.length, syntheticProfilesRetained: children.length, syntheticClock: true, actualElapsedDay: false, evidence: 'development DB/Auth/RLS/RPC; no actual child learning-effect claim' }))
}
main().catch(error => { console.error(JSON.stringify({ status: 'FAIL', stage, code: error.code ?? 'ASSERTION_OR_CONFIGURATION', constraint: error.constraint, checksPassed: checks.length, syntheticProfilesRetained: children.length })); process.exitCode = 1 })
