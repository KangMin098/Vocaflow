// 그림 산책 걷기: 홈 → 그림 산책 열기 → 쪽마다 버튼·글 기록, 낱말 클립 하나 누르고 핍 가리키기 확인, 다음 쪽 → 끝 → 홈의 「본 책」 줄.
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/pwalk/'
const { browser, context, page } = await open()
await context.addInitScript(() => {
  const s = { played: [] }; Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { s.played.push((this.src || '').split('/').slice(-2).join('/')); return nativePlay.call(this) }
})
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload()
await page.waitForTimeout(4000)
const t0 = Date.now()
await page.locator('[aria-label^="그림 산책"]').first().click({ force: true })
const clicked = new Set()
for (let step = 0; step < 30; step++) {
  await page.waitForTimeout(2500)
  const bs = await buttons(page)
  const text = (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 300)
  const pip = await page.locator('[data-pointing], [class*="point"]').evaluateAll(els => els.slice(0, 3).map(e => e.className + ':' + (e.getAttribute('data-pointing') ?? ''))).catch(() => [])
  console.log(`#${step} +${Math.round((Date.now() - t0) / 1000)}s ${JSON.stringify(bs).slice(0, 500)}\n  pip=${JSON.stringify(pip)} played=${JSON.stringify(await page.evaluate(() => window.__walkAudio.played.slice(-4)))}\n  ${text.slice(0, 220)}`)
  await page.screenshot({ path: `${SP}p-${String(step).padStart(2, '0')}.png` })
  const word = bs[bs.indexOf('그림 산책 닫기') + 1]
  if (word && !/쪽|마치기/.test(word) && !clicked.has(step)) { clicked.add(step); await page.locator('.picture-walk button, [class*=picture-walk] button').filter({ hasText: word }).first().click({ force: true }).catch(() => console.log('  clip miss')); await page.waitForTimeout(1500); console.log('  clip', word, JSON.stringify(await page.evaluate(() => window.__walkAudio.played.slice(-2)))) }
  if (bs.includes('다음 쪽')) { await page.locator('[aria-label="다음 쪽"]').first().click({ force: true }); continue }
  if (bs.includes('그림 산책 마치기')) { await page.locator('[aria-label="그림 산책 마치기"], button:text-is("그림 산책 마치기")').first().click({ force: true }); await page.waitForTimeout(3000); console.log('  finished', JSON.stringify(await buttons(page)).slice(0, 300)); break }
  console.log('  (다음 없음)'); break
}
console.log('walk seconds', Math.round((Date.now() - t0) / 1000))
await page.goto('http://localhost:3130/everyen/play'); await page.waitForTimeout(5000)
console.log('HOME', JSON.stringify(await buttons(page)).slice(0, 600))
console.log((await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 600))
await page.screenshot({ path: SP + 'home-after.png', fullPage: true })
console.log('SEEN-KEY', await page.evaluate(() => localStorage.getItem('everyen-play-walk-seen')))
await page.locator('[aria-label="Growth"], button:has-text("Growth")').first().click({ force: true }).catch(() => console.log('no growth btn'))
await page.waitForTimeout(5000)
const seen = page.locator('.play-read-shelf-seen')
console.log('SHELF-SEEN', await seen.count(), (await seen.first().innerText().catch(() => 'none')).replace(/\n+/g, ' | ').slice(0, 300))
console.log('SHELF-SR', await page.locator('.play-read-shelf-seen .kids-sr').allInnerTexts().catch(() => []))
await page.screenshot({ path: SP + 'shelf.png' })
await browser.close()
