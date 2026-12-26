// 홈 화면 확인: 아이 선택 뒤 홈의 버튼·글(오늘의 책·그림 산책·다시 만나기 자리).
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload()
await page.waitForTimeout(5000)
console.log(JSON.stringify(await buttons(page)))
console.log((await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 1500))
await page.screenshot({ path: (process.env.WALK_OUT ?? 'walk-out') + '/day2-home-after.png', fullPage: true })
await browser.close()
