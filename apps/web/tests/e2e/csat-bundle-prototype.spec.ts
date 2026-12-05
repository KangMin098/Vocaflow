// apps/web/tests/e2e/csat-bundle-prototype.spec.ts
//
// 시각 시안(docs/csat-learner/samples/bundle-scene-prototype.html)의 네 장면을 움직임 중간 · 끝 두 장씩 찍는다 —
// 실서버 구현 캡처(csat-bundle-real.spec.ts 의 SHOT_DIR 모드)와 나란히 비교하려는 것(지시문 6 §2). 서버 불필요(file://).
//   WIDTH=375 로 좁은 폭. 결과: docs/csat-learner/samples/purpose/v6-proto[-375]/
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from '@playwright/test'

const SAMPLES = path.resolve(__dirname, '../../../../docs/csat-learner/samples')
const PROTO = pathToFileURL(path.join(SAMPLES, 'bundle-scene-prototype.html')).href
const WIDTH = Number(process.env.WIDTH ?? 1440)
const OUT = path.join(SAMPLES, 'purpose', WIDTH < 600 ? 'v6-proto-375' : 'v6-proto')

// 장면 이름 · 탭 · 중간 시점 · 끝 시점(ms) — 시안 스크립트의 at() 박자에서
const SCENES = [
  { name: '02-judge', tab: 'judge', mid: 600, end: 1_200 },
  { name: '03a-answer-scene', tab: 'answer', mid: 8_300, end: 14_200 },
  { name: '03-contrast-reveal', tab: 'lure', mid: 4_200, end: 12_800 },
  { name: '05-contrast-overlay', tab: 'overlap', mid: 7_800, end: 19_400 },
]

test('시각 시안 — 네 장면 중간 · 끝', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
  await page.goto(PROTO)
  for (const s of SCENES) {
    await page.locator(`.tabs button[data-s="${s.tab}"]`).click()
    await page.waitForTimeout(s.mid)
    await page.locator('main.wrap').screenshot({ path: path.join(OUT, `${s.name}-mid.png`) })
    await page.waitForTimeout(s.end - s.mid)
    await page.locator('main.wrap').screenshot({ path: path.join(OUT, `${s.name}-end.png`) })
  }
})
