// output/claude-team/r0-source-bound-single-mc/capture.mjs
// R0 출처 결속 단일 5지선다 — 실제 R0SingleMcTask + DcpChoiceItem 을 실제 Tailwind 설정 · 디자인 토큰으로 격리 렌더해
// PC 1280/1440 의 보통 · 보류 · 대기 · 미확정 · 결과 화면과 키보드 · 초점 · 44px · 가로 넘침을 잰다.
// 어댑터는 이중(지연 Promise) · 합성 문항 · 불투명 루브릭 표지 — 실제 루브릭 · 서버 · Auth · DB 0, 외부 요청 0.
// 실행: 저장소 루트에서 node output/claude-team/r0-source-bound-single-mc/capture.mjs
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const out = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(out, '../../..')
const web = path.join(root, 'apps/web')
const webRequire = createRequire(path.join(web, 'package.json'))
const { chromium } = webRequire('@playwright/test')
const esbuild = createRequire(createRequire(webRequire.resolve('vitest/package.json')).resolve('vite'))('esbuild')
const SRC = path.join(web, 'src/components/practice/R0SingleMcTask.tsx')
const SHARED = path.join(web, 'src/components/practice/DcpItems.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcTask } from '__src__'
window.__calls = []
const call = (kind) => (req) => new Promise((resolve, reject) => { window.__calls.push({ kind, req, resolve, reject }) })
let root = null
window.__mount = (props) => {
  if (!root) root = createRoot(document.getElementById('root'))
  const adapter = { routed: true, submit: call('submit'), readStatus: call('read') }
  flushSync(() => root.render(createElement('main', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 24px' } }, createElement(R0SingleMcTask, { ...props, adapter }))))
}
window.__ready = true`

const built = await esbuild.build({
  stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
  bundle: true, write: false, format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  plugins: [{
    name: 'alias',
    setup(b) {
      b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = [SRC, SHARED, path.join(web, 'src/components/practice/PreEvidence.tsx'), path.join(web, 'src/components/practice/MeaningEvidence.tsx')].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg)}</style></head><body><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

// 합성 문항 — 실제 T0361 자료 · 승인 루브릭 아님
const ITEM = {
  draftId: 'synthetic-draft-1', sourceId: 'synthetic-src-1', excerptId: 'synthetic-ex-1', promptVersion: 'pv-synthetic', rubricRevision: 'rubric-opaque-fixture',
  passage: 'Early harbours rarely appeared by accident. Communities settled where tides were gentle, where the shore dropped quickly into deep water, and where a headland broke the force of winter storms. Over generations, these natural advantages drew traders, shipbuilders and fishermen, and the harbour became the reason the town existed at all.',
  stemKo: '글의 요지로 가장 적절한 것은?',
  choices: [
    'Natural conditions of the coast decided where harbour towns grew.',
    'Winter storms destroyed most early harbours.',
    'Traders preferred shallow shores to deep water.',
    'Shipbuilding began long before harbours existed.',
    'Fishermen moved inland when tides became strong.',
  ],
}
const BASE = { item: ITEM, viewerContext: 'ctx-fixture', attemptId: 'attempt-fixture-1', eligibility: 'eligible' }
const receipt = (chosen, result) => ({ status: 'settled', draftId: ITEM.draftId, sourceId: ITEM.sourceId, excerptId: ITEM.excerptId, promptVersion: ITEM.promptVersion, rubricRevision: ITEM.rubricRevision, viewerContext: BASE.viewerContext, attemptId: BASE.attemptId, chosen, result })

const results = []
const ck = (width, name, pass, detail = '') => results.push({ width, name, pass: Boolean(pass), detail })
const shots = []
let external = 0
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => window.__ready)
  await page.evaluate(() => document.fonts.ready)
  const shot = async (name) => { const f = path.join(out, `pc${width}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); shots.push(f) }
  const mount = (p) => page.evaluate((x) => window.__mount(x), p)
  const tick = () => page.waitForTimeout(60)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const minTarget = () => page.evaluate(() => Math.min(...[...document.querySelectorAll('#root button')].map((e) => e.getBoundingClientRect().height)))
  const focusVisible = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, role: e.getAttribute('role'), visible: s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) } })

  // 보류
  await mount({ ...BASE, eligibility: 'hold' })
  ck(width, '보류: 문항 · 버튼 0', (await page.locator('#root button').count()) === 0)
  ck(width, '보류: 가로 넘침 0', (await overflow()) <= 0, `overflow=${await overflow()}`)
  await shot('1-hold')

  // 보통 — 키보드만
  await mount(BASE)
  await page.keyboard.press('Tab')
  const f1 = await focusVisible()
  ck(width, 'Tab 첫 초점 = 선택지 1 · 보이는 초점', f1.role === 'radio' && f1.visible, JSON.stringify(f1))
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const f2 = await focusVisible()
  ck(width, '선택지 5개 뒤 Tab = 제출 · 보이는 초점', f2.tag === 'BUTTON' && f2.role === null && f2.visible, JSON.stringify(f2))
  const mt = await minTarget()
  ck(width, '모든 버튼 ≥44px', mt >= 44, `min=${mt}`)
  ck(width, '보통: 가로 넘침 0', (await overflow()) <= 0)
  await shot('2-normal-focus')

  // 대기
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, '대기 중 Enter 2회 → submit 1', (await page.evaluate(() => window.__calls.length)) === 1)
  await shot('3-pending')

  // 미확정 → 상태 확인 → 결과
  await page.evaluate(() => window.__calls[0].reject(new Error('x')))
  await tick()
  const readBtn = page.getByRole('button', { name: '이 응답의 상태 확인' })
  ck(width, '미확정: 상태 확인 버튼 ≥44px', (await readBtn.boundingBox()).height >= 44)
  await readBtn.focus()
  const f3 = await focusVisible()
  ck(width, '상태 확인 버튼 보이는 초점', f3.visible, JSON.stringify(f3))
  await shot('4-unknown')
  await page.keyboard.press('Enter')
  await tick()
  await page.evaluate((r) => window.__calls[1].resolve(r), receipt(1, 'unmet'))
  await tick()
  const t = await page.locator('#root').innerText()
  ck(width, '결과(unmet): 과제 하나 · 영어 실력 전체 아님 문구', t.includes('닿지 않았어요') && t.includes('영어 실력 전체에 대한 판정이 아니에요'))
  ck(width, '결과: 가로 넘침 0', (await overflow()) <= 0)
  await shot('5-result-unmet')

  // 맞지 않는 영수증
  await mount({ ...BASE, attemptId: 'attempt-fixture-2' })
  await page.getByRole('radio').nth(0).click()
  await page.getByRole('button', { name: '제출' }).click()
  await page.evaluate((r) => window.__calls[2].resolve(r), receipt(1, 'met'))
  await tick()
  ck(width, '다른 시도 영수증 → 보류 안내', (await page.locator('#root').innerText()).includes('결과를 이 과제에 맞춰 확인할 수 없어요'))
  await shot('6-mismatch-hold')
  ck(width, '페이지 오류 0', errors.length === 0, errors.join(' | '))
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  request: 'R0-SOURCE-BOUND-SINGLE-MC-20261101',
  sources: [SRC, SHARED, path.join(web, 'src/lib/learner/r0-single-mc-contract.ts')].map((f) => ({ path: path.relative(root, f).split(path.sep).join('/'), sha256: sha(f) })),
  fixture: 'synthetic item · opaque rubric marker (real rubric NOT approved here)',
  adapter: 'in-page deferred double', live_auth: false, db_writes: 0, network_external: external,
  results,
  pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)
