// 보호자 리포트의 읽은 양(이번 주 지금까지 · 지난주) 부분만 찍는다.
import { open, passGate, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/'
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload()
await page.waitForTimeout(2000)
await page.locator('[aria-label="보호자와 프로필 보기"]').first().click({ force: true })
await passGate(page)
await page.waitForTimeout(4000)
const weekly = page.locator('.play-weekly-report')
console.log('weekly count', await weekly.count())
if (await weekly.count()) {
  const t = (await weekly.first().innerText()).replace(/\n+/g, ' | ')
  const i = t.indexOf('읽은 양')
  console.log(i, t.slice(Math.max(0, i - 60), i + 700))
  await weekly.first().screenshot({ path: SP + 'report-weekly.png' }).catch(() => {})
} else {
  const t = (await page.getByRole('dialog').first().innerText()).replace(/\n+/g, ' | ')
  for (const m of t.matchAll(/리포트|읽은 양|이번 주/g)) console.log(m.index, t.slice(m.index - 40, m.index + 120))
}
await browser.close()
