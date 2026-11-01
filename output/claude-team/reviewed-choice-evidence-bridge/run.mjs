// output/claude-team/reviewed-choice-evidence-bridge/run.mjs
// T-0327 격리 PC 검사 — 실제 127.0.0.1 HTTP 서버에서 실제 DcpPlayer 를 1280·1440 으로 띄운다.
// 기준선(ce4be316 의 DcpPlayer · meaning-evidence) 과 최종을 같은 영수증으로 비교한다. 영수증 = T-0323 실제 helper(f0140600b 사본) × 공개 입력(05541f45).
// node output/claude-team/reviewed-choice-evidence-bridge/run.mjs  →  results.json · *.png
// 「격리 컴포넌트 검사」다. 채점 · 원인 기록은 대역 — 실제 로그인 · 채점 · DB · 사용성 검증이 아니다.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const web = path.join(root, 'apps/web')
const practice = path.join(web, 'src/components/practice')
const learner = path.join(web, 'src/lib/learner')
const require = createRequire(path.join(web, 'package.json'))
const { chromium } = require('@playwright/test')
const esbuild = require(require.resolve('esbuild', { paths: [web, path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules')] }))
const out = path.join(here, 'build')
fs.mkdirSync(out, { recursive: true })
const BASE = 'ce4be316eef21bb2e22b35b76c0326306c9e0c2e'
const sha = (b) => createHash('sha256').update(b).digest('hex')

// ── 영수증: 실제 helper 를 node 로 묶어(server-only 대역) 공개 입력에 돌린다 ──
const fix = path.join(here, 'fixture')
const inputs = {
  helper: sha(fs.readFileSync(path.join(fix, 'reviewed-article-evidence.f0140600b.ts'))),
  publicInput: sha(fs.readFileSync(path.join(fix, 'public-input.exact.json'))),
  frozenReceipts: sha(fs.readFileSync(path.join(fix, 'receipts.f0140600b.json'))),
}
const helperJs = path.join(out, 'helper.mjs')
await esbuild.build({
  entryPoints: [path.join(fix, 'reviewed-article-evidence.f0140600b.ts')], bundle: true, platform: 'node', format: 'esm', outfile: helperJs, logLevel: 'warning',
  plugins: [{ name: 'so', setup(b) { b.onResolve({ filter: /^server-only$/ }, () => ({ path: 'so', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: '', loader: 'js' })) } }],
})
const { reviewedArticleEvidence } = await import(pathToFileURL(helperJs).href)
const input = JSON.parse(fs.readFileSync(path.join(fix, 'public-input.exact.json'), 'utf8'))
const frozen = JSON.parse(fs.readFileSync(path.join(fix, 'receipts.f0140600b.json'), 'utf8'))
const fixture = {
  items: input.items.map((it) => ({
    item: { id: it.id, type: it.type, paragraphIdx: 0, payload: { passage: it.payload.passage, choices: it.payload.choices, stemKo: it.payload.stem_ko, underline: it.payload.underline, summarySentence: it.payload.summary_sentence } },
    reviewedEvidence: reviewedArticleEvidence(input.article.id, it.id, it.payload.passage),
  })),
}
const receiptsAgree = fixture.items.every((x, i) => JSON.stringify(x.reviewedEvidence) === JSON.stringify(frozen[i].reviewedEvidence))

// ── 기준선 사본(ce4be316) ──
const baseDir = path.join(out, 'base')
fs.mkdirSync(baseDir, { recursive: true })
const basePlayer = path.join(baseDir, 'DcpPlayer.tsx')
const baseMeaning = path.join(baseDir, 'meaning-evidence.ts')
fs.writeFileSync(basePlayer, execFileSync('git', ['show', `${BASE}:apps/web/src/components/practice/DcpPlayer.tsx`], { cwd: root }))
fs.writeFileSync(baseMeaning, execFileSync('git', ['show', `${BASE}:apps/web/src/lib/learner/meaning-evidence.ts`], { cwd: root }))

async function bundle(variant) {
  const file = path.join(out, `${variant}.js`)
  await esbuild.build({
    entryPoints: [path.join(here, 'harness.tsx')], bundle: true, outfile: file, format: 'esm', jsx: 'automatic', logLevel: 'warning',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
    nodePaths: [path.join(web, 'node_modules')], loader: { '.css': 'empty' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\/lib\/learner\/dcp-actions$/ }, () => ({ path: 'dcp-actions', namespace: 'stub' }))
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'stub' }))
        b.onLoad({ filter: /^dcp-actions$/, namespace: 'stub' }, () => ({ contents: 'export const gradeDcpItem=()=>{throw new Error("real grade")};export const recordDcpErrorCause=()=>{throw new Error("real record")}', loader: 'js' }))
        b.onLoad({ filter: /^link$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function L({href,children,...p}){return createElement("a",{href,...p},children)}', loader: 'js', resolveDir: web }))
        if (variant === 'base') {
          b.onResolve({ filter: /^@\/components\/practice\/DcpPlayer$/ }, () => ({ path: basePlayer }))
          b.onResolve({ filter: /^@\/lib\/learner\/meaning-evidence$/ }, () => ({ path: baseMeaning }))
          b.onResolve({ filter: /^\.\.?\// }, async (a) => {
            if (a.importer !== basePlayer && a.importer !== baseMeaning) return undefined
            const r = await b.resolve(a.path, { resolveDir: a.importer === basePlayer ? practice : learner, kind: a.kind })
            return { path: r.path, errors: r.errors }
          })
        }
        b.onResolve({ filter: /^@\// }, async (a) => {
          const r = await b.resolve('./' + a.path.slice(2), { resolveDir: path.join(web, 'src'), kind: a.kind })
          return { path: r.path, errors: r.errors }
        })
      },
    }],
  })
  return fs.readFileSync(file, 'utf8')
}

// 앱 globals.css(토큰 · 스킨 import + Tailwind 레이어)를 실제 설정으로 컴파일 — 이 화면 파일만 스캔
const twOut = path.join(out, 'app.css')
const content = [practice + '/*.tsx', basePlayer, path.join(web, 'src/components/ui/press') + '/*.tsx'].map((p) => p.split(path.sep).join('/')).join(',')
// 패키지 이름 import 는 postcss-import 가 못 푼다 — package.json exports 대로 실제 파일 경로로만 바꾼 사본을 컴파일한다
const tokensSrc = path.join(root, 'packages/design-tokens/src').split(path.sep).join('/')
const globalsIn = path.join(out, 'globals.in.css')
fs.writeFileSync(globalsIn, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replace(/@import '@vocaflow\/design-tokens\/([^']+)'/g, (_m, f) => `@import '${tokensSrc}/${f}'`))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', globalsIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const css = fs.readFileSync(twOut, 'utf8')
const page = (js) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>DCP 검토 근거 다리 격리 화면</title><style>${css}</style></head><body><div id="root"></div><script>window.__FIXTURE__=${JSON.stringify(fixture).replace(/</g, '\\u003c')}</script><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const pages = { base: page(await bundle('base')), final: page(await bundle('final')) }

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1')
  const v = u.pathname.replace(/\//g, '')
  if (!pages[v]) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(pages[v])
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`

const results = []
const ck = (width, variant, item, name, pass, detail) => results.push({ width, variant, item, name, pass: Boolean(pass), detail })
ck(0, '-', '-', '실제 helper 영수증 = 동결 receipts.f0140600b.json', receiptsAgree)
ck(0, '-', '-', '입력 해시(helper a7102040… · 공개 입력 05541f45… · 동결 54b4dbe6…)', inputs.helper.startsWith('a7102040') && inputs.publicInput.startsWith('05541f45') && inputs.frozenReceipts.startsWith('54b4dbe6'), inputs)
ck(0, '-', '-', '두 문항 모두 영수증(예시 두 곳)', fixture.items.every((x) => x.reviewedEvidence?.quotes?.length === 2), fixture.items.map((x) => x.item.type))

const browser = await chromium.launch()
const focusOf = (p) => p.evaluate(() => {
  const el = document.activeElement
  const cs = getComputedStyle(el)
  const clear = (c) => /rgba\([^)]*,\s*0\)$/.test(c.trim()) || c.trim() === 'transparent'
  const shadows = cs.boxShadow === 'none' ? [] : cs.boxShadow.split(/,(?![^(]*\))/).map((s) => {
    const color = (s.match(/rgba?\([^)]*\)/) ?? ['transparent'])[0]
    const nums = s.replace(color, '').trim().split(/\s+/).map(parseFloat)
    return { color, blur: nums[2] ?? 0, spread: nums[3] ?? 0 }
  })
  return {
    text: (el.textContent ?? '').trim().slice(0, 60), focusVisible: el.matches(':focus-visible'), boxShadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
    visibleShadow: shadows.some((s) => !clear(s.color) && (s.blur > 0 || s.spread > 0)),
    visibleOutline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !clear(cs.outlineColor),
  }
})
async function tabTo(p, pred, max = 80) {
  for (let n = 0; n < max; n++) {
    await p.keyboard.press('Tab')
    if (await p.evaluate(pred)) return true
  }
  return false
}

for (const width of [1280, 1440]) {
  for (const variant of ['base', 'final']) {
    for (const [i, fx] of fixture.items.entries()) {
      const tag = fx.item.type
      const p = await browser.newPage({ viewport: { width, height: 900 } })
      const errors = []
      const net = []
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
      p.on('request', (r) => { if (!r.url().startsWith(`${origin}/${variant}`)) net.push(r.url()) })
      const C = (name, pass, detail) => ck(width, variant, tag, name, pass, detail)
      try {
        await p.goto(`${origin}/${variant}?i=${i}`)
        await p.waitForSelector('role=radiogroup')
        const store0 = await p.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])
        C('제출 전: 근거 짚기 없음', (await p.locator('[data-testid="meaning-evidence"]').count()) === 0)
        // 네이티브 Tab → 2번 선택지 Space → 제출 Enter
        await p.locator('body').click({ position: { x: 2, y: 2 } })
        C('Tab 으로 2번 선택지', await tabTo(p, () => document.activeElement?.getAttribute('role') === 'radio' && document.activeElement.textContent.trim().startsWith('2')))
        await p.keyboard.press('Space')
        C('Tab 으로 제출', await tabTo(p, () => document.activeElement?.textContent?.trim() === '제출'))
        await p.keyboard.press('Enter')
        await p.keyboard.press('Enter')
        await p.waitForSelector('[aria-live="polite"] >> text=아쉬워요')
        const calls = await p.evaluate(() => window.__CALLS__)
        C('채점 대역 정확히 1회 · {choice:2}', calls.grade.length === 1 && JSON.stringify(calls.grade[0]) === JSON.stringify({ id: fx.item.id, answer: { choice: 2 } }), calls)
        const ev = p.locator('[data-testid="meaning-evidence"]')
        if (variant === 'base') {
          C('기준선: 유효 영수증이 있어도 근거 짚기 0 (숨은 비교 재현)', (await ev.count()) === 0 && (await p.locator('[data-testid="meaning-reviewed-evidence"]').count()) === 0)
          await p.screenshot({ path: path.join(here, `base-${width}-${tag}.png`), fullPage: true })
        } else {
          C('최종: 채점 뒤 근거 짚기 표시', (await ev.count()) === 1)
          const sentences = await p.locator('[data-testid="meaning-evidence-list"] button').allInnerTexts()
          C('후보 문장 2개 이상', sentences.length >= 2, sentences.length)
          C('Tab 으로 첫 후보 문장', await tabTo(p, () => !!document.activeElement?.closest('[data-testid="meaning-evidence-list"]')))
          const f1 = await focusOf(p)
          C('후보 초점: :focus-visible + 보이는 표시(불투명 outline>0 또는 불투명 blur/spread>0 그림자)', f1.focusVisible && (f1.visibleOutline || f1.visibleShadow), f1)
          // 셋째 후보로 가서 Enter
          await p.keyboard.press('Tab')
          await p.keyboard.press('Tab')
          const own = (await p.evaluate(() => document.activeElement?.textContent ?? '')).trim()
          await p.keyboard.press('Enter')
          C('Tab 으로 검토 예시 토글', await tabTo(p, () => document.activeElement?.getAttribute('data-testid') === 'meaning-reviewed-toggle'))
          const f2 = await focusOf(p)
          C('토글 초점 보이는 표시', f2.focusVisible && (f2.visibleOutline || f2.visibleShadow), f2)
          await p.keyboard.press('Space')
          const learnerQ = (await p.locator('[data-testid="meaning-reviewed-learner"]').innerText()).trim()
          const q1 = (await p.locator('[data-testid="meaning-reviewed-quote"]').innerText()).trim()
          C('내가 짚은 문장 = 고른 후보', learnerQ === own, { own, learnerQ })
          C('예시 1 = 영수증 quotes[0] 그대로', q1 === fx.reviewedEvidence.quotes[0].trim(), q1)
          C('예시 2 단추로 Tab', await tabTo(p, () => document.activeElement?.textContent?.trim() === '근거 예시 2', 10))
          await p.keyboard.press('Enter')
          const q2 = (await p.locator('[data-testid="meaning-reviewed-quote"]').innerText()).trim()
          C('예시 2 = 영수증 quotes[1] 그대로', q2 === fx.reviewedEvidence.quotes[1].trim(), q2)
          const txt = await ev.innerText()
          C('근거 정답/오답 판정 · 추가 제출 없음', !/근거[가는이]?\s*(정답|맞|틀)/.test(txt) && (await ev.locator('button', { hasText: '제출' }).count()) === 0)
          const lay = await p.evaluate(() => {
            const scope = document.querySelector('[data-testid="meaning-evidence"]')
            const btns = [...scope.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().height))
            const over = [...scope.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0).map((e) => e.className.toString().slice(0, 40))
            return { minBtn: Math.min(...btns), docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, over }
          })
          C('근거 영역 단추 44px 이상', lay.minBtn >= 44, lay.minBtn)
          C('가로 넘침 없음', lay.docOver <= 0 && lay.over.length === 0, lay)
          await p.screenshot({ path: path.join(here, `final-${width}-${tag}.png`), fullPage: true })
        }
        const after = await p.evaluate(() => ({ calls: window.__CALLS__, store: [localStorage.length, sessionStorage.length, document.cookie] }))
        C('추가 채점 0 · 원인 기록 0 · 저장소 변화 0', after.calls.grade.length === 1 && after.calls.cause === 0 && JSON.stringify(after.store) === JSON.stringify(store0), after)
        C('외부 요청 0', net.length === 0, net)
      } catch (e) {
        C('검사 실행', false, String(e?.stack ?? e).slice(0, 800))
      }
      C('페이지 오류 없음', errors.length === 0, errors.slice(0, 5))
      await p.close()
    }
  }
}
await browser.close()
server.close()
const failed = results.filter((r) => !r.pass)
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify({ observed_at: new Date().toISOString(), origin, base_commit: BASE, inputs, scope: 'isolated component harness on real 127.0.0.1 HTTP; app globals.css compiled; grade/cause doubled; NOT real Auth/ENTRY/GRADE/DB/usability', total: results.length, failed: failed.length, results }, null, 2))
console.log(`${results.length - failed.length}/${results.length} pass · ${origin}`)
for (const f of failed) console.log('FAIL', f.width, f.variant, f.item, f.name, JSON.stringify(f.detail)?.slice(0, 300))
process.exit(failed.length ? 1 : 0)
