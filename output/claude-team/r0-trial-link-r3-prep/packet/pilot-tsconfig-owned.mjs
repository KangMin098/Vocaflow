// output/claude-team/r0-trial-link-pilot-r2-prep/packet/pilot-tsconfig-owned.mjs
//
// T-0374 P2 — 파일럿 소유 형제 tsconfig 만들기 · 추적 바이트 확인 · 소유 파일만 정리. start-server.r2.mjs 와 합성 시험이 같은 코드를 쓴다.
//   만들기: 바뀌지 않은 기본 tsconfig.json 을 읽어 같은 디렉터리에 tsconfig.pilot-<hex>.json 으로 배타적 생성(wx).
//           상대 경로는 같은 디렉터리라 그대로 유효하다. include 에 새 파일럿 dist/types 를 미리 넣어 Next 가 고칠 것이 없게 한다.
//   확인: 시작 전 · 시작 뒤 · 첫 컴파일 뒤 추적 바이트(tsconfig.json · next.config.mjs · next-env.d.ts)를 비교한다.
//         어긋나면 STOP — 안전한 상대 경로 · 해시만 남기고, git checkout/reset/restore 로 되돌리지 않는다.
//   정리: 이 실행이 만든 것으로 증명된 파일만(이름 · 해시 일치) 지운다. 재귀 · 공유 삭제 없음.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// packet copy: same helper names, defined here so the packet does not import from a moving worktree (must equal apps/web/scripts/pilot-tsconfig.mjs)
const pilotDistDir = (hex) => `.next-pilot-trial-link-${hex}`
const pilotTsconfigName = (hex) => `tsconfig.pilot-${hex}.json`

export const sha = (b) => createHash('sha256').update(b).digest('hex')
export const TRACKED = Object.freeze(['tsconfig.json', 'next.config.mjs', 'next-env.d.ts'])

/** 상대 경로 → sha256 | 'absent' */
export function snapshot(webDir, rels = TRACKED) {
  return Object.fromEntries(rels.map((rel) => {
    const f = path.join(webDir, rel)
    return [rel, fs.existsSync(f) ? sha(fs.readFileSync(f)) : 'absent']
  }))
}

/** 어긋난 항목 — [{ path, before, after }] */
export function deviations(before, after) {
  return Object.keys(before).filter((k) => before[k] !== after[k]).map((k) => ({ path: k, before: before[k], after: after[k] }))
}

/**
 * 파일럿 설정을 배타적으로 만든다. 기본 설정은 읽기만 한다.
 * @returns {{ name: string, dist_dir: string, sha256: string, base_sha256: string }}
 */
export function createPilotTsconfig({ webDir, hex }) {
  if (!/^[0-9a-f]{8}$/.test(hex)) throw new Error('BAD_HEX')
  const baseFile = path.join(webDir, 'tsconfig.json')
  const baseBytes = fs.readFileSync(baseFile)
  let base
  try {
    base = JSON.parse(baseBytes.toString('utf8'))
  } catch {
    throw new Error('BASE_TSCONFIG_NOT_PLAIN_JSON')
  }
  const dist = pilotDistDir(hex)
  const types = `${dist}/types/**/*.ts`
  const include = Array.isArray(base.include) ? [...base.include] : []
  if (!include.includes(types)) include.push(types)
  const name = pilotTsconfigName(hex)
  const body = JSON.stringify({ ...base, include }, null, 2) + '\n'
  fs.writeFileSync(path.join(webDir, name), body, { flag: 'wx' })
  // 기본 설정이 그 사이 바뀌지 않았는지
  if (sha(fs.readFileSync(baseFile)) !== sha(baseBytes)) throw new Error('BASE_TSCONFIG_CHANGED')
  return { name, dist_dir: dist, sha256: sha(body), base_sha256: sha(baseBytes) }
}

/**
 * 소유 증명된 파일만 지운다. owned: [{ rel, sha256 }] — 이름이 같은 디렉터리의 일반 파일이고 해시가 같을 때만.
 * @returns {{ removed: string[], kept: { rel: string, reason: string }[] }}
 */
export function cleanupOwned({ webDir, owned }) {
  const removed = []
  const kept = []
  for (const { rel, sha256 } of owned) {
    const full = path.join(webDir, rel)
    if (path.dirname(full) !== path.resolve(webDir) || rel.includes('/') || rel.includes('\\')) {
      kept.push({ rel, reason: 'not_same_directory' })
      continue
    }
    if (!fs.existsSync(full)) {
      kept.push({ rel, reason: 'absent' })
      continue
    }
    const st = fs.lstatSync(full)
    if (!st.isFile()) {
      kept.push({ rel, reason: 'not_regular_file' })
      continue
    }
    if (sha(fs.readFileSync(full)) !== sha256) {
      kept.push({ rel, reason: 'hash_changed_not_owned' })
      continue
    }
    fs.unlinkSync(full)
    removed.push(rel)
  }
  return { removed, kept }
}
