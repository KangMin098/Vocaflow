// scripts/textbook/cover-samples.mjs
//
// **학교급 브랜드 표지 견본 — 파일만 낸다(DB · 조판 기록 · 발행 없음).**
//
// 15 브랜드 한 권씩(2026-12-05 REVIEW-3 3)의 표지 · 판권면을 `renderVolumeDocument` 로 찍어 HTML 로 내고, 가능하면 PNG 도 낸다.
// 문항은 싣지 않는다(빈 단원) — 보려는 것은 브랜드 → 시리즈 → 권 · 대상 · 기본/선행 표기다.
// 학습자 화면으로 가는 경로(`textbook_volume_renders`)를 타지 않는다.
//
//   pnpm dlx tsx scripts/textbook/cover-samples.mjs [--out docs/proposals/brand-portfolio-20261205/shots/covers] [--no-png]

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

import { BRAND_CATALOG, SCHOOL_LEVEL_ORDER } from '../../packages/library-pipeline/src/textbook/brand-catalog.ts'
import { buildColophon } from '../../packages/library-pipeline/src/textbook/brand.ts'
import { coverSvg } from '../../packages/library-pipeline/src/textbook/cover.ts'
import { SERIES_CATALOG } from '../../packages/library-pipeline/src/textbook/series-catalog.ts'
import { renderVolumeDocument } from '../../packages/library-pipeline/src/textbook/volume-document.ts'
import { volumeIdentityOf } from '../../packages/library-pipeline/src/textbook/volume-identity.ts'

const args = process.argv.slice(2)
const outIdx = args.indexOf('--out')
const OUT = path.resolve(outIdx >= 0 ? args[outIdx + 1] : 'docs/proposals/brand-portfolio-20261205/shots/covers')
const PNG = !args.includes('--no-png')

// 견본 권 — **각 브랜드 첫 시리즈(카탈로그 순)의 가운데 권**(ceil(권 수 / 2)).
// 재고 두께는 DB 를 읽어야 해서 파일만 내는 견본에서 쓰지 않는다. 가운데 권은 그 시리즈의 대표
// 깊이이고, 첫 권/끝 권처럼 깊이 램프의 끝값에 붙지 않아 표지 색이 브랜드를 대표한다.
const BRANDS = BRAND_CATALOG.filter((b) => b.id !== 'vocaflow')
const SAMPLES = BRANDS.map((b) => {
  const s = SERIES_CATALOG.find((x) => x.brandId === b.id)
  if (!s) throw new Error(`시리즈 없는 브랜드: ${b.id}`)
  return [s.brand, Math.ceil(s.rungs.length / 2)]
})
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
    totalSteps: identity.total, schoolBand: identity.audiencePrimary ?? identity.audienceLabel, role: identity.role, accent: s.accent, brandId: s.brandId, vLevel,
  }, 240), brandId: s.brandId, level: BRANDS.find((b) => b.id === s.brandId).schoolLevel })
}

// 매대 — 구간 순서 5행(행마다 그 구간 브랜드 셋). 흑백본은 같은 판에 grayscale 필터만 씌운다.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const rows = SCHOOL_LEVEL_ORDER.map((lv) => [lv, cards.filter((c) => c.level === lv)]).filter(([, cs]) => cs.length)
const shelfHtml = (gray) => `<!doctype html><meta charset="utf-8"><title>표지 견본 15 브랜드${gray ? ' · 흑백' : ''}</title>
<style>:root{--bg:#FBFAF6;--bg2:#F4F0E9;--bd:#E0DBD0;--t2:#4A443E;--t3:#8A8278}
body{margin:0;padding:24px;background:#FBFAF6;font-family:'DM Sans',system-ui,sans-serif;color:#1A1714${gray ? ';filter:grayscale(1)' : ''}}
h2{font-size:14px;margin:18px 0 8px}.row{display:flex;gap:20px}.c{width:240px}.c p{margin:.4rem 0 0;font-size:12px;line-height:1.5;word-break:keep-all}</style>
${rows.map(([lv, cs]) => `<h2>${esc(lv)}</h2><div class="row">${cs.map((c) => `<div class="c">${c.svg}<p><b>${esc(c.title)}</b><br>${esc(c.identity.brandName)} ${esc(c.identity.brandNameKo)} · ${c.identity.n}/${c.identity.total}권<br>${esc(c.identity.audienceLabel)} · ${esc(c.identity.role)}</p></div>`).join('')}</div>`).join('')}`
fs.writeFileSync(path.join(OUT, 'shelf.html'), shelfHtml(false), 'utf8')
fs.writeFileSync(path.join(OUT, 'shelf-gray.html'), shelfHtml(true), 'utf8')
written.push('shelf.html', 'shelf-gray.html')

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
