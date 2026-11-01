// output/claude-team/dcp-insert-proposed-context/run.mjs
// T-0321 격리 PC 검사 — 실제 DcpPlayer/DcpInsertItem 을 1280·1440 에서 마운트한다. 채점 대역 · 로그인/DB/저장 없음.
// node output/claude-team/dcp-insert-proposed-context/run.mjs   →  results-r2.json(r1: results.json 보존) · *.png
// 「격리 컴포넌트 검사」다. 실제 인증 제품 E2E · 사용성 검증이 아니다.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
const web = path.join(root, 'apps/web')
const practice = path.join(web, 'src/components/practice')
const require = createRequire(path.join(web, 'package.json'))
const { chromium } = require('@playwright/test')
const esbuild = require(require.resolve('esbuild', { paths: [web, path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules')] }))
const out = path.join(here, 'build')
fs.mkdirSync(out, { recursive: true })

// 기준선 — 편집 전 HEAD 의 DcpItems.tsx 그대로
const baseItems = path.join(out, 'DcpItems.base.tsx')
fs.writeFileSync(baseItems, execFileSync('git', ['show', 'ef7f79cec:apps/web/src/components/practice/DcpItems.tsx'], { cwd: root }))

async function bundle(variant) {
  const file = path.join(out, `${variant}.js`)
  await esbuild.build({
    entryPoints: [path.join(here, 'harness.tsx')],
    bundle: true, outfile: file, format: 'esm', jsx: 'automatic', logLevel: 'warning',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty' },
    plugins: [{
      name: 'alias',
      setup(b) {
        // 서버 액션 · next/link 대역(채점은 하네스 grade 가 대신한다)
        b.onResolve({ filter: /^@\/lib\/learner\/dcp-actions$/ }, () => ({ path: 'dcp-actions', namespace: 'stub' }))
        b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'stub' }))
        b.onLoad({ filter: /^dcp-actions$/, namespace: 'stub' }, () => ({ contents: 'export const gradeDcpItem=()=>{throw new Error("real grade")};export const recordDcpErrorCause=()=>{throw new Error("real record")}', loader: 'js' }))
        b.onLoad({ filter: /^link$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function L({href,children,...p}){return createElement("a",{href,...p},children)}', loader: 'js', resolveDir: web }))
        if (variant === 'base') b.onResolve({ filter: /^\.\/DcpItems$/ }, (a) => (a.importer.startsWith(practice) ? { path: baseItems } : undefined))
        b.onResolve({ filter: /^\.\// }, async (a) => {
          if (a.importer !== baseItems) return undefined
          const r = await b.resolve(a.path, { resolveDir: practice, kind: a.kind })
          return { path: r.path, errors: r.errors }
        })
        b.onResolve({ filter: /^@\// }, async (a) => {
          const r = await b.resolve('./' + a.path.slice(2), { resolveDir: path.join(web, 'src'), kind: a.kind })
          return { path: r.path, errors: r.errors }
        })
      },
    }],
  })
  return fs.readFileSync(file, 'utf8')
}

// Tailwind — 실제 설정으로 이 화면 파일만 스캔
const twIn = path.join(out, 'tw.in.css')
const twOut = path.join(out, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = [practice + '/*.tsx', baseItems, path.join(web, 'src/components/ui/press') + '/*.tsx'].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const tw = fs.readFileSync(twOut, 'utf8')
const page = (js) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>DCP insert 격리 화면</title><style>${tokens}</style><style>${tw}</style></head><body><div id="root"></div><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const results = []
const ck = (width, name, pass, detail) => results.push({ width, name, pass: Boolean(pass), detail })
const browser = await chromium.launch()

// ── 기준선(편집 전) 렌더 ──
{
  const html = page(await bundle('base'))
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await p.route('http://harness.local/**', (r) => r.fulfill({ contentType: 'text/html', body: html }))
  await p.goto('http://harness.local/')
  await p.waitForSelector('text=들어갈 위치를 고르세요')
  await p.getByRole('button', { name: '3번째 위치에 삽입' }).click()
  ck(1280, '기준선: 슬롯을 골라도 재구성 글 없음(편집 전)', (await p.locator('[data-testid="dcp-insert-preview"]').count()) === 0)
  await p.screenshot({ path: path.join(here, 'baseline-1280-selected.png'), fullPage: true })
  await p.close()
}

const html = page(await bundle('new'))
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  const net = []
  p.on('request', (r) => { if (!r.url().startsWith('http://harness.local/')) net.push(r.url()) })
  await p.route('http://harness.local/**', (r) => r.fulfill({ contentType: 'text/html', body: html }))
  await p.goto('http://harness.local/')
  await p.waitForSelector('text=들어갈 위치를 고르세요')
  const W = (expr) => p.evaluate(expr)
  const preview = p.locator('[data-testid="dcp-insert-preview"]')
  const parts = () => preview.locator('[data-part]').evaluateAll((els) => els.map((e) => e.getAttribute('data-part')))
  const slot = (n) => p.getByRole('button', { name: `${n}번째 위치에 삽입` })
  const submit = p.getByRole('button', { name: '제출', exact: true })
  try {
    ck(width, '처음에는 재구성 글 없음', (await preview.count()) === 0)

    // Tab 으로 첫 슬롯 → Enter 로 고르기
    await p.locator('body').click({ position: { x: 5, y: 5 } })
    let guard = 0
    while (guard++ < 30) {
      await p.keyboard.press('Tab')
      if ((await W(() => document.activeElement?.getAttribute('aria-label'))) === '1번째 위치에 삽입') break
    }
    const focus = await W(() => {
      const el = document.activeElement
      const cs = getComputedStyle(el)
      const clear = (c) => /rgba\([^)]*,\s*0\)$/.test(c.trim()) || c.trim() === 'transparent'
      // box-shadow 목록을 쉼표로 나눈다(rgb(...) 안 쉼표 제외) — 각 그림자: 색 · x y blur spread
      const shadows = cs.boxShadow === 'none' ? [] : cs.boxShadow.split(/,(?![^(]*\))/).map((s) => {
        const color = (s.match(/rgba?\([^)]*\)/) ?? ['transparent'])[0]
        const nums = s.replace(color, '').trim().split(/\s+/).map(parseFloat)
        return { color, blur: nums[2] ?? 0, spread: nums[3] ?? 0 }
      })
      const visibleShadow = shadows.some((s) => !clear(s.color) && (s.blur > 0 || s.spread > 0))
      const visibleOutline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !clear(cs.outlineColor)
      return { label: el.getAttribute('aria-label'), focusVisible: el.matches(':focus-visible'), boxShadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, visibleShadow, visibleOutline }
    })
    ck(width, 'Tab 초점: 기대 컨트롤(1번째 슬롯)', focus.label === '1번째 위치에 삽입' && focus.focusVisible, focus)
    ck(width, 'Tab 초점 표시: 불투명 outline(폭>0) 또는 불투명·blur/spread>0 box-shadow', focus.visibleShadow || focus.visibleOutline, focus)
    await p.keyboard.press('Enter')
    ck(width, 'Enter 로 첫 자리 선택 → 첫 자리 정직 표기', JSON.stringify(await parts()) === '["start","inserted","after"]', await parts())
    ck(width, '선택해도 채점 호출 없음(자동 제출 없음)', (await W(() => window.__GRADE_CALLS__.length)) === 0)
    await p.keyboard.press('Tab')
    await p.keyboard.press('Space')
    ck(width, 'Space 로 다른 자리(2번째) → 바로 교체', (await preview.getAttribute('data-position')) === '1' && (await preview.count()) === 1)
    const t2 = await preview.innerText()
    ck(width, '가운데: 앞 → 넣은 → 뒤 읽기 순서', t2.indexOf('three rooms') < t2.indexOf('donations') && t2.indexOf('donations') < t2.indexOf('Notwithstanding'), t2.slice(0, 200))
    ck(width, '정답 여부 · 등록 위치 문구 없음', !/정답|오답|맞았|틀렸|점수/.test(t2))
    await slot(4).click()
    ck(width, '마지막 자리 정직 표기', JSON.stringify(await parts()) === '["before","inserted","end"]')
    await slot(3).click()
    await p.screenshot({ path: path.join(here, `pc-${width}-selected.png`), fullPage: true })

    // 레이아웃: 넘침 · 44px · break-keep
    const layout = await W(() => {
      const btns = [...document.querySelectorAll('[data-testid="dcp-item-start"] button')].map((b) => b.getBoundingClientRect().height)
      const fig = document.querySelector('[data-testid="dcp-insert-preview"]')
      const cap = fig.querySelector('figcaption')
      const over = [...document.querySelectorAll('[data-testid="dcp-item-start"] *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0).length
      return { minBtn: Math.min(...btns), docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth, figOver: fig.scrollWidth - fig.clientWidth, over, capBreak: getComputedStyle(cap).wordBreak }
    })
    ck(width, '조작 요소 모두 44px 이상', layout.minBtn >= 44, layout.minBtn)
    ck(width, '가로 넘침 없음(문서 · 미리보기 · 카드 내부)', layout.docOver <= 0 && layout.figOver <= 0 && layout.over === 0, layout)
    ck(width, '한국어 라벨 break-keep', layout.capBreak === 'keep-all', layout.capBreak)

    // 같은 묶음 재렌더는 선택 유지
    await W(() => window.__SWAP__('rerender'))
    ck(width, '같은 문항 재렌더: 선택 유지', (await preview.getAttribute('data-position')) === '2')

    // 제출 중 잠금 · Enter 연타/Space 로 이중 제출 없음
    await submit.focus()
    await p.keyboard.press('Enter')
    await p.keyboard.press('Enter')
    await p.keyboard.press('Space')
    const pending = await W(() => [...document.querySelectorAll('[data-testid="dcp-item-start"] button')].every((b) => b.disabled))
    ck(width, '제출 중: 슬롯 · 제출 모두 잠김', pending)
    ck(width, '제출 중 미리보기 유지', (await preview.count()) === 1)
    ck(width, '제출은 정확히 1회 · {position} 그대로', JSON.stringify(await W(() => window.__GRADE_CALLS__)) === JSON.stringify([{ id: 'insert-1', answer: { position: 2 } }]), await W(() => window.__GRADE_CALLS__))
    await p.screenshot({ path: path.join(here, `pc-${width}-pending.png`), fullPage: true })

    // 같은 묶음에서 채점 실패 → 선택 남음
    await W(() => { window.__GRADE_MODE__ = 'fail'; window.__GRADE_CALLS__ = []; window.__RELEASE__?.() })
    // hold 로 잡힌 첫 호출은 성공으로 끝나므로, 실패 경로는 새 페이지 상태에서 다시 본다
    await p.waitForSelector('text=다음', { timeout: 3000 }).catch(() => {})
    await p.goto('http://harness.local/')
    await p.waitForSelector('text=들어갈 위치를 고르세요')
    await W(() => { window.__GRADE_MODE__ = 'fail' })
    await slot(2).click()
    await submit.click()
    await p.waitForSelector('role=alert')
    ck(width, '채점 실패(같은 묶음): 선택 · 미리보기 유지', (await preview.getAttribute('data-position')) === '1' && (await slot(2).getAttribute('aria-pressed')) === 'true')
    ck(width, '실패 뒤 다시 제출 가능', await submit.isEnabled())
    await p.screenshot({ path: path.join(here, `pc-${width}-grade-failed.png`), fullPage: true })

    // 교체: 같은 id 새 판본 · 글 변경 · 다른 문항 — 첫 렌더부터 비고, 예전 핸들러는 무력
    for (const kind of ['sameId', 'changedText', 'other']) {
      await slot(2).click()
      const firstPaint = await W((k) => new Promise((res) => {
        const mo = new MutationObserver(() => { mo.disconnect(); res({ preview: !!document.querySelector('[data-testid="dcp-insert-preview"]'), pressed: document.querySelectorAll('[aria-pressed="true"]').length }) })
        mo.observe(document.getElementById('root'), { subtree: true, childList: true, attributes: true, characterData: true })
        window.__SWAP__(k)
      }), kind)
      ck(width, `교체(${kind}): 첫 렌더부터 선택 없음`, !firstPaint.preview && firstPaint.pressed === 0, firstPaint)
      ck(width, `교체(${kind}): 제출 잠김`, !(await submit.isEnabled()))
      if (kind === 'other') await p.goto('http://harness.local/').then(() => p.waitForSelector('text=들어갈 위치를 고르세요'))
    }
    ck(width, '외부 요청 없음', net.length === 0, net)
  } catch (e) {
    ck(width, '검사 실행', false, String(e?.stack ?? e).slice(0, 800))
  }
  ck(width, '페이지 오류 없음', errors.length === 0, errors.slice(0, 5))
  await p.close()
}
await browser.close()
const failed = results.filter((r) => !r.pass)
fs.writeFileSync(path.join(here, 'results-r2.json'), JSON.stringify({ observed_at: new Date().toISOString(), scope: 'isolated component harness; grade/auth/persistence doubled; NOT real Auth/DB/usability', total: results.length, failed: failed.length, results }, null, 2))
console.log(`${results.length - failed.length}/${results.length} pass`)
for (const f of failed) console.log('FAIL', f.width, f.name, JSON.stringify(f.detail))
process.exit(failed.length ? 1 : 0)
