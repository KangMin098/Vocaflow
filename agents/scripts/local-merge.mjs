#!/usr/bin/env node
// agents/scripts/local-merge.mjs
// TASK 없는 로컬 통합 — 검증한 커밋 SHA 하나를 main 워크트리에 `git merge --no-ff` 한다.
// 잠금 획득 결과를 **코드에서** 확인한 뒤에만 merge 한다. 옛 절차(`lock.mjs acquire … | tail -1 && git merge`)는
// pipe 가 acquire 실패를 삼켜 잠금 없이 merge 했다(2026-10-27 실측). 셸·pipe 없이 execFile argv 로만 git 을 부른다.
//
// 사용: node agents/scripts/local-merge.mjs <full-sha> --agent <name> [--pid <live agent pid>] [-m <message>] [--preserve-untracked <repo-relative-path>]...
//   대상은 이 스크립트가 있는 워크트리이며 중앙 dev-mode 의 LOCAL_FAST main_worktree 와 같아야 한다. CLI 는 AGENT_LOCK_FILE 을
//   받지 않는다. localMerge() 직접 호출(회귀)도 대상이 git 루트이고 잠금이 그 루트의 .agent-lock 일 때만 진행한다.
// 종료: 0 통합됨/이미 포함 · 2 사전 조건 실패(merge 0회) · 3 잠금 실패·소유 변경(merge 0회) · 4 merge 실패(상태 보존·잠금 유지) · 5 잠금 해제 실패 · 64 대상·설정·사용법

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import * as lock from './lock.mjs'
import { ROOT, isMain } from './lib.mjs'

const LOCK_NAME = '.agent-lock'
const IN_PROGRESS = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'BISECT_LOG']

function gitIn(repo, args) {
  return gitRaw(repo, args).trim()
}

function gitRaw(repo, args) {
  const out = execFileSync('git', ['--no-optional-locks', ...args], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
  const text = out.toString('utf8')
  if (!Buffer.from(text, 'utf8').equals(out)) throw new Error('Git 경로를 UTF-8로 확정할 수 없다')
  return text
}

/** 비교용 정규 경로 — 8.3 짧은 이름(ADMINI~1)·대소문자·구분자 차이를 없앤다. 없는 파일은 부모를 정규화한다. */
function canon(p) {
  const abs = path.resolve(p)
  const real = (q) => fs.realpathSync.native(q)
  try {
    return real(abs).toLowerCase()
  } catch {
    return path.join(real(path.dirname(abs)), path.basename(abs)).toLowerCase()
  }
}

function tryGit(repo, args) {
  try {
    return { ok: true, out: gitIn(repo, args) }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() }
  }
}

function identity(p, directory = false) {
  const st = fs.lstatSync(p, { bigint: true })
  if (st.isSymbolicLink() || (directory ? !st.isDirectory() : !(st.isFile() || st.isDirectory()))) throw new Error(`일반 경로가 아니다: ${p}`)
  return { real: fs.realpathSync.native(p), dev: String(st.dev), ino: String(st.ino), ...(directory ? {} : { size: String(st.size), mtime: String(st.mtimeNs), ctime: String(st.ctimeNs) }) }
}

function pathsAt(repo, sha) {
  const raw = gitRaw(repo, ['ls-tree', '-r', '-z', '--name-only', sha])
  if (raw && !raw.endsWith('\0')) throw new Error('Git tree 경로가 완전하지 않다')
  return raw ? raw.slice(0, -1).split('\0') : []
}

function related(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase()
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/')
}

function preservedPaths(repo, requested) {
  if (!Array.isArray(requested)) throw new Error('preserveUntracked 는 명시 경로 배열이어야 한다')
  const root = fs.realpathSync.native(repo)
  const seen = []
  return requested.map((p) => {
    if (typeof p !== 'string' || !p || p.includes('\0') || p.includes('\\') || path.posix.isAbsolute(p) || path.win32.isAbsolute(p) || p.split('/').some((s) => !s || s === '.' || s === '..' || /[:]|[. ]$/.test(s)) || path.posix.normalize(p) !== p)
      throw new Error(`정규 저장소 상대 경로가 아니다: ${JSON.stringify(p)}`)
    if (p.split('/').some((s) => ['.git', LOCK_NAME, LOCK_NAME + '.mutex'].includes(s.toLowerCase())) || seen.some((s) => related(s, p))) throw new Error(`보존 경로 중복·별칭·보호 경로: ${p}`)
    seen.push(p)
    const parents = []; let target = root
    for (const segment of p.split('/')) {
      target = path.join(target, segment)
      const id = identity(target)
      if (path.relative(root, id.real).split(path.sep).join('/') !== p.split('/').slice(0, parents.length + 1).join('/')) throw new Error(`보존 경로 별칭·외부 경로: ${p}`)
      parents.push(id)
    }
    return { path: p, parents }
  })
}

function statusEntries(raw) {
  if (raw && !raw.endsWith('\0')) throw new Error('Git status 경로가 완전하지 않다')
  const fields = raw ? raw.slice(0, -1).split('\0') : []
  const entries = []
  for (let i = 0; i < fields.length; i++) {
    const row = fields[i]
    if (row.length < 4 || row[2] !== ' ') throw new Error('Git status 형식을 확정할 수 없다')
    const entry = { code: row.slice(0, 2), path: row.slice(3) }
    if (/[RC]/.test(entry.code)) {
      if (++i >= fields.length) throw new Error('Git rename 경로가 없다')
      entry.from = fields[i]
    }
    if (entry.code === '??' && entry.path === LOCK_NAME) continue
    entries.push(entry)
  }
  return entries
}

/** NUL status와 명시 보존 경로의 메타데이터만 읽는다. 보존 디렉터리 안을 순회하거나 내용을 읽지 않는다. */
export function snapshot(repo, { preserveUntracked = [], sha } = {}) {
  const branch = tryGit(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  const head = tryGit(repo, ['rev-parse', 'HEAD'])
  const gitDir = tryGit(repo, ['rev-parse', '--absolute-git-dir'])
  if (!gitDir.ok) throw new Error('git-dir 를 읽지 못했다')
  const busy = IN_PROGRESS.filter((f) => {
    try { fs.lstatSync(path.join(gitDir.out, f)); return true } catch (e) { if (e.code === 'ENOENT') return false; throw e }
  })
  const entries = statusEntries(gitRaw(repo, ['status', '--porcelain=v1', '-z', '--untracked-files=normal']))
  const preserved = preservedPaths(repo, preserveUntracked)
  const trackedRaw = gitRaw(repo, ['ls-files', '--cached', '-z'])
  if (trackedRaw && !trackedRaw.endsWith('\0')) throw new Error('추적 경로가 완전하지 않다')
  const tracked = trackedRaw ? trackedRaw.slice(0, -1).split('\0') : []
  const indexPath = path.resolve(repo, gitIn(repo, ['rev-parse', '--git-path', 'index']))
  const indexIdentity = identity(indexPath)
  const indexHash = crypto.createHash('sha256').update(fs.readFileSync(indexPath)).digest('hex')
  const trees = [...(head.ok ? pathsAt(repo, head.out) : []), ...(sha ? pathsAt(repo, sha) : [])]
  // ignored 제어 파일도 merge가 덮어쓸 수 있다. acquire 전에 현재 index/tree와 대상 tree 모두 차단한다.
  if ([...tracked, ...trees].some((p) => [LOCK_NAME, `${LOCK_NAME}.mutex`].some((control) => related(p, control))))
    throw new Error('잠금·보조 잠금 경로가 현재 index/tree 또는 대상 tree의 추적 경로와 충돌한다')
  for (const p of preserved) {
    if ([...tracked, ...trees].some((t) => related(p.path, t))) throw new Error(`보존 경로가 현재/대상 추적 경로와 충돌한다: ${p.path}`)
  }
  const dirty = entries.filter((e) => e.code !== '??' || !preserved.some((p) => {
    const file = e.path.replace(/\/$/, '')
    return file === p.path || file.startsWith(p.path + '/')
  })).map((e) => `${e.code} ${e.path}`)
  return { branch: branch.ok ? branch.out : null, head: head.ok ? head.out : null, dirty, busy,
    entries, preserved, rootIdentity: identity(repo, true), gitIdentity: identity(gitDir.out, true), indexIdentity, indexHash, trees }
}

function preconditions(s) {
  if (s.branch !== 'main') return `대상 브랜치가 main 이 아니다(${s.branch ?? 'detached'})`
  if (!s.head) return 'HEAD 를 읽지 못했다'
  if (s.busy.length) return `진행 중인 git 작업이 있다: ${s.busy.join(', ')}`
  if (s.dirty.length) return `미커밋 변경이 있다(${s.dirty.length}줄): ${s.dirty.slice(0, 3).join(' | ')}`
  return null
}

/**
 * 통합 본체. deps.afterAcquire 는 회귀용 훅(잠금 획득 직후 상태를 바꿔 재확인이 막는지 본다).
 * 반환 { code, msg, mainSha? , merged? }
 */
export function localMerge({ repo = ROOT, sha, agent, pid, message, preserveUntracked = [], afterAcquire, configPath } = {}) {
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) return { code: 64, msg: `전체 40자 SHA 를 준다(받은 값: ${sha ?? '없음'})` }
  if (!agent) return { code: 64, msg: '--agent 가 필요하다' }
  if (!Number.isInteger(pid) || pid <= 0) return { code: 64, msg: '살아 있는 에이전트 pid 를 찾지 못했다(--pid 로 줄 수 있다)' }

  // 대상은 git 워크트리 **루트**여야 하고, 잠금은 그 루트의 .agent-lock 이어야 한다 —
  // 하위 디렉터리를 대상으로 주면 git 은 상위 루트를 merge 하므로 별도 잠금으로 우회된다(Codex 재리뷰 2026-10-27)
  const top = tryGit(repo, ['rev-parse', '--show-toplevel'])
  const same = (a, b) => canon(a) === canon(b)
  if (!top.ok || !same(top.out, repo)) return { code: 64, msg: `대상(${repo})이 git 워크트리 루트가 아니다(${top.out}) — merge 0회` }
  if (!same(lock.LOCK_FILE, path.join(repo, LOCK_NAME)))
    return { code: 64, msg: `잠금 파일(${lock.LOCK_FILE})이 대상 워크트리(${repo})의 ${LOCK_NAME} 가 아니다 — merge 0회` }

  const commit = tryGit(repo, ['cat-file', '-t', sha])
  if (!commit.ok || commit.out !== 'commit') return { code: 2, msg: `대상 저장소에 커밋 ${sha} 가 없다` }

  const getSnapshot = () => {
    const topNow = tryGit(repo, ['rev-parse', '--show-toplevel'])
    if (!topNow.ok || !same(topNow.out, repo) || !same(lock.LOCK_FILE, path.join(repo, LOCK_NAME))) throw new Error('대상 루트·잠금 경로가 바뀌었다')
    if (configPath) {
      const cfg = configuredMain(configPath)
      if (!cfg.ok || !same(repo, cfg.main)) throw new Error('설정된 main_worktree 가 바뀌었다')
    }
    return snapshot(repo, { preserveUntracked, sha })
  }
  let before
  try { before = getSnapshot() } catch (e) { return { code: 2, msg: `통합 보류(merge 0회): ${e.message}` } }
  const bad = preconditions(before)
  if (bad) return { code: 2, msg: `통합 보류(merge 0회): ${bad}` }

  const got = lock.acquire(agent, pid)
  if (!got.ok) return { code: 3, msg: `통합 보류(merge 0회) — 잠금 실패: ${got.msg}` }

  let keepLock = false
  let r
  let acquiredIdentity
  const ownsAcquiredLock = () => {
    try {
      const cur = lock.read()
      return acquiredIdentity && lock.state(cur) === 'held' && cur.agent === agent && cur.pid === pid && lock.alive(pid) &&
        JSON.stringify(cur) === JSON.stringify(got.lock) && JSON.stringify(identity(lock.LOCK_FILE)) === JSON.stringify(acquiredIdentity)
    } catch { return false }
  }
  try {
    acquiredIdentity = identity(lock.LOCK_FILE)
    r = (() => {
      afterAcquire?.()
      const after = getSnapshot()
      const bad2 = preconditions(after)
      if (bad2) return { code: 2, msg: `통합 보류(merge 0회) — 잠금 뒤 재확인 실패: ${bad2}` }
      if (after.head !== before.head) return { code: 2, msg: `통합 보류(merge 0회) — 잠금 사이 HEAD 가 바뀌었다(${before.head} → ${after.head})` }
      if (JSON.stringify(after) !== JSON.stringify(before)) return { code: 2, msg: '통합 보류(merge 0회) — 잠금 사이 경로·상태·보존 파일의 동일성이 바뀌었다' }

      // merge 직전 — 잠금이 아직 내 것인지(다른 세션 --force 인수·고아 정리 뒤 재획득 등)
      if (!ownsAcquiredLock()) {
        keepLock = true // 내 것이 아니면 놓지도 않는다
        return { code: 3, msg: '통합 보류(merge 0회) — 잠금이 더 이상 획득한 내 잠금이 아니다' }
      }

      if (JSON.stringify(getSnapshot()) !== JSON.stringify(after)) return { code: 2, msg: '통합 보류(merge 0회) — merge 직전 상태·경로가 바뀌었다' }
      if (!ownsAcquiredLock()) { keepLock = true; return { code: 3, msg: '통합 보류(merge 0회) — merge 직전 잠금 소유가 바뀌었다' } }
      if (tryGit(repo, ['merge-base', '--is-ancestor', sha, after.head]).ok)
        return { code: 0, msg: `이미 포함됨: ${sha} ⊂ main ${after.head}`, mainSha: after.head, merged: false }

      const m = tryGit(repo, ['merge', '--no-ff', '--no-edit', ...(message ? ['-m', message] : []), sha])
      if (!m.ok) {
        // 충돌·실패는 자동 abort/reset 하지 않는다 — 소유자가 그 상태에서 해결한다. 잠금도 놓지 않는다(그 사이 남이 쓰지 않게).
        keepLock = true
        return { code: 4, msg: `merge 실패 — 상태를 그대로 두고 잠금을 유지한다(해결 뒤 lock.mjs release ${agent}):\n${m.out}` }
      }
      const mainSha = gitIn(repo, ['rev-parse', 'HEAD'])
      return { code: 0, msg: `통합됨: ${sha} → main ${mainSha}`, mainSha, merged: true }
    })()
  } catch (e) {
    r = { code: 2, msg: `통합 보류(merge 0회) — 상태를 확정하지 못했다: ${e.message}` }
  } finally {
    if (!keepLock && !ownsAcquiredLock()) {
      keepLock = true
      r = { ...(r ?? {}), code: 3, msg: `${r?.msg ?? '중단'}\n획득한 잠금의 소유를 확정하지 못해 잠금을 보존한다` }
    }
    if (!keepLock) {
      const rel = lock.release(agent, pid)
      if (!rel.ok) r = { ...(r ?? { merged: false }), code: 5, msg: `${r?.msg ?? '중단'}\n잠금 해제 실패: ${rel.msg}`, releaseFailed: true }
    }
  }
  return r
}

/** CLI 대상은 중앙 dev-mode 의 LOCAL_FAST main_worktree 와 같아야 한다(임의 저장소·잠금 경로로 우회 금지). */
export function configuredMain(cfgPath = process.env.VFC_DEV_MODE_FILE || 'D:/workspace/Vocaflow-AI-Control/config/dev-mode.json') {
  try {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))
    if (cfg.mode !== 'LOCAL_FAST' || !cfg.main_worktree) return { ok: false, msg: `dev-mode 가 LOCAL_FAST 가 아니거나 main_worktree 가 없다(${cfg.mode})` }
    return { ok: true, main: path.resolve(cfg.main_worktree) }
  } catch (e) {
    return { ok: false, msg: `dev-mode 설정을 읽지 못했다: ${e.message}` }
  }
}

function main() {
  const argv = process.argv.slice(2)
  const flag = (n) => {
    const i = argv.indexOf(n)
    return i === -1 ? undefined : argv[i + 1]
  }
  const preserveUntracked = []
  const values = new Set(['--agent', '--pid', '-m', '--preserve-untracked'])
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    if (values.has(argv[i])) {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) { console.error(`값이 없다: ${argv[i]}`); process.exit(64) }
      if (argv[i] === '--preserve-untracked') preserveUntracked.push(argv[i + 1])
      i++
    } else if (argv[i].startsWith('-')) { console.error(`알 수 없는 옵션: ${argv[i]}`); process.exit(64) }
    else positional.push(argv[i])
  }
  const sha = positional.length === 1 ? positional[0] : undefined
  const fail = (code, msg) => {
    console.error(msg)
    process.exit(code)
  }
  const cfg = configuredMain()
  if (!cfg.ok) fail(64, `통합 보류(merge 0회): ${cfg.msg}`)
  if (canon(ROOT) !== canon(cfg.main))
    fail(64, `통합 보류(merge 0회): 이 스크립트의 워크트리(${ROOT})가 main_worktree(${cfg.main})가 아니다 — main_worktree 의 사본으로 실행한다`)
  if (process.env.AGENT_LOCK_FILE) fail(64, '통합 보류(merge 0회): CLI 는 AGENT_LOCK_FILE 을 받지 않는다(대상 워크트리의 .agent-lock 만 쓴다)')
  const agent = flag('--agent')
  const pidArg = flag('--pid')
  // 기본은 조상에서 찾은 살아 있는 에이전트 pid(옛 pid 를 계속 넣지 않게). --pid 는 그 값이 살아 있을 때만 acquire 가 받는다.
  const pid = pidArg !== undefined ? Number(pidArg) : agent ? lock.findAgentPid(agent) : null
  const r = localMerge({ repo: ROOT, sha, agent, pid: pid ?? NaN, message: flag('-m'), preserveUntracked, configPath: process.env.VFC_DEV_MODE_FILE || 'D:/workspace/Vocaflow-AI-Control/config/dev-mode.json' })
  ;(r.code ? console.error : console.log)(r.msg)
  process.exit(r.code)
}

if (isMain(import.meta.url)) main()
