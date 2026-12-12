// scripts/kids/expansion/live-admin-acceptance.cjs
'use strict'
// Dedicated retained synthetic draft. No deletion, publication, role changes or auth artifacts.
const assert = require('node:assert/strict')
const { login, webRequire } = require('./live-auth.cjs')
const { chromium, webkit, devices } = webRequire('@playwright/test')
const base = process.env.PLAY_LIVE_BASE_URL || 'http://localhost:3230'
const unitId = 'dev-factory-acceptance-20261208'
let stage = 'initialization'
async function api(page, body) {
  const response = body ? await page.request.post(`${base}/api/admin/play`, { headers: { origin: base }, data: body }) : await page.request.get(`${base}/api/admin/play`)
  const result = await response.json()
  if (!response.ok()) throw new Error(`Factory API ${response.status()}: ${result.error || 'failed'}`)
  return result
}
async function main() {
  const browser = await chromium.launch({ headless: true })
  const producer = await browser.newContext(), reviewer = await browser.newContext()
  const production = await producer.newPage(), review = await reviewer.newPage()
  try {
    stage = 'real-authentication'
    await login(production, 'PRODUCER', base); await login(review, 'REVIEWER', base)
    stage = 'authenticated-factory-flow'
    let drafts = (await api(production)).drafts
    let draft = drafts.find(d => d.spec.id === unitId)
    if (!draft) {
      const bundle = require('./island-one.bundle.json')
      const lastLevel = bundle.islands[0].levels.at(-1)
      const source = bundle.units[0]
      const spec = { id: unitId, title: '개발 검증 · 하늘 소리 재사용', islandId: bundle.islands[0].id, levelId: lastLevel.id, levelOrder: lastLevel.order, vLevel: 0, sourceUnitId: source.id, words: source.wordIds }
      draft = (await api(production, { action: 'save', spec })).draft
    }
    assert.ok(draft.created_by)
    const selfReview = await production.request.post(`${base}/api/admin/play`, { headers: { origin: base }, data: { action: 'age_band', id: draft.id, revision: draft.revision, decision: 'approved', notes: '이 제작 계정의 자기 검수는 서버에서 반드시 차단되어야 하는 음성 테스트입니다.' } })
    assert.equal(selfReview.status(), 400, 'creator self-review must be rejected without a write')
    if (!draft.spec.platformReview?.ageBand) draft = (await api(review, { action: 'age_band', id: draft.id, revision: draft.revision, decision: 'approved', notes: '독립 검수 에이전트가 기존 V0 핵심 낱말·검토된 하늘 그림과 사전 녹음 음성의 의미 및 아이 적합성을 재확인한 개발용 재사용 수업입니다.' })).draft
    if (!draft.manifest) draft = (await api(production, { action: 'assemble', id: draft.id, revision: draft.revision, spec: draft.spec })).draft
    assert.equal(draft.manifest.courses.length, 155, 'active 150 courses must remain plus 5 synthetic courses')
    assert.equal(draft.manifest.units.length, 31)
    const gates = (await api(review, { action: 'gates', id: draft.id })).rows
    assert.ok(gates.length >= 3); assert.ok(gates.every(row => row.verdict === 'PASS'), JSON.stringify(gates))
    if (!draft.review) draft = (await api(review, { action: 'judge', id: draft.id, revision: draft.revision, model: 'codex', checks: { word_picture: true, audio: true, unique_answers: true, child_safety: true, character_style: true }, notes: '독립 콘텐츠 검수에서 실제 하늘 원화·목표별 음성 대본·유일 정답·자체 핍 그림체를 확인했습니다. 이 합성 수업은 기존 검토된 하늘 유닛을 명시적으로 재사용하며 숙달이나 새 제작으로 주장하지 않습니다.' })).draft
    assert.equal(draft.review.verdict, 'approved')
    console.log(JSON.stringify({ check: 'factory_authenticated_server_flow', passed: true, retainedDraftId: draft.id, courses: draft.manifest.courses.length, units: draft.manifest.units.length, state: draft.state, selfReviewRejected: true }))
    const pages = ['/admin/play', '/admin/curriculum', '/admin/curriculum/rungs', '/admin/curriculum/age-band?asset=play', '/admin/vocabulary', '/admin/pending-words', '/admin/vocab/studio', '/admin/curation', '/admin/compose', '/admin/comic', '/admin/video', '/admin/csat', '/admin/users/guardians', '/admin/users/consents', '/admin/analytics', '/admin/reports', '/admin/quality/gates', '/admin/quality/judge', '/admin']
    const start = process.env.PLAY_LIVE_ADMIN_START_AT
    if (start && !pages.includes(start)) throw new Error('Unknown resume route')
    for (const route of start ? pages.slice(pages.indexOf(start)) : pages) {
      stage = `shared-admin:${route}`
      const response = await review.goto(`${base}${route}${route.includes('?') ? '&' : '?'}draft=${draft.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
      assert.ok(response && response.status() < 400, `Shared admin route ${route} failed`)
      if (/^\/admin\/(users|analytics|reports)/.test(route)) {
        const evidence = review.getByRole('region', { name: 'everyEn Play 원기록' })
        // Named section is exposed as region by browsers; no synthetic unit belongs in user records.
        await evidence.waitFor({ timeout: 60000 })
        assert.ok(!(await evidence.locator('td').allTextContents()).some(value => value.trim() === '조회 실패'), `Actual Play metric read failed: ${route}`)
        assert.equal(await evidence.locator('[role="status"]').count(), 0, `Actual Play profiles read failed: ${route}`)
      } else if (route.startsWith('/admin/quality/')) {
        const select = review.locator('section[aria-label="Play 플랫폼 품질 공정"] select').first()
        await select.waitFor({ timeout: 60000 })
        await webRequire('@playwright/test').expect(select).toHaveValue(draft.id, { timeout: 60000 })
      } else await review.getByText(draft.spec.title, { exact: false }).first().waitFor({ timeout: 60000 })
      console.log(JSON.stringify({ check: 'shared_admin_play_item', route, passed: true }))
    }
    console.log(JSON.stringify({ check: 'factory_server_flow', passed: true, retainedDraftId: draft.id, courses: draft.manifest.courses.length, units: draft.manifest.units.length, state: draft.state }))
    const tablet = await webkit.launch({ headless: true })
    try {
      for (const orientation of ['landscape', 'portrait']) {
        stage = `ipad-preview:${orientation}`
        const context = await tablet.newContext({ ...devices[orientation === 'landscape' ? 'iPad (gen 7) landscape' : 'iPad (gen 7)'], storageState: await reviewer.storageState() })
        const page = await context.newPage()
        await page.goto(`${base}/admin/play/preview/${draft.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
        for (const activity of draft.manifest.courses.filter(c => c.unitId === unitId).flatMap(c => c.activities)) {
          if (activity.kind === 'listen') await page.getByRole('button', { name: activity.target.ko, exact: true }).click()
          else if (activity.kind === 'initial') await page.getByRole('button', { name: `글자 ${activity.answer}`, exact: true }).click()
          else if (activity.kind === 'trace') { await page.getByRole('application').focus(); await page.keyboard.press('ArrowDown') }
          else if (activity.kind === 'repeat') { await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).click(); continue }
          else if (activity.kind === 'book') { for (const _page of activity.pages) await page.getByRole('button', { name: '다음 활동', exact: true }).click(); continue }
          else throw new Error(`Unhandled native reuse activity: ${activity.kind}`)
          await page.getByRole('button', { name: '다음 활동', exact: true }).click()
        }
        await page.getByRole('button', { name: '소리 찾기 시작' }).click()
        const quiz = draft.manifest.quizzes.find(q => q.unitId === unitId)
        for (const question of quiz.questions) {
          await page.getByRole('button', { name: question.choices.find(word => word.word === question.answer).ko, exact: true }).click()
          await page.getByRole('button', { name: '다음 소리', exact: true }).click()
        }
        await page.getByText('iPad WebKit 방향별 완료를 저장했습니다.', { exact: true }).waitFor({ timeout: 60000 })
        console.log(JSON.stringify({ check: 'real_ipad_factory_preview', orientation, passed: true }))
        await context.close()
      }
    } finally { await tablet.close() }
    draft = (await api(review)).drafts.find(d => d.id === draft.id)
    assert.equal(draft.preview.landscape, true); assert.equal(draft.preview.portrait, true)
    console.log(JSON.stringify({ check: 'factory_acceptance', passed: true, retainedDraftId: draft.id, state: draft.state, published: false }))
  } finally { await browser.close() }
}
main().catch(error => { console.error(JSON.stringify({ check: 'factory_acceptance', passed: false, stage, errorType: error.name || 'Error', code: typeof error.code === 'string' ? error.code : undefined })); process.exitCode = 1 })
