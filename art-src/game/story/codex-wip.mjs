// art-src/game/story/codex-wip.mjs
// 16회차 — Codex CLI 내장 이미지 생성으로 쪽 그림을 「그리기만」 한다(사용자 16회차 「codex 로 진행 · 한도 제한 두지 말고」).
// codex-gen.mjs(9회차)와 다른 점: 프롬프트 = 16회차 차례표와 같은 storyPrompt8 + 판정 목록(listText) · 그림은 story/_wip/<sid>/pN.rK.png ·
//   판정은 하지 않는다(두 판정 = Claude 하위 에이전트 + Gemini, pair.sh/decide.sh) · 스스로 정한 사용량 상한 없음 —
//   Codex 가 실제 한도 도달을 알리면(rate_limit_reached_type 또는 한도 문구) 새 생성을 멈춘다. 계정·프로젝트 추가·크레딧 구매 없음.
// 고침: 그 쪽의 가장 최근 판정(judge/story-… · judge/gemini/story-…)이 fail 이면 그 fix 를 붙인다.
// 같은 책 기준 쪽·원화가 아직 없으면 생길 때까지 기다린다(최대 --wait 분, 기본 120) — 없으면 그 쪽은 이번에 건너뛴다.
// 사용(art-src/game 에서): node story/codex-wip.mjs <page id>[,<page id>...] [--conc 3]
// 기록: story/codex-runs.jsonl 에 시도마다 한 줄(engine 'codex-cli image_generation (r16 wip)').
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ALL_PAGES, pageId } from './story-prompts.mjs'
import { refs8, storyPrompt8 } from './story-r8.mjs'
import { listText } from './story-r13-lists.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || '', '.codex')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
const ids = (argv.find((a, i) => !a.startsWith('--') && !['--conc', '--wait', '--fix'].includes(argv[i - 1])) || '').split(',').filter(Boolean)
const REDO = argv.includes('--redo')
const FIX = opt('--fix', '')
const CONC = Number(opt('--conc', 3))
const WAIT_MIN = Number(opt('--wait', 120))
const LOG = path.join(HERE, 'codex-runs.jsonl')
let stopReason = null

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])

export function usage(since = 0) {
  const files = walk(path.join(CX, 'sessions')).filter((f) => f.endsWith('.jsonl')).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => x.t >= since).sort((a, b) => b.t - a.t)
  for (const { f } of files.slice(0, 5)) {
    const m = [...fs.readFileSync(f, 'utf8').matchAll(/"rate_limits":(\{"limit_id".*?"rate_limit_reached_type":[^}]*\})/g)].pop()
    if (m) { try { const r = JSON.parse(m[1]); return { week: r.primary?.used_percent ?? null, reached: r.rate_limit_reached_type ?? null } } catch { /* 다음 파일 */ } }
  }
  return null
}
// 실제 한도 도달만 멈춤(스스로 정한 퍼센트 상한 없음)
const hardStop = (u, text = '') => (u?.reached ? `한도 도달(${u.reached})` : /usage limit reached|rate limit reached|You've hit your usage limit|exceeded your .*limit/i.test(text) ? '한도 도달 문구' : null)

function run(cmd, args, input) {
  return new Promise((resolve) => {
    const ch = spawn(cmd, args, { cwd: GAME, shell: true })
    let out = ''
    ch.stdout.on('data', (d) => { out += d })
    ch.stderr.on('data', (d) => { out += d })
    if (input !== undefined) { ch.stdin.write(input); ch.stdin.end() }
    ch.on('close', (code) => resolve({ code, out }))
  })
}

const judgeFiles = (sid, n) => [path.join(GAME, 'judge'), path.join(GAME, 'judge', 'gemini'), path.join(GAME, 'judge', 'codex')].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : [])
  .map((f) => ({ f: path.join(d, f), m: f.match(new RegExp(`^story-${sid}-p${n}-r(\\d+)\\.json$`)) })).filter((x) => x.m).map((x) => ({ f: x.f, k: Number(x.m[1]) })))
const verdict = (f) => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); const v = d.verdict ? d : Object.entries(d).find(([x]) => x !== '_meta')?.[1]; return v } catch { return null } }

function nextK(sid, n) {
  const dirs = [path.join(HERE, sid), path.join(HERE, '_wip', sid)]
  const ks = [...judgeFiles(sid, n).map((x) => x.k), ...dirs.flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : []).map((f) => f.match(new RegExp(`^p${n}\\.r(\\d+)\\.png$`))).filter(Boolean).map((m) => Number(m[1])))]
  return Math.max(0, ...ks) + 1
}
function lastFix(sid, n) {
  const js = judgeFiles(sid, n).sort((a, b) => b.k - a.k)
  if (!js.length) return ''
  const top = js[0].k
  return js.filter((x) => x.k === top).map((x) => verdict(x.f)).filter((v) => v && v.verdict !== 'pass' && v.fix).map((v) => v.fix).join(' ')
}
const passed = (sid, n) => fs.existsSync(path.join(HERE, sid, `p${n}.png`))

async function generate(p, k, fix) {
  const [sid, , n] = p
  const refs = refs8(p)
  const rel = `story/_wip/${sid}/p${n}.r${k}.png`
  fs.mkdirSync(path.join(HERE, '_wip', sid), { recursive: true })
  const names = refs.map((r, i) => `${i + 1}) ${path.basename(r)}`).join(', ')
  const body = storyPrompt8(p, fix ? `FIX FROM REVIEW: ${fix}` : '') + listText(sid, n)
  const prompt = `Use your built-in image generation tool exactly ONCE to create the picture described below. The attached images are the references, in this order: ${names}. Do not write code, do not run shell commands, do not create or edit files yourself; just generate the one image.\n\n${body}`
  const t0 = Date.now()
  const r = await run('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, ...refs.flatMap((f) => ['-i', path.join(GAME, f)]), '-'], prompt)
  const t1 = Date.now()
  // 동시 실행 결함(16회차 l12-u1 p2 r1 에 p3 의 왕이 들어옴): 「t0 뒤 가장 새 그림」은 다른 줄의 그림을 집는다 →
  //   이 실행의 세션 id 폴더(generated_images/<id>/)의 그림만 쓴다. id 를 못 찾으면 저장하지 않는다(추측 금지).
  const sid0 = r.out.match(/session id:\s*([0-9a-f-]{36})/i)?.[1]
  const imgs = sid0 ? walk(path.join(CX, 'generated_images', sid0)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => b.t - a.t) : []
  const after = usage(t0)
  let saved = null
  if (imgs.length) {
    const sharp = (await import('node:module')).createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
    const meta = await sharp(imgs[0].f).metadata()
    await sharp(imgs[0].f).png().toFile(path.join(GAME, rel))
    saved = { rel, w: meta.width, h: meta.height, images_made: imgs.length }
  }
  const row = { at: new Date(t0).toISOString(), id: pageId(p), k, engine: 'codex-cli image_generation (r16 wip)', gen_sec: +((t1 - t0) / 1000).toFixed(1), exit: r.code, saved, fix: fix || null, week_after: after?.week ?? null }
  fs.appendFileSync(LOG, JSON.stringify(row) + '\n')
  return { row, out: r.out, after }
}

async function page(id) {
  const p = ALL_PAGES.find((x) => pageId(x) === id)
  if (!p) return { id, error: '없는 쪽' }
  const [sid, , n] = p
  // --redo: 권 판정에서 떨어진 통과 쪽을 다시 그린다(--fix 문장을 붙임 · 통과본은 promote 가 새 통과본으로 바꿀 때까지 그대로)
  if (passed(sid, n) && !REDO) return { id, skipped: 'already-passed' }
  for (let w = 0; refs8(p).some((f) => !fs.existsSync(path.join(GAME, f))); w++) {
    if (w >= WAIT_MIN * 3 || stopReason) return { id, skipped: 'ref-missing', refs: refs8(p).filter((f) => !fs.existsSync(path.join(GAME, f))) }
    await new Promise((r) => setTimeout(r, 20000))
  }
  if (stopReason) return { id, stopped: stopReason }
  const k = nextK(sid, n)
  const g = await generate(p, k, [FIX, lastFix(sid, n)].filter(Boolean).join(' '))
  const hs = hardStop(g.after, g.out)
  if (hs) stopReason = hs
  return { id, k, saved: !!g.row.saved, gen_sec: g.row.gen_sec, week_after: g.row.week_after }
}

if (ids.length && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ start_week: usage()?.week ?? null, conc: CONC, n: ids.length }))
  const queue = [...ids]
  await Promise.all(Array.from({ length: CONC }, async () => { while (queue.length && !stopReason) { const id = queue.shift(); console.log(JSON.stringify(await page(id))) } }))
  const summary = { end_week: usage()?.week ?? null, stopped: stopReason, left: queue }
  console.log(JSON.stringify(summary))
  fs.appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), batch: ids, engine: 'r16 wip', ...summary }) + '\n')
}
