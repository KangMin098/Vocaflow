// scripts/textbook/_codex-stdin.test.mjs
// Isolated fake CLI fixtures only. These tests never execute K1 or write canonical review folders.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { executeStdinReview, parseNativeResult, preflightStdin, stdinPrompt, validateStdinResult } from './_codex-stdin.mjs'
import { codexExecutionProof } from './_codex-execution.mjs'

const run = 'fixture-only', id = 'fixture-item', digest = 'a'.repeat(64)
const manifest = { run, items: [{ id, reviewed_digest: digest, maker: { session: 'maker' }, revisers: ['editor'], assign: { setter: 'codex', analyst: 'codex', tutor: 'codex' } }] }
const inputFor = (persona = 'setter', step = 'blind') => ({ run, persona, model: 'codex', ...(step === 'open' ? { reviewer_model: 'codex', reviewer_session: 'setter-session' } : {}), items: [{ id, reviewed_digest: digest, payload: { passage: 'Fixture prose', choices: ['one'] }, ...(step === 'open' ? { blind_answer: 2, verdict: '', checked: [], findings: [] } : {}) }] })
const resultFor = (input, session, blind) => ({ ...structuredClone(input), reviewer_model: 'codex', reviewer_session: session, items: input.items.map(it => ({ ...structuredClone(it), ...(blind ? { blind_answer: 2 } : { verdict: 'pass', findings: [], checked: ['검증용 근거 확인'] }) })) })
const events = (result, thread = 'fixture-native') => [{ type: 'thread.started', thread_id: thread }, { type: 'turn.started' }, { type: 'item.completed', item: { type: 'agent_message', text: JSON.stringify(result) } }, { type: 'turn.completed', usage: {} }].map(x => JSON.stringify(x)).join('\n')
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-stdin-fixture-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.mkdirSync(path.join(dir, 'blind'))
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest))
  return dir
}
function call(dir, { persona = 'setter', step = 'blind', session = 'setter-session', stdout, mutate, native = 'fixture-native', status = 0 } = {}) {
  const input = inputFor(persona, step)
  const inputFile = path.join(dir, persona === 'setter' && step === 'blind' ? 'blind/chunk-01.setter.blind.json' : `chunk-01.${persona}.json`)
  const outputFile = inputFile.replace(/\.json$/, '.out.json')
  fs.writeFileSync(inputFile, JSON.stringify(input))
  const args = { bin: 'fixture-cli-not-executed', dir, inputFile, outputFile, run, chunk: '01', persona, step: persona === 'setter' ? step : null, session, specification: 'FIXTURE SPEC' }
  const result = executeStdinReview({ ...args, spawn(bin, argv, opts) {
    assert.deepEqual(argv, ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '--json', '-'])
    assert.ok(opts.input.includes(JSON.stringify(input)))
    assert.equal(opts.windowsHide, true)
    mutate?.(inputFile)
    return { status, stdout: stdout ?? events(resultFor(input, session, persona === 'setter' && step === 'blind'), native), stderr: 'fixture CLI, not live' }
  } })
  return { ...result, outputFile }
}

test('stdin payload preserves the blind boundary and preflight rejects maker/reviser, stale digest, multi-item and unlocked open', () => {
  const input = inputFor(), opts = { input, manifest, run, persona: 'setter', step: 'blind', session: 'reviewer' }
  preflightStdin(opts)
  for (const session of ['MAKER', ' editor ', '']) assert.throws(() => preflightStdin({ ...opts, session }))
  const stale = structuredClone(input); stale.items[0].reviewed_digest = 'b'.repeat(64)
  assert.throws(() => preflightStdin({ ...opts, input: stale }))
  const leak = structuredClone(input); leak.items[0].answer_key = { answer: 1 }
  assert.throws(() => preflightStdin({ ...opts, input: leak }))
  for (const key of ['answer', 'position', 'rationale_ko', 'explanation_ko', 'evidence_quotes']) {
    const leaked = structuredClone(input); leaked.items[0].payload[key] = 2
    assert.throws(() => preflightStdin({ ...opts, input: leaked }))
  }
  const filled = structuredClone(input); filled.items[0].blind_answer = 2
  assert.throws(() => preflightStdin({ ...opts, input: filled }))
  assert.throws(() => preflightStdin({ ...opts, input: { ...input, items: [...input.items, ...input.items] } }))
  assert.throws(() => preflightStdin({ ...opts, input: inputFor('setter', 'open'), step: 'open' }))
  const prompt = stdinPrompt(input, { ...opts, specification: 'SECRET_ANSWER_SPEC' })
  assert.ok(!prompt.includes('SECRET_ANSWER_SPEC'))
  assert.ok(!prompt.includes('answer_key'))
})

test('native event parser requires actual session, completed turn and one JSON response, rejects tool access and prose', () => {
  assert.equal(parseNativeResult(events({ ok: true })).nativeSession, 'fixture-native')
  for (const raw of ['', '{}', events({}).replace('thread.started', 'unknown'), events({}).replace('turn.completed', 'turn.failed'), events({}).replace('agent_message', 'command_execution'), events({}).replace('agent_message', 'mcp_tool_call'), events({}).replace('"text":"{}"', '"text":"could not read input"')]) assert.throws(() => parseNativeResult(raw))
})

test('result validation rejects altered payload/digest, locked answer, missing Korean and session spoofing', () => {
  const input = inputFor('setter', 'open'), opts = { persona: 'setter', step: 'open', session: 'setter-session' }
  const good = resultFor(input, opts.session, false)
  validateStdinResult(input, good, opts)
  for (const mutate of [x => x.items[0].payload.passage = 'changed', x => x.items[0].reviewed_digest = 'b'.repeat(64), x => x.items[0].blind_answer = 3, x => x.items[0].checked = ['English only'], x => x.reviewer_session = 'maker', x => x.items = [], x => x.items[0].verdict = 'pending']) {
    const result = structuredClone(good); mutate(result)
    assert.throws(() => validateStdinResult(input, result, opts))
  }
})

test('runner treats exit0 without result or tools as failure and never creates accepted output', t => {
  const dir = fixture(t)
  for (const stdout of ['', events({}).replace('agent_message', 'command_execution')]) {
    const result = call(dir, { stdout })
    assert.equal(result.exit, 3)
    assert.equal(result.outputHash, null)
    assert.equal(fs.existsSync(result.outputFile), false)
  }
  const records = fs.readFileSync(path.join(dir, 'codex-runs.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)
  assert.ok(records.every(row => row.exit !== 0 && row.output_sha256 === null))
})

test('runner refuses input races and preserves successful output without overwriting', t => {
  const dir = fixture(t)
  assert.equal(call(dir, { mutate: file => fs.appendFileSync(file, ' ') }).exit, 3)
  const result = call(dir)
  assert.equal(result.exit, 0)
  assert.ok(result.outputHash)
  const original = fs.readFileSync(result.outputFile, 'utf8')
  assert.throws(() => call(dir), /output already exists/)
  assert.equal(fs.readFileSync(result.outputFile, 'utf8'), original)
})

test('four isolated native-result fixtures bind proof to three roles and raw receipts; partial or tampered evidence fails', t => {
  const dir = fixture(t)
  assert.equal(call(dir, { native: 'native-blind' }).exit, 0)
  assert.equal(codexExecutionProof(dir, run, id, digest), null)
  assert.throws(() => call(dir, { persona: 'analyst', session: 'setter-session' }), /distinct sessions/)
  assert.equal(call(dir, { persona: 'analyst', session: 'analyst-session', native: 'native-analyst' }).exit, 0)
  assert.equal(call(dir, { persona: 'tutor', session: 'tutor-session', native: 'native-tutor' }).exit, 0)
  const open = call(dir, { step: 'open', native: 'native-open' })
  assert.equal(open.exit, 0)
  assert.ok(codexExecutionProof(dir, run, id, digest))
  fs.appendFileSync(path.join(path.dirname(open.receipt), 'stdout.jsonl'), ' ')
  assert.equal(codexExecutionProof(dir, run, id, digest), null)
})

test('reused native sessions and nonzero native exits are not accepted', t => {
  const dir = fixture(t)
  assert.equal(call(dir).exit, 0)
  assert.equal(call(dir, { persona: 'analyst', session: 'analyst-session' }).exit, 3)
  assert.equal(call(dir, { persona: 'tutor', session: 'tutor-session', status: 1 }).exit, 1)
})

test('open cannot run ahead of a successful locked blind call', t => {
  const dir = fixture(t)
  assert.throws(() => call(dir, { step: 'open' }))
  assert.equal(call(dir).exit, 0)
  const blind = path.join(dir, 'blind/chunk-01.setter.blind.out.json')
  const result = JSON.parse(fs.readFileSync(blind, 'utf8'))
  result.items[0].blind_answer = 3
  fs.writeFileSync(blind, JSON.stringify(result))
  assert.throws(() => call(dir, { step: 'open' }), /locked blind/)
})
