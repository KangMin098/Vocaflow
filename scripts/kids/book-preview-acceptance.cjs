// scripts/kids/book-preview-acceptance.cjs
'use strict'
// 공장 초안 하나를 실제 검수 계정으로 iPad WebKit(가로·세로) 미리보기 완료까지 진행한다.
// Run: PLAY_LIVE_BASE_URL=http://localhost:3000 node scripts/kids/book-preview-acceptance.cjs <draft uuid>
// 삭제·발행·역할 변경 없음. 미리보기 기록만 남긴다(서버가 iPad WebKit UA 일 때만 저장).
const assert = require('node:assert/strict')
const { login, webRequire } = require('./expansion/live-auth.cjs')
const { chromium, webkit, devices } = webRequire('@playwright/test')
const base = process.env.PLAY_LIVE_BASE_URL || 'http://localhost:3000'
const draftId = process.argv[2]
let stage = 'initialization'
async function drafts(page) {
  const response = await page.request.get(`${base}/api/admin/play`)
  const result = await response.json()
  if (!response.ok()) throw new Error(`Factory API ${response.status()}: ${result.error || 'failed'}`)
  return result.drafts
}
async function main() {
  if (!/^[0-9a-f-]{36}$/.test(draftId || '')) throw new Error('usage: book-preview-acceptance.cjs <draft uuid>')
  const browser = await chromium.launch({ headless: true })
  const reviewer = await browser.newContext()
  const review = await reviewer.newPage()
  try {
    stage = 'real-authentication'
    await login(review, 'REVIEWER', base)
    let draft = (await drafts(review)).find(d => d.id === draftId)
    if (!draft || draft.state !== 'reviewed') throw new Error(`draft not reviewed: ${draft ? draft.state : 'missing'}`)
    const unitId = draft.spec.id
    const tablet = await webkit.launch({ headless: true })
    try {
      for (const orientation of ['landscape', 'portrait']) {
        stage = `ipad-preview:${orientation}`
        const context = await tablet.newContext({ ...devices[orientation === 'landscape' ? 'iPad (gen 7) landscape' : 'iPad (gen 7)'], storageState: await reviewer.storageState() })
        const page = await context.newPage()
        await page.goto(`${base}/admin/play/preview/${draft.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
        for (const activity of draft.manifest.courses.filter(c => c.unitId === unitId).flatMap(c => c.activities)) {
          stage = `ipad-preview:${orientation}:${activity.kind}:${activity.id}`
          if (activity.kind === 'listen') await page.getByRole('button', { name: activity.target.ko, exact: true }).click()
          else if (activity.kind === 'initial') await page.getByRole('button', { name: `글자 ${activity.answer}`, exact: true }).click()
          else if (activity.kind === 'trace') { await page.getByRole('application').focus(); await page.keyboard.press('ArrowDown') }
          else if (activity.kind === 'repeat') { await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).click(); continue }
          else if (activity.kind === 'book') {
            for (let i = 0; i < activity.pages.length; i++) {
              if (activity.credit && i === activity.pages.length - 1) await page.getByRole('note', { name: '책 출처' }).waitFor({ timeout: 30000 })
              await page.getByRole('button', { name: '다음 활동', exact: true }).click()
            }
            continue
          } else throw new Error(`Unhandled activity: ${activity.kind}`)
          await page.getByRole('button', { name: '다음 활동', exact: true }).click()
        }
        stage = `ipad-preview:${orientation}:quiz`
        await page.getByRole('button', { name: '소리 찾기 시작' }).click()
        const quiz = draft.manifest.quizzes.find(q => q.unitId === unitId)
        let saved
        for (const [at, question] of quiz.questions.entries()) {
          await page.getByRole('button', { name: question.choices.find(word => word.word === question.answer).ko, exact: true }).click()
          if (at === quiz.questions.length - 1) saved = page.waitForResponse(r => r.url().includes('/api/admin/play/preview') && r.request().method() === 'POST', { timeout: 60000 })
          await page.getByRole('button', { name: '다음 소리', exact: true }).click()
        }
        // 서버 저장 결과로 확인한다(화면 완료 문구는 퀴즈의 router.refresh 뒤 보이지 않을 수 있다).
        const result = await (await saved).json()
        if (result.recorded !== true) throw new Error(`preview not recorded: ${JSON.stringify(result).slice(0, 200)}`)
        console.log(JSON.stringify({ check: 'real_ipad_factory_preview', orientation, passed: true }))
        await context.close()
      }
    } finally { await tablet.close() }
    draft = (await drafts(review)).find(d => d.id === draftId)
    assert.equal(draft.preview.landscape, true); assert.equal(draft.preview.portrait, true)
    console.log(JSON.stringify({ check: 'book_preview_acceptance', passed: true, draftId, revision: draft.revision, state: draft.state }))
  } finally { await browser.close() }
}
main().catch(error => { console.error(JSON.stringify({ check: 'book_preview_acceptance', passed: false, stage, message: String(error.message || error).slice(0, 300) })); process.exitCode = 1 })
