// output/claude-team/a11y-loader-verify/privacy.test.mjs
// T-0522 — 개인정보 투영 회귀: 합성 canary 가 message · content · error · 중첩 필드 · 도구 인자 · 결과 · stderr · 경로 · 세션 id 에
//   있어도 투영 결과(JSON 직렬화)에 남지 않는다. 실행: node --test privacy.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { BODY_MARKER, classifyStderr, newProjection, projectEvent } from './projector.mjs'

const CANARY = 'CANARY-7f3a-SECRET'
const PATH = 'C:\\Users\\someone\\private\\file.txt'
const SID = '11111111-2222-4333-8444-555555555555'
// canary 키는 런타임에 조립한다 — `sk-ant-…` 리터럴은 secret-scan(추적 파일 전체 검사)이 실제 키로 잡는다
const KEY = ['sk-ant-api03', 'ABCDEFGHIJKLMNOP'].join('-')

const stream = [
  { type: 'system', subtype: 'init', session_id: SID, cwd: PATH, model: 'claude-opus-5-5', permissionMode: 'dontAsk', tools: ['Skill'], mcp_servers: [], skills: ['other', CANARY], slash_commands: ['accessibility', CANARY], claude_code_version: '2.1.316', apiKeySource: KEY, extra: { nested: [CANARY, PATH] } },
  { type: 'user', message: { role: 'user', content: [{ type: 'text', text: `<command-name>/accessibility</command-name> ${CANARY} ${PATH} ${KEY} ${BODY_MARKER}` }] } },
  { type: 'assistant', message: { content: [{ type: 'text', text: CANARY }, { type: 'tool_use', name: 'Skill', input: { skill: 'accessibility', args: `${CANARY} ${PATH}` } }, { type: 'tool_use', name: CANARY, input: { x: KEY } }] } },
  { type: 'user', message: { content: [{ type: 'tool_result', is_error: true, content: `${CANARY} error ${PATH}` }] } },
  { type: 'result', subtype: 'success', is_error: false, num_turns: 2, duration_ms: 1234, permission_denials: [{ tool_name: CANARY, tool_input: { p: PATH } }], usage: { input_tokens: 10, output_tokens: 5, note: CANARY }, total_cost_usd: 0.01, result: `prefix ${CANARY} {"findings":[{"code":"TARGET_SIZE_BELOW_44","min_px":44,"verify":"AUTOMATED","note":"${CANARY}"},{"code":"${CANARY}"}],"wcag":[{"sc":"2.4.7","level":"AA"},{"sc":"${CANARY}","level":"AA"}],"early_answer_reveal":false} ${PATH}` },
  { type: CANARY, payload: { error: `${CANARY} ${KEY}` } },
]

test('projection keeps no canary, path, key or raw session id', () => {
  const p = newProjection()
  for (const ev of stream) projectEvent(p, ev)
  const out = JSON.stringify(p)
  for (const bad of [CANARY, PATH, 'C:\\\\Users', 'someone', SID, KEY, 'sk-ant', BODY_MARKER, '<command-name>']) assert.equal(out.includes(bad), false, `leaked: ${bad}`)
})

test('projection still records the closed metadata it is meant to', () => {
  const p = newProjection()
  for (const ev of stream) projectEvent(p, ev)
  assert.equal(p.init.tools_only_skill, true)
  assert.equal(p.init.accessibility_in_slash_commands, true)
  assert.equal(p.init.accessibility_in_skills, false)
  assert.match(p.init.session, /^sess_[0-9a-f]{16}$/)
  assert.equal(p.skill_tool_uses_accessibility, 1)
  assert.equal(p.other_tool_uses, 1)
  assert.equal(p.command_dispatch_accessibility, true)
  assert.equal(p.body_loaded, true)
  assert.equal(p.result.permission_denials, 1)
  assert.deepEqual(p.result.findings.findings, [{ code: 'TARGET_SIZE_BELOW_44', min_px: 44, verify: 'AUTOMATED' }])
  assert.deepEqual(p.result.findings.wcag, [{ sc: '2.4.7', level: 'AA' }])
  assert.equal(p.unknown_event_types, 1)
})

test('stderr is classified, never stored', () => {
  assert.ok(['none', 'auth', 'permission', 'cli_option', 'rate_limit', 'other'].includes(classifyStderr(`Invalid API key ${KEY} at ${PATH}`)))
  assert.equal(classifyStderr(`login required ${CANARY}`), 'auth')
  assert.equal(classifyStderr(''), 'none')
})
