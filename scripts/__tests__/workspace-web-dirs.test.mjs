// scripts/__tests__/workspace-web-dirs.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { discoverWebDirs } from '../../apps/web/scripts/workspace-web-dirs.mjs'

function fixture(t) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-web-discovery-'))
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }))
  const root = path.join(parent, 'workspace')
  fs.mkdirSync(root)
  const web = relative => { const p = path.join(root, relative, 'apps', 'web'); fs.mkdirSync(p, { recursive: true }); return fs.realpathSync.native(p) }
  const link = (target, entry) => { fs.mkdirSync(path.dirname(entry), { recursive: true }); fs.symlinkSync(target, entry, process.platform === 'win32' ? 'junction' : 'dir') }
  return { root, parent, web, link }
}

test('legacy worktrees, grouped main and grouped worktrees are discovered once', t => {
  const f = fixture(t)
  const expected = [f.web('Vocaflow-old'), f.web('projects/vocaflow/main'), f.web('projects/vocaflow/worktrees/Vocaflow-next')]
  f.link(path.join(f.root, 'projects/vocaflow/main'), path.join(f.root, 'Vocaflow-main-serving'))
  f.link(path.join(f.root, 'missing'), path.join(f.root, 'Vocaflow-broken'))
  assert.deepEqual(discoverWebDirs(f.root).sort(), expected.sort())
})

test('grouped entry junctions do not discover projects outside the requested root', t => {
  const f = fixture(t)
  const external = path.join(f.parent, 'external')
  fs.mkdirSync(path.join(external, 'main/apps/web'), { recursive: true })
  fs.mkdirSync(path.join(external, 'worktrees/other/apps/web'), { recursive: true })
  f.link(external, path.join(f.root, 'projects/vocaflow'))
  assert.deepEqual(discoverWebDirs(f.root), [])
})

test('an apps/web junction cannot expand cleanup beyond its worktree', t => {
  const f = fixture(t)
  const external = path.join(f.parent, 'external')
  fs.mkdirSync(external)
  f.link(external, path.join(f.root, 'Vocaflow-old/apps/web'))
  assert.deepEqual(discoverWebDirs(f.root), [])
})
