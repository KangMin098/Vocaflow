// scripts/kids/expansion/live-schedule-acceptance.cjs
// Opt-in real development UI/Auth/storage acceptance; retains records and restores original UI values.
'use strict'
const assert = require('node:assert/strict')
const { login, webRequire } = require('./live-auth.cjs')
const { chromium, webkit, devices, expect: baseExpect } = webRequire('@playwright/test')
const expect = baseExpect.configure({ timeout: 90000 })
const base = 'http://localhost:3230'
const weekdays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일']
const syntheticProfile = /^UI-(?:PC|가로|세로)-[a-f0-9]{8}$/
let stage = 'preflight'
const results = []
const pendingActions = new WeakMap()
async function settlePage(page) {
  await page.waitForLoadState('load', { timeout: 60000 })
  await expect(async () => assert.equal(pendingActions.get(page)?.size ?? 0, 0, 'Normal server action response body must finish before navigating')).toPass({ timeout: 60000, intervals: [100, 250, 500] })
  await page.waitForLoadState('networkidle', { timeout: 30000 })
  await expect(async () => assert.equal(pendingActions.get(page)?.size ?? 0, 0, 'No queued server action may remain before navigating')).toPass({ timeout: 60000, intervals: [100, 250, 500] })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}
function safeRuntimeError(error) {
  const category = error.message === 'Load failed' ? 'load_failed' : error.message === '[object Event]' ? 'event_rejection' : 'other'
  const source = String(error.stack).match(/\/_next\/static\/[A-Za-z0-9_./-]+(?:\.js|\.css):\d+:\d+/)?.[0] ?? 'source_unavailable'
  return { name: ['TypeError', 'Unhandled Promise Rejection', 'Error'].includes(error.name) ? error.name : 'other', category, source }
}

async function passGate(page) {
  const gate = page.getByRole('dialog', { name: '보호자 확인', exact: true })
  const names = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const text = await gate.getByTestId('kids-gate-instruction').innerText()
  const digits = text.split(' 순서로')[0].split(', ').map(name => names.indexOf(name))
  assert.equal(digits.length, 3, 'Normal guardian challenge must contain three digits')
  assert.ok(digits.every(digit => digit >= 0), 'Normal guardian challenge must be readable')
  for (const digit of digits) await gate.getByRole('button', { name: `숫자 ${digit}`, exact: true }).click()
}
async function openGuardian(page) {
  // SSR can paint the button before Next's handlers hydrate on a development reload.
  // Retry only the normal tap while no gate exists; never retap an already open gate.
  const gate = page.getByRole('dialog', { name: '보호자 확인', exact: true })
  await expect(async () => {
    if (await gate.isVisible()) return
    await page.getByRole('button', { name: '보호자와 프로필 보기', exact: true }).click()
    await expect(gate).toBeVisible({ timeout: 2500 })
  }).toPass({ timeout: 60000, intervals: [500, 1000, 2000] })
  await passGate(page)
  await expect(page.locator('dialog[open] .kids-profile-list')).toBeVisible()
}
async function selectSyntheticProfile(page, preferredPrefix, selectedName) {
  await openGuardian(page)
  const list = page.locator('dialog[open] .kids-profile-list')
  const names = (await list.locator('button').allInnerTexts()).map(value => value.trim()).filter(name => syntheticProfile.test(name))
  const chosen = selectedName ?? names.find(name => name.startsWith(preferredPrefix)) ?? names[0]
  assert.ok(chosen && syntheticProfile.test(chosen) && names.includes(chosen), 'An existing named synthetic learner B profile is required; no creation or user profile fallback')
  const button = list.locator('button').filter({ hasText: chosen })
  await expect(button).toHaveCount(1)
  await button.click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('.kids-home-header .kids-profile .kids-avatar')).toHaveAttribute('aria-label', new RegExp(`^${chosen}의 `))
  await settlePage(page)
  // Selecting the profile updates its cookie and revalidates the layout. Settle that
  // normal server GET before reopening the guardian dialog for schedule editing.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 180000 })
  await settlePage(page)
  await expect(page.locator('.kids-home-header .kids-profile .kids-avatar')).toHaveAttribute('aria-label', new RegExp(`^${chosen}의 `))
  await openGuardian(page)
  const plan = page.getByRole('region', { name: '학습 요일과 시간대', exact: true })
  await expect(plan.getByRole('button', { name: '학습 계획 저장', exact: true })).toBeEnabled()
  await expect(plan.getByRole('checkbox', { name: '월요일', exact: true })).toBeEnabled()
  await settlePage(page)
  return { chosen, plan }
}
async function readSchedule(plan) {
  const days = []
  for (let index = 0; index < weekdays.length; index++) if (await plan.getByRole('checkbox', { name: weekdays[index], exact: true }).isChecked()) days.push(index + 1)
  return { days, start: await plan.getByLabel('시작 시간', { exact: true }).inputValue(), end: await plan.getByLabel('마치는 시간', { exact: true }).inputValue() }
}
async function saveSchedule(plan, value) {
  const saveStage = stage
  for (let index = 0; index < weekdays.length; index++) {
    stage = `${saveStage}: weekday ${index + 1}`
    await plan.getByRole('checkbox', { name: weekdays[index], exact: true }).setChecked(value.days.includes(index + 1))
  }
  stage = `${saveStage}: start time`
  await plan.getByLabel('시작 시간', { exact: true }).fill(value.start)
  stage = `${saveStage}: end time`
  await plan.getByLabel('마치는 시간', { exact: true }).fill(value.end)
  stage = `${saveStage}: submit normal form`
  await plan.getByRole('button', { name: '학습 계획 저장', exact: true }).click()
  stage = `${saveStage}: await save feedback`
  await expect(plan.getByRole('status')).toHaveText('학습 계획을 저장했어요.')
  stage = `${saveStage}: verify accepted values`
  assert.deepEqual(await readSchedule(plan), value, 'Server-accepted form must retain the submitted schedule')
  await settlePage(plan.page())
  stage = saveStage
}
async function preview(page) {
  const panel = page.getByRole('region', { name: '커리큘럼 미리보기', exact: true })
  const levels = panel.getByRole('combobox', { name: '여행 묶음 미리보기', exact: true })
  await expect(levels).toBeVisible()
  const available = await levels.locator('option').count()
  assert.ok(available > 0, 'Actual gated published curriculum must have a level')
  const detail = panel.locator('.play-preview-detail')
  await expect(detail).toBeVisible()
  assert.ok(await panel.locator('.play-preview-units button').count() > 0, 'Actual published unit selection must exist')
  assert.ok(await detail.locator('.play-preview-words li').count() > 0, 'Actual gated unit word labels must exist')
  await expect(detail).toContainText(/코스 [1-9]\d*개/)
  // Book presence is age-band gated; a legacy unit may legitimately have no classified book.
  await expect(detail.getByRole('heading', { name: '함께 읽을 책', exact: true })).toBeVisible()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Actual guardian page must not overflow horizontally')
}
async function diagnose(page) {
  return page.evaluate(() => {
    const plan = document.querySelector('.play-learning-plan'), box = plan?.getBoundingClientRect()
    return { path: location.pathname, openDialogs: document.querySelectorAll('dialog[open]').length, guardianGate: !!document.querySelector('[data-testid="kids-gate-instruction"]'), planExists: !!plan,
      planVisible: !!box?.width && !!box?.height && (plan?.closest('dialog')?.open ?? true), saveDisabled: plan?.querySelector('button[type="submit"]')?.disabled ?? null,
      hasStatus: !!plan?.querySelector('[role="status"]'), hasAlert: !!plan?.querySelector('[role="alert"]'),
      controls: [...(plan?.querySelectorAll('input') ?? [])].map(input => { const rect = input.getBoundingClientRect(); const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2); return { type: input.type, disabled: input.disabled, width: rect.width, height: rect.height, x: rect.x, y: rect.y, centerHitTag: hit?.tagName ?? null, centerHitsSameLabel: hit?.closest('label') === input.closest('label') } }),
    }
  }).catch(() => ({ unavailable: true }))
}
async function main() {
  assert.ok(process.argv.includes('--run-dev-write'), 'Explicit --run-dev-write required; existing synthetic UI profile schedules only')
  const configs = [
    { name: 'desktop-chrome', prefix: 'UI-PC-', type: chromium, launch: { channel: 'chrome' }, options: { viewport: { width: 1440, height: 1000 } } },
    { name: 'ipad-webkit-landscape', prefix: 'UI-가로-', type: webkit, options: { ...devices['iPad Pro 11'], viewport: { width: 1194, height: 834 }, screen: { width: 1194, height: 834 }, isMobile: true, hasTouch: true } },
    { name: 'ipad-webkit-portrait', prefix: 'UI-세로-', type: webkit, options: { ...devices['iPad Pro 11'], viewport: { width: 834, height: 1194 }, screen: { width: 834, height: 1194 }, isMobile: true, hasTouch: true } },
  ]
  const project = process.argv.find(value => value.startsWith('--project='))?.slice('--project='.length)
  const selected = configs.filter(config => !project || config.name === project)
  assert.ok(selected.length, 'Unknown browser project')
  for (const config of selected) {
    stage = `${config.name}: launch`
    const browser = await config.type.launch({ headless: true, ...config.launch })
    const context = await browser.newContext(config.options)
    await context.addInitScript(() => {
      window.addEventListener('unhandledrejection', event => {
        if (!(event.reason instanceof Event)) return
        const reason = event.reason, target = reason.target
        const kind = target?.constructor?.name ?? 'none'
        const targetKind = ['WebSocket', 'HTMLLinkElement', 'HTMLScriptElement', 'HTMLImageElement', 'FontFaceSet', 'FontFace'].includes(kind) ? kind : 'other'
        console.debug('PLAY_SAFE_EVENT_REJECTION:' + JSON.stringify({ type: ['error', 'abort', 'close', 'load'].includes(reason.type) ? reason.type : 'other', targetKind, readyState: document.readyState }))
      })
    })
    let page = await context.newPage(), original = null, chosen = null, writeAttempted = false, restored = false
    const runtime = []
    const observe = target => {
      target.setDefaultTimeout(90000); target.setDefaultNavigationTimeout(180000)
      target.on('console', message => { if (message.text().startsWith('PLAY_SAFE_EVENT_REJECTION:')) console.error(JSON.stringify({ project: config.name, checkpoint: 'event_rejection_detail', stage, detail: JSON.parse(message.text().slice('PLAY_SAFE_EVENT_REJECTION:'.length)) })) })
      const pending = new Set()
      pendingActions.set(target, pending)
      target.on('request', request => { if (request.method() === 'POST' && request.headers()['next-action']) pending.add(request) })
      target.on('requestfinished', request => { if (pending.has(request)) void request.response().then(response => response?.finished()).finally(() => pending.delete(request)).catch(() => {}) })
      target.on('requestfailed', request => pending.delete(request))
      target.on('pageerror', error => {
        runtime.push(error.name)
        const eventStage = stage, activePage = target === page
        void target.evaluate(() => document.readyState).catch(() => 'navigation_unavailable').then(readyState => console.error(JSON.stringify({ project: config.name, checkpoint: 'sanitized_page_error', stage: eventStage, activePage, readyState, error: safeRuntimeError(error) })))
      })
      target.on('requestfailed', request => {
        const url = new URL(request.url())
        const resource = url.pathname.startsWith('/_next/static/') ? 'next_static' : url.pathname.startsWith('/kids/media/') ? 'play_media' : url.origin !== base ? 'remote_resource' : url.pathname === '/api/analytics/event' ? 'analytics' : url.pathname === '/api/kids/usage' ? 'play_usage' : url.pathname === '/everyen/play' ? 'play_page_or_action' : 'other_local'
        const failure = /cancel|abort/i.test(request.failure()?.errorText ?? '') ? 'navigation_cancelled' : 'other'
        const headers = request.headers()
        console.error(JSON.stringify({ project: config.name, checkpoint: 'sanitized_request_failure', stage, activePage: target === page, resource, failure, method: request.method() === 'POST' ? 'POST' : 'GET', serverAction: !!headers['next-action'], rsc: headers.rsc === '1' }))
      })
    }
    observe(page)
    try {
      stage = `${config.name}: normal private login`
      await login(page, 'LEARNER_B', base)
      await settlePage(page)
      console.log(JSON.stringify({ project: config.name, checkpoint: 'normal_private_login_passed' }))
      stage = `${config.name}: existing synthetic profile and normal guardian gate`
      await page.goto(`${base}/everyen/play`, { waitUntil: 'domcontentloaded', timeout: 180000 })
      let surface = await selectSyntheticProfile(page, config.prefix)
      chosen = surface.chosen
      original = await readSchedule(surface.plan)
      if (process.argv.includes('--diagnose-ui-only')) {
        stage = `${config.name}: read-only actual new-tab form diagnostic`
        page = await context.newPage(); observe(page)
        await page.goto(`${base}/everyen/play`, { waitUntil: 'domcontentloaded', timeout: 180000 })
        surface = await selectSyntheticProfile(page, config.prefix, chosen)
        console.log(JSON.stringify({ project: config.name, diagnostic: await diagnose(page), preferenceWrites: 0 }))
        const checkbox = surface.plan.getByRole('checkbox', { name: '월요일', exact: true })
        await checkbox.setChecked(!await checkbox.isChecked(), { timeout: 5000 })
        await surface.plan.getByLabel('시작 시간', { exact: true }).fill('17:15', { timeout: 5000 })
        console.log(JSON.stringify({ project: config.name, checkpoint: 'local_unsaved_input_actions_passed', diagnostic: await diagnose(page), preferenceWrites: 0 }))
        stage = `${config.name}: read-only explicit full reload diagnostic`
        await settlePage(page)
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 180000 })
        await settlePage(page)
        await selectSyntheticProfile(page, config.prefix, chosen)
        console.log(JSON.stringify({ project: config.name, checkpoint: 'readonly_full_reload_completed', runtimeErrorCount: runtime.length, preferenceWrites: 0 }))
        results.push({ project: config.name, status: 'UI_PROBE_ONLY', preferenceWrites: 0 })
        continue
      }
      if (process.argv.includes('--recover-audited-default-ui-values')) {
        stage = `${config.name}: audited default UI schedule recovery save`
        // Only use after the owner verified the selected synthetic profile's pre-run
        // database checkpoint was seven weekdays and no preferred time. Normal UI only.
        original = { days: [1, 2, 3, 4, 5, 6, 7], start: '', end: '' }
        writeAttempted = true
        await saveSchedule(surface.plan, original)
        console.log(JSON.stringify({ project: config.name, recovery: 'audited_default_UI_values_restored_before_acceptance' }))
      }
      console.log(JSON.stringify({ project: config.name, checkpoint: 'existing_synthetic_profile_and_guardian_UI_ready' }))
      assert.ok(original.days.length > 0, 'Existing UI schedule must have at least one weekday')
      const choices = [{ days: [2, 4, 6], start: '18:30', end: '19:15' }, { days: [1, 3, 5], start: '07:30', end: '08:00' }, { days: [2, 7], start: '16:00', end: '16:45' }]
      const [first, second] = choices.filter(value => JSON.stringify(value) !== JSON.stringify(original))
      stage = `${config.name}: first actual UI schedule save`
      writeAttempted = true
      await saveSchedule(surface.plan, first)
      console.log(JSON.stringify({ project: config.name, checkpoint: 'first_UI_save_accepted' }))
      stage = `${config.name}: new authenticated tab persistence`
      page = await context.newPage(); observe(page)
      await page.goto(`${base}/everyen/play`, { waitUntil: 'domcontentloaded', timeout: 180000 })
      surface = await selectSyntheticProfile(page, config.prefix, chosen)
      assert.deepEqual(await readSchedule(surface.plan), first, 'New authenticated tab must load saved server values')
      console.log(JSON.stringify({ project: config.name, checkpoint: 'new_tab_persistence_passed' }))
      // Keep the first authenticated tab until browser teardown. Closing a live Next.js
      // page here can wait on Windows; it is not needed to prove a fresh tab's server GET.
      stage = `${config.name}: second unique actual UI schedule save`
      await saveSchedule(surface.plan, second)
      console.log(JSON.stringify({ project: config.name, checkpoint: 'second_unique_UI_save_accepted' }))
      stage = `${config.name}: full reload persistence and actual published preview`
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 180000 })
      surface = await selectSyntheticProfile(page, config.prefix, chosen)
      assert.deepEqual(await readSchedule(surface.plan), second, 'Reload must load the second server-saved schedule')
      console.log(JSON.stringify({ project: config.name, checkpoint: 'reload_persistence_passed' }))
      await preview(page)
      console.log(JSON.stringify({ project: config.name, checkpoint: 'actual_published_curriculum_preview_passed' }))
      stage = `${config.name}: restore original UI schedule and recheck`
      await saveSchedule(surface.plan, original)
      console.log(JSON.stringify({ project: config.name, checkpoint: 'original_UI_values_restore_accepted' }))
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 180000 })
      surface = await selectSyntheticProfile(page, config.prefix, chosen)
      assert.deepEqual(await readSchedule(surface.plan), original, 'Original UI schedule must be restored through normal UI and reload')
      restored = true
      assert.deepEqual(runtime, [], 'No browser runtime exception during real schedule acceptance')
      const result = { project: config.name, status: 'PASS', realLogin: true, normalGuardianGate: true, existingSyntheticProfileOnly: true, uniquePlanChanges: 2, newTabPersistence: true, reloadPersistence: true, originalUIValuesRestored: true, originallyConfigured: 'not_observable_from_UI', recordsDeleted: 0, publishedPreview: true }
      results.push(result); console.log(JSON.stringify(result))
    } catch (error) {
      const diagnostic = await diagnose(page)
      console.error(JSON.stringify({ project: config.name, stage, diagnostic, runtimeErrorNames: runtime }))
      throw error
    } finally {
      if (writeAttempted && original && chosen && !restored) {
        try {
          console.log(JSON.stringify({ project: config.name, recovery: 'attempting_original_UI_values_restore' }))
          if (page.isClosed()) { page = await context.newPage(); observe(page) }
          await page.goto(`${base}/everyen/play`, { waitUntil: 'domcontentloaded', timeout: 180000 })
          const surface = await selectSyntheticProfile(page, config.prefix, chosen)
          await saveSchedule(surface.plan, original)
          restored = true
          console.log(JSON.stringify({ project: config.name, recovery: 'original_UI_values_restored', recordsDeleted: 0 }))
        } catch { console.error(JSON.stringify({ project: config.name, recovery: 'UI_restore_failed_requires_followup', recordsDeleted: 0 })) }
      }
      await browser.close()
    }
  }
  console.log(JSON.stringify({ status: process.argv.includes('--diagnose-ui-only') ? 'UI_PROBE_COMPLETED' : 'PASS', projects: results.length, evidence: 'real development browser login and guardian UI; no API/DB bypass, mocks, credential logs, traces or physical-device claim' }))
}
main().catch(error => { console.error(JSON.stringify({ status: 'FAIL', stage, completedProjects: results.length, error: error.name, details: 'Private account values, selectors, call logs and credentials withheld' })); process.exitCode = 1 })
