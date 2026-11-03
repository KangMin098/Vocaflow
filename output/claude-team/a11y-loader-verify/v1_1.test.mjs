// output/claude-team/a11y-loader-verify/v1_1.test.mjs
// T-0522 v1.1 — Root F01/F03 회귀(제공자 호출 없음). node --test v1_1.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { BODY_MARKER, STOP, finalize, judge, newProjection, projectEvent } from './projector-v1_1.mjs'
import { PROMPT, FIXTURE, runChild } from './runner-v1_1.mjs'

const init = (extra = {}) => ({ type: 'system', subtype: 'init', session_id: '11111111-2222-4333-8444-555555555555', tools: ['Skill'], mcp_servers: [], skills: ['accessibility'], slash_commands: ['accessibility'], permissionMode: 'dontAsk', ...extra })
const run = (events, dormant = false) => { const p = newProjection({ dormant }); for (const e of events) projectEvent(p, e); return p }

test('F01 hidden direct dispatch: a model turn with no tool_use is UNKNOWN, not "no call"', () => {
  const p = run([init(), { type: 'assistant', message: { content: [{ type: 'text', text: 'ok' }] } }, { type: 'result', subtype: 'success', num_turns: 1, result: '{}' }])
  const j = judge(p)
  assert.equal(j.invocation, 'UNKNOWN')
  assert.equal(j.body_load, 'UNKNOWN')
  assert.equal(j.skill_tool_calls_observed, 0)
})

test('F01 missing marker is UNKNOWN, not absent', () => {
  assert.equal(judge(run([init()])).body_load, 'UNKNOWN')
})

test('F01 assistant echoing the title, or the title in prompt/error, is not load proof', () => {
  const p = run([
    init(),
    { type: 'user', message: { content: [{ type: 'text', text: BODY_MARKER }] } },
    { type: 'assistant', message: { content: [{ type: 'text', text: BODY_MARKER }] } },
    { type: 'result', subtype: 'error_during_execution', is_error: true, result: BODY_MARKER },
  ])
  assert.equal(judge(p).body_load, 'UNKNOWN')
  assert.equal(p.marker_in_accessibility_tool_result, false)
})

test('F01 positive proof only through the matching tool_use id → tool_result', () => {
  const ok = run([init(), { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tu_1', name: 'Skill', input: { skill: 'accessibility' } }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu_1', content: [{ type: 'text', text: BODY_MARKER }] }] } }])
  assert.match(judge(ok).invocation, /^INVOKED_OBSERVED/)
  assert.match(judge(ok).body_load, /marker in tool_result/)
  const wrongId = run([init(), { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tu_1', name: 'Skill', input: { skill: 'accessibility' } }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu_X', content: BODY_MARKER }] } }])
  assert.equal(judge(wrongId).invocation, 'REQUESTED_NO_RESULT (UNKNOWN)')
  const blocked = run([init(), { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tu_2', name: 'Skill', input: { skill: 'accessibility' } }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu_2', is_error: true, content: 'blocked' }] } }])
  assert.match(judge(blocked).invocation, /^BLOCKED_OBSERVED/)
  assert.equal(JSON.stringify(finalize(blocked)).includes('tu_2'), false)
})

test('F02 prompt carries no threshold hint (no 24/44 outside the fixture) and keeps neutral codes', () => {
  assert.equal(/\b(24|44)\b/.test(PROMPT.replace(FIXTURE, '')), false)
  assert.equal(PROMPT.includes('TARGET_SIZE_BELOW_44'), false)
})

test('F03 stop conditions are decided per event', () => {
  assert.equal(run([init({ tools: ['Skill', 'Bash'] })]).stop, STOP.UNSAFE_TOOLS)
  assert.equal(run([init({ mcp_servers: [{ name: 'x' }] })]).stop, STOP.MCP_PRESENT)
  assert.equal(run([init(), { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Read', input: {} }] } }]).stop, STOP.OTHER_TOOL_USE)
  assert.equal(run([init(), { type: 'user', message: { content: [{ type: 'text', text: '<command-name>/accessibility</command-name>' }] } }], true).stop, STOP.UNEXPECTED_LOAD)
  assert.equal(run([init(), { type: 'result', subtype: 'success', permission_denials: [{}] }]).stop, STOP.PERMISSION_DENIAL)
})

test('F03 runner kills the child while streaming and keeps only the reason code', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0522-fake-'))
  const fake = path.join(dir, 'fake-child.mjs')
  const marker = path.join(dir, 'reached-end')
  // 위험한 init 을 내보낸 뒤 오래 산다 — 러너가 바로 끝내야 한다. 끝까지 살면 표식 파일을 남긴다.
  fs.writeFileSync(fake, `process.stdout.write(JSON.stringify({type:'system',subtype:'init',tools:['Skill','Bash'],mcp_servers:[]})+'\\n'); setTimeout(()=>{require('fs').writeFileSync(${JSON.stringify(marker)},'x'); process.stdout.write(JSON.stringify({type:'result',subtype:'success',result:'SECRET-CANARY'})+'\\n')}, 3000)`.replace('require(\'fs\')', "(await import('node:fs'))").replace('setTimeout(()=>', 'setTimeout(async ()=>'))
  const t0 = Date.now()
  const r = await runChild({ bin: process.execPath, args: [fake], cwd: dir, env: process.env, dormant: true, timeoutMs: 10_000 })
  assert.equal(r.stopped_for, STOP.UNSAFE_TOOLS)
  assert.ok(Date.now() - t0 < 2500, 'stopped before the child finished')
  assert.equal(fs.existsSync(marker), false)
  assert.equal(r.projection.result, null)
  assert.equal(JSON.stringify(finalize(r.projection)).includes('SECRET-CANARY'), false)
})

test('privacy: v1.1 projection keeps no canary, path, key, raw session id or tool_use id', () => {
  const C = 'CANARY-v11', P = 'C:\\Users\\someone\\private', K = 'sk-ant-api03-ZZZZ', S = '11111111-2222-4333-8444-555555555555'
  const p = run([
    init({ cwd: P, apiKeySource: K, skills: [C] }),
    { type: 'user', message: { content: [{ type: 'text', text: `${C} ${P} ${K}` }] } },
    { type: 'assistant', message: { content: [{ type: 'text', text: C }, { type: 'tool_use', id: 'toolu_SECRETID', name: 'Skill', input: { skill: 'accessibility', args: `${C} ${P}` } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_SECRETID', content: `${C} ${BODY_MARKER} ${P}` }] } },
    { type: 'result', subtype: 'success', result: `${C} {"findings":[{"code":"${C}"}],"min_target_px":44} ${K}`, permission_denials: [] },
  ])
  const out = JSON.stringify(finalize(p))
  for (const bad of [C, P, 'someone', K, 'sk-ant', S, 'toolu_SECRETID', BODY_MARKER]) assert.equal(out.includes(bad), false, bad)
})

// v1.1 contract item 2(d): permission denial and an unexpected call in a dormant clone also stop the child mid-stream.
for (const [name, first, reason, dormant] of [
  ['permission denial', [{ type: 'system', subtype: 'init', tools: ['Skill'], mcp_servers: [] }, { type: 'result', subtype: 'success', permission_denials: [{}] }], STOP.PERMISSION_DENIAL, false],
  ['unexpected call in dormant clone', [{ type: 'system', subtype: 'init', tools: ['Skill'], mcp_servers: [] }, { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tu_d', name: 'Skill', input: { skill: 'accessibility' } }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu_d', content: 'ok' }] } }], STOP.UNEXPECTED_LOAD, true],
]) {
  test(`F03 runner kills the child mid-stream on ${name}`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0522-fake-'))
    const fake = path.join(dir, 'fake-child.mjs')
    const marker = path.join(dir, 'reached-end')
    const lines = first.map((e) => JSON.stringify(e)).join('\n') + '\n'
    fs.writeFileSync(fake, `process.stdout.write(${JSON.stringify(lines)}); setTimeout(async () => { (await import('node:fs')).writeFileSync(${JSON.stringify(marker)}, 'x') }, 3000)`)
    const t0 = Date.now()
    const r = await runChild({ bin: process.execPath, args: [fake], cwd: dir, env: process.env, dormant, timeoutMs: 10_000 })
    assert.equal(r.stopped_for, reason)
    assert.ok(Date.now() - t0 < 2500)
    assert.equal(fs.existsSync(marker), false)
  })
}
