// art-src/game/story/r8-watch.mjs
// 8회차 판정 감시 — ChatGPT 탭이 받은 시도 그림(story/<sid>/p<n>.r<k>.png) 중 판정 파일이 없는 것을 찾아
// judge.mjs(만들지 않은 Codex CLI, ai_review)로 판정한다. 동시에 최대 CONC 개(기본 3). 원화 원본 쪽이 통과하면 judge.mjs 가 masters/ 로 복사한다.
// 사용(art-src/game 에서): node story/r8-watch.mjs [CONC]  · 모든 쪽이 통과했거나 5번 실패하면 끝난다 · 재실행 안전(판정 파일이 있으면 건너뜀).
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const CONC = Number(process.argv[2] ?? 3)
// 9회차: PROMPTS=_prompts9.json 으로 남은 쪽 차례표를 감시. 판정 모델은 JUDGE_MODEL 환경값(예 gpt-6-luna)이 judge.mjs 로 넘어간다.
const items = JSON.parse(fs.readFileSync(path.join(HERE, process.env.PROMPTS || '_prompts8.json'), 'utf8'))
// 판정도 Codex 사용량을 쓴다 — 세션 기록의 rate_limits 가 한도 도달이거나 주간 JUDGE_WEEK_STOP%(기본 90) 이상이면 새 판정을 멈춘다
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || '', '.codex')
const WEEK_STOP = Number(process.env.JUDGE_WEEK_STOP ?? 90)
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])
function weekUsage() {
  const fl = walk(path.join(CX, 'sessions')).filter((f) => f.endsWith('.jsonl')).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, 3)
  for (const { f } of fl) {
    const m = [...fs.readFileSync(f, 'utf8').matchAll(/"rate_limits":(\{"limit_id".*?"rate_limit_reached_type":[^}]*\})/g)].pop()
    if (m) { try { const r = JSON.parse(m[1]); return { week: [r.primary, r.secondary].find((x) => x?.window_minutes >= 10000)?.used_percent ?? null, reached: r.rate_limit_reached_type } } catch { /* 다음 */ } }
  }
  return null
}
const running = new Set()
const tries = new Map()
const log = (s) => { const line = `${new Date().toISOString().slice(11, 19)} ${s}`; console.log(line); fs.appendFileSync(path.join(HERE, '.r8-watch.log'), line + '\n') }
const judgeFile = (it, k) => path.join(GAME, 'judge', `story-${it.sid}-p${it.n}-r${k}.json`)
const verdict = (it, k) => { try { const d = JSON.parse(fs.readFileSync(judgeFile(it, k), 'utf8')); return Object.entries(d).find(([x]) => x !== '_meta')[1].verdict } catch { return null } }
const finished = (it) => { for (let k = it.k0; k < it.k0 + 5; k++) { const v = verdict(it, k); if (v === 'pass') return true; if (!v) return false } return true }

function judge(it, k) {
  const key = `${it.id}#${k}`
  running.add(key)
  tries.set(key, (tries.get(key) ?? 0) + 1)
  const ch = spawn('node', ['story/judge.mjs', it.id, String(k)], { cwd: GAME, shell: true })
  let out = ''
  ch.stdout.on('data', (d) => { out += d })
  ch.stderr.on('data', (d) => { out += d })
  ch.on('close', (code) => { running.delete(key); log(`${it.id} r${k} → ${code === 0 ? (verdict(it, k) ?? '?') : `error ${code}: ${out.slice(-200).replace(/\s+/g, ' ')}`}`) })
}

log(`watch start · ${items.length} 쪽 · 동시 ${CONC}`)
for (;;) {
  if (items.every(finished) && running.size === 0) { log('모든 쪽 끝(통과 또는 5번 실패)'); break }
  const wu = weekUsage()
  if (wu && (wu.reached || (wu.week ?? 0) >= WEEK_STOP)) { log(`Codex 한도로 판정 멈춤: ${wu.reached ? `도달 ${wu.reached}` : `주간 ${wu.week}% ≥ ${WEEK_STOP}%`}`); break }
  for (const it of items) {
    if (running.size >= CONC) break
    for (let k = it.k0; k < it.k0 + 5; k++) {
      const key = `${it.id}#${k}`
      if (running.has(key) || fs.existsSync(judgeFile(it, k)) || (tries.get(key) ?? 0) >= 3) continue
      const img = path.join(HERE, it.sid, `p${it.n}.r${k}.png`)
      // 받는 중인 파일을 읽지 않도록 크기가 멈춘 뒤에 판정
      if (!fs.existsSync(img) || Date.now() - fs.statSync(img).mtimeMs < 5000) continue
      judge(it, k)
      break
    }
  }
  await new Promise((r) => setTimeout(r, 10000))
}
