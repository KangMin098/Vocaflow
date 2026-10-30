// agents/scripts/__tests__/local-merge.test.mjs
// 잠금 결과를 코드에서 확인한 뒤에만 merge 하는지 — 잠금 실패·dirty·HEAD 바뀜은 merge 0회, 정상은 정확한 SHA, 실패는 상태 보존.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'local-merge-'))
// 잠금은 대상 워크트리 루트의 .agent-lock 이어야 한다 — 모든 fixture 를 같은 경로에 다시 만든다
const REPO = path.join(tmp, 'repo')
const LOCK = path.join(REPO, '.agent-lock')
process.env.AGENT_LOCK_FILE = LOCK
const { localMerge } = await import('../local-merge.mjs')

function removeTemp(target) {
  const absolute = path.resolve(target)
  const relative = path.relative(tmp, absolute)
  assert.ok(relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative)), `temporary fixture boundary: ${absolute}`)
  fs.rmSync(absolute, { recursive: true, force: true })
}

const g = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** main 에 커밋 하나, feature 에 커밋 하나인 저장소 — feature SHA 를 돌려준다. */
function fixture({ conflict = false, incoming = 'b.txt' } = {}) {
  const repo = REPO
  removeTemp(repo)
  fs.mkdirSync(repo)
  g(repo, 'init', '-q', '-b', 'main')
  g(repo, 'config', 'user.email', 't@t')
  g(repo, 'config', 'user.name', 't')
  g(repo, 'config', 'core.autocrlf', 'false')
  fs.writeFileSync(path.join(repo, 'a.txt'), 'base\n')
  g(repo, 'add', 'a.txt')
  g(repo, 'commit', '-q', '-m', 'base')
  g(repo, 'checkout', '-q', '-b', 'feat')
  const target = path.join(repo, conflict ? 'a.txt' : incoming)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, 'feat\n')
  g(repo, 'add', '-A')
  g(repo, 'commit', '-q', '-m', 'feat')
  const sha = g(repo, 'rev-parse', 'HEAD')
  g(repo, 'checkout', '-q', 'main')
  if (conflict) {
    fs.writeFileSync(path.join(repo, 'a.txt'), 'main\n')
    g(repo, 'commit', '-q', '-am', 'main side')
  }
  return { repo, sha, head: g(repo, 'rev-parse', 'HEAD') }
}

let holder
before(() => {
  holder = spawn(process.execPath, ['-e', 'setTimeout(()=>{},60000)'], { stdio: 'ignore' })
})
after(() => {
  holder.kill()
  removeTemp(tmp)
})

const me = { agent: 'claude', pid: process.pid }

test('정상: 정확한 SHA 를 --no-ff 로 합치고 자기 잠금을 놓는다', () => {
  const { repo, sha, head } = fixture()
  const r = localMerge({ repo, sha, ...me })
  assert.equal(r.code, 0, r.msg)
  assert.equal(r.merged, true)
  assert.equal(r.mainSha, g(repo, 'rev-parse', 'HEAD'))
  assert.equal(g(repo, 'rev-parse', 'HEAD^1'), head)
  assert.equal(g(repo, 'rev-parse', 'HEAD^2'), sha)
  assert.equal(fs.existsSync(LOCK), false)
  // 다시 부르면 이미 포함 — merge 하지 않는다
  const again = localMerge({ repo, sha, ...me })
  assert.equal(again.code, 0)
  assert.equal(again.merged, false)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), r.mainSha)
})

test('남의 잠금: merge 0회 · 그 잠금은 그대로', () => {
  const { repo, sha, head } = fixture()
  const other = JSON.stringify({ agent: 'codex', pid: holder.pid, host: os.hostname(), branch: 'x', started_at: 't' })
  fs.writeFileSync(LOCK, other)
  try {
    const r = localMerge({ repo, sha, ...me })
    assert.equal(r.code, 3, r.msg)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.readFileSync(LOCK, 'utf8'), other)
  } finally {
    fs.rmSync(LOCK, { force: true })
  }
})

test('죽은/잘못된 pid: 잠금 실패로 merge 0회', () => {
  const { repo, sha, head } = fixture()
  const r = localMerge({ repo, sha, agent: 'claude', pid: 999999 })
  assert.equal(r.code, 3, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('dirty · main 아님 · 짧은 SHA: merge 0회, 잠금 시도 없음', () => {
  const { repo, sha, head } = fixture()
  fs.writeFileSync(path.join(repo, 'a.txt'), 'dirty\n')
  assert.equal(localMerge({ repo, sha, ...me }).code, 2)
  g(repo, 'checkout', '-q', '--', 'a.txt')
  g(repo, 'checkout', '-q', 'feat')
  assert.equal(localMerge({ repo, sha, ...me }).code, 2)
  g(repo, 'checkout', '-q', 'main')
  assert.equal(localMerge({ repo, sha: sha.slice(0, 9), ...me }).code, 64)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  assert.equal(fs.existsSync(LOCK), false)
})

test('잠금 사이 HEAD 바뀜 · dirty: merge 0회, 잠금은 놓는다', () => {
  const { repo, sha } = fixture()
  const r = localMerge({
    repo, sha, ...me,
    afterAcquire: () => {
      fs.writeFileSync(path.join(repo, 'c.txt'), 'x\n')
      g(repo, 'add', 'c.txt')
      g(repo, 'commit', '-q', '-m', 'drift')
    },
  })
  assert.equal(r.code, 2, r.msg)
  assert.match(r.msg, /HEAD/)
  assert.equal(g(repo, 'log', '-1', '--format=%s'), 'drift')
  assert.equal(fs.existsSync(LOCK), false)

  const r2 = localMerge({ repo, sha, ...me, afterAcquire: () => fs.writeFileSync(path.join(repo, 'a.txt'), 'dirty\n') })
  assert.equal(r2.code, 2, r2.msg)
  assert.equal(g(repo, 'log', '-1', '--format=%s'), 'drift')
})

test('merge 충돌: abort/reset 하지 않고 상태·잠금을 보존한다', () => {
  const { repo, sha, head } = fixture({ conflict: true })
  const r = localMerge({ repo, sha, ...me })
  assert.equal(r.code, 4, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  assert.ok(fs.existsSync(path.join(repo, '.git', 'MERGE_HEAD')))
  assert.equal(JSON.parse(fs.readFileSync(LOCK, 'utf8')).pid, process.pid)
  g(repo, 'merge', '--abort')
  fs.rmSync(LOCK, { force: true })
})

test('다른 워크트리의 잠금: 대상이 잠금 파일의 워크트리가 아니면 merge 0회 · 기존 잠금 보존', () => {
  const { sha } = fixture()
  const other = path.join(tmp, 'other')
  removeTemp(other)
  fs.cpSync(REPO, other, { recursive: true })
  const held = JSON.stringify({ agent: 'codex', pid: holder.pid, host: os.hostname(), branch: 'x', started_at: 't' })
  fs.writeFileSync(path.join(other, '.agent-lock'), held)
  const otherHead = g(other, 'rev-parse', 'HEAD')
  const r = localMerge({ repo: other, sha, ...me })
  assert.equal(r.code, 64, r.msg)
  assert.equal(g(other, 'rev-parse', 'HEAD'), otherHead)
  assert.equal(fs.readFileSync(path.join(other, '.agent-lock'), 'utf8'), held)
  assert.equal(fs.existsSync(LOCK), false)
})

test('잠금 이름과 같은 다른 경로의 파일은 dirty 로 남는다', () => {
  const { repo, sha, head } = fixture()
  fs.mkdirSync(path.join(repo, 'sub'))
  fs.writeFileSync(path.join(repo, 'sub', '.agent-lock'), 'x\n')
  const r = localMerge({ repo, sha, ...me })
  assert.equal(r.code, 2, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('하위 디렉터리를 대상으로 주면 거부(상위 루트 merge 우회 차단)', () => {
  const { repo, head } = fixture()
  const r = localMerge({ repo: path.join(repo, '.git'), sha: head, ...me })
  assert.equal(r.code, 64, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('획득 뒤 잠금 소유가 바뀌면 merge 0회 · 그 잠금은 놓지 않는다', () => {
  const { repo, sha, head } = fixture()
  const held = JSON.stringify({ agent: 'codex', pid: holder.pid, host: os.hostname(), branch: 'x', started_at: 't' })
  const r = localMerge({ repo, sha, ...me, afterAcquire: () => fs.writeFileSync(LOCK, held) })
  assert.equal(r.code, 3, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  assert.equal(fs.readFileSync(LOCK, 'utf8'), held)
  fs.rmSync(LOCK, { force: true })
})

test('CLI: AGENT_LOCK_FILE 이 있거나 main_worktree 가 아니면 merge 0회', () => {
  const { sha } = fixture()
  const cli = path.resolve(import.meta.dirname, '../local-merge.mjs')
  const run = (env) => {
    try {
      execFileSync(process.execPath, [cli, sha, '--agent', 'claude', '--pid', String(process.pid)], { env: { ...process.env, ...env }, stdio: 'pipe' })
      return 0
    } catch (e) {
      return e.status
    }
  }
  const cfg = path.join(tmp, 'dev-mode.json')
  fs.writeFileSync(cfg, JSON.stringify({ mode: 'LOCAL_FAST', main_worktree: path.join(tmp, 'nowhere') }))
  assert.equal(run({ VFC_DEV_MODE_FILE: cfg }), 64)
  fs.writeFileSync(cfg, JSON.stringify({ mode: 'GITHUB', main_worktree: path.resolve(import.meta.dirname, '../../..') }))
  assert.equal(run({ VFC_DEV_MODE_FILE: cfg, AGENT_LOCK_FILE: '' }), 64)
})

test('기본값은 미추적 파일·디렉터리를 계속 거부한다', () => {
  const { repo, sha, head } = fixture()
  fs.writeFileSync(path.join(repo, 'Codex cli ID.txt'), 'foreign\n')
  fs.mkdirSync(path.join(repo, 'foreign'))
  fs.writeFileSync(path.join(repo, 'foreign', 'file'), 'untouched')
  const r = localMerge({ repo, sha, ...me })
  assert.equal(r.code, 2, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  assert.equal(fs.existsSync(LOCK), false)
})

test('명시한 unrelated 파일·디렉터리와 ignored 자식 바이트를 그대로 보존한다', () => {
  const { repo, sha } = fixture()
  const name = '외부 "기록" file.txt'
  // Windows 파일명에는 큰따옴표를 쓸 수 없다. 공백·한국어는 두 OS 모두 NUL 경로로 검증한다.
  const file = process.platform === 'win32' ? '외부 기록 file.txt' : name
  const bytes = Buffer.from([0, 255, 13, 10, 42])
  fs.writeFileSync(path.join(repo, file), bytes)
  fs.mkdirSync(path.join(repo, 'foreign'))
  fs.writeFileSync(path.join(repo, 'foreign', 'ordinary'), 'ordinary')
  fs.writeFileSync(path.join(repo, 'foreign', 'ignored'), bytes)
  fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), '\nforeign/ignored\n')
  const r = localMerge({ repo, sha, ...me, preserveUntracked: [file, 'foreign'] })
  assert.equal(r.code, 0, r.msg)
  assert.equal(r.merged, true)
  assert.deepEqual(fs.readFileSync(path.join(repo, file)), bytes)
  assert.deepEqual(fs.readFileSync(path.join(repo, 'foreign', 'ignored')), bytes)
  assert.equal(g(repo, 'ls-files', '--', file, 'foreign'), '')
})

for (const [incoming, preserved] of [['keep', 'keep'], ['keep/child', 'keep'], ['keep', 'keep/child'], ['KEEP/child', 'keep']]) {
  test(`대상 tree의 같은/조상/자식/Windows 대소문자 충돌 차단: ${incoming} vs ${preserved}`, () => {
    const { repo, sha, head } = fixture({ incoming })
    const target = path.join(repo, preserved)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    if (preserved === 'keep' && incoming.includes('/')) {
      fs.mkdirSync(target)
      fs.writeFileSync(path.join(target, 'ignored'), 'original bytes')
      fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), '\nkeep/\n')
    } else fs.writeFileSync(target, 'original bytes')
    const r = localMerge({ repo, sha, ...me, preserveUntracked: [preserved] })
    assert.equal(r.code, 2, r.msg)
    assert.match(r.msg, /충돌/)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.existsSync(LOCK), false)
  })
}

test('명시 경로 밖 미추적 경로·tracked 수정은 계속 차단한다', () => {
  const { repo, sha, head } = fixture()
  fs.writeFileSync(path.join(repo, 'keep'), 'foreign')
  fs.writeFileSync(path.join(repo, 'other'), 'not allowed')
  assert.equal(localMerge({ repo, sha, ...me, preserveUntracked: ['keep'] }).code, 2)
  fs.rmSync(path.join(repo, 'other'))
  fs.writeFileSync(path.join(repo, 'a.txt'), 'tracked dirty')
  assert.equal(localMerge({ repo, sha, ...me, preserveUntracked: ['keep'] }).code, 2)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('추적 파일/조상·중복·대소문자 별칭·비정규·외부 경로 거부', () => {
  const { repo, sha, head } = fixture()
  fs.writeFileSync(path.join(repo, 'keep'), 'foreign')
  for (const preserveUntracked of [['a.txt'], ['keep', 'keep'], ['keep', 'KEEP'], ['../outside'], [path.join(tmp, 'outside')], ['./keep'], ['keep/'], ['keep//child'], ['keep/../keep'], ['keep\\child'], ['.git'], ['.agent-lock']]) {
    const r = localMerge({ repo, sha, ...me, preserveUntracked })
    assert.equal(r.code, 2, `${JSON.stringify(preserveUntracked)}: ${r.msg}`)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  }
})

test('심볼릭 링크·junction 경로와 그 자식은 거부한다', () => {
  const { repo, sha, head } = fixture()
  const outside = path.join(tmp, 'outside')
  fs.mkdirSync(outside, { recursive: true })
  fs.writeFileSync(path.join(outside, 'child'), 'outside bytes')
  fs.symlinkSync(outside, path.join(repo, 'link'), process.platform === 'win32' ? 'junction' : 'dir')
  for (const p of ['link', 'link/child']) {
    const r = localMerge({ repo, sha, ...me, preserveUntracked: [p] })
    assert.equal(r.code, 2, r.msg)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  }
  assert.equal(fs.readFileSync(path.join(outside, 'child'), 'utf8'), 'outside bytes')
})

test('잠금 뒤 미추적 집합·보존 파일 identity 변경은 차단한다', () => {
  for (const change of ['added', 'modified', 'replaced']) {
    const { repo, sha, head } = fixture()
    const file = path.join(repo, 'keep')
    fs.writeFileSync(file, 'foreign')
    const r = localMerge({ repo, sha, ...me, preserveUntracked: ['keep'], afterAcquire() {
      if (change === 'added') fs.writeFileSync(path.join(repo, 'unexpected'), 'new')
      if (change === 'modified') fs.appendFileSync(file, 'modified')
      if (change === 'replaced') { fs.renameSync(file, path.join(repo, 'old-keep')); fs.writeFileSync(file, 'foreign') }
    } })
    assert.equal(r.code, 2, `${change}: ${r.msg}`)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.existsSync(LOCK), false)
  }
})

test('동일 owner/pid여도 획득 잠금 내용 교체는 거부하고 새 잠금을 놓지 않는다', () => {
  const { repo, sha, head } = fixture()
  const r = localMerge({ repo, sha, ...me, afterAcquire() {
    const current = JSON.parse(fs.readFileSync(LOCK, 'utf8'))
    fs.writeFileSync(LOCK, JSON.stringify({ ...current, marker: 'replacement' }))
  } })
  assert.equal(r.code, 3, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
  assert.equal(JSON.parse(fs.readFileSync(LOCK, 'utf8')).marker, 'replacement')
  fs.rmSync(LOCK)
})

test('진행 중 Git 작업은 명시 보존 옵션과 무관하게 차단한다', () => {
  for (const marker of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge']) {
    const { repo, sha, head } = fixture()
    fs.writeFileSync(path.join(repo, 'keep'), 'foreign')
    const file = path.join(repo, '.git', marker)
    if (marker === 'rebase-merge') fs.mkdirSync(file)
    else fs.writeFileSync(file, head+'\n')
    const r = localMerge({ repo, sha, ...me, preserveUntracked: ['keep'] })
    assert.equal(r.code, 2, r.msg)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.existsSync(LOCK), false)
  }
})

test('설정 main 경로가 잠금 사이 교체되면 merge 0회', () => {
  const { repo, sha, head } = fixture()
  const cfg = path.join(tmp, 'drift-config.json')
  fs.writeFileSync(cfg, JSON.stringify({ mode: 'LOCAL_FAST', main_worktree: repo }))
  const r = localMerge({ repo, sha, ...me, configPath: cfg, afterAcquire() {
    fs.writeFileSync(cfg, JSON.stringify({ mode: 'LOCAL_FAST', main_worktree: path.join(tmp, 'other') }))
  } })
  assert.equal(r.code, 2, r.msg)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('status가 깨끗한 index-only 플래그 변경도 잠금 뒤 차단한다', () => {
  const { repo, sha, head } = fixture()
  const r = localMerge({ repo, sha, ...me, afterAcquire() {
    g(repo, 'update-index', '--assume-unchanged', 'a.txt')
    assert.equal(g(repo, 'status', '--porcelain', '--untracked-files=no'), '')
  } })
  assert.equal(r.code, 2, r.msg)
  assert.match(r.msg, /동일성/)
  assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
})

test('추적된 루트 잠금 파일은 획득 전에 거부하여 원본을 보존한다', () => {
  const { repo, sha } = fixture()
  fs.writeFileSync(LOCK, 'tracked lock bytes')
  g(repo, 'add', '.agent-lock')
  g(repo, 'commit', '-q', '-m', 'tracked lock')
  const r = localMerge({ repo, sha, ...me })
  assert.equal(r.code, 2, r.msg)
  assert.equal(fs.readFileSync(LOCK, 'utf8'), 'tracked lock bytes')
})

test('CLI 반복 보존 옵션은 임시 main에서만 두 경로를 보존해 통합한다', () => {
  const { repo, sha } = fixture()
  const scripts = path.join(repo, 'agents', 'scripts')
  fs.mkdirSync(scripts, { recursive: true })
  for (const name of ['local-merge.mjs', 'lock.mjs', 'lib.mjs']) fs.copyFileSync(path.resolve(import.meta.dirname, '..', name), path.join(scripts, name))
  g(repo, 'add', 'agents/scripts')
  g(repo, 'commit', '-q', '-m', 'temporary CLI fixture')
  fs.writeFileSync(path.join(repo, 'one file'), 'one')
  fs.mkdirSync(path.join(repo, 'two'))
  fs.writeFileSync(path.join(repo, 'two', 'child'), 'two')
  const cfg = path.join(tmp, 'cli-config.json')
  fs.writeFileSync(cfg, JSON.stringify({ mode: 'LOCAL_FAST', main_worktree: repo }))
  execFileSync(process.execPath, [path.join(scripts, 'local-merge.mjs'), sha, '--agent', me.agent, '--pid', String(me.pid), '--preserve-untracked', 'one file', '--preserve-untracked', 'two'], { cwd: repo, env: { ...process.env, VFC_DEV_MODE_FILE: cfg, AGENT_LOCK_FILE: '' }, stdio: 'pipe' })
  assert.equal(g(repo, 'rev-parse', 'HEAD^2'), sha)
  assert.equal(fs.readFileSync(path.join(repo, 'one file'), 'utf8'), 'one')
  assert.equal(fs.readFileSync(path.join(repo, 'two', 'child'), 'utf8'), 'two')
  assert.equal(fs.existsSync(LOCK), false)
})

for (const incoming of ['.agent-lock', '.agent-lock.mutex', '.agent-lock/child', '.agent-lock.mutex/child', '.AGENT-LOCK', '.AGENT-LOCK.MUTEX/child']) {
  test(`F01 incoming control collision: ${incoming}`, () => {
    const { repo, sha, head } = fixture({ incoming })
    const foreign = path.join(repo, 'foreign-ignored')
    const bytes = Buffer.from([255, 0, 13, 10, 91])
    fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), `\n${incoming.split('/')[0]}\nforeign-ignored\n`)
    fs.writeFileSync(foreign, bytes)
    assert.equal(g(repo, 'status', '--porcelain'), '')
    let acquired = false
    const r = localMerge({ repo, sha, ...me, afterAcquire() { acquired = true } })
    assert.equal(r.code, 2, r.msg)
    assert.match(r.msg, /잠금.*충돌/)
    assert.equal(acquired, false, 'Reject before acquiring the control lock')
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.existsSync(LOCK), false)
    assert.equal(fs.existsSync(LOCK + '.mutex'), false)
    assert.deepEqual(fs.readFileSync(foreign), bytes)
  })
}

for (const control of ['.agent-lock', '.agent-lock.mutex', '.AGENT-LOCK/child', '.AGENT-LOCK.MUTEX/child']) {
  test(`F01 current index/tree control collision: ${control}`, () => {
    const { repo, sha } = fixture()
    const file = path.join(repo, control)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, 'foreign tracked control bytes')
    g(repo, 'add', control)
    g(repo, 'commit', '-q', '-m', 'control collision fixture')
    const head = g(repo, 'rev-parse', 'HEAD')
    let acquired = false
    const r = localMerge({ repo, sha, ...me, afterAcquire() { acquired = true } })
    assert.equal(r.code, 2, r.msg)
    assert.match(r.msg, /잠금.*충돌/)
    assert.equal(acquired, false)
    assert.equal(g(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(fs.readFileSync(file, 'utf8'), 'foreign tracked control bytes')
  })
}
