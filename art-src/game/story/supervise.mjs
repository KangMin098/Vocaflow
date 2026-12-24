// art-src/game/story/supervise.mjs
// 9회차 감시 — 그림 생성(ChatGPT 웹 탭)·받기(recv)·판정(r8-watch, Codex 는 판정에만)을 지킨다.
//   · recv(8765)·판정 감시기가 비정상으로 끝나면 10초 뒤 다시 띄운다(판정 감시기가 「모든 쪽 끝」이나 「Codex 한도」로 끝나면 다시 띄우지 않는다).
//   · 탭 심장박동: 탭이 1분마다 recv 에 story/__beat_<탭이름> 을 묻는다(story/.beat/<탭>.json). 생성할 쪽이 남았는데 어느 탭이든
//     마지막 박동이 BEAT_DEAD_MIN(기본 6)분을 넘으면 「TAB_DEAD <탭> <분>」을 1분마다 찍는다 — 이 줄을 감시하는 Claude 세션(Monitor)이
//     크롬 탭을 다시 열고 _tab9.min.js 를 넣어 __run9 를 다시 건다. 박동이 끊기고 다시 띄울 때까지 10분 안이 목표다.
//     크롬 확장(Claude in Chrome)만 탭을 조작할 수 있어 이 스크립트가 탭을 직접 열지는 못한다 — 그 사실을 숨기지 않는다.
// 사용(art-src/game 에서): PROMPTS=_prompts9.json JUDGE_MODEL=gpt-6-luna node story/supervise.mjs
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const DEAD_MIN = Number(process.env.BEAT_DEAD_MIN ?? 6)
const PROMPTS = process.env.PROMPTS || '_prompts9.json'
const say = (s) => console.log(`${new Date().toISOString().slice(11, 19)} ${s}`)

function keep(name, args, { doneRe } = {}) {
  let stopped = false
  const start = () => {
    const ch = spawn('node', args, { cwd: GAME, env: process.env })
    let tail = ''
    const onData = (d) => { tail = (tail + d).slice(-400) }
    ch.stdout.on('data', onData)
    ch.stderr.on('data', onData)
    ch.on('close', (code) => {
      if (doneRe && doneRe.test(tail)) { stopped = true; say(`${name} 끝: ${tail.trim().split('\n').pop()}`); return }
      say(`${name} 종료(code ${code}) — 10초 뒤 다시 띄움 · ${tail.trim().split('\n').pop() ?? ''}`)
      setTimeout(start, 10000)
    })
    say(`${name} 시작 pid ${ch.pid}`)
  }
  start()
  return () => stopped
}

// recv 가 이미 떠 있으면(다른 셸) 그대로 쓴다
const recvUp = await fetch('http://127.0.0.1:8765/file?path=story/__beat_supervisor').then(() => true, () => false)
if (!recvUp) keep('recv', ['tools/recv.mjs'])
else say('recv 이미 떠 있음 — 그대로 씀')
const judgeDone = keep('판정감시', ['story/r8-watch.mjs', '3'], { doneRe: /모든 쪽 끝|Codex 한도로 판정 멈춤/ })

const items = JSON.parse(fs.readFileSync(path.join(HERE, PROMPTS), 'utf8'))
const verdict = (it, k) => { try { return Object.entries(JSON.parse(fs.readFileSync(path.join(GAME, 'judge', `story-${it.sid}-p${it.n}-r${k}.json`), 'utf8'))).find(([x]) => x !== '_meta')[1].verdict } catch { return null } }
const left = () => items.filter((it) => { for (let k = it.k0; k < it.k0 + 5; k++) { const v = verdict(it, k); if (v === 'pass') return false; if (!v) return true } return false })

setInterval(() => {
  const rest = left()
  if (!rest.length && judgeDone()) { say('모든 쪽 끝 — 감시 종료'); process.exit(0) }
  const dir = path.join(HERE, '.beat')
  const beats = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'supervisor.json').map((f) => ({ tab: f.slice(0, -5), ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) })) : []
  for (const b of beats) {
    const min = (Date.now() - b.t) / 60000
    if (!b.done && rest.length && min >= DEAD_MIN) say(`TAB_DEAD ${b.tab} ${min.toFixed(1)}분 — 남은 쪽 ${rest.length}`)
  }
}, 60000)
say(`감시 시작 · ${PROMPTS} ${items.length}쪽 · 탭 박동 ${DEAD_MIN}분 넘으면 TAB_DEAD`)
