// output/claude-team/arcade-key-guard/harness/run.mjs — node run.mjs dist|dist-base  (mounted Chromium counterexamples, T-0480)
// Each case runs on a fresh page: setup with plain keys → one ignorable key → observe whether an answer/judgement happened.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const { chromium } = createRequire(path.resolve(here, '../../../../apps/web/package.json'))('@playwright/test')
const which = process.argv[2] || 'dist'
const dir = path.join(here, which)
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); return } s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); s.end(b) }) }).listen(0)
const port = srv.address().port
const browser = await chromium.launch()
const results = []; let fail = 0
const check = (name, cond) => { results.push({ name, pass: !!cond }); if (!cond) fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name) }
async function open(game) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.goto(`http://127.0.0.1:${port}/?game=${game}`)
  await p.waitForFunction(() => document.body.innerText.length > 40)
  await p.waitForTimeout(300)
  await p.evaluate(() => document.activeElement?.blur?.())
  return p
}
const body = (p) => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
const selCount = (p) => p.evaluate(() => (document.querySelector('.sr-count')?.textContent?.match(/(\d+)칸/) || [])[1] ?? null)
const silentGraded = async (p) => !(await body(p)).includes('판정 확정')
const ghostAnswered = async (p) => /구간 전진|정답은 /.test(await body(p))
const lexHolding = async (p) => /의 뜻은\?/.test(await body(p))
const lexAppraised = async (p) => !(await lexHolding(p))
const synth = (p, key, init) => p.evaluate(([key, init]) => window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === 'Enter' ? 'Enter' : 'Digit' + key, bubbles: true, ...init })), [key, init])
const wait = (p, ms = 250) => p.waitForTimeout(ms)

async function kase(name, game, setup, act, observe, expectHappened) {
  const p = await open(game)
  await setup(p); await wait(p)
  await act(p); await wait(p, 350)
  check(name, (await observe(p)) === expectHappened)
  await p.close()
}
const none = async () => {}
const pick1 = async (p) => { await p.keyboard.press('1') }
const ghostStart = async (p) => { await p.keyboard.press('Enter'); await wait(p, 500) }

// SilentRule — 1~9 toggle tiles, Enter submits the judgement
await kase('silent: Ctrl+1 does not toggle a tile', 'silent', none, (p) => p.keyboard.press('Control+1'), async (p) => (await selCount(p)) !== '0', false)
await kase('silent: plain 1 toggles a tile (control)', 'silent', none, pick1, async (p) => (await selCount(p)) !== '0', true)
await kase('silent: Ctrl+Enter does not submit the judgement', 'silent', pick1, (p) => p.keyboard.press('Control+Enter'), silentGraded, false)
await kase('silent: Alt+Enter does not submit the judgement', 'silent', pick1, (p) => p.keyboard.press('Alt+Enter'), silentGraded, false)
await kase('silent: auto-repeat Enter does not submit the judgement', 'silent', pick1, (p) => synth(p, 'Enter', { repeat: true }), silentGraded, false)
await kase('silent: plain Enter submits the judgement (control)', 'silent', pick1, (p) => p.keyboard.press('Enter'), silentGraded, true)
// GhostRace — Enter starts the lap, 1~5 answer
await kase('ghost: Alt+1 does not answer', 'ghost', ghostStart, (p) => p.keyboard.press('Alt+1'), ghostAnswered, false)
await kase('ghost: Ctrl+2 does not answer', 'ghost', ghostStart, (p) => p.keyboard.press('Control+2'), ghostAnswered, false)
await kase('ghost: auto-repeat 1 does not answer', 'ghost', ghostStart, (p) => synth(p, '1', { repeat: true }), ghostAnswered, false)
await kase('ghost: plain 1 answers (control)', 'ghost', ghostStart, pick1, ghostAnswered, true)
// LexiconEstate — 1~n holds a card, then 1~4 appraises (answers) it
await kase('lexicon: Alt+1 does not hold a card', 'lexicon', none, (p) => p.keyboard.press('Alt+1'), lexHolding, false)
await kase('lexicon: plain 1 holds a card (control)', 'lexicon', none, pick1, lexHolding, true)
await kase('lexicon: Meta+1 does not appraise a held card', 'lexicon', pick1, (p) => p.keyboard.press('Meta+1'), lexAppraised, false)
await kase('lexicon: auto-repeat 1 does not appraise a held card', 'lexicon', pick1, (p) => synth(p, '1', { repeat: true }), lexAppraised, false)
await kase('lexicon: plain 1 appraises a held card (control)', 'lexicon', pick1, pick1, lexAppraised, true)

await browser.close(); srv.close()
fs.writeFileSync(path.join(here, '..', `mounted-${which}.json`), JSON.stringify({ build: which, viewport: '1280x900', results }, null, 2) + '\n')
console.log(fail ? `FAILED ${fail}/${results.length}` : `PASSED ${results.length}/${results.length}`)
process.exit(fail ? 1 : 0)
