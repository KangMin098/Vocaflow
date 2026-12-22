// 다시 만나기 걷기: 홈의 「… 다시 만나기」를 눌러 화면마다 버튼을 기록하고 첫 보기를 고른다(아이 첫 응답 근사).
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/review/'
import fs from 'node:fs'
fs.mkdirSync(SP, { recursive: true })
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload()
await page.waitForTimeout(4000)
const t0 = Date.now()
const label = (await buttons(page)).find(n => / 다시 만나기$/.test(n))
console.log('start', label)
await page.locator(`[aria-label="${label}"]`).first().click({ force: true })
let prev = ''
for (let step = 0; step < 14; step++) {
  await page.waitForTimeout(2500)
  const bs = await buttons(page)
  const text = (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 260)
  console.log(`#${step} +${Math.round((Date.now() - t0) / 1000)}s ${page.url().replace('http://localhost:3130', '')} ${JSON.stringify(bs).slice(0, 420)}\n  ${text}`)
  await page.screenshot({ path: `${SP}r-${String(step).padStart(2, '0')}.png` })
  const sig = JSON.stringify(bs); if (sig === prev) { console.log('  (같은 화면)') } ; prev = sig
  const go = ['다음', '다음 활동', '홈으로', '섬으로 돌아가기', '안내 듣고 활동 시작'].find(n => bs.includes(n))
  const ans = page.locator('.kids-choices:visible .kids-answer:enabled, [data-review] button:enabled')
  if (await ans.count() && !go) { await ans.first().click({ force: true }); continue }
  if (go) { await page.locator(`[aria-label="${go}"], button:text-is("${go}")`).first().click({ force: true }); if (/홈|섬으로/.test(go)) break; continue }
  if (page.url().endsWith('/everyen/play') && step > 0) break
}
console.log('review seconds', Math.round((Date.now() - t0) / 1000))
await browser.close()
