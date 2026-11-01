// output/claude-team/r0-owned-mc-resume-shell/capture.mjs
// T-0376 — 실제 R0SingleMcShell(+ 실제 R0SingleMcTask · createR0McAdapter · useStoryAuthGuard)를 실제 Tailwind 설정 · 디자인 토큰으로
// 격리 렌더해 PC 1280/1440 의 HOLD · 읽기 실패(다시 읽기) · 준비(시작) · ready(합성) · 대기 · 미확정 · 읽기 전용 stored 를 잰다.
// 선언한 대역: 서버 action(지연 Promise) · 라우터(기록) · 인증 원천(동기 신원 주입) · 새 시도 ID · next/link · supabase client(던짐).
// 합성 서술(SYNTHETIC) — 실제 자료 · 자격 아님. 실제 Auth · 서버 · DB 0, 외부 요청 0.
// 실행: 저장소 루트에서 node output/claude-team/r0-owned-mc-resume-shell/capture.mjs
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
const SHELL = path.join(web, 'src/components/practice/r0-single-mc-shell/R0SingleMcShell.tsx')
const TASK = path.join(web, 'src/components/practice/R0SingleMcTask.tsx')
const SHARED = path.join(web, 'src/components/practice/DcpItems.tsx')
const tmp = path.join(out, '.tmp')
fs.mkdirSync(tmp, { recursive: true })

const OWNER = 'aaaaaaaa-0000-4000-8000-00000000000a'
const DOUBLES = {
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('no supabase in harness') }`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { R0SingleMcShell } from '__src__'
window.__calls = []; window.__nav = []
const call = (kind) => (owner, req) => new Promise((resolve, reject) => { window.__calls.push({ kind, owner, req, resolve, reject }) })
const authSource = { subscribe() { return () => {} }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => '${OWNER}' }
let root = null
window.__mount = (props) => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(R0SingleMcShell, { actions: { submit: call('submit'), readStatus: call('read') }, navigate: { replace: (h) => window.__nav.push(h), refresh: () => window.__nav.push('refresh') }, newAttemptId: () => '0f0e0d0c-0b0a-4908-8706-050403020100', authSource, ...props })))
}
window.__ready = true`

const built = await esbuild.build({
  stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
  bundle: true, write: false, format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  plugins: [{
    name: 'doubles',
    setup(b) {
      b.onResolve({ filter: /^__src__$/ }, () => ({ path: SHELL }))
      b.onResolve({ filter: /^(next\/link|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
      b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
    },
  }],
})
const twIn = path.join(tmp, 'tw.in.css')
const twOut = path.join(tmp, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = [SHELL, TASK, SHARED, path.join(web, 'src/components/practice/PreEvidence.tsx'), path.join(web, 'src/components/practice/MeaningEvidence.tsx')].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style><style>body{margin:0;background:var(--bg)}</style></head><body><div id="top" tabindex="-1"></div><div id="root"></div><script>${built.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

const MAT = 'synthetic-mat-a'
const ATT = '11111111-2222-4333-8444-555555555555'
const DESC = {
  schema: 'r0.single-mc.public/1', materialId: MAT, draftId: 'draft-a', sourceId: 'source-a', excerptId: 'excerpt-a', promptVersion: 'prompt-a', rubricRevision: 'rubric-a',
  qualificationRevision: 'qual-a', contentHash: 'hash-a', qualificationStatus: 'HOLD', installation: 'NOT_INSTALLED', personExposure: 'UNKNOWN', materialStatus: 'CANDIDATE_MATERIAL_ONLY',
  passage: 'SYNTHETIC — Early harbours rarely appeared by accident. Communities settled where tides were gentle, where the shore dropped quickly into deep water, and where a headland broke the force of winter storms.',
  stemKo: 'What is the main idea of the passage?',
  choices: ['Natural conditions of the coast decided where harbour towns grew.', 'Winter storms destroyed most early harbours.', 'Traders preferred shallow shores to deep water.', 'Shipbuilding began long before harbours existed.', 'Fishermen moved inland when tides became strong.'],
  attribution: { credit: 'Synthetic fixture', publisher: 'Fixture Press', publisherHome: 'https://example.invalid/', media: 'excluded' },
}
const STORED = { state: 'stored', ownerId: OWNER, attemptId: ATT, materialId: MAT, binding: { materialId: MAT, draftId: 'draft-a', sourceId: 'source-a', excerptId: 'excerpt-a', promptVersion: 'prompt-a', rubricRevision: 'rubric-a', qualificationRevision: 'qual-a', contentHash: 'hash-a' }, envelope: { status: 'stored', contentHash: 'hash-a', receipt: { attemptSessionId: ATT, materialId: MAT, revisions: { draft: 'draft-a', source: 'source-a', excerpt: 'excerpt-a', prompt: 'prompt-a', rubric: 'rubric-a' }, qualificationRevision: 'qual-a', choice: 1, correct: true, answeredAt: '2026-11-01T00:00:00.000Z', phase: 'practice', help: 'independent', stored: true } } }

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
  // 다시 마운트해도 남는 요소(목록 링크)의 초점 · 탐색 시작점을 맨 위로 옮겨 Tab 순서를 처음부터 잰다
  const mount = (p) => page.evaluate((x) => { window.__mount(x); document.getElementById('top').focus() }, p)
  const tick = () => page.waitForTimeout(60)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const minTarget = () => page.evaluate(() => Math.min(...[...document.querySelectorAll('#root button, #root a')].map((e) => e.getBoundingClientRect().height)))
  const focusVisible = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, text: e.textContent.trim().slice(0, 20), visible: s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) } })
  const common = async (label) => {
    ck(width, `${label}: 가로 넘침 0`, (await overflow()) <= 0, `overflow=${await overflow()}`)
    const mt = await minTarget()
    ck(width, `${label}: 버튼 · 링크 ≥44px`, mt >= 44, `min=${mt}`)
  }

  // HOLD — 지문 · 선택지 없음, 목록으로 탈출
  await mount({ load: { state: 'hold', ownerId: OWNER, attemptId: ATT, materialId: MAT }, material: MAT, attempt: ATT })
  ck(width, 'HOLD: 지문 · 선택지 0', !(await page.locator('#root').innerText()).includes('SYNTHETIC') && (await page.getByRole('radio').count()) === 0)
  await page.keyboard.press('Tab')
  const fh = await focusVisible()
  ck(width, 'HOLD: Tab = 목록 링크 · 보이는 초점', fh.tag === 'A' && fh.visible, JSON.stringify(fh))
  await common('HOLD')
  await shot('1-hold')

  // 읽기 실패 → 같은 시도 다시 읽기(키보드)
  await mount({ load: { state: 'unavailable', ownerId: OWNER, attemptId: ATT, materialId: MAT }, material: MAT, attempt: ATT })
  await page.keyboard.press('Tab')
  const fu = await focusVisible()
  ck(width, '읽기 실패: Tab = 다시 읽기 · 보이는 초점', fu.tag === 'BUTTON' && fu.visible, JSON.stringify(fu))
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  ck(width, '읽기 실패: Enter 2회 → refresh 1 · 제출 0', JSON.stringify(await page.evaluate(() => window.__nav)) === '["refresh"]' && (await page.evaluate(() => window.__calls.length)) === 0)
  await common('읽기 실패')
  await shot('2-read-failure')

  // 준비(시도 없음) — 시작
  await mount({ load: { state: 'ready', ownerId: OWNER, attemptId: null, materialId: MAT, descriptor: DESC }, material: MAT, attempt: null })
  ck(width, '준비: 지문 미표시', !(await page.locator('#root').innerText()).includes('SYNTHETIC'))
  await common('준비')
  await shot('3-prepare')

  // ready(합성) — 키보드로 선택 · 제출 → 대기
  await mount({ load: { state: 'ready', ownerId: OWNER, attemptId: ATT, materialId: MAT, descriptor: DESC }, material: MAT, attempt: ATT })
  await page.keyboard.press('Tab')
  const fr = await focusVisible()
  ck(width, 'ready: Tab 첫 초점 = 선택지 · 보이는 초점', fr.visible, JSON.stringify(fr))
  await page.keyboard.press('Space')
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab')
  const fs2 = await focusVisible()
  ck(width, 'ready: 제출 버튼 초점', fs2.tag === 'BUTTON' && fs2.text === '제출' && fs2.visible, JSON.stringify(fs2))
  await common('ready')
  await shot('4-ready-fixture')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await tick()
  ck(width, '대기: Enter 2회 → submit 1', (await page.evaluate(() => window.__calls.filter((c) => c.kind === 'submit').length)) === 1)
  ck(width, '대기: 진행 문구', (await page.locator('#root').innerText()).includes('보내는 중'))
  await shot('5-pending')
  await page.evaluate(() => window.__calls[window.__calls.length - 1].reject(new Error('x')))
  await tick()
  ck(width, '미확정: 상태 확인만', (await page.getByRole('button', { name: '이 응답의 상태 확인' }).count()) === 1)
  await common('미확정')
  await shot('6-unknown')

  // 읽기 전용 stored
  await mount({ load: STORED, material: MAT, attempt: ATT })
  const st = await page.locator('#root').innerText()
  ck(width, 'stored: 최소 결과 · 문항 · 제출 0', st.includes('이미 응답했어요') && !st.includes('SYNTHETIC') && (await page.getByRole('button', { name: '제출' }).count()) === 0)
  await common('stored')
  await shot('7-stored-readonly')
  ck(width, '페이지 오류 0', errors.length === 0, errors.join(' | '))
  await page.close()
}
await browser.close()
server.close()
ck('all', '외부 요청 0', external === 0, `external=${external}`)
fs.rmSync(tmp, { recursive: true, force: true })

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const report = {
  task: 'T-0376',
  sources: [SHELL, TASK, SHARED].map((f) => ({ path: path.relative(root, f).split(path.sep).join('/'), sha256: sha(f) })),
  doubles: ['server actions (deferred)', 'router replace/refresh (recorded)', 'auth source (sync known uid)', 'newAttemptId', 'next/link', '@/lib/supabase/client (throws)'],
  fixture: 'SYNTHETIC descriptor — not real material, not qualification', live_auth: false, db: 0, network_external: external,
  results, pass: results.every((r) => r.pass),
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}
fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ pass: report.pass, failed: results.filter((r) => !r.pass) }, null, 2))
process.exit(report.pass ? 0 : 1)
