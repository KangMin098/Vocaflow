// output/claude-team/dashboard-manage-read-failure/pc/run.mjs
// T-0396 격리 PC 검사 — 실제 ManageSection 을 1280 · 1440 에 마운트(앱 Tailwind 설정 + 디자인 토큰). router.refresh 대역.
// node output/claude-team/dashboard-manage-read-failure/pc/run.mjs → measurements.json · pc-*.png
// 「격리 컴포넌트 검사」다. 실제 인증 · DB · 서버 렌더 /dashboard E2E 가 아니다.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../../..')
const web = path.join(root, 'apps/web')
const require = createRequire(path.join(web, 'package.json'))
const { chromium } = require('@playwright/test')
const esbuild = require(require.resolve('esbuild', { paths: [web, path.resolve(web, '../../node_modules/.pnpm/node_modules')] }))
const out = path.join(here, 'build')
fs.mkdirSync(out, { recursive: true })
const file = path.join(out, 'harness.js')
await esbuild.build({
  entryPoints: [path.join(here, 'harness.tsx')],
  bundle: true,
  outfile: file,
  format: 'esm',
  jsx: 'automatic',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.css': 'empty' },
  plugins: [
    {
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'stub' }))
        b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'nav', namespace: 'stub' }))
        b.onLoad({ filter: /^link$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function L({href,children,prefetch,...p}){return createElement("a",{href,...p},children)}', loader: 'js', resolveDir: web }))
        b.onLoad({ filter: /^nav$/, namespace: 'stub' }, () => ({ contents: 'export function useRouter(){return {refresh(){window.__REFRESH__++}}}', loader: 'js' }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const r = await b.resolve('./' + a.path.slice(2), { resolveDir: path.join(web, 'src'), kind: a.kind })
          return { path: r.path, errors: r.errors }
        })
      },
    },
  ],
})
const js = fs.readFileSync(file, 'utf8')
const twIn = path.join(out, 'tw.in.css')
const twOut = path.join(out, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = path.join(web, 'src/components/dashboard').split(path.sep).join('/') + '/*.tsx'
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style></head><body><div id="root"></div><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const results = []
const shots = []
const ck = (width, name, pass, detail) => results.push({ width, name, pass: Boolean(pass), detail })
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  const errors = []
  const net = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (!r.url().startsWith('http://harness.local/')) net.push(r.url())
  })
  await p.route('http://harness.local/**', (r) => r.fulfill({ contentType: 'text/html', body: html }))
  const open = async (state) => {
    await p.goto(`http://harness.local/?state=${state}`)
    await p.waitForSelector('section[aria-label="학습 관리"]')
  }
  const shot = async (n) => {
    const f = path.join(here, `pc-${width}-${n}.png`)
    await p.screenshot({ path: f, fullPage: true })
    shots.push(f)
  }
  const text = () => p.locator('#root').innerText()
  const refreshes = () => p.evaluate(() => window.__REFRESH__)
  try {
    await open('ok')
    ck(width, '모두 성공: 실패 문구 · 다시 불러오기 없음, V5 표시', (await p.locator('[data-read-failed]').count()) === 0 && (await p.getByTestId('manage-read-retry').count()) === 0 && /V5/.test(await text()))
    await shot('1-ok')
    await open('empty')
    const te = await text()
    ck(width, '진짜 빈 상태: 기존 「수준 측정」 강조 · 「계획 세우기」 · 빈 리포트 문구 유지', /수준 측정/.test(te) && /계획 세우기/.test(te) && /학습이 쌓이면/.test(te) && (await p.locator('[data-alert="true"]').count()) === 1)
    await shot('2-true-empty')
    for (const st of ['level', 'all']) {
      await open(st)
      const t = await text()
      const n = st === 'all' ? 3 : 1
      ck(width, `${st}: 실패 카드 ${n}개 role=alert · 「없음」 문구 · 미진단 강조 없음`, (await p.locator('[data-read-failed][role="alert"]').count()) === n && !/5분이면/.test(t) && !/수준 측정/.test(t) && (await p.locator('[data-alert="true"]').count()) === 0 && (st !== 'all' || (!/계획 세우기/.test(t) && !/학습이 쌓이면/.test(t))), t.slice(0, 300))
      ck(width, `${st}: 다시 불러오기 단추 1개`, (await p.getByTestId('manage-read-retry').count()) === 1)
      await p.locator('body').click({ position: { x: 2, y: 2 } })
      let f = null
      for (let i = 0; i < 20; i++) {
        await p.keyboard.press('Tab')
        f = await p.evaluate(() => {
          const el = document.activeElement
          const cs = getComputedStyle(el)
          return { testid: el.getAttribute('data-testid'), fv: el.matches(':focus-visible'), shadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth}` }
        })
        if (f.testid === 'manage-read-retry') break
      }
      ck(width, `${st}: Tab 으로 다시 불러오기 도달 · 보이는 초점`, f?.testid === 'manage-read-retry' && f.fv && (f.shadow !== 'none' || !f.outline.startsWith('none')), f)
      const box = await p.getByTestId('manage-read-retry').boundingBox()
      const links = await p.locator('#root a').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
      ck(width, `${st}: 단추 · 카드 링크 44px 이상`, box.height >= 44 && links.every((h) => h >= 44), { button: box.height, links })
      await shot(st === 'all' ? '3-all-failed-retry-focus' : '4-level-failed-retry-focus')
      await p.keyboard.press('Enter')
      await p.keyboard.press('Enter')
      await p.keyboard.press(' ')
      await p.waitForTimeout(400)
      const r1 = await refreshes()
      ck(width, `${st}: 키보드 입력으로만 refresh (1 이상, 입력 수 3 이하)`, r1 >= 1 && r1 <= 3, r1)
      await p.waitForTimeout(1500)
      ck(width, `${st}: 그 뒤 자동 재시도 없음`, (await refreshes()) === r1)
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      ck(width, `${st}: 가로 넘침 없음`, over <= 0, over)
    }
    ck(width, '외부 요청 없음', net.length === 0, net)
  } catch (e) {
    ck(width, '검사 실행', false, String(e?.stack ?? e).slice(0, 600))
  }
  ck(width, '페이지 오류 없음', errors.length === 0, errors.slice(0, 5))
  await p.close()
}
await browser.close()
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const failed = results.filter((r) => !r.pass)
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim()
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'apps/web/src/components/dashboard', 'apps/web/src/lib/learner/manage-overview.ts'], { cwd: root }).toString().trim()
fs.writeFileSync(
  path.join(here, 'measurements.json'),
  JSON.stringify({ observed_at: new Date().toISOString(), head, ui_sources_dirty: Boolean(dirty), ui_sources_dirty_paths: dirty ? dirty.split('\n') : [], scope: 'isolated component harness with app tailwind config + design tokens; router.refresh doubled; NOT real Auth/DB/server-rendered /dashboard', total: results.length, failed: failed.length, results, screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })) }, null, 2),
)
console.log(`${results.length - failed.length}/${results.length} pass`)
for (const r of failed) console.log('FAIL', r.width, r.name, JSON.stringify(r.detail))
process.exit(failed.length ? 1 : 0)
