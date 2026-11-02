// output/claude-team/hub-kpi-activity-read/pc/run.mjs
// T-0409 격리 PC 검사 — 실제 ProductFrame KPI 를 1280 · 1440 에 마운트(앱 Tailwind 설정 + 디자인 토큰 + 앱 전역 CSS).
// node output/claude-team/hub-kpi-activity-read/pc/run.mjs → measurements.json · pc-*.png
// 「격리 컴포넌트 검사」다. 실제 인증 · DB · 서버 렌더 /hub E2E 가 아니다.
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
  loader: { '.css': 'empty', '.png': 'empty', '.webp': 'empty', '.jpg': 'empty' },
  plugins: [
    {
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'stub' }))
        b.onResolve({ filter: /^next\/image$/ }, () => ({ path: 'image', namespace: 'stub' }))
        b.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'stub' }))
        b.onLoad({ filter: /^server-only$/, namespace: 'stub' }, () => ({ contents: '', loader: 'js' }))
        b.onResolve({ filter: /^@\/lib\/analytics\/client$/ }, () => ({ path: 'analytics', namespace: 'stub' }))
        b.onLoad({ filter: /^link$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function L({href,children,prefetch,...p}){return createElement("a",{href,...p},children)}', loader: 'js', resolveDir: web }))
        b.onLoad({ filter: /^image$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function I({src,alt,priority,fill,sizes,...p}){return createElement("img",{src:typeof src==="string"?src:"",alt,...p})}', loader: 'js', resolveDir: web }))
        b.onLoad({ filter: /^analytics$/, namespace: 'stub' }, () => ({ contents: 'export const track=()=>{}', loader: 'js' }))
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
const content = [path.join(web, 'src/components/hub') + '/**/*.tsx', path.join(web, 'src/components/ui') + '/*.tsx'].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${tokens}</style><style>${fs.readFileSync(twOut, 'utf8')}</style></head><body><div id="root"></div><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const results = []
const shots = []
const ck = (width, name, pass, detail) => results.push({ width, name, pass: Boolean(pass), detail })
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 900 } })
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
  const kpi = async (state) => {
    await p.goto(`http://harness.local/?state=${state}`)
    await p.waitForSelector('[data-hub-kpi]')
    return p.evaluate(() => {
      const box = document.querySelector('[data-hub-kpi]')
      const items = [...box.querySelectorAll('dl > div')].map((d) => ({ label: d.querySelector('dt').textContent, value: d.querySelector('dd').textContent.trim(), w: d.getBoundingClientRect().width, h: d.getBoundingClientRect().height, over: d.scrollWidth - d.clientWidth }))
      const r = box.getBoundingClientRect()
      return { items, height: r.height, width: r.width, docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    })
  }
  try {
    const ok = await kpi('ok')
    ck(width, '성공 9일: 연속 학습 「9일」', ok.items.find((i) => i.label === '연속 학습')?.value === '9일', ok.items)
    await p.screenshot({ path: path.join(here, `pc-${width}-1-ok.png`), fullPage: true })
    shots.push(path.join(here, `pc-${width}-1-ok.png`))
    const empty = await kpi('empty')
    ck(width, '정말 기록 없음: 기존 「0일」 유지', empty.items.find((i) => i.label === '연속 학습')?.value === '0일')
    const bad = await kpi('unavailable')
    const v = bad.items.find((i) => i.label === '연속 학습')?.value
    ck(width, '활동 읽기 실패: 「확인 못 함」 · 「0일」 없음', v === '확인 못 함' && !/0일/.test(bad.items.map((i) => i.value).join(' ')), bad.items)
    ck(width, '실패여도 KPI 라벨 · 개수 · 다른 값 동일', JSON.stringify(bad.items.map((i) => [i.label, i.label === '연속 학습' ? '' : i.value])) === JSON.stringify(ok.items.map((i) => [i.label, i.label === '연속 학습' ? '' : i.value])), { ok: ok.items, bad: bad.items })
    ck(width, 'KPI 칸 넘침 없음 · 문서 가로 넘침 없음', bad.items.every((i) => i.over <= 0) && bad.docOver <= 0 && ok.docOver <= 0, { bad: bad.items.map((i) => i.over), doc: bad.docOver })
    ck(width, 'KPI 블록 높이 변화 ≤ 1줄(레이아웃 유지)', Math.abs(bad.height - ok.height) <= 30, { ok: ok.height, bad: bad.height })
    await p.screenshot({ path: path.join(here, `pc-${width}-2-unavailable.png`), fullPage: true })
    shots.push(path.join(here, `pc-${width}-2-unavailable.png`))
    // 키보드: KPI 는 정적 텍스트(새 조작 요소 없음) — 액자 안 링크의 Tab 순서가 그대로인지만 본다
    const tabOrder = async () => {
      await p.locator('body').click({ position: { x: 2, y: 2 } })
      const seq = []
      for (let i = 0; i < 12; i++) {
        await p.keyboard.press('Tab')
        seq.push(await p.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.tagName))
      }
      return seq
    }
    const seqBad = await tabOrder()
    await kpi('ok')
    const seqOk = await tabOrder()
    ck(width, '키보드 Tab 순서 동일(실패 표시가 조작 요소를 더하거나 빼지 않음)', JSON.stringify(seqBad) === JSON.stringify(seqOk), { seqOk, seqBad })
    ck(width, '외부 요청 없음', net.filter((u) => !u.startsWith('data:')).length === 0, net.slice(0, 5))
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
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'apps/web/src/components/hub', 'apps/web/src/lib/learner/growth-stats.ts', 'apps/web/src/lib/learner/wayfinder.ts', 'apps/web/src/lib/learner/wayfinder-query.ts'], { cwd: root }).toString().trim()
fs.writeFileSync(
  path.join(here, 'measurements.json'),
  JSON.stringify({ observed_at: new Date().toISOString(), head, ui_sources_dirty: Boolean(dirty), ui_sources_dirty_paths: dirty ? dirty.split('\n') : [], scope: 'isolated ProductFrame KPI with app tailwind config + design tokens; NOT real Auth/DB/server-rendered /hub', total: results.length, failed: failed.length, results, screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })) }, null, 2),
)
console.log(`${results.length - failed.length}/${results.length} pass`)
for (const r of failed) console.log('FAIL', r.width, r.name, JSON.stringify(r.detail).slice(0, 400))
process.exit(failed.length ? 1 : 0)
