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
const WEEK_STOP = Number(process.env.JUDGE_WEEK_STOP ?? 80) // 9회차 사용자 지시: Codex 는 판정에만, 주간 80% 에서 멈춤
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
  ch.on('close', (code) => {
    const v = code === 0 ? verdict(it, k) : null
    // 9회차: 작은 판정 모델(JUDGE_MODEL)이 떨어뜨린 시도는 기본 큰 모델로 한 번 더 본다 — 작은 모델이 「원화와 같아서 original 실패」처럼
    //   서로 어긋난 까닭으로 좋은 그림을 거듭 떨어뜨렸다(dress-up p1 r2~r4). 작은 모델 판정은 judge/…-rK.small.json 으로 남긴다.
    // 13회차: 쪽 판정은 작은 모델만(JUDGE_ESCALATE=0)이지만, 작은 모델이 fail 인데 고칠 점(fix)이 비어 있는 자기모순 판정(u2-p4 r2: 모든 항목 맞다면서 extra true)은 큰 모델로 한 번 본다
    const selfContra = v === 'fail' && (() => { try { const d = JSON.parse(fs.readFileSync(judgeFile(it, k), 'utf8')); return !Object.entries(d).find(([x]) => x !== '_meta')[1].fix } catch { return false } })()
    if (v === 'fail' && process.env.JUDGE_MODEL && (process.env.JUDGE_ESCALATE !== '0' || selfContra) && !fs.existsSync(judgeFile(it, k).replace(/\.json$/, '.small.json'))) {
      fs.renameSync(judgeFile(it, k), judgeFile(it, k).replace(/\.json$/, '.small.json'))
      log(`${it.id} r${k} → fail(작은 모델) · 큰 모델로 다시`)
      const ch2 = spawn('node', ['story/judge.mjs', it.id, String(k)], { cwd: GAME, shell: true, env: { ...process.env, JUDGE_MODEL: '' } })
      let out2 = ''
      ch2.stdout.on('data', (d) => { out2 += d })
      ch2.stderr.on('data', (d) => { out2 += d })
      ch2.on('close', (c2) => { running.delete(key); log(`${it.id} r${k} → ${c2 === 0 ? `${verdict(it, k) ?? '?'}(큰 모델)` : `error ${c2}: ${out2.slice(-200).replace(/\s+/g, ' ')}`}`) })
      return
    }
    running.delete(key)
    log(`${it.id} r${k} → ${code === 0 ? (v ?? '?') : `error ${code}: ${out.slice(-200).replace(/\s+/g, ' ')}`}`)
  })
}

log(`watch start · ${items.length} 쪽 · 동시 ${CONC}`)
// 시작할 때: 이번 차례의 쪽마다 마지막 판정이 작은 모델의 fail 이고 아직 큰 모델로 다시 보지 않았으면 큰 모델로 다시 본다(쪽마다 마지막 시도 하나만)
if (process.env.JUDGE_MODEL && process.env.JUDGE_ESCALATE !== '0') {
  for (const it of items) {
    let last = null
    for (let k = it.k0; k < it.k0 + 5; k++) if (fs.existsSync(judgeFile(it, k))) last = k
    if (last === null || verdict(it, last) !== 'fail') continue
    const meta = JSON.parse(fs.readFileSync(judgeFile(it, last), 'utf8'))._meta ?? {}
    if (!meta.model || meta.model === 'default' || fs.existsSync(judgeFile(it, last).replace(/\.json$/, '.small.json'))) continue
    const key = `${it.id}#${last}`
    running.add(key)
    fs.renameSync(judgeFile(it, last), judgeFile(it, last).replace(/\.json$/, '.small.json'))
    log(`${it.id} r${last} → fail(작은 모델, 앞서 판정) · 큰 모델로 다시`)
    const ch = spawn('node', ['story/judge.mjs', it.id, String(last)], { cwd: GAME, shell: true, env: { ...process.env, JUDGE_MODEL: '' } })
    ch.on('close', (c) => { running.delete(key); log(`${it.id} r${last} → ${c === 0 ? `${verdict(it, last) ?? '?'}(큰 모델)` : `error ${c}`}`) })
  }
}
// 13회차 규칙 3: 쪽은 작은 모델만(JUDGE_ESCALATE=0) · 책 한 권의 모든 쪽이 통과 그림을 가지면 큰 모델로 권 판정 한 번(book-judge.mjs, 같은 sha 면 건너뜀)
const { LOOK } = await import('./story-r13-lists.mjs')
const { ALL_PAGES } = await import('./story-prompts.mjs')
const booked = new Set()
const bookReady = (sid) => ALL_PAGES.filter((p) => p[0] === sid).every((p) => [path.join(HERE, sid, `p${p[2]}.png`), path.join(HERE, '_wip', sid, `p${p[2]}.png`)].some((f) => fs.existsSync(f)))
function bookJudge() {
  for (const sid of Object.keys(LOOK)) {
    if (booked.has(sid) || !bookReady(sid)) continue
    booked.add(sid)
    running.add(`book#${sid}`)
    log(`${sid} 권 판정 시작(큰 모델)`)
    const ch = spawn('node', ['story/book-judge.mjs', sid], { cwd: GAME, shell: true, env: { ...process.env, JUDGE_MODEL: '' } })
    let o = ''
    ch.stdout.on('data', (d) => { o += d })
    ch.stderr.on('data', (d) => { o += d })
    ch.on('close', (c) => { running.delete(`book#${sid}`); log(`${sid} 권 판정 → ${c === 0 ? o.trim().split('\n').pop() : `error ${c}: ${o.slice(-200).replace(/\s+/g, ' ')}`}`) })
  }
}
for (;;) {
  bookJudge()
  if (items.every(finished) && running.size === 0) { log('모든 쪽 끝(통과 또는 5번 실패)'); break }
  const wu = weekUsage()
  if (wu && (wu.reached || (wu.week ?? 0) >= WEEK_STOP)) { log(`Codex 한도로 판정 멈춤: ${wu.reached ? `도달 ${wu.reached}` : `주간 ${wu.week}% ≥ ${WEEK_STOP}%`}`); break }
  for (const it of items) {
    if (running.size >= CONC) break
    for (let k = it.k0; k < it.k0 + 5; k++) {
      const key = `${it.id}#${k}`
      if (running.has(key) || fs.existsSync(judgeFile(it, k)) || (tries.get(key) ?? 0) >= 3) continue
      const img = path.join(GAME, it.adir ?? path.join('story', it.sid), `p${it.n}.r${k}.png`) // 11회차: 작업 중 그림은 adir(story/_wip/<sid>)
      // 받는 중인 파일을 읽지 않도록 크기가 멈춘 뒤에 판정
      if (!fs.existsSync(img) || Date.now() - fs.statSync(img).mtimeMs < 5000) continue
      judge(it, k)
      break
    }
  }
  await new Promise((r) => setTimeout(r, 10000))
}
