// scripts/vuda/dl0294.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createStore } from './store.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createCodexTransport } from './codex.mjs'
import { createCore } from './core.mjs'
import { correlateHistory, messageDigest, createLocalHistory } from './history.mjs'
import { verifyIdeIdentity, createRootContinuation, assertRootCoordination, fixedProposal, PROFILE } from './dl0294.mjs'
import { ROOT_THREAD, REQUEST_ID, CONTRACT_DIGEST, MESSAGE_HASH, APPROVED_AT, EXPIRES, HOST_EXE, STATE, REPO,
  PIN_FILES, commandFor, verifyDl0294Policy } from '../../agents/scripts/vuda-dl0294-policy.mjs'

const childId = '01a1ac50-c61d-7353-95d0-2dcf78a115bf'
function ide() {
  const root = { id: ROOT_THREAD, cwd: REPO, cli_version: PROFILE.version, history_mode: 'paginated', archived: 0, source: 'vscode' }
  const child = { ...root, id: childId, source: JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: ROOT_THREAD, depth: 1 } } }) }
  const input = { ownerId: 'independent-review', sessionId: ROOT_THREAD, codeHome: 'D:/cx', process: { pid: 2376, createdAt: '/Date(1793875254059)/', executable: HOST_EXE, codex: true, args: [HOST_EXE, 'app-server'] } }
  return { input, root, child, reader: id => id === ROOT_THREAD ? root : child }
}
test('IDE profile proves exact existing host/project/Root/child ancestry without fabricating UUID argv', () => {
  const f = ide(); assert.equal(verifyIdeIdentity(f.input, f.reader).thread, ROOT_THREAD)
})
for (const [label, mutate] of Object.entries({
  pid: f => f.input.process.pid++, creation: f => f.input.process.createdAt = 'changed',
  executable: f => f.input.process.executable = 'D:/other/codex.exe', owner: f => f.input.ownerId = 'learning-map',
  uuid: f => f.input.sessionId = childId, home: f => f.input.codeHome = 'D:/other', proxy: f => f.input.process.args.push('proxy'),
  version: f => f.root.cli_version = '0.162.0-alpha.17.3', project: f => f.root.cwd = 'D:/other',
  archived: f => f.root.archived = 1, source: f => f.root.source = 'cli',
  parent: f => f.child.source = JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: childId, depth: 1 } } }),
})) test('IDE fail closed: ' + label, () => { const f = ide(); mutate(f); assert.throws(() => verifyIdeIdentity(f.input, f.reader)) })

function policy() {
  const manifest = { enabled: true, digest: CONTRACT_DIGEST, root: ROOT_THREAD, approvedAt: APPROVED_AT, expires: EXPIRES,
    independentReview: { passed: true }, securityRegression: { passed: true }, files: PIN_FILES.map(file => ({ file, sha256: messageDigest('audited') })) }
  const io = { existsSync: () => true, lstatSync: () => ({ isSymbolicLink: () => false }), realpathSync: f => f, readFileSync: () => Buffer.from('audited') }
  return { manifest, io, at: '2026-11-07T06:00:00.000Z', env: {} }
}
test('exact bounded canonical CLI permitted; preloads, chaining, expiry and aliasing remain denied', () => {
  const f = policy()
  assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, f), true)
  assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, env: { GIT_PAGER: 'cat' } }), true)
  assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, env: { GIT_PAGER: 'malicious' } }), false)
  for (const cmd of [commandFor('send') + ' extra', commandFor('send') + '; echo x', commandFor('send') + ' | more',
    commandFor('send').replace('dl0294 send', 'dl0294 send --force'), commandFor('send').replace(STATE, STATE + '/..'),
    commandFor('send').replace('--disable-warning', '--import=bad.mjs --disable-warning')]) assert.equal(verifyDl0294Policy(cmd, f.manifest, f), false)
  for (const at of ['invalid', '2026-11-07T05:00:00Z', EXPIRES]) assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, at }), false)
  for (const key of ['NODE_OPTIONS', 'node_path', 'VUDA_STATE_DIR', 'VUDA_CODEX_BIN', 'VF_DB_APPROVAL_DIR', 'GIT_DIR', 'GIT_CONFIG_PARAMETERS']) assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, env: { [key]: 'bad' } }), false)
  assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, io: { ...f.io, lstatSync: () => ({ isSymbolicLink: () => true }) } }), false)
  assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, { ...f, io: { ...f.io, realpathSync: () => 'D:/elsewhere' } }), false)
  f.manifest.files[0].sha256 = '0'.repeat(64); assert.equal(verifyDl0294Policy(commandFor('send'), f.manifest, f), false)
})
test('missing independent review, omitted hash or disabled policy cannot activate', () => {
  for (const change of [f => f.manifest.enabled = false, f => f.manifest.independentReview.passed = false,
    f => f.manifest.securityRegression.passed = false, f => f.manifest.files.pop(), f => f.manifest.expires = '2099-01-01']) {
    const f = policy(); change(f); assert.equal(verifyDl0294Policy(commandFor('activate'), f.manifest, f), false)
  }
})

async function fixture(t, mode = 'normal') {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-dl0294-')); t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const store = createStore(directory)
  store.update(s => { s.workPackages = [{ delegation: { status: 'ACTIVE', digest: 'originalV1' }, executionDelegation: { status: 'PENDING', digest: 'originalV2' } }] })
  let time = '2026-11-07T06:00:00.000Z', sends = 0, observed = 0
  const now = () => time
  const proposal = fixedProposal(fs.readFileSync(new URL('../../docs/VUDA.md', import.meta.url), 'utf8'))
  const a = { ...proposal, decisionHash: 'approvedDL', taskContracts: { 'T-0051': 'contract1', 'T-0020': 'contract2' }, tasks: [] }
  const binding = { session: ROOT_THREAD, contract: 'ideRootBinding', codeHome: 'D:/cx', role: 'ROOT_COORDINATION' }
  const transport = await createCodexTransport({ controlRoot: 'D:/workspace/Vocaflow-AI-Control', repoRoot: directory, store, now,
    executable: 'MOCK', binding: { inspect: () => binding }, targetConfig: { sessionId: ROOT_THREAD },
    rpcFactory: () => ({ initialize: async () => {}, request: async () => ({ data: [] }), close() {} }),
    authorizeRoot: (s, c, at, options) => assertRootCoordination(s, c, at, a, binding, options),
    run: (_exe, args) => { sends++; assert.deepEqual(args, ['queue', '--thread', ROOT_THREAD, '--message', proposal.message]); if (mode === 'uncertain') throw Error('timeout'); return `Queued message aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee for thread ${ROOT_THREAD}` } })
  transport.observe = async c => {
    observed++
    return correlateHistory(c, c.sentAt ? [
      { turnId: 'turn', ordinal: 1, item: { type: 'userMessage', id: 'user', content: [{ type: 'text', text: c.message }] } },
      { turnId: 'turn', ordinal: 2, item: { type: 'agentMessage', id: 'ack', text: JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'ACK' }) } },
      { turnId: 'turn', ordinal: 3, item: { type: 'agentMessage', id: 'result', text: JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'RESULT', summary: 'MOCK coordination, no product acceptance', facts: [], unknown: [] }) } },
    ] : [], 'MOCK')
  }
  const create = (collectEvidence = null) => createRootContinuation({ store, transport, now, authority: () => a, collectEvidence })
  return { store, a, binding, create, transport, now, sends: () => sends, observed: () => observed, setTime: v => { time = v }, directory }
}
test('fixed consent -> atomic one queue -> correlated ACK/result -> durable unverified state, V1/V2 unchanged', async t => {
  const f = await fixture(t), h = f.create(), old = JSON.stringify(f.store.read().workPackages)
  await h.activate(); await h.activate(); await h.send(); assert.equal(f.sends(), 1)
  const result = await f.create().collect()
  assert.equal(result.received, true); assert.equal(result.ack, true); assert.equal(result.state, 'ANSWERED_UNVERIFIED')
  assert.equal(result.verification.productAcceptance, 'UNVERIFIED')
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); assert.equal(f.sends(), 1)
  const restarted = createStore(f.directory).read(); assert.equal(restarted.commands.at(-1).sendAttempts, 1)
  assert.equal(restarted.dl0294.reservations.length, 1); assert.equal(JSON.stringify(restarted.workPackages), old)
})
test('uncertain CLI outcome remains reserved across restart; collection only and no resend', async t => {
  const f = await fixture(t, 'uncertain'); await f.create().activate()
  assert.equal((await f.create().send()).state, 'UNKNOWN'); assert.equal(f.sends(), 1)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); assert.equal(f.sends(), 1)
  assert.equal((await f.create().collect()).ack, true)
})
for (const label of ['expiry', 'revoked', 'contracts', 'binding', 'threeMessages', 'decision']) test('dispatch blocks ' + label, async t => {
  const f = await fixture(t); await f.create().activate()
  if (label === 'expiry') f.setTime(EXPIRES)
  if (label === 'revoked') await f.create().revoke()
  if (label === 'contracts') f.a.taskContracts['T-0051'] = 'changed'
  if (label === 'binding') f.binding.contract = 'changed'
  if (label === 'decision') f.a.decisionHash = 'changed'
  if (label === 'threeMessages') f.store.update(s => { s.dl0294.reservations = [{}, {}, {}] })
  await assert.rejects(f.create().send()); assert.equal(f.sends(), 0)
})
test('no approved state, wrong fixed request/message/scope cannot reserve', async t => {
  const f = await fixture(t); await assert.rejects(f.create().send()); await f.create().activate()
  const s = f.store.read(), c = { id: REQUEST_ID, requestId: REQUEST_ID, intent: 'root_coordination', principal: 'local:kille', target: ROOT_THREAD,
    message: f.a.message, messageHash: MESSAGE_HASH, bindingContract: f.binding.contract, approval: { scope: 'DL0294_ROOT_COORDINATION', digest: CONTRACT_DIGEST } }
  assertRootCoordination(s, c, f.now(), f.a, f.binding)
  for (const change of [v => v.intent = 'lead_status', v => v.id = 'other', v => v.message += 'execute DB', v => v.target = childId,
    v => v.approval.scope = 'ONE_READ_ONLY_LEAD_STATUS_MESSAGE', v => v.principal = 'other']) {
    const value = structuredClone(c); change(value); assert.throws(() => assertRootCoordination(s, value, f.now(), f.a, f.binding))
  }
})
test('legitimate task progress after send does not block read-only result collection', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send()
  f.a.taskContracts['T-0051'] = 'officialRootProgress'
  assert.equal((await f.create().collect()).state, 'ANSWERED_UNVERIFIED'); assert.equal(f.sends(), 1)
})

test('exact alpha read profile accepts only pinned schema and Root; drift and ordinary readers fail closed', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vuda-alpha-')); t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  // Reuse only column names/types from the verified local schema, not any stored conversation.
  for (const [name, table] of [['state_5.sqlite', 'threads'], ['thread_history_1.sqlite', 'thread_items']]) {
    const source = new DatabaseSync('D:/cx/' + name, { readOnly: true })
    const columns = source.prepare('PRAGMA table_info(' + table + ')').all(); source.close()
    const db = new DatabaseSync(path.join(directory, name))
    db.exec('CREATE TABLE ' + table + '(' + columns.map(c => '"' + c.name + '" ' + c.type).join(',') + ')')
    if (table === 'threads') db.prepare('INSERT INTO threads(id,cli_version,history_mode,archived) VALUES(?,?,?,0)').run(ROOT_THREAD, PROFILE.version, 'paginated')
    db.close()
  }
  const command = { target: ROOT_THREAD, requestId: REQUEST_ID, sentAt: '2026-11-07T06:00:00Z' }
  const ordinary = await createLocalHistory({ codeHome: directory })
  await assert.rejects(ordinary.read(command), { code: 'HISTORY_VERSION_UNSUPPORTED' })
  const alpha = await createLocalHistory({ codeHome: directory, compatibilityProfile: PROFILE })
  assert.equal((await alpha.read(command)).compatibility.cliVersion, PROFILE.version)
  await assert.rejects(alpha.read({ ...command, target: childId }), { code: 'HISTORY_VERSION_UNSUPPORTED' })
  const db = new DatabaseSync(path.join(directory, 'thread_history_1.sqlite')); db.exec('ALTER TABLE thread_items ADD COLUMN unexpected TEXT'); db.close()
  await assert.rejects(alpha.read(command), { code: 'HISTORY_SCHEMA_UNSUPPORTED' })
})

test('store reservation failure stops external send; original request cannot be silently reconstructed', async t => {
  const f = await fixture(t); await f.create().activate()
  const update = f.store.update; f.store.update = () => { throw Object.assign(Error(), { code: 'MOCK_DISK_FULL' }) }
  await assert.rejects(f.create().send(), { code: 'MOCK_DISK_FULL' }); assert.equal(f.sends(), 0)
  f.store.update = update
  assert.equal(createStore(f.directory).read().commands.length, 0)
})

test('response persists before independent evidence failure and cannot become accepted', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send()
  const result = await f.create(() => { throw Object.assign(Error(), { code: 'MOCK_GIT_UNAVAILABLE' }) }).collect()
  assert.equal(result.state, 'ANSWERED_UNVERIFIED'); assert.equal(result.verification.claims.state, 'BLOCKED')
  assert.equal(f.store.read().commands.at(-1).observation.result.value.status, 'RESULT')
  assert.deepEqual(result.verification.claims.defects, ['MOCK_GIT_UNAVAILABLE'])
})
test('a VFC mismatch without a dated response basis remains unverified and cannot become product acceptance', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send()
  const observe = f.transport.observe
  f.transport.observe = async c => { const o = await observe(c); o.result.value.facts = [{ task_id: 'T-0051', status: 'COMPLETED' }]; o.result.value.evidence_refs = [`Git:${'a'.repeat(40)}`]; return o }
  const result = await f.create(() => ({ at: f.now(), head: 'a'.repeat(40), sources: ['VFC', 'Git'], tasks: [{ id: 'T-0051', status: 'READY' }] })).collect()
  assert.equal(result.state, 'ANSWERED_UNVERIFIED'); assert.equal(result.verification.productAcceptance, 'UNVERIFIED')
  assert.equal(result.verification.claims.facts[0].vfcState, 'UNKNOWN')
  assert.equal(result.verification.claims.defects.includes('COMPARISON_TIME_UNCONFIRMED'), true)
})

test('MOCK restarted collection preserves original verification, reconciles later Git state and never resends', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send()
  const observe = f.transport.observe
  let revised = false
  f.transport.observe = async c => {
    const o = await observe(c)
    if (!o.result) return o
    const value = { ...o.result.value, facts: [
      { task_id: 'T-0051', status: 'COMPLETED', commit: 'b'.repeat(40) },
      { task_id: 'T-0051', status: 'MAIN_NOT_INTEGRATED', commit: 'a'.repeat(40) }] }
    if (revised) value.summary += ' Later independent observation.'
    return { ...o, result: { ...o.result, value, rawText: JSON.stringify(value) } }
  }
  const snapshot = { at: f.now(), head: 'a'.repeat(40), sources: ['VFC', 'Git'],
    tasks: [{ id: 'T-0051', status: 'COMPLETED', commit: 'b'.repeat(40), commitResolution: 'RESOLVED', integrated: false }] }
  const first = await f.create(() => structuredClone(snapshot)).collect(), historical = JSON.stringify(first.verification)
  f.setTime('2026-11-07T06:01:00Z'); snapshot.at = f.now(); snapshot.head = 'c'.repeat(40); snapshot.tasks[0].integrated = true
  const current = await f.create(() => structuredClone(snapshot)).collect()
  assert.equal(current.state, 'ANSWERED_UNVERIFIED'); assert.equal(current.verification.claims.temporal.state, 'STATE_ADVANCED')
  assert.equal(current.verification.rawDigest, first.verification.rawDigest)
  const saved = createStore(f.directory).read().commands.at(-1)
  assert.equal(JSON.stringify(saved.verificationHistory[0]), historical)
  await f.create(() => structuredClone(snapshot)).collect()
  assert.equal(createStore(f.directory).read().commands.at(-1).verificationHistory.length, 1)
  revised = true; await f.create(() => structuredClone(snapshot)).collect()
  const history = createStore(f.directory).read().commands.at(-1)
  assert.equal(messageDigest(history.observationHistory[0].rawText), first.verification.rawDigest)
  assert.notEqual(history.verification.rawDigest, first.verification.rawDigest)
  await assert.rejects(f.create().send(), { code: 'DUPLICATE_SEND_BLOCKED' }); assert.equal(f.sends(), 1)
})

test('ordinary chat polling never adopts or rewrites the separately authorized Root request', async t => {
  const f = await fixture(t); await f.create().activate(); await f.create().send(); await f.create().collect()
  const before = JSON.stringify(f.store.read().commands)
  let observations = 0
  const core = createCore({ store: f.store, now: f.now, evidence: () => ({ tasks: [], sources: ['VFC', 'Git'], head: 'a'.repeat(40) }),
    transport: { observe() { observations++; throw Error('wrong transport') } } })
  await core.poll({ principal: 'local:kille', channel: 'local', role: 'approver' })
  assert.equal(observations, 0); assert.equal(JSON.stringify(f.store.read().commands), before)
})

test('complete multiline RESULT is correlated without raw reformatting; partial JSON and wrong IDs remain unaccepted', () => {
  const message = 'fixed request ' + REQUEST_ID
  const command = { requestId: REQUEST_ID, target: ROOT_THREAD, messageHash: messageDigest(message) }
  const result = JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'RESULT', summary: 'MOCK independent HOLD', facts: [], unknown: [] }, null, 2) + '\n'
  const rows = [
    { turnId: 'turn', ordinal: 1, item: { type: 'userMessage', id: 'u', content: [{ type: 'text', text: message }] } },
    { turnId: 'turn', ordinal: 2, item: { type: 'agentMessage', id: 'a', text: JSON.stringify({ request_id: REQUEST_ID, lead_uuid: ROOT_THREAD, status: 'ACK' }) } },
    { turnId: 'turn', ordinal: 3, item: { type: 'agentMessage', id: 'r', text: result } },
  ]
  const observed = correlateHistory(command, rows, 'MOCK')
  assert.equal(observed.state, 'ANSWERED'); assert.equal(observed.result.rawText, result)
  assert.equal(messageDigest(observed.result.rawText), messageDigest(result))
  rows[2].item.text = result.slice(0, -4); assert.equal(correlateHistory(command, rows, 'MOCK').result, null)
  rows[2].item.text = result.replace(ROOT_THREAD, childId); assert.equal(correlateHistory(command, rows, 'MOCK').result, null)
})
