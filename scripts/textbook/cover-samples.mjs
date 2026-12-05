// scripts/textbook/cover-samples.mjs
//
// **학교급 브랜드 표지 견본 — 파일만 낸다(DB · 조판 기록 · 발행 없음).**
//
// 구간별 첫 권 5권의 표지 · 판권면을 `renderVolumeDocument` 로 찍어 HTML 로 내고, 가능하면 PNG 도 낸다.
// 문항은 싣지 않는다(빈 단원) — 보려는 것은 브랜드 → 시리즈 → 권 · 대상 · 기본/선행 표기다.
// 학습자 화면으로 가는 경로(`textbook_volume_renders`)를 타지 않는다.
//
//   pnpm dlx tsx scripts/textbook/cover-samples.mjs [--out docs/proposals/brand-portfolio-20261205/shots/covers] [--no-png]

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

import { buildColophon } from '../../packages/library-pipeline/src/textbook/brand.ts'
import { coverSvg } from '../../packages/library-pipeline/src/textbook/cover.ts'
import { SERIES_CATALOG } from '../../packages/library-pipeline/src/textbook/series-catalog.ts'
import { renderVolumeDocument } from '../../packages/library-pipeline/src/textbook/volume-document.ts'
import { volumeIdentityOf } from '../../packages/library-pipeline/src/textbook/volume-identity.ts'

const args = process.argv.slice(2)
const outIdx = args.indexOf('--out')
const OUT = path.resolve(outIdx >= 0 ? args[outIdx + 1] : 'docs/proposals/brand-portfolio-20261205/shots/covers')
const PNG = !args.includes('--no-png')

const SAMPLES = [
  ['Dot Spelling', 2],
  ['Kite Grammar', 4],
  ['Keystone Grammar', 2],
  ['Summit Logic', 1],
  ['Zenith Voca', 1],
]
// 견본 발행일 고정 — 같은 입력이면 같은 파일.
const ISSUED = new Date('2026-12-05T00:00:00Z')

fs.mkdirSync(OUT, { recursive: true })
const written = []
const cards = []
for (const [name, n] of SAMPLES) {
  const s = SERIES_CATALOG.find((x) => x.brand === name)
  const r = s?.rungs.find((x) => x.step === n)
  if (!s || !r) throw new Error(`없는 권: ${name} ${n}`)
  const identity = volumeIdentityOf(s, r)
  if (!identity) throw new Error(`${name} ${n} 에 audience 가 없다 — 학교급 브랜드 권이 아니다`)
  const vLevel = r.vLevels[0]
  const colophon = buildColophon({
    title: r.volumeTitle,
    step: r.step,
    schoolBand: r.schoolBand,
    vLevel,
    issued: ISSUED,
    autoPassed: 0,
    autoTotal: 0,
    identity,
  })
  const html = renderVolumeDocument({
    colophon,
    step: r.step,
    schoolBand: r.schoolBand,
    vLevel,
    totalSteps: s.rungs.length,
    accent: s.accent,
    identity,
    unitCount: 0,
    itemCount: 0,
    totalMinutes: 0,
    autoPassed: 0,
    autoTotal: 0,
    passageChip: '견본',
    answerBias: null,
    proof: { passages: 0, defective: 0 },
    unitsHtml: '<p style="color:var(--sub);font-size:var(--fs-small)">견본 — 표지·판권면만 찍었다. 문항 없음.</p>',
    answers: [],
  })
  const slug = `${s.id}-${n}`
  // 조판 문서는 머리 없이 시작한다(조판기가 감싼다) — 견본 파일은 문자 집합을 밝혀 둔다.
  fs.writeFileSync(path.join(OUT, `${slug}.html`), `<!doctype html><meta charset="utf-8">
${html}`, 'utf8')
  written.push(`${slug}.html`)
  cards.push({ slug, title: r.volumeTitle, identity, accent: s.accent, svg: coverSvg({
    brand: s.brand, line: `${identity.brandName} · ${identity.short}`, step: n, volume: String(n),
    totalSteps: identity.total, schoolBand: identity.audienceLabel, role: identity.role, accent: s.accent,
  }, 240) })
}

// 한 장에 다섯 표지 — 매대에 나란히 놓았을 때 서로 갈리는지 본다.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const shelf = `<!doctype html><meta charset="utf-8"><title>표지 견본 5권</title>
<style>:root{--bg:#FBFAF6;--bg2:#F4F0E9;--bd:#E0DBD0;--t2:#4A443E;--t3:#8A8278}
body{margin:0;padding:24px;background:#FBFAF6;font-family:'DM Sans',system-ui,sans-serif;color:#1A1714}
.row{display:flex;gap:20px;flex-wrap:wrap}.c{width:240px}.c p{margin:.4rem 0 0;font-size:12px;line-height:1.5;word-break:keep-all}</style>
<div class="row">${cards.map((c) => `<div class="c">${c.svg}<p><b>${esc(c.title)}</b><br>${esc(c.identity.brandName)} ${esc(c.identity.brandNameKo)} · ${c.identity.n}/${c.identity.total}권<br>${esc(c.identity.audienceLabel)} · ${esc(c.identity.role)}<br>accent ${esc(c.accent)}</p></div>`).join('')}</div>`
fs.writeFileSync(path.join(OUT, 'shelf.html'), shelf, 'utf8')
written.push('shelf.html')

if (PNG) {
  try {
    const req = createRequire(path.resolve('apps/web/package.json'))
    const { chromium } = req('playwright')
    const browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: 1000, height: 1200 }, deviceScaleFactor: 2 })
    for (const f of [...written]) {
      await page.goto('file:///' + path.join(OUT, f).replace(/\\/g, '/'))
      await page.waitForTimeout(400)
      const png = f.replace(/\.html$/, '.png')
      await page.screenshot({ path: path.join(OUT, png), fullPage: true })
      written.push(png)
    }
    await browser.close()
  } catch (e) {
    console.log(`PNG 생략 — ${e.message.split('\n')[0]}`)
  }
}
console.log(`견본 ${written.length}개 → ${OUT}`)
for (const f of written) console.log(`  ${f}`)
