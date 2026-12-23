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
const items = JSON.parse(fs.readFileSync(path.join(HERE, '_prompts8.json'), 'utf8'))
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
