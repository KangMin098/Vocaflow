// output/claude-team/r0-trial-account-bridge/pc/run.mjs
// T-0359 C 격리 PC 검사 — 실제 TrialLinkConsent · ReadingTrial 을 1280 · 1440 에서 마운트한다. TrialLinkClient 만 대역.
// node output/claude-team/r0-trial-account-bridge/pc/run.mjs   →  measurements.json · pc-*.png
// 「격리 컴포넌트 검사」다. 실제 인증 · DB · 라우트 E2E · 사용성 검증이 아니다.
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
const esbuild = require(require.resolve('esbuild', { paths: [web, path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules')] }))
const out = path.join(here, 'build')
fs.mkdirSync(out, { recursive: true })

const file = path.join(out, 'harness.js')
await esbuild.build({
  entryPoints: [path.join(here, 'harness.tsx')],
  bundle: true, outfile: file, format: 'esm', jsx: 'automatic', logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' },
  nodePaths: [path.join(web, 'node_modules')],
  loader: { '.css': 'empty' },
  plugins: [{
    name: 'alias',
    setup(b) {
      b.onResolve({ filter: /^@\/lib\/learner\/dcp-actions$/ }, () => ({ path: 'dcp-actions', namespace: 'stub' }))
      b.onResolve({ filter: /^@\/lib\/analytics\/client$/ }, () => ({ path: 'analytics', namespace: 'stub' }))
      b.onResolve({ filter: /^next\/link$/ }, () => ({ path: 'link', namespace: 'stub' }))
      b.onResolve({ filter: /^@\/hooks\/useAuth$/ }, () => ({ path: 'useAuth', namespace: 'stub' }))
      b.onLoad({ filter: /^useAuth$/, namespace: 'stub' }, () => ({
        contents: 'import {useSyncExternalStore} from "react";const subs=new Set();let st={user:{id:"user-a"},isLoading:false};window.__SET_USER__=(id,loading=false)=>{st={user:id?{id}:null,isLoading:loading};subs.forEach((f)=>f())};export function useUser(){const s=useSyncExternalStore((f)=>(subs.add(f),()=>subs.delete(f)),()=>st);return {user:s.user,profile:null,isLoading:s.isLoading}}',
        loader: 'js', resolveDir: web,
      }))
      b.onLoad({ filter: /^dcp-actions$/, namespace: 'stub' }, () => ({ contents: 'export const gradeDcpItem=()=>{throw new Error("real grade")};export const recordDcpErrorCause=()=>{throw new Error("real record")}', loader: 'js' }))
      b.onLoad({ filter: /^analytics$/, namespace: 'stub' }, () => ({ contents: 'export const track=()=>{}', loader: 'js' }))
      b.onLoad({ filter: /^link$/, namespace: 'stub' }, () => ({ contents: 'import {createElement} from "react";export default function L({href,children,prefetch,...p}){return createElement("a",{href,"data-prefetch":String(prefetch),...p},children)}', loader: 'js', resolveDir: web }))
      b.onResolve({ filter: /^@\// }, async (a) => {
        const r = await b.resolve('./' + a.path.slice(2), { resolveDir: path.join(web, 'src'), kind: a.kind })
        return { path: r.path, errors: r.errors }
      })
    },
  }],
})
const js = fs.readFileSync(file, 'utf8')

const twIn = path.join(out, 'tw.in.css')
const twOut = path.join(out, 'tw.css')
fs.writeFileSync(twIn, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n')
const content = [
  path.join(web, 'src/components/textfit') + '/*.tsx',
  path.join(web, 'src/components/practice') + '/*.tsx',
  path.join(web, 'src/components/ui') + '/*.ts*',
].map((p) => p.split(path.sep).join('/')).join(',')
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(web, 'tailwind.config.ts'), '--content', content, '-i', twIn, '-o', twOut], { cwd: web, stdio: 'pipe' })
const tokens = fs.readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
const tw = fs.readFileSync(twOut, 'utf8')
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>체험 연결 격리 화면</title><style>${tokens}</style><style>${tw}</style></head><body><div id="root"></div><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const results = []
const shots = []
/** PC_ONLY=f02 — F02(로컬 종료) 바뀐 케이스만 돈다. 결과는 measurements-f02.json */
const ONLY = process.env.PC_ONLY ?? null
/** 로컬 종료가 해서는 안 되는 전역 단정 */
const GLOBAL_CLAIM = /아무것도 연결되지 않았|연결을 해제했|해제했어요|삭제했|지웠어요|모든 (기록|데이터)를/
const ck = (width, name, pass, detail) => results.push({ width, name, pass: Boolean(pass), detail })
const browser = await chromium.launch()

const FOCUS_PROBE = () => {
  const el = document.activeElement
  if (!el) return null
  const cs = getComputedStyle(el)
  const clear = (c) => /rgba\([^)]*,\s*0\)$/.test(c.trim()) || c.trim() === 'transparent'
  const shadows = cs.boxShadow === 'none' ? [] : cs.boxShadow.split(/,(?![^(]*\))/).map((s) => {
    const color = (s.match(/rgba?\([^)]*\)/) ?? ['transparent'])[0]
    const nums = s.replace(color, '').trim().split(/\s+/).map(parseFloat)
    return { color, blur: nums[2] ?? 0, spread: nums[3] ?? 0 }
  })
  return {
    testid: el.getAttribute('data-testid'),
    focusVisible: el.matches(':focus-visible'),
    visible: shadows.some((s) => !clear(s.color) && (s.blur > 0 || s.spread > 0)) || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !clear(cs.outlineColor)),
    boxShadow: cs.boxShadow,
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
  }
}
/** 보이는 조작 요소의 최소 높이 · 폭(체크박스는 label 영역을 잰다) */
const TARGETS = () => [...document.querySelectorAll('#root button, #root a, #root label')]
  .filter((e) => e.getClientRects().length && !(e.tagName !== 'LABEL' && e.closest('label')))
  .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute('data-testid') ?? e.tagName + ':' + e.textContent.trim().slice(0, 20), h: Math.round(r.height * 10) / 10, w: Math.round(r.width * 10) / 10 } })

for (const width of [1280, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  const p = await ctx.newPage()
  const errors = []
  const net = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('request', (r) => { if (!r.url().startsWith('http://harness.local/')) net.push(r.url()) })
  await p.route('http://harness.local/**', (r) => r.fulfill({ contentType: 'text/html', body: html }))
  const W = (fn, arg) => p.evaluate(fn, arg)
  const tid = (t) => p.locator(`[data-testid="${t}"]`)
  const open = async (view, setup) => {
    await p.goto(`http://harness.local/?view=${view}`)
    await p.waitForSelector('#root > main > *')
    if (setup) await W(setup)
  }
  const shot = async (name) => {
    const f = path.join(here, `pc-${width}-${name}.png`)
    await p.screenshot({ path: f, fullPage: true })
    shots.push(f)
  }
  const tabTo = async (testid, max = 30) => {
    for (let i = 0; i < max; i += 1) {
      await p.keyboard.press('Tab')
      if ((await W(() => document.activeElement?.getAttribute('data-testid'))) === testid) return W(FOCUS_PROBE)
    }
    return W(FOCUS_PROBE)
  }

  try {
    if (ONLY !== 'f02') {
    // ── 1. 수락: 마운트만으로 호출 없음 → 키보드만으로 확인 · 동의 · 연결 ──
    await open('consent')
    ck(width, '마운트만으로 연산 호출 없음(prepare 자동 호출 없음)', (await W(() => window.__CALLS__)).length === 0, await W(() => window.__CALLS__))
    await shot('1-start')
    await p.locator('body').click({ position: { x: 2, y: 2 } })
    let f = await tabTo('trial-link-prepare')
    ck(width, 'Tab → 「연결할 기록 확인하기」 초점 · 보이는 표시', f?.testid === 'trial-link-prepare' && f.focusVisible && f.visible, f)
    await p.keyboard.press('Enter')
    await tid('trial-link-summary').waitFor()
    const sumText = await tid('trial-link-summary').innerText()
    ck(width, '요약: 기록 1건 · 응답 2회 · guided · 만료 표기', /1건/.test(sumText) && /응답 2회/.test(sumText) && /guided/.test(sumText) && /대기 만료/.test(sumText), sumText.slice(0, 300))
    ck(width, '동의 기본 NO · 연결 단추 잠김', !(await tid('trial-link-agree').isChecked()) && !(await tid('trial-link-accept').isEnabled()))
    f = await tabTo('trial-link-agree')
    ck(width, 'Tab → 동의 체크박스 초점 · 보이는 표시', f?.testid === 'trial-link-agree' && f.focusVisible && f.visible, f)
    await shot('2-summary-agree-focus')
    await p.keyboard.press('Space')
    ck(width, 'Space 로 동의 → 연결 단추 열림', (await tid('trial-link-agree').isChecked()) && (await tid('trial-link-accept').isEnabled()))
    f = await tabTo('trial-link-accept', 3)
    ck(width, 'Tab → 「동의하고 연결하기」 초점 · 보이는 표시', f?.testid === 'trial-link-accept' && f.focusVisible && f.visible, f)
    const targets = await W(TARGETS)
    const small = targets.filter((t) => t.h < 44)
    ck(width, '요약 화면 조작 요소 모두 44px 이상', small.length === 0, { small, all: targets })
    await p.keyboard.press('Enter')
    await tid('trial-link-records').waitFor()
    ck(width, '수락: claim → result 순서로만 호출', JSON.stringify(await W(() => window.__CALLS__)) === '["prepare","claim","result"]', await W(() => window.__CALLS__))
    const linked = await tid('trial-link-linked').innerText()
    ck(width, '연결됨 · 기록 1건 · guided 출처(독립 평가 아님) 표기', /연결했어요/.test(linked) && (await tid('trial-link-record').count()) === 1 && /독립 평가/.test(linked), linked.slice(0, 300))
    await shot('3-linked')

    // ── 2. 거절: claim 없음 ──
    await open('consent')
    await tid('trial-link-prepare').click()
    await tid('trial-link-decline').click()
    await tid('trial-link-declined').waitFor()
    ck(width, '거절: claim · result 호출 없음 · 비연결 안내', JSON.stringify(await W(() => window.__CALLS__)) === '["prepare","decline"]' && /붙지 않았/.test(await tid('trial-link-declined').innerText()), await W(() => window.__CALLS__))
    await shot('4-declined')

    // ── 3. 실패 · 다시 시도 ──
    await open('consent', () => { window.__Q__.prepare = [{ ok: false, code: 'store_unavailable' }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-error').waitFor()
    ck(width, 'prepare 저장소 실패 → alert · 저장/연결됨 문구 없음', (await tid('trial-link-error').getAttribute('data-code')) === 'store_unavailable' && !/연결했어요/.test(await p.locator('#root').innerText()))
    f = await (async () => { await p.locator('body').click({ position: { x: 2, y: 2 } }); return tabTo('trial-link-retry') })()
    ck(width, 'Tab → 「다시 시도」 초점 · 보이는 표시', f?.testid === 'trial-link-retry' && f.focusVisible && f.visible, f)
    await shot('5-prepare-failed-retry-focus')
    await p.keyboard.press('Enter')
    await tid('trial-link-summary').waitFor()
    ck(width, '다시 시도 → 요약 복구', JSON.stringify(await W(() => window.__CALLS__)) === '["prepare","prepare"]')

    // U03 — 커밋 뒤 네트워크 실패 · 해석 실패는 「결과를 확인하지 못했어요」 + 자기 상태 확인(변경 재전송 없음)
    for (const [label, resp] of [['네트워크 throw', 'throw'], ['store_unavailable', { ok: false, code: 'store_unavailable' }]]) {
      await open('consent', (x) => { window.__Q__.claim = [x] })
      await W((x) => { window.__Q__.claim = [x] }, resp)
      await tid('trial-link-prepare').click()
      await tid('trial-link-agree').check()
      await tid('trial-link-accept').click()
      await tid('trial-link-unknown').waitFor()
      const ce = await tid('trial-link-unknown').innerText()
      ck(width, `U03 claim ${label} → 「결과를 확인하지 못했어요」 · 연결됨/연결 안 됨 단정 없음 · 다시 시도 단추 없음`, /결과를 확인하지 못했어요/.test(ce) && !/연결했어요|연결되지 않았어요/.test(ce) && (await tid('trial-link-retry').count()) === 0 && (await tid('trial-link-linked').count()) === 0, ce)
      if (label === 'store_unavailable') await shot('6-claim-unconfirmed')
      await p.waitForTimeout(300)
      ck(width, `U03 ${label}: 자동 재전송 없음(claim 1회)`, (await W(() => window.__CALLS__)).filter((c) => c === 'claim').length === 1)
      await tid('trial-link-check-status').click()
      await tid('trial-link-records').waitFor()
      ck(width, `U03 ${label}: 상태 확인은 result 만 · 「연결된 기록을 확인했어요」`, JSON.stringify(await W(() => window.__CALLS__)) === '["prepare","claim","result"]' && /확인했어요/.test(await tid('trial-link-linked').innerText()), await W(() => window.__CALLS__))
    }
    // 상태 확인 결과 연결 없음 → 연결 없음 정직 표기
    await open('consent', () => { window.__Q__.claim = ['throw']; window.__Q__.result = [{ ok: true, records: [] }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-check-status').click()
    await tid('trial-link-none').waitFor()
    const noneText = await tid('trial-link-linked').innerText()
    ck(width, 'U03 상태 확인 결과 0건 → 「연결된 체험 기록이 없어요」 · claim 재전송 없음', (await W(() => window.__CALLS__)).filter((c) => c === 'claim').length === 1)
    ck(width, 'F01 0건 → 중립 제목 「연결 상태를 확인했어요」 · 「연결된 체험 기록을 확인했어요」 없음', /이 계정의 체험 기록 연결 상태를 확인했어요\./.test(noneText) && !/연결된 체험 기록을 확인했어요|연결했어요|연결돼 있던/.test(noneText), noneText)
    // F01 — claim 불명 뒤 상태 확인(result)도 실패: 결과 불명 유지 · 연결 단정 없음 · 다시 확인은 result 만
    for (const [cl, rs] of [['throw', 'throw'], ['throw', { ok: false, code: 'store_unavailable' }], [{ ok: false, code: 'store_unavailable' }, 'throw'], [{ ok: false, code: 'store_unavailable' }, { ok: false, code: 'store_unavailable' }]]) {
      const label = `claim ${cl === 'throw' ? 'throw' : 'store_unavailable'} · result ${rs === 'throw' ? 'throw' : 'store_unavailable'}`
      await open('consent')
      await W(([a, b]) => { window.__Q__.claim = [a]; window.__Q__.result = [b, b] }, [cl, rs])
      await tid('trial-link-prepare').click()
      await tid('trial-link-agree').check()
      await tid('trial-link-accept').click()
      await tid('trial-link-check-status').click()
      await p.waitForTimeout(300)
      await tid('trial-link-unknown').waitFor()
      const body = await p.locator('#root').innerText()
      ck(width, `F01 ${label} → trial-link-unknown 유지 · 연결 단정 문구 없음 · linked 0`, (await tid('trial-link-unknown').count()) === 1 && !/연결했어요|연결된 체험 기록을 확인했어요|연결돼 있던/.test(body) && (await tid('trial-link-linked').count()) === 0, body.slice(0, 300))
      await tid('trial-link-check-status').click()
      await p.waitForTimeout(300)
      await tid('trial-link-unknown').waitFor()
      ck(width, `F01 ${label} → 다시 확인은 result 만 · claim 1회`, JSON.stringify(await W(() => window.__CALLS__)) === '["prepare","claim","result","result"]' && (await tid('trial-link-linked').count()) === 0, await W(() => window.__CALLS__))
      if (cl === 'throw' && rs === 'throw') await shot('6c-claim-check-failed')
    }
    await shot('6b-claim-checked-none')

    // 이중 제출 잠금 — 진행 중 연타
    await open('consent', () => { window.__HOLD__.claim = true })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-busy').waitFor()
    ck(width, '진행 중: 연결 단추 사라짐(연타 불가) · status 안내', (await tid('trial-link-accept').count()) === 0 && (await tid('trial-link-busy').getAttribute('role')) === 'status')
    await W(() => { window.__HOLD__.claim = false; window.__RELEASE__?.() })
    await tid('trial-link-records').waitFor()
    ck(width, '진행 중 연타에도 claim 1회', (await W(() => window.__CALLS__)).filter((c) => c === 'claim').length === 1)

    // 응답 유실 재시도(replayed)
    await open('consent', () => { window.__Q__.claim = [{ ok: true, status: 'linked', linkId: 'l-1', linkedAt: '2026-11-01T01:04:00.000Z', recordId: 'r-1', replayed: true }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-records').waitFor()
    ck(width, 'replayed → 「다시 옮기지 않았어요」', (await tid('trial-link-linked').getAttribute('data-replayed')) === '1' && /다시 옮기지 않았/.test(await tid('trial-link-linked').innerText()))

    // 결과 읽기만 실패 → 연결됨 유지 + 다시 불러오기
    await open('consent', () => { window.__Q__.result = [{ ok: false, code: 'store_unavailable' }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-result-failed').waitFor()
    ck(width, '결과 읽기 실패: 연결됨 사실 유지 · 다시 불러오기 단추', /연결했어요/.test(await tid('trial-link-linked').innerText()) && (await tid('trial-link-result-retry').count()) === 1)
    await shot('7-result-failed')
    await tid('trial-link-result-retry').click()
    await tid('trial-link-records').waitFor()
    ck(width, '다시 불러오기 → 기록 표시 · claim 재호출 없음', (await W(() => window.__CALLS__)).filter((c) => c === 'claim').length === 1)

    // 만료 — 다시 시도 없음 · 계속하기
    await open('consent', () => { window.__Q__.claim = [{ ok: false, code: 'expired' }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-error').waitFor()
    ck(width, '만료 → 다시 시도 없음 · 「연결 없이 계속하기」', (await tid('trial-link-retry').count()) === 0 && (await tid('trial-link-continue').count()) === 1)

    // ── 4. 계정 맥락 오류 ──
    await open('consent', () => { window.__Q__.prepare = [{ ok: false, code: 'unauthenticated' }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-error').waitFor()
    const login = await tid('trial-link-login').getAttribute('href')
    ck(width, '비로그인 → 로그인 링크(next=/fit/link) · prefetch 꺼짐 · 다시 시도 없음', login === '/login?next=%2Ffit%2Flink' && (await tid('trial-link-login').getAttribute('data-prefetch')) === 'false' && (await tid('trial-link-retry').count()) === 0, login)
    await shot('8-unauthenticated')

    await open('consent', () => { window.__Q__.claim = [{ ok: false, code: 'pending_other_account' }] })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-error').waitFor()
    ck(width, '다른 계정 대기 → 「이 브라우저에서 연결 흐름 끝내기」 · 다시 시도 없음', (await tid('trial-link-abandon').count()) === 1 && (await tid('trial-link-retry').count()) === 0)
    await shot('9-pending-other-account')
    await tid('trial-link-abandon').click()
    await tid('trial-link-abandoned').waitFor()
    ck(width, '끝내기 → abandon 호출 · 브라우저 로컬 종료 안내', (await W(() => window.__CALLS__)).at(-1) === 'abandon')

    for (const code of ['already_linked_other', 'chain_frozen', 'duplicate_cookie', 'no_chain']) {
      await open('consent', () => {})
      await W((c) => { window.__Q__[c === 'already_linked_other' ? 'claim' : 'prepare'] = [{ ok: false, code: c }] }, code)
      await tid('trial-link-prepare').click()
      if (code === 'already_linked_other') { await tid('trial-link-agree').check(); await tid('trial-link-accept').click() }
      await tid('trial-link-error').waitFor()
      ck(width, `${code} → alert · 다시 시도 없음 · 연결 표기 없음`, (await tid('trial-link-error').getAttribute('data-code')) === code && (await tid('trial-link-retry').count()) === 0 && (await tid('trial-link-linked').count()) === 0)
    }

    // 넘침 · break-keep
    const layout = await W(() => ({
      docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      h1Break: getComputedStyle(document.querySelector('#trial-link-title')).wordBreak,
    }))
    ck(width, '가로 넘침 없음 · 제목 break-keep', layout.docOver <= 0 && layout.h1Break === 'keep-all', layout)

    // ── 5. 기본 꺼짐 회귀 — ReadingTrial(관문 미지정) ──
    await open('trial-off')
    await tid('fit-trial-open').click()
    await p.getByText('how familiar and unfamiliar words affect reading differently').click()
    await p.getByRole('button', { name: '제출', exact: true }).click()
    await p.waitForTimeout(300)
    const offState = await W(() => ({ calls: window.__CALLS__.length, fetches: window.__FETCH_CALLS__.length }))
    ck(width, '기본 꺼짐: 연결 클라이언트 · fetch 호출 0', offState.calls === 0 && offState.fetches === 0, offState)
    ck(width, '기본 꺼짐: 기록 · 연결 안내 없음', (await p.locator('[data-testid^="fit-trial-record"], [data-testid^="fit-trial-link"]').count()) === 0)
    await shot('10-default-off')

    // 켜진 어댑터: 서버 채점 · 실패는 저장되지 않음 표기
    await open('trial-on', () => { window.__Q__.record = [{ ok: false, code: 'store_unavailable' }] })
    await tid('fit-trial-open').click()
    await p.getByText('how familiar and unfamiliar words affect reading differently').click()
    await p.getByRole('button', { name: '제출', exact: true }).click()
    await tid('fit-trial-record-unknown').waitFor()
    await p.waitForTimeout(300)
    ck(width, 'U03 켜짐 · 기록 불명 → 「결과를 확인하지 못했어요」 · 저장됨 표기 없음 · 자동 재전송 없음', /결과를 확인하지 못했어요/.test(await tid('fit-trial-record-unknown').innerText()) && (await tid('fit-trial-record-saved').count()) === 0 && (await W(() => window.__CALLS__)).filter((c) => c === 'record').length === 1)
    await shot('11b-trial-on-record-unconfirmed')
    await open('trial-on', () => { window.__Q__.record = [{ ok: false, code: 'rate_limited' }] })
    await tid('fit-trial-open').click()
    await p.getByText('how familiar and unfamiliar words affect reading differently').click()
    await p.getByRole('button', { name: '제출', exact: true }).click()
    await tid('fit-trial-record-failed').waitFor()
    ck(width, '켜짐 · 기록 실패(rate_limited) → 「기록하지 않았어요」 · 다시 기록하기', /기록하지 않았어요/.test(await tid('fit-trial-record-failed').innerText()) && (await tid('fit-trial-record-retry').count()) === 1)
    await shot('11-trial-on-record-failed')
    await tid('fit-trial-record-retry').click()
    await tid('fit-trial-record-saved').waitFor()
    ck(width, '다시 기록 → 저장 안내 · 로그인/가입 링크 next=/fit/link', (await tid('fit-trial-link-login').getAttribute('href')) === '/login?next=%2Ffit%2Flink' && (await tid('fit-trial-link-signup').getAttribute('href')) === '/signup?next=%2Ffit%2Flink')
    ck(width, '다시 기록은 학습자 클릭 1회만(자동 재전송 없음)', (await W(() => window.__CALLS__)).filter((c) => c === 'record').length === 2, await W(() => window.__CALLS__))
    await shot('12-trial-on-saved')

    // ── 6. 연결 해제(S03): 확인 · 취소 · 성공 · 실패 · 거부 ──
    const toLinked = async (setup) => {
      await open('consent', setup)
      await tid('trial-link-prepare').click()
      await tid('trial-link-agree').check()
      await tid('trial-link-accept').click()
      await tid('trial-link-records').waitFor()
    }
    const wCalls = () => W(() => window.__CALLS__.filter((c) => c === 'withdraw').length)
    await toLinked()
    await p.locator('body').click({ position: { x: 2, y: 2 } })
    f = await tabTo('trial-link-withdraw')
    ck(width, '해제: Tab → 「연결 해제」 초점 · 보이는 표시', f?.testid === 'trial-link-withdraw' && f.focusVisible && f.visible, f)
    await p.keyboard.press('Enter')
    await tid('trial-link-withdraw-confirm').waitFor()
    const scope = await tid('trial-link-withdraw-scope').innerText()
    ck(width, '해제 확인 단계: 범위 문구(1건 · 다른 기록 그대로 · 감사 기록 남음) · 아직 호출 0', /1건/.test(scope) && /다른 학습 기록은 그대로/.test(scope) && /감사 기록/.test(scope) && (await wCalls()) === 0, scope)
    const wt = (await W(TARGETS)).filter((t) => /withdraw/.test(t.id) && t.h < 44)
    ck(width, '해제 확인 단추 44px 이상', wt.length === 0, wt)
    await shot('13-withdraw-confirm')
    f = await tabTo('trial-link-withdraw-cancel', 4)
    ck(width, 'Tab → 「취소」 초점 · 보이는 표시', f?.testid === 'trial-link-withdraw-cancel' && f.focusVisible && f.visible, f)
    await p.keyboard.press('Enter')
    ck(width, '취소 → 확인 닫힘 · 연결 유지 · 호출 0', (await tid('trial-link-withdraw-confirm').count()) === 0 && (await tid('trial-link-withdraw').count()) === 1 && (await wCalls()) === 0)
    await tid('trial-link-withdraw').click()
    await tid('trial-link-withdraw-confirm-btn').focus()
    await p.keyboard.press('Enter')
    await tid('trial-link-withdrawn').waitFor()
    ck(width, '해제 성공 → 「해제했어요」 · withdraw 1회 · 그 기록 linkId', /해제했어요/.test(await tid('trial-link-withdrawn').innerText()) && (await wCalls()) === 1 && JSON.stringify(await W(() => window.__WITHDRAW_ARGS__)) === '["l-1"]', await W(() => window.__WITHDRAW_ARGS__))
    await shot('14-withdrawn')

    await toLinked(() => { window.__Q__.withdraw = [{ ok: false, code: 'rate_limited' }] })
    await tid('trial-link-withdraw').click()
    await tid('trial-link-withdraw-confirm-btn').click()
    await tid('trial-link-withdraw-failed').waitFor()
    ck(width, '해제 실패 → 「해제하지 않았어요」 · 해제됨 표기 없음 · 다시 시도 단추', /해제하지 않았어요/.test(await tid('trial-link-withdraw-failed').innerText()) && (await tid('trial-link-withdrawn').count()) === 0 && (await tid('trial-link-withdraw-retry').count()) === 1)
    await shot('15-withdraw-failed')
    await tid('trial-link-withdraw-retry').click()
    ck(width, '다시 시도 → 확인 단계로(자동 재전송 없음)', (await tid('trial-link-withdraw-confirm').count()) === 1 && (await wCalls()) === 1)
    await tid('trial-link-withdraw-confirm-btn').click()
    await tid('trial-link-withdrawn').waitFor()

    await toLinked(() => { window.__Q__.withdraw = [{ ok: true, status: 'withdrawn', linkId: 'other', withdrawnAt: '2026-11-01T01:10:00.000Z', replayed: false }] })
    await tid('trial-link-withdraw').click()
    await tid('trial-link-withdraw-confirm-btn').click()
    await tid('trial-link-withdraw-unknown').waitFor()
    ck(width, '다른 linkId 로 온 성공 → 해제됨으로 보이지 않음(결과 불명)', (await tid('trial-link-withdrawn').count()) === 0)

    // U03 — 해제 결과 불명 → 상태 확인(result)만 · 해제 재전송 없음
    for (const [label, recs, expectId] of [['아직 연결', null, 'trial-link-still-linked'], ['해제됨', [], 'trial-link-withdrawn']]) {
      await toLinked(() => { window.__Q__.withdraw = ['throw'] })
      await tid('trial-link-withdraw').click()
      await tid('trial-link-withdraw-confirm-btn').click()
      await tid('trial-link-withdraw-unknown').waitFor()
      ck(width, `U03 해제 throw → 「결과를 확인하지 못했어요」 · 해제됨 표기 없음(${label})`, /결과를 확인하지 못했어요/.test(await tid('trial-link-withdraw-unknown').innerText()) && (await tid('trial-link-withdrawn').count()) === 0)
      if (label === '아직 연결') await shot('15b-withdraw-unconfirmed')
      if (recs) await W((x) => { window.__Q__.result = [{ ok: true, records: x }] }, recs)
      await tid('trial-link-withdraw-check').click()
      await tid(expectId).waitFor()
      ck(width, `U03 해제 상태 확인 → ${label} · withdraw 1회 · 확인은 result`, (await wCalls()) === 1 && (await W(() => window.__CALLS__)).at(-1) === 'result', await W(() => window.__CALLS__))
    }

    // ── 7. U02 — 사용자 전환 · 언마운트 ──
    // 늦은 prepare 응답(A) → 사용자 B 로 전환 → 응답 도착: A 요약이 보이지 않는다
    await open('consent', () => { window.__HOLD__.prepare = true })
    await tid('trial-link-prepare').click()
    await tid('trial-link-busy').waitFor()
    await W(() => window.__SET_USER__('user-b'))
    await W(() => { window.__HOLD__.prepare = false; window.__RELEASE__?.() })
    await p.waitForTimeout(300)
    ck(width, 'U02 늦은 A prepare → B 화면에 A 요약 없음 · 새 시작 상태', (await tid('trial-link-summary').count()) === 0 && (await tid('trial-link-prepare').count()) === 1 && (await tid('trial-link-busy').count()) === 0)
    // 늦은 claim 응답(A) → B 전환: A 연결 성공 · A 기록이 보이지 않는다, result 호출도 없다
    await open('consent', () => { window.__HOLD__.claim = true })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-busy').waitFor()
    await W(() => window.__SET_USER__('user-b'))
    await W(() => { window.__HOLD__.claim = false; window.__RELEASE__?.() })
    await p.waitForTimeout(300)
    const afterSwitch = await p.locator('#root').innerText()
    ck(width, 'U02 늦은 A claim → B 화면에 A 성공 · A 기록 없음 · result 미호출', (await tid('trial-link-linked').count()) === 0 && (await tid('trial-link-record').count()) === 0 && !/연결했어요/.test(afterSwitch) && !(await W(() => window.__CALLS__)).includes('result') && (await tid('trial-link-prepare').count()) === 1, await W(() => window.__CALLS__))
    await shot('17-user-switch-b')
    // 로그아웃 → 비로그인 화면 · 연결 조작 없음
    await W(() => window.__SET_USER__(null))
    ck(width, 'U02 로그아웃 → 비로그인 안내 · 연결 조작 없음', (await tid('trial-link-signed-out').count()) === 1 && (await tid('trial-link-prepare').count()) === 0 && (await tid('trial-link-login').getAttribute('href')) === '/login?next=%2Ffit%2Flink')
    await W(() => window.__SET_USER__(null, true))
    ck(width, 'U02 사용자 확인 중 → 연결 조작 없음', (await tid('trial-link-viewer-loading').count()) === 1 && (await tid('trial-link-prepare').count()) === 0)
    // 대기 중 언마운트 → 늦은 응답이 오류 · 상태 변경을 만들지 않는다, 다시 마운트하면 새 시작
    await open('consent', () => { window.__HOLD__.claim = true })
    await tid('trial-link-prepare').click()
    await tid('trial-link-agree').check()
    await tid('trial-link-accept').click()
    await tid('trial-link-busy').waitFor()
    await W(() => window.__SET_MOUNTED__(false))
    await W(() => { window.__HOLD__.claim = false; window.__RELEASE__?.() })
    await p.waitForTimeout(300)
    const callsAfterUnmount = await W(() => window.__CALLS__)
    ck(width, 'U02 대기 중 언마운트 → 늦은 응답 뒤 result 미호출 · 추가 호출 없음', JSON.stringify(callsAfterUnmount) === '["prepare","claim"]', callsAfterUnmount)
    await W(() => window.__SET_MOUNTED__(true))
    ck(width, 'U02 다시 마운트 → 새 시작(이전 진행 상태 없음)', (await tid('trial-link-prepare').count()) === 1 && (await tid('trial-link-linked').count()) === 0)

    await toLinked(() => { window.__Q__.withdraw = [{ ok: false, code: 'link_other_account' }] })
    await tid('trial-link-withdraw').click()
    await tid('trial-link-withdraw-confirm-btn').click()
    await tid('trial-link-withdraw-refused').waitFor()
    ck(width, '다른 계정 연결 → 거부 안내 · 다시 시도 없음', (await tid('trial-link-withdraw-retry').count()) === 0 && (await tid('trial-link-withdrawn').count()) === 0)
    await shot('16-withdraw-refused')

    await toLinked(() => { window.__Q__.withdraw = [{ ok: false, code: 'link_withdrawn' }] })
    await tid('trial-link-withdraw').click()
    await tid('trial-link-withdraw-confirm-btn').click()
    await tid('trial-link-withdrawn').waitFor()
    ck(width, '이미 해제(link_withdrawn) → 「이미 해제돼 있어요」', (await tid('trial-link-withdrawn').getAttribute('data-replayed')) === '1')

    ck(width, '외부 요청 없음', net.length === 0, net)
    }
    // ── F02 — 로컬 종료(abandon): 브라우저 로컬 문구 · 전역 단정 없음 · 실패는 결과 불명 ──
    const toOtherAccount = async (abandonResp) => {
      await open('consent')
      await W((a) => { window.__Q__.claim = [{ ok: false, code: 'pending_other_account' }]; if (a !== undefined) window.__Q__.abandon = [a] }, abandonResp)
      await tid('trial-link-prepare').click()
      await tid('trial-link-agree').check()
      await tid('trial-link-accept').click()
      await tid('trial-link-error').waitFor()
    }
    await toOtherAccount()
    const exitBtn = tid('trial-link-abandon')
    ck(width, 'F02 pending_other_account → 끝내기 단추 문구 「이 브라우저에서 연결 흐름 끝내기」', (await exitBtn.innerText()).trim() === '이 브라우저에서 연결 흐름 끝내기', await exitBtn.innerText())
    await p.locator('body').click({ position: { x: 2, y: 2 } })
    let ff = await tabTo('trial-link-abandon')
    ck(width, 'F02 Tab → 끝내기 단추 초점 · 보이는 표시', ff?.testid === 'trial-link-abandon' && ff.focusVisible && ff.visible, ff)
    const exitH = await exitBtn.evaluate((e) => e.getBoundingClientRect().height)
    ck(width, 'F02 끝내기 단추 44px 이상', exitH >= 44, exitH)
    await shot('f02-1-exit-offer')
    await p.keyboard.press('Enter')
    await tid('trial-link-abandoned').waitFor()
    const done = await tid('trial-link-abandoned').innerText()
    ck(width, 'F02 끝내기 → abandon 1회 · 「이 브라우저의 체험 연결 흐름을 끝냈어요」 · 해제·삭제 아님 명시', (await W(() => window.__CALLS__)).filter((c) => c === 'abandon').length === 1 && /이 브라우저의 체험 연결 흐름을 끝냈어요/.test(done) && /해제하거나 지우지 않아요/.test(done), done)
    ck(width, 'F02 끝낸 화면에 전역 단정 없음', !GLOBAL_CLAIM.test(await p.locator('#root').innerText()), await p.locator('#root').innerText())
    await shot('f02-2-exited')

    for (const [label, resp] of [['throw', 'throw'], ['store_unavailable', { ok: false, code: 'store_unavailable' }]]) {
      await toOtherAccount(resp)
      await tid('trial-link-abandon').click()
      await tid('trial-link-unknown').waitFor()
      await p.waitForTimeout(300)
      const body = await p.locator('#root').innerText()
      ck(width, `F02 끝내기 ${label} → 결과 불명(op=abandon) · 끝냈어요 표기 없음 · 전역 단정 없음`, (await tid('trial-link-unknown').getAttribute('data-op')) === 'abandon' && (await tid('trial-link-abandoned').count()) === 0 && !/끝냈어요/.test(body) && !GLOBAL_CLAIM.test(body), body.slice(0, 300))
      ck(width, `F02 끝내기 ${label} → 자동 재전송 없음(abandon 1회)`, (await W(() => window.__CALLS__)).filter((c) => c === 'abandon').length === 1)
      if (label === 'throw') await shot('f02-3-exit-unknown')
      await tid('trial-link-check-status').click()
      await tid('trial-link-summary').waitFor()
      ck(width, `F02 ${label} 상태 확인 → prepare(읽기 재확인)만 · abandon 재전송 없음`, (await W(() => window.__CALLS__)).filter((c) => c === 'abandon').length === 1 && (await W(() => window.__CALLS__)).at(-1) === 'prepare', await W(() => window.__CALLS__))
    }
    ck(width, 'F02 외부 요청 없음', net.length === 0, net)
  } catch (e) {
    ck(width, '검사 실행', false, String(e?.stack ?? e).slice(0, 800))
  }
  ck(width, '페이지 오류 없음', errors.length === 0, errors.slice(0, 5))
  await ctx.close()
}
await browser.close()

const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const failed = results.filter((r) => !r.pass)
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim()
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'apps/web/src/components/textfit', 'apps/web/src/lib/textfit'], { cwd: root }).toString().trim()
fs.writeFileSync(path.join(here, ONLY ? `measurements-${ONLY}.json` : 'measurements.json'), JSON.stringify({
  only: ONLY,
  observed_at: new Date().toISOString(),
  head,
  ui_sources_dirty: Boolean(dirty),
  ui_sources_dirty_paths: dirty ? dirty.split('\n') : [],
  scope: 'isolated component harness; TrialLinkClient doubled; NOT real Auth/DB/route/usability',
  total: results.length,
  failed: failed.length,
  results,
  screenshots: shots.map((f) => ({ file: path.basename(f), sha256: sha(f) })),
}, null, 2))
console.log(`${results.length - failed.length}/${results.length} pass`)
for (const r of failed) console.log('FAIL', r.width, r.name, JSON.stringify(r.detail))
process.exit(failed.length ? 1 : 0)
