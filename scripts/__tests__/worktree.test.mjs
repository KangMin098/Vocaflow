// scripts/__tests__/worktree.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

function fixture(t, rootName = 'Vocaflow') {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-worktree-'))
  const root = path.join(parent, rootName)
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true })
  fs.copyFileSync(new URL('../worktree.mjs', import.meta.url), path.join(root, 'scripts/worktree.mjs'))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim()
  git('init', '-b', 'main')
  git('config', 'user.name', 'Worktree Test')
  git('config', 'user.email', 'worktree@example.invalid')
  git('add', '.')
  git('commit', '-m', 'fixture')
  t.after(() => {
    assert.ok(path.resolve(parent).startsWith(path.resolve(os.tmpdir()) + path.sep))
    fs.rmSync(parent, { recursive: true, force: true })
  })
  const run = (...args) => spawnSync(process.execPath, ['scripts/worktree.mjs', ...args], { cwd: root, encoding: 'utf8' })
  const worktrees = path.join(parent, 'projects', 'vocaflow', 'worktrees')
  return { root, parent, worktrees, git, run }
}

test('반복 new는 수정 파일을 보존하고 기존 브랜치 공간을 재사용한다', t => {
  const f = fixture(t)
  assert.equal(f.run('new', 'same', '--no-install').status, 0)
  const file = path.join(f.worktrees, 'Vocaflow-same', 'keep.txt')
  fs.writeFileSync(file, 'unfinished')
  const result = f.run('new', 'same', '--no-install')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /재사용/)
  assert.equal(fs.readFileSync(file, 'utf8'), 'unfinished')
})

test('새 작업 기본값은 뒤처진 local main 대신 확인된 origin/main이다', t => {
  const f = fixture(t)
  fs.writeFileSync(path.join(f.root, 'latest.txt'), 'latest')
  f.git('add', 'latest.txt'); f.git('commit', '-m', 'latest')
  const latest = f.git('rev-parse', 'HEAD')
  f.git('update-ref', 'refs/remotes/origin/main', latest)
  f.git('switch', '--detach'); f.git('branch', '-f', 'main', 'HEAD~1')
  assert.equal(f.run('new', 'latest', '--no-install').status, 0)
  assert.equal(f.git('rev-parse', 'feat/latest'), latest)
})

test('미통합 커밋이 있으면 worktree와 브랜치를 모두 보존한다', t => {
  const f = fixture(t)
  f.run('new', 'unique', '--no-install')
  const dir = path.join(f.worktrees, 'Vocaflow-unique')
  fs.writeFileSync(path.join(dir, 'unique.txt'), 'keep')
  execFileSync('git', ['-C', dir, 'add', '.'])
  execFileSync('git', ['-C', dir, 'commit', '-m', 'unique'], { stdio: 'pipe' })
  const result = f.run('remove', 'unique', '--del-branch')
  assert.equal(result.status, 1)
  assert.ok(fs.existsSync(dir))
  assert.ok(f.git('rev-parse', 'feat/unique'))
})

test('LOCAL_FAST 통합 main이 원격보다 앞서면 새 작업도 로컬 통합본을 잇는다', t => {
  const f=fixture(t)
  f.git('update-ref','refs/remotes/origin/main',f.git('rev-parse','HEAD'))
  fs.writeFileSync(path.join(f.root,'integrated.txt'),'integrated')
  f.git('add','integrated.txt'); f.git('commit','-m','local integration')
  const latest=f.git('rev-parse','HEAD')
  assert.equal(f.run('new','followup','--no-install').status,0)
  assert.equal(f.git('rev-parse','feat/followup'),latest)
})

test('갈라진 main의 새 작업은 명시적 base를 요구하고 기존 공간 재사용은 유지한다', t => {
  const f=fixture(t)
  f.git('branch','remote-side')
  fs.writeFileSync(path.join(f.root,'local.txt'),'local')
  f.git('add','local.txt'); f.git('commit','-m','local')
  f.git('switch','remote-side')
  fs.writeFileSync(path.join(f.root,'remote.txt'),'remote')
  f.git('add','remote.txt'); f.git('commit','-m','remote')
  f.git('update-ref','refs/remotes/origin/main',f.git('rev-parse','HEAD'))
  const result=f.run('new','divergent','--no-install')
  assert.equal(result.status,1)
  assert.match(result.stderr,/base를 명시/)
  assert.equal(f.run('new','explicit','main','--no-install').status,0)
  assert.equal(f.run('new','explicit','--no-install').status,0)
})

test('등록 공간의 실제 브랜치로 정리하고 추측한 feat 브랜치는 지우지 않는다', t => {
  const f = fixture(t)
  const dir = path.join(f.parent, 'Vocaflow-review')
  f.git('worktree', 'add', '-b', 'review/real', dir)
  f.git('branch', 'feat/review')
  const result = f.run('remove', 'review', '--del-branch')
  assert.equal(result.status, 0, result.stderr)
  assert.ok(f.git('rev-parse', 'feat/review'))
  assert.equal(fs.existsSync(dir), false)
})

test('소유 잠금 또는 미추적 파일이 있는 공간은 제거하지 않는다', t => {
  const f = fixture(t)
  for (const suffix of ['locked', 'dirty']) {
    f.run('new', suffix, '--no-install')
    const dir = path.join(f.worktrees, `Vocaflow-${suffix}`)
    fs.writeFileSync(path.join(dir, suffix === 'locked' ? '.agent-lock' : 'keep.txt'), 'keep')
    assert.notEqual(f.run('remove', suffix, '--del-branch').status, 0)
    assert.ok(fs.existsSync(dir))
    assert.ok(f.git('rev-parse', `feat/${suffix}`))
  }
})

test('경로 이탈과 셸 base 입력은 변경 전에 거부한다', t => {
  const f = fixture(t)
  assert.equal(f.run('remove', '../outside').status, 1)
  assert.equal(f.run('new', 'unsafe', 'main;echo').status, 1)
  assert.equal(fs.existsSync(path.join(f.worktrees, 'Vocaflow-unsafe')), false)
})

test('이전 최상위의 기존 브랜치 공간도 새 폴더를 만들지 않고 재사용한다', t => {
  const f = fixture(t)
  const legacy = path.join(f.parent, 'Vocaflow-legacy')
  f.git('worktree', 'add', '-b', 'feat/legacy', legacy)
  fs.writeFileSync(path.join(legacy, 'keep.txt'), 'unfinished')
  const result = f.run('new', 'legacy', '--no-install')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.readFileSync(path.join(legacy, 'keep.txt'), 'utf8'), 'unfinished')
  assert.equal(fs.existsSync(path.join(f.worktrees, 'Vocaflow-legacy')), false)
})

test('이동된 공간에서 새 작업을 만들어도 main 기준 작업 폴더를 쓴다', t => {
  const f = fixture(t)
  assert.equal(f.run('new', 'first', '--no-install').status, 0)
  const dir = path.join(f.worktrees, 'Vocaflow-first')
  const result = spawnSync(process.execPath, ['scripts/worktree.mjs', 'new', 'second', '--no-install'], { cwd: dir, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.ok(fs.existsSync(path.join(f.worktrees, 'Vocaflow-second', '.git')))
  assert.equal(fs.existsSync(path.join(f.worktrees, 'projects')), false)
})

test('다른 작업 공간에서도 main과 공용 저장소의 제거는 거부한다', t => {
  const f = fixture(t, 'Vocaflow-primary')
  assert.equal(f.run('new', 'secondary', '--no-install').status, 0)
  const secondary = path.join(f.worktrees, 'Vocaflow-secondary')
  let result = spawnSync(process.execPath, ['scripts/worktree.mjs', 'remove', 'primary'], { cwd: secondary, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.ok(fs.existsSync(f.root))
  f.git('switch', '--detach')
  const main = path.join(f.parent, 'Vocaflow-main-serving')
  f.git('worktree', 'add', main, 'main')
  result = f.run('remove', 'main-serving', '--del-branch')
  assert.equal(result.status, 1)
  assert.ok(fs.existsSync(main))
  assert.ok(f.git('rev-parse', 'main'))
})

test('main 자체가 프로젝트 폴더 안에 있어도 작업 폴더를 재중첩하지 않는다', t => {
  const f = fixture(t, path.join('projects', 'vocaflow', 'main'))
  const result = f.run('new', 'grouped', '--no-install')
  assert.equal(result.status, 0, result.stderr)
  assert.ok(fs.existsSync(path.join(f.worktrees, 'Vocaflow-grouped', '.git')))
})

test('이전 작업 공간을 제거한 뒤 일치하는 진입 junction만 함께 제거한다', t => {
  const f = fixture(t)
  const legacy = path.join(f.parent, 'Vocaflow-linked')
  f.git('worktree', 'add', '-b', 'review/linked', legacy)
  fs.mkdirSync(f.worktrees, { recursive: true })
  const entry = path.join(f.worktrees, 'Vocaflow-linked')
  fs.symlinkSync(legacy, entry, process.platform === 'win32' ? 'junction' : 'dir')
  const result = f.run('remove', 'linked')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(fs.existsSync(legacy), false)
  assert.equal(fs.lstatSync(entry, { throwIfNoEntry: false }), undefined)
})

test('끊긴 진입 링크를 신규 작업 공간으로 덮어쓰지 않는다', t => {
  const f = fixture(t)
  fs.mkdirSync(f.worktrees, { recursive: true })
  const entry = path.join(f.worktrees, 'Vocaflow-stale')
  fs.symlinkSync(path.join(f.parent, 'missing'), entry, process.platform === 'win32' ? 'junction' : 'dir')
  const result = f.run('new', 'stale', '--no-install')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /덮어쓰지/)
  assert.ok(fs.lstatSync(entry).isSymbolicLink())
})

test('진입 링크 정리 실패는 실제 작업 공간 제거와 구분하고 브랜치를 보존한다', t => {
  const f = fixture(t)
  const legacy = path.join(f.parent, 'Vocaflow-partial')
  f.git('worktree', 'add', '-b', 'review/partial', legacy)
  fs.mkdirSync(f.worktrees, { recursive: true })
  const entry = path.join(f.worktrees, 'Vocaflow-partial')
  fs.symlinkSync(legacy, entry, process.platform === 'win32' ? 'junction' : 'dir')
  const preload = path.join(f.parent, 'fail-unlink.mjs')
  fs.writeFileSync(preload, "import fs from 'node:fs'; const original = fs.unlinkSync; fs.unlinkSync = (p, ...args) => { if (String(p) === process.env.WORKTREE_TEST_LINK) throw Object.assign(new Error('fixture denial'), { code: 'EACCES' }); return original(p, ...args) };\n")
  const result = spawnSync(process.execPath, ['--import', pathToFileURL(preload).href, 'scripts/worktree.mjs', 'remove', 'partial', '--del-branch'], { cwd: f.root, encoding: 'utf8', env: { ...process.env, WORKTREE_TEST_LINK: entry } })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /worktree 제거는 완료.*진입 링크 정리는 실패/)
  assert.equal(fs.existsSync(legacy), false)
  assert.ok(fs.lstatSync(entry).isSymbolicLink())
  assert.ok(f.git('rev-parse', 'review/partial'))
})
