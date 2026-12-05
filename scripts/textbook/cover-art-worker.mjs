// scripts/textbook/cover-art-worker.mjs
//
// 표지 그림 판 일꾼(COVER-IMAGE-WORKORDER 5절). 어드민이 쌓은 cover_art_orders(queued)를 원자적으로 집어
// 격리 임시 폴더에서 `codex exec`(프롬프트 stdin · 내장 image_gen)로 세로 2:3 후보 3장을 그리고,
// 임시 폴더의 plate-1..3.png 만 가져와 버킷 cover-art 에 올린 뒤 cover_art_candidates 를 쌓는다 → checking.
// 검사: scripts/textbook/cover-art-checks.mjs 의 runChecks(file, ctx) 를 동적 import(없으면 checking 에 둔다).
// 통과 1위를 cover_art_applied 에 provisional=true 로 임시 적용(기존 현재행은 superseded_at) → awaiting_pick.
// 통과 0 이면 1회 재그리기, 그래도 0 이면 held. 실패는 queued + last_error, 연속 3회면 held.
//
// 실행:
//   node scripts/textbook/cover-art-worker.mjs                 # 상주(동시 2 · 박동 30초)
//   node scripts/textbook/cover-art-worker.mjs --concurrency 1 --once
//   node scripts/textbook/cover-art-worker.mjs --dry-run --order <주문.json>   # DB 없이 실제 Codex 로 한 바퀴
// 옵션: --worker-id <id> · --dir <기록 폴더>(기본 scripts/textbook/cover-art-runs) · --poll <초>(기본 15)
// 환경: CODEX_BIN(없으면 Windows 는 npm 전역 codex.exe, 그 밖은 PATH 의 codex) · DB 는 _bank.mjs serviceDb.
// 기록: <dir>/codex-runs.jsonl 한 줄(주문 · 회차 · 세션 · 입력/출력 해시 · 걸린 초 · 종료 코드) + <dir>/runs/<run>/ 영수증.

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  PLATES, HEARTBEAT_MS, afterChecks, briefHash, bumpDaily, claimPatch, drawDecision, drawPrompt, drawnPatch,
  failurePatch, isPortrait23, lastRound, orderKey, pngSize, roundOf, sha256, storagePath,
} from './_cover-art-logic.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const argv = process.argv
const arg = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : null }
const flag = (n) => argv.includes(`--${n}`)

const DRY = flag('dry-run')
const ONCE = flag('once') || DRY
const CONCURRENCY = Math.max(1, Number(arg('concurrency') ?? 2))
const POLL_MS = Math.max(5, Number(arg('poll') ?? 15)) * 1000
const DIR = path.resolve(arg('dir') ?? path.join(HERE, 'cover-art-runs'))
const WORKER_ID = arg('worker-id') ?? `${os.hostname()}-${process.pid}`
const LOG = path.join(DIR, 'codex-runs.jsonl')
const nowIso = () => new Date().toISOString()
const say = (...a) => console.log(`[${nowIso()}] [${WORKER_ID}]`, ...a)

function codexBin() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN
  if (process.platform === 'win32' && process.env.APPDATA) {
    const exe = path.join(process.env.APPDATA, 'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe')
    if (fs.existsSync(exe)) return exe
  }
  return 'codex'
}

function readLog() {
  if (!fs.existsSync(LOG)) return []
  return fs.readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
}

async function loadSharp() {
  for (const base of [path.join(ROOT, 'apps/web/package.json'), path.join(ROOT, 'package.json')]) {
    try { return createRequire(base)('sharp') } catch { /* 없음 */ }
  }
  return null
}

async function loadChecks() {
  const file = path.join(HERE, 'cover-art-checks.mjs')
  if (!fs.existsSync(file)) return null
  const mod = await import(pathToFileURL(file).href)
  return typeof mod.runChecks === 'function' ? mod.runChecks : null
}

/** codex exec 를 격리 임시 폴더에서 한 번. 결과 파일만 읽어 돌려준다. */
function runCodex(order, round) {
  const run = randomUUID()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cover-art-'))
  const prompt = drawPrompt(order)
  const bin = codexBin()
  const args = ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', tmp, '--json', '-']
  const started = Date.now()
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd: tmp, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = '', spawnError = null
    const timer = setTimeout(() => child.kill(), 30 * 60 * 1000)
    child.stdout.on('data', (d) => { stdout += d })
    child.stderr.on('data', (d) => { stderr += d })
    child.on('error', (e) => { spawnError = e })
    child.stdin.end(prompt)
    child.on('close', (code) => {
      clearTimeout(timer)
      const seconds = Math.round((Date.now() - started) / 100) / 10
      let session = null
      for (const line of stdout.split(/\r?\n/)) { try { const e = JSON.parse(line); if (e.type === 'thread.started') session = e.thread_id } catch { /* 줄 아님 */ } }
      const plates = []
      for (let i = 1; i <= PLATES; i++) {
        const f = path.join(tmp, `plate-${i}.png`)
        if (!fs.existsSync(f)) continue
        const buf = fs.readFileSync(f)
        const size = pngSize(buf)
        if (!size) continue
        plates.push({ plate: i, buf, ...size, bytes: buf.length, sha256: sha256(buf) })
      }
      const receiptDir = path.join(DIR, 'runs', run)
      fs.mkdirSync(receiptDir, { recursive: true })
      fs.writeFileSync(path.join(receiptDir, 'prompt.txt'), prompt)
      fs.writeFileSync(path.join(receiptDir, 'stdout.jsonl'), stdout)
      fs.writeFileSync(path.join(receiptDir, 'stderr.log'), stderr)
      for (const p of plates) fs.writeFileSync(path.join(receiptDir, `r${round}-plate-${p.plate}.png`), p.buf)
      const exit = spawnError ? 127 : (code ?? 1)
      const rec = {
        at: nowIso(), run, worker: WORKER_ID, order: order.id ?? null, key: orderKey(order), round, session, bin, args,
        exit, error: spawnError?.message ?? (exit ? stderr.slice(-500) : null), seconds,
        input_sha256: sha256(prompt), stdout_sha256: sha256(stdout),
        outputs: plates.map((p) => ({ plate: p.plate, sha256: p.sha256, width: p.width, height: p.height, bytes: p.bytes })),
        dry_run: DRY,
      }
      fs.mkdirSync(DIR, { recursive: true })
      fs.appendFileSync(LOG, JSON.stringify(rec) + '\n')
      fs.rmSync(tmp, { recursive: true, force: true })
      resolve({ rec, plates, receiptDir })
    })
  })
}

async function draw(order, round) {
  const { rec, plates, receiptDir } = await runCodex(order, round)
  if (rec.exit !== 0) throw new Error(`codex 종료 ${rec.exit}: ${rec.error ?? ''}`.trim())
  if (!plates.length) throw new Error('codex 가 plate-*.png 를 남기지 않았다')
  const bad = plates.filter((p) => !isPortrait23(p))
  if (bad.length) say(`경고: 2:3 아님 ${bad.map((p) => `${p.plate}=${p.width}x${p.height}`).join(' ')}`)
  return { rec, plates, receiptDir }
}

async function check(runChecks, file, ctx) {
  if (!runChecks) return null
  const r = await runChecks(file, ctx)
  return { passed: Boolean(r?.passed), checks: r ?? {} }
}

// ───────────── dry-run: DB 없이 로컬 주문 JSON 으로 한 바퀴 ─────────────
async function dryRun() {
  const file = arg('order')
  if (!file) { console.error('--dry-run 에는 --order <주문.json> 이 필요하다'); process.exit(2) }
  const o = JSON.parse(fs.readFileSync(file, 'utf8'))
  const order = { id: o.id ?? `dry-${randomUUID()}`, status: 'queued', attempts: 0, consecutive_failures: 0, ...o }
  order.brief_hash ??= briefHash(order.brief, order.grammar_version)
  if (readLog().some((r) => r.key === orderKey(order) && r.exit === 0 && r.outputs?.length)) {
    say(`이미 그린 주문(${orderKey(order)}) — 다시 그리지 않는다. 새로 그리려면 브리프를 바꾼다.`)
    return
  }
  const runChecks = await loadChecks()
  const cands = []
  for (let round = 0; ; round++) {
    say(`그리기 회차 ${round} 시작 — ${order.target_kind}/${order.target_key}`)
    let drawn
    try { drawn = await draw(order, round) } catch (e) {
      const p = failurePatch(order, e, nowIso()); Object.assign(order, p)
      say(`실패 → ${p.status}: ${p.last_error}`); return
    }
    say(`회차 ${round}: ${drawn.plates.length}장 · ${drawn.rec.seconds}초 (장당 ${(drawn.rec.seconds / drawn.plates.length).toFixed(1)}초) · 세션 ${drawn.rec.session}`)
    for (const p of drawn.plates) {
      const f = path.join(drawn.receiptDir, `r${round}-plate-${p.plate}.png`)
      const c = { run_log: { round, plate: p.plate, run: drawn.rec.run }, ...(await check(runChecks, f, { order, round, plate: p.plate })) }
      c.passed ??= null
      cands.push(c)
      say(`  plate-${p.plate}: ${p.width}x${p.height} ${p.bytes}B sha ${p.sha256.slice(0, 12)} → ${storagePath(order, round, p.plate)} · 검사 ${c.passed == null ? '없음(checking 유지)' : c.passed ? '통과' : '불통과'}`)
    }
    const next = afterChecks(cands)
    say(`다음: ${next.action}${next.status ? ` → ${next.status}` : ''}`)
    if (next.action !== 'redraw') break
  }
}

// ───────────── DB 상주 ─────────────
async function main() {
  const { serviceDb } = await import('./_bank.mjs')
  const db = await serviceDb()
  const runChecks = await loadChecks()
  const sharp = await loadSharp()
  say(`일꾼 기동 · 동시 ${CONCURRENCY} · 검사 ${runChecks ? '있음' : '없음(checking 유지)'} · 썸네일 ${sharp ? 'sharp' : '없음'} · codex ${codexBin()}`)
  let daily = { day: nowIso().slice(0, 10), count: 0 }
  let busy = 0
  const beat = async (note) => {
    const { error } = await db.from('cover_art_workers').upsert({ worker_id: WORKER_ID, heartbeat_at: nowIso(), state: busy ? 'drawing' : 'idle', drawn_today: daily.count, note: note ?? null })
    if (error) say(`박동 실패: ${error.message}`)
  }
  await beat('start')
  const hb = setInterval(() => beat(), HEARTBEAT_MS)

  const must = ({ data, error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); return data }
  const candidatesOf = async (id) => must(await db.from('cover_art_candidates').select('*').eq('order_id', id).order('created_at'), '후보 읽기')

  async function claim() {
    const rows = must(await db.from('cover_art_orders').select('id').eq('status', 'queued').order('created_at').limit(10), '대기 주문 읽기')
    for (const { id } of rows) {
      const got = must(await db.from('cover_art_orders').update(claimPatch(WORKER_ID, nowIso())).eq('id', id).eq('status', 'queued').select(), '집기')
      if (got?.length) return got[0]
    }
    return null
  }

  async function settle(order) {
    if (!runChecks) return
    const cands = await candidatesOf(order.id)
    for (const c of cands.filter((x) => x.passed == null)) {
      const tmp = path.join(os.tmpdir(), `cover-art-check-${c.id}.png`)
      const { data, error } = await db.storage.from('cover-art').download(c.storage_path)
      if (error) throw new Error(`내려받기: ${error.message}`)
      fs.writeFileSync(tmp, Buffer.from(await data.arrayBuffer()))
      try {
        const r = await check(runChecks, tmp, { order, round: roundOf(c), plate: c.run_log?.plate, candidate_id: c.id })
        must(await db.from('cover_art_candidates').update({ passed: r.passed, checks: r.checks }).eq('id', c.id), '검사 기록')
        Object.assign(c, r)
      } finally { fs.rmSync(tmp, { force: true }) }
    }
    const next = afterChecks(cands)
    if (next.action === 'stay') return
    if (next.action === 'apply') {
      const t = nowIso()
      must(await db.from('cover_art_applied').update({ superseded_at: t }).eq('target_kind', order.target_kind).eq('target_key', order.target_key).is('superseded_at', null), '기존 적용 내리기')
      must(await db.from('cover_art_applied').insert({ target_kind: order.target_kind, target_key: order.target_key, candidate_id: next.candidate.id, provisional: true }), '임시 적용')
    }
    const patch = { status: next.status, updated_at: nowIso(), claimed_by: null, claimed_at: null }
    if (next.hold_reason) patch.hold_reason = next.hold_reason
    must(await db.from('cover_art_orders').update(patch).eq('id', order.id), '상태 갱신')
    say(`${order.id}: ${next.action} → ${next.status}`)
  }

  async function work(order) {
    const cands = await candidatesOf(order.id)
    const decision = drawDecision(order, cands)
    if (decision === 'skip-done') return
    if (decision === 'skip-drawn') {
      must(await db.from('cover_art_orders').update({ status: 'checking', updated_at: nowIso() }).eq('id', order.id), '상태 갱신')
      return settle(order)
    }
    const round = lastRound(cands) + 1
    try {
      const { rec, plates } = await draw(order, round)
      for (const p of plates) {
        const sp = storagePath(order, round, p.plate)
        const up = await db.storage.from('cover-art').upload(sp, p.buf, { contentType: 'image/png', upsert: false })
        if (up.error && !/exists/i.test(up.error.message)) throw new Error(`올리기: ${up.error.message}`)
        let thumb = null
        if (sharp) {
          const tb = await sharp(p.buf).resize({ width: 256 }).webp({ quality: 80 }).toBuffer()
          thumb = storagePath(order, round, p.plate, true)
          const tu = await db.storage.from('cover-art').upload(thumb, tb, { contentType: 'image/webp', upsert: true })
          if (tu.error) { say(`썸네일 올리기 실패(원본은 유지): ${tu.error.message}`); thumb = null }
        }
        must(await db.from('cover_art_candidates').insert({
          order_id: order.id, storage_path: sp, thumb_path: thumb, width: p.width, height: p.height, bytes: p.bytes, file_sha256: p.sha256,
          run_log: { round, plate: p.plate, run: rec.run, session: rec.session, seconds: rec.seconds, exit: rec.exit, input_sha256: rec.input_sha256, worker: WORKER_ID },
        }), '후보 적재')
      }
      daily = bumpDaily(daily, nowIso().slice(0, 10), plates.length)
      must(await db.from('cover_art_orders').update(drawnPatch(order, nowIso())).eq('id', order.id), '상태 갱신')
      say(`${order.id}: ${plates.length}장 · ${rec.seconds}초 → checking`)
    } catch (e) {
      const p = failurePatch(order, e, nowIso())
      const r = await db.from('cover_art_orders').update(p).eq('id', order.id)
      say(`${order.id}: 실패 → ${p.status} (${p.last_error})${r.error ? ` · 기록 실패 ${r.error.message}` : ''}`)
      return
    }
    await settle(order)
  }

  // checking 에 남은 주문(검사 모듈이 나중에 생긴 경우)도 정리한다.
  if (runChecks) {
    const left = must(await db.from('cover_art_orders').select('*').eq('status', 'checking'), 'checking 읽기')
    for (const o of left) await settle(o).catch((e) => say(`${o.id}: 검사 정리 실패 ${e.message}`))
  }

  let stop = false
  process.on('SIGINT', () => { stop = true; say('멈춤 요청 — 진행 중인 그리기를 마치고 나간다') })
  const slots = Array.from({ length: CONCURRENCY }, async () => {
    while (!stop) {
      let order = null
      try { order = await claim() } catch (e) { say(e.message) }
      if (!order) { if (ONCE) return; await new Promise((r) => setTimeout(r, POLL_MS)); continue }
      busy++
      try { await work(order) } catch (e) { say(`${order.id}: ${e.message}`) } finally { busy-- }
    }
  })
  await Promise.all(slots)
  clearInterval(hb)
  await beat('stopped')
  daily.count && say(`오늘 그린 수 ${daily.count}`)
}

if (DRY) await dryRun()
else await main()
