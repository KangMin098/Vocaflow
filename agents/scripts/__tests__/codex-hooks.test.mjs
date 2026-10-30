// agents/scripts/__tests__/codex-hooks.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT } from '../lib.mjs'
import { sessionStartOutput } from '../handoff-inject.mjs'

const config = fs.readFileSync(path.join(ROOT, '.codex/config.toml'), 'utf8').replace(/\r\n/g, '\n')
const shell = process.platform === 'win32' ? 'powershell.exe' : 'sh'

function handler(event) {
  const block = config.split(`[[hooks.${event}.hooks]]`)[1]?.split('\n[')[0]
  assert.ok(block, `Missing ${event} handler`)
  const command = block.match(/^command = '([^']+)'$/m)?.[1]
  assert.ok(command, `Missing ${event} command`)
  assert.match(command, /--agent codex$/)
  assert.equal(block.match(/^commandWindows = '([^']+)'$/m)?.[1], command)
  return command
}

function invoke(command, cwd, payload) {
  const args = process.platform === 'win32'
    ? ['-NoProfile', '-NonInteractive', '-Command', command]
    : ['-c', command]
  const result = spawnSync(shell, args, {
    cwd, input: JSON.stringify(payload), encoding: 'utf8', timeout: 15_000, windowsHide: true,
  })
  assert.equal(result.status, 0, result.stderr || String(result.error))
  return result.stdout.trim()
}

test('Codex uses one hook source and Claude keeps its own handlers', () => {
  assert.equal(fs.existsSync(path.join(ROOT, '.codex/hooks.json')), false)
  const claude = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude/settings.json'), 'utf8')).hooks
  for (const [event, script] of [['PreToolUse', 'guard.mjs'], ['SessionStart', 'handoff-inject.mjs']]) {
    assert.ok(claude[event].some(group => group.hooks.some(hook =>
      hook.command.includes(script) && hook.command.endsWith('--agent claude'))))
    assert.match(handler(event), /git rev-parse --show-toplevel/)
  }
  assert.ok(claude.PreToolUse.some(group => group.hooks.some(hook =>
    hook.command.includes('db-approval-hook.mjs') && hook.command.endsWith('--agent claude'))))
})

test('Codex matcher covers every shell tool supported by the guard', () => {
  const block = config.split('[[hooks.PreToolUse]]')[1].split('[[hooks.PreToolUse.hooks]]')[0]
  const matcher = new RegExp(block.match(/^matcher = '([^']+)'$/m)[1])
  for (const tool of ['Bash', 'PowerShell', 'shell', 'local_shell', 'exec_command', 'container.exec'])
    assert.ok(matcher.test(tool), tool)
  assert.equal(matcher.test('NotBash'), false)
})

test('configured Codex guard denies destructive Git and unapproved DB deploy from a subdirectory', () => {
  const command = handler('PreToolUse')
  const cwd = path.join(ROOT, 'agents')
  for (const input of ['git push --force origin example',
    `node scripts/db/hook-verification/deploy.mjs apply --stage db1 --confirm-sha ${'a'.repeat(64)}`]) {
    const output = invoke(command, cwd, { tool_name: 'Bash', tool_input: { command: input }, cwd })
    const decision = JSON.parse(output).hookSpecificOutput
    assert.equal(decision.permissionDecision, 'deny')
    assert.match(decision.permissionDecisionReason, /codex/)
  }
  assert.equal(invoke(command, cwd, {
    tool_name: 'Bash', tool_input: { command: 'node --version' }, cwd,
  }), '')
})

test('configured SessionStart resolves the current worktree from a subdirectory', () => {
  const output = invoke(handler('SessionStart'), path.join(ROOT, 'agents'), {})
  const result = JSON.parse(output)
  assert.equal(result.hookSpecificOutput.hookEventName, 'SessionStart')
  assert.ok(result.hookSpecificOutput.additionalContext.length > 0)
  assert.doesNotMatch(result.hookSpecificOutput.additionalContext, /MODULE_NOT_FOUND|Cannot find module/)
})

test('SessionStart wraps Codex context losslessly and leaves Claude text unchanged', () => {
  const text = '[개발 모드 LOCAL_FAST]\n[잠금] 다른 작업자\n"quoted" C:\\work\\project'
  assert.deepEqual(JSON.parse(sessionStartOutput('codex', text)), {
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text },
  })
  assert.equal(sessionStartOutput('claude', text), text + '\n')
  assert.equal(sessionStartOutput('codex', ''), '')
  assert.equal(sessionStartOutput('claude', ''), '')
})
