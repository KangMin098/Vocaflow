// scripts/kids/voice/queue/lock.mjs
// run 한 번에 하나만 — 잠금 파일(.run.lock, pid·시각). 2시간 넘은 잠금은 죽은 것으로 보고 넘겨받는다.
import fs from 'node:fs'
import path from 'node:path'

import { HERE } from './config.mjs'

export const LOCK_FILE = path.join(HERE, '.run.lock')
export const STALE_MS = 2 * 3600e3

/** 잠금 잡기. 반환 { ok:true, release } 또는 { ok:false, holder }. 시각·pid 주입(시험). */
export function acquireLock({ file = LOCK_FILE, now = () => new Date(), pid = process.pid, staleMs = STALE_MS } = {}) {
  const body = JSON.stringify({ pid, at: now().toISOString() })
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      fs.writeFileSync(file, body, { flag: 'wx' })
      return { ok: true, release: () => releaseLock({ file, pid }) }
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      let holder = null
      try { holder = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { /* 깨진 잠금 = 시각 모름 → 오래된 것으로 본다 */ }
      const at = Date.parse(holder?.at ?? '')
      if (attempt === 0 && (!Number.isFinite(at) || now().getTime() - at > staleMs)) { fs.rmSync(file, { force: true }); continue }
      return { ok: false, holder }
    }
  }
  return { ok: false, holder: null }
}

/** 자기 pid 의 잠금만 푼다. */
export function releaseLock({ file = LOCK_FILE, pid = process.pid } = {}) {
  try { if (JSON.parse(fs.readFileSync(file, 'utf8')).pid === pid) fs.rmSync(file, { force: true }) } catch { /* 없거나 깨짐 */ }
}
