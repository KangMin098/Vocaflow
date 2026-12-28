// scripts/play/walk-days/probe-book-step.mjs
// 48차: 코스 안 책 활동(마지막 칸)에서 걷기가 멈춘 까닭을 본다 — 코스를 이어 열고 시작 단추를 누른 뒤 화면 단추 · 책 요소를 적는다.
// 쓰는 것: 검사 아이의 코스 진행(책 활동을 마치면 그 코스 완료) — 개발 DB 상시 승인 범위(삭제 없음).
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> CHILD=<id> CHILD_NAME=<이름> BROWSER=chromium node probe-book-step.mjs
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME, BASE } from './walk-lib.mjs'

const OUT = `${process.env.WALK_OUT ?? 'walk-out'}/probe-book/`
fs.mkdirSync(OUT, { recursive: true })
const { browser, page } = await open()
const log = []
let n = 0
async function shot(name) {
  n++
  await page.screenshot({ path: `${OUT}${String(n).padStart(2, '0')}-${name}.png` })
  const book = await page.evaluate(() => [...document.querySelectorAll('[class*="book"], [data-book], [data-activity-kind]')].slice(0, 12).map(el => `${el.tagName}.${String(el.className).slice(0, 60)}${el.getAttribute('data-activity-kind') ? `[${el.getAttribute('data-activity-kind')}]` : ''}`))
  log.push({ n, name, url: page.url().replace(BASE, ''), buttons: (await buttons(page)).slice(0, 20), book })
  console.log(`#${n} ${name}`, JSON.stringify(log.at(-1).buttons))
}
await page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]')).first().click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(5000)
await page.goto(`${BASE}/everyen/play/course`, { timeout: 180_000 }); await page.waitForTimeout(8000)
await shot('resume')
for (const label of ['오늘 코스 이어하기', '오늘 코스 시작', '안내 듣고 활동 시작']) {
  const el = page.locator(`[aria-label="${label}"]:visible, button:visible:text-is("${label}")`).first()
  // 시작 단추는 서버 동작(코스 시작 기록)이 끝나야 넘어간다 — 개발 서버에서 30초 남짓(48차 측정)이라 90초까지 기다린다.
  if (await el.count()) { await el.click({ force: true }); await page.locator(`[aria-label="${label}"]:visible`).first().waitFor({ state: 'detached', timeout: 90_000 }).catch(() => {}); await page.waitForTimeout(3000); await shot(`after-${label.replace(/\s/g, '-')}`) }
}
// 책 그림을 직접 눌러 본다(단추가 아닌 열기 자리일 수 있다).
const opener = page.locator('.kids-book-open, [aria-label*="책"]:visible').first()
if (await opener.count()) { await opener.click({ force: true }); await page.waitForTimeout(8000); await shot('after-book-tap') }
// 끝까지 넘긴다: 시범 건너뛰기 → 다음 장면 → (질문이면 보기 하나) → 다음 활동 · 완료 화면까지.
for (let i = 0; i < 60; i++) {
  if (/complete/.test(page.url())) break
  const bs = await buttons(page)
  const next = ["Skip Pip's demo", '다음 장면', '다음 활동', '책 다 읽었어요', '오늘 코스 마치기'].find(x => bs.includes(x))
  if (next) { await page.locator(`[aria-label="${next}"]:visible, button:visible:text-is("${next}")`).first().click({ force: true }).catch(() => {}); await page.waitForTimeout(3500); continue }
  const ans = page.locator('.kids-choices:visible .kids-answer:enabled, .pc-choices:visible button:enabled')
  if (await ans.count()) { await ans.first().click({ force: true }).catch(() => {}); await page.waitForTimeout(3500); continue }
  await shot(`no-next-${i}`); break
}
await page.waitForTimeout(5000)
await shot('end')
fs.writeFileSync(`${OUT}log.json`, JSON.stringify(log, null, 1))
await browser.close()
