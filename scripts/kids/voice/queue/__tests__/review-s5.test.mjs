// scripts/kids/voice/queue/__tests__/review-s5.test.mjs
// 독립 검토(CLAUDE_CODE_PLAY_TTS_QUOTA_INSTRUCTION §5 2~6) — runDay 를 가짜 fetch 로 끝까지 돌린다(네트워크·실제 TTS·올리기 없음).
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

import { segmentKey } from '../assemble.mjs'
import { FALLBACK } from '../config.mjs'
import { emptyQueue, enqueue, quotaDay } from '../queue.mjs'
import { runDay } from '../run.mjs'
import { selectPages } from '../publish.mjs'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../../..')
const TMP = `/__review_s5_${process.pid}`
const TMP_DIR = path.join(ROOT, 'apps/web/public', TMP)
// runDay 의 쪽 잇기(writeSetPages)는 /kids/media/narr/<book>/ 에 쓴다 — 가짜 책 b1 쪽도 지운다(실제 책 폴더는 UUID · 2026-12-21 독립 검토).
const PAGE_DIR = path.join(ROOT, 'apps/web/public/kids/media/narr/b1')
test.after(() => { fs.rmSync(TMP_DIR, { recursive: true, force: true }); fs.rmSync(PAGE_DIR, { recursive: true, force: true }) })
test.beforeEach(() => fs.rmSync(TMP_DIR, { recursive: true, force: true }))

const NOW = new Date('2026-12-16T08:30:00Z') // 한국 17:30 → 한도 날 2026-12-16
const RATE = 24000
const cfg = { ...FALLBACK, budget: { production: 2, fix: 1, test: 1 }, spacing_ms: 0, silence_fallback_seconds: [] }
const env = { VOICE_GEN_APPROVED: '1', GEMINI_API_KEY: 'test-key' }

const TEXTS = { p01s1: 'The cat sat on the mat today.', p01s2: 'The dog ran to the big red ball.', p01s3: 'They both went home to sleep now.', p02s1: 'The sun came up over the hill.' }
function seg(sentence, order, o = {}) {
  const s = { id: `narr/b1/${sentence}-clear`, out: `${TMP}/${sentence}.wav`, group: 'narration', kind: 'narration_clear', lane: 'production', priority: 1, lang: 'en', text: TEXTS[sentence], voice: 'Kore', style: 'calm', model: cfg.model, book_id: 'b1', set: 'clear', sentence, order, ...o }
  return { ...s, key: segmentKey(s) }
}
const req = (id, segs, o = {}) => ({ id, lane: 'production', priority: 1, group: 'narration', kind: 'narration_clear', book_id: 'b1', set: 'clear', voices: ['Kore'], styles: ['calm'], seconds: 10, segments: segs.map((s, i) => ({ n: i + 1, ...s })), ...o })

/** 문장마다 200Hz 소리(낱말당 0.4초) + 1초 무음. */
function audioFor(texts) {
  const parts = []
  texts.forEach((t, i) => {
    const n = Math.round(t.split(/\s+/).length * 0.4 * RATE)
    const buf = Buffer.alloc(n * 2)
    for (let j = 0; j < n; j++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 200 * j / RATE) * 12000), j * 2)
    parts.push(buf)
    if (i < texts.length - 1) parts.push(Buffer.alloc(RATE * 2))
  })
  return Buffer.concat(parts)
}

/** 가짜 fetch: 호출을 세고, TTS 는 요청 글로 소리를 만든다. mishear = 받아 적기에서 틀리게 들을 글. */
function fakeFetch({ status = 200, mishear = new Set(), listenStatus = 200, bleed = new Set() } = {}) {
  const calls = { tts: 0, listen: 0, models: 0 }
  const fn = async (url, init) => {
    const u = String(url)
    const reply = (code, obj) => ({ status: code, text: async () => JSON.stringify(obj), json: async () => obj })
    if (u.includes('/models?')) { calls.models++; return reply(200, { models: [{ name: 'models/gemini-9.9-flash' }] }) }
    if (u.endsWith('/interactions')) {
      calls.tts++
      if (status !== 200) return reply(status, { error: { code: status } })
      const texts = JSON.parse(init.body).input[0].content.map((c) => c.text.replace(cfg.pause_mark, '').trim())
      calls.lastTexts = texts
      return reply(200, { steps: [{ content: [{ type: 'audio', data: audioFor(texts).toString('base64'), mime_type: `audio/pcm;rate=${RATE}` }] }] })
    }
    if (u.includes(':generateContent')) {
      calls.listen++
      if (listenStatus !== 200) return reply(listenStatus, { error: { code: listenStatus } })
      const parts = JSON.parse(init.body).contents[0].parts
      const k = parts.filter((p) => p.inlineData).length
      // 통과 조각 하나씩 다시 듣기(single_confirm · 3차 §3): 묶음 글이 아니면 통과한 조각을 차례대로 돌려준다(bleed 에 든 글은 뒤 문장 머리를 붙여 들린다).
      if (k === 1 && !parts.some((p) => /^You will hear/.test(p.text ?? ''))) {
        const ok = calls.lastTexts.map((t, i) => [t, i]).filter(([t]) => !mishear.has(t))
        const [t, i] = ok[calls.single ?? 0] ?? ['', -1]
        calls.single = (calls.single ?? 0) + 1
        const next = calls.lastTexts[i + 1]
        return reply(200, { candidates: [{ content: { parts: [{ text: bleed.has(t) && next ? `${t} ${next.split(' ')[0]}` : t }] } }] })
      }
      const said = calls.lastTexts.slice(calls.offset ?? 0, (calls.offset ?? 0) + k)
      calls.offset = (calls.offset ?? 0) + k
      const text = said.map((t, i) => `${i + 1}: ${mishear.has(t) ? 'something else entirely here' : t}`).join('\n')
      return reply(200, { candidates: [{ content: { parts: [{ text }] } }] })
    }
    throw new Error(`예상 밖 fetch ${u}`)
  }
  return { fn, calls }
}

async function withFetch(fake, f) {
  const real = globalThis.fetch
  globalThis.fetch = async (u, i) => { const r = await fake.fn(u, i); if (String(u).endsWith('/interactions')) { fake.calls.offset = 0; fake.calls.single = 0 } return r }
  try { return await f() } finally { globalThis.fetch = real }
}

const run = (q, ledger) => runDay(q, ledger, cfg, { now: () => NOW, save: () => {}, log: () => {}, env })

test('§5-5·4: 기록된 요청 수 = 실제 TTS 호출 수, 생산 몫을 넘겨 보내지 않는다', async () => {
  const q = emptyQueue()
  enqueue(q, [req('r1', [seg('p01s1', 0)]), req('r2', [seg('p01s2', 1)]), req('r3', [seg('p01s3', 2)])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  const fake = fakeFetch()
  await withFetch(fake, () => run(q, ledger))
  const d = q.days[quotaDay(NOW, cfg.reset_hour_kst)]
  assert.equal(fake.calls.tts, 2)
  assert.equal(d.tts_calls.production + d.tts_calls.fix + d.tts_calls.test, fake.calls.tts)
  assert.equal(q.items.filter((i) => i.state === 'queued').length, 1)
  // 같은 날 다시 돌려도 더 보내지 않는다
  await withFetch(fake, () => run(q, ledger))
  assert.equal(fake.calls.tts, 2)
})

test('§5-4: 시험 길은 생산 몫을 쓰지 못한다', async () => {
  const q = emptyQueue()
  enqueue(q, [req('t1', [seg('p01s1', 0)], { lane: 'test' }), req('t2', [seg('p01s2', 1)], { lane: 'test' })], 't')
  q.items.forEach((i) => { i.approved = true })
  const fake = fakeFetch()
  await withFetch(fake, () => run(q, { clips: {}, pages: {} }))
  const d = q.days[quotaDay(NOW, cfg.reset_hour_kst)]
  assert.equal(fake.calls.tts, 1)
  assert.deepEqual(d.tts_calls, { production: 0, fix: 0, test: 1 })
})

test('§5-4: 429 뒤에는 그날 더 두드리지 않는다(다시 돌려도)', async () => {
  const q = emptyQueue()
  enqueue(q, [req('r1', [seg('p01s1', 0)]), req('r2', [seg('p01s2', 1)])], 't')
  q.items.forEach((i) => { i.approved = true })
  const fake = fakeFetch({ status: 429 })
  await withFetch(fake, () => run(q, { clips: {}, pages: {} }))
  await withFetch(fake, () => run(q, { clips: {}, pages: {} }))
  assert.equal(fake.calls.tts, 1)
  assert.equal(q.days[quotaDay(NOW, cfg.reset_hour_kst)].stopped, '429')
})

test('§5-2: 검증 실패 조각은 파일·장부·쪽·올리기 어디에도 없다', async () => {
  const q = emptyQueue()
  const s1 = seg('p01s1', 0), s2 = seg('p01s2', 1)
  enqueue(q, [req('r1', [s1, s2])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  const fake = fakeFetch({ mishear: new Set([TEXTS.p01s2]) })
  await withFetch(fake, () => run(q, ledger))
  assert.ok(ledger.clips[s1.key], '통과 조각은 장부에')
  assert.equal(ledger.clips[s2.key], undefined)
  assert.equal(fs.existsSync(path.join(TMP_DIR, 'p01s2.wav')), false)
  assert.deepEqual(Object.keys(ledger.pages), [], '쪽 1 은 문장이 덜 모여 만들지 않는다')
  assert.equal(selectPages(ledger, q, { set: 'clear' }).pages.length, 0)
  const fix = q.items.find((i) => i.lane === 'fix')
  assert.ok(fix && fix.state === 'queued' && fix.approved === true)
  assert.deepEqual(fix.segments.map((s) => s.key), [s2.key])
})

test('3차 §3: 하나씩 다시 들었을 때 뒤 문장 머리가 붙은 통과 조각은 실패(고침)로 돌린다', async () => {
  const q = emptyQueue()
  const s1 = seg('p01s1', 0), s2 = seg('p01s2', 1)
  enqueue(q, [req('r1', [s1, s2])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  const fake = fakeFetch({ bleed: new Set([TEXTS.p01s1]) })
  await withFetch(fake, () => run(q, ledger))
  assert.equal(ledger.clips[s1.key], undefined, '이웃이 섞인 조각은 장부에 없다')
  assert.ok(ledger.clips[s2.key], '깨끗한 조각은 통과')
  assert.equal(fs.existsSync(path.join(TMP_DIR, 'p01s1.wav')), false)
  const v = q.items.find((i) => i.id === 'r1').verdicts[0]
  assert.deepEqual(v.reasons, ['neighbour_sentence:next'])
  assert.equal(v.heard_single, `${TEXTS.p01s1} The`)
  assert.equal(fake.calls.listen, 3, '묶음 한 번 + 통과 조각 둘 하나씩')
  assert.deepEqual(q.items.find((i) => i.lane === 'fix').segments.map((s) => s.key), [s1.key])
})

test('§5-2 결함 회귀: 두 요청에 갈린 또렷한 낭독 쪽은 문장이 다 모일 때만, 빠짐없이 잇는다', async () => {
  const q = emptyQueue()
  enqueue(q, [req('rA', [seg('p01s1', 0), seg('p01s2', 1)]), req('rB', [seg('p01s3', 2), seg('p02s1', 3)])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  const fake = fakeFetch()
  await withFetch(fake, () => run(q, ledger))
  assert.deepEqual(ledger.pages['b1/clear/1'].sentences, ['p01s1', 'p01s2', 'p01s3'])
  assert.deepEqual(ledger.pages['b1/clear/2'].sentences, ['p02s1'])
  const sel = selectPages(ledger, q, { set: 'clear' })
  assert.deepEqual(sel.pages.map((p) => p.sentence_starts.length), [3, 1])
})

test('§5-3: 이미 대기 중인 열쇠는 다시 묶여 요청 id 가 달라져도 다시 넣지 않는다', () => {
  const q = emptyQueue()
  const a = seg('p01s1', 0), b = seg('p01s2', 1), c = seg('p01s3', 2)
  enqueue(q, [req('r1', [a, b])], 't')
  const res = enqueue(q, [req('r2', [a, b, c])], 't')
  assert.equal(res.added, 1)
  const keys = q.items.filter((i) => i.state === 'queued').flatMap((i) => i.segments.map((s) => s.key))
  assert.equal(new Set(keys).size, keys.length)
  assert.deepEqual(q.items[1].segments.map((s) => [s.n, s.key]), [[1, c.key]])
  assert.equal(enqueue(q, [req('r3', [a])], 't').skipped, 1)
})

test('§5-6: 한국어·글자 낱소리·챈트 요청은 보내지지 않는다', async () => {
  const q = emptyQueue()
  enqueue(q, [
    req('k1', [seg('p01s1', 0, { lang: 'ko' })]),
    req('k2', [seg('p01s2', 1, { kind: 'letter_phoneme' })]),
    req('k3', [seg('p01s3', 2, { kind: 'chant' })]),
  ], 't')
  q.items.forEach((i) => { i.approved = true })
  assert.deepEqual(q.items.map((i) => i.state), ['blocked', 'blocked', 'blocked'])
  const fake = fakeFetch()
  await withFetch(fake, () => run(q, { clips: {}, pages: {} }))
  assert.equal(fake.calls.tts, 0)
})

test('검토 1: 한 번 실패한 문장이 고침 요청에서 통과하면 그 쪽은 올릴 수 있다(문장별 최신 상태)', async () => {
  const q = emptyQueue()
  const s1 = seg('p01s1', 0), s2 = seg('p01s2', 1)
  enqueue(q, [req('r1', [s1, s2])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  await withFetch(fakeFetch({ mishear: new Set([TEXTS.p01s2]) }), () => run(q, ledger))
  assert.equal(selectPages(ledger, q, { set: 'clear' }).pages.length, 0)
  // 다음 한도 날 고침 요청이 통과
  const NEXT = new Date(NOW.getTime() + 24 * 3600e3)
  await withFetch(fakeFetch(), () => runDay(q, ledger, cfg, { now: () => NEXT, save: () => {}, log: () => {}, env }))
  const fix = q.items.find((i) => i.lane === 'fix')
  assert.equal(fix.state, 'done')
  assert.equal(ledger.clips[s2.key].request, fix.id)
  const sel = selectPages(ledger, q, { set: 'clear' })
  assert.deepEqual(sel.pages.map((p) => p.page), [1], JSON.stringify(sel.skipped))
})

test('검토 1: 실패·검증 안 된 최신 조각은 여전히 올리지 않는다', () => {
  const clip = (sentence, request) => ({ id: `narr/b1/${sentence}-clear`, book_id: 'b1', set: 'clear', sentence, request })
  const ledger = { clips: { a: clip('p01s1', 'r1') }, pages: { 'b1/clear/1': { request: 'r1', requests: ['r1'], sentences: ['p01s1'], starts: [0], out: '/x.wav', sha256: 'f'.repeat(64) } } }
  const item = (id, state, pass, o = {}) => ({ id, state, lane: 'production', segments: [{ id: 'narr/b1/p01s1-clear' }], verdicts: pass == null ? undefined : [{ id: 'narr/b1/p01s1-clear', pass }], history: [{ event: 'sent' }], ...o })
  const pick = (items) => selectPages(ledger, { items }, { set: 'clear' }).pages.length
  assert.equal(pick([item('r1', 'done', true)]), 1)
  assert.equal(pick([item('r1', 'fix', false)]), 0, '그 요청 판정 실패')
  assert.equal(pick([item('r1', 'done', true), item('f1', 'fix', false, { lane: 'fix' })]), 0, '나중 시도가 실패')
  assert.equal(pick([item('r1', 'done', true), item('f2', 'queued', null, { lane: 'fix', unverified: 'listen_429' })]), 0, '나중 시도가 검증 안 됨')
  assert.equal(pick([item('r1', 'done', true), item('f3', 'queued', null, { history: [] })]), 1, '아직 보내지 않은 대기 요청은 시도가 아니다')
  assert.equal(pick([item('r1', 'sent', null)]), 0, '판정 없음')
})

test('검토 2: 받아 적기 429 → 그날 받아 적기·생성 멈춤, 요청은 검증 안 됨으로 다시 대기(고침·통과 아님)', async () => {
  const q = emptyQueue()
  const s1 = seg('p01s1', 0), s2 = seg('p01s2', 1)
  enqueue(q, [req('r1', [s1]), req('r2', [s2])], 't')
  q.items.forEach((i) => { i.approved = true })
  const ledger = { clips: {}, pages: {} }
  const fake = fakeFetch({ listenStatus: 429 })
  await withFetch(fake, () => run(q, ledger))
  assert.equal(fake.calls.tts, 1)
  assert.equal(fake.calls.listen, 1, '429 뒤 더 받아 적지 않는다')
  const d = q.days[quotaDay(NOW, cfg.reset_hour_kst)]
  assert.equal(d.listen_stopped, '429')
  const r1 = q.items.find((i) => i.id === 'r1')
  assert.equal(r1.state, 'queued'); assert.equal(r1.unverified, 'listen_429'); assert.equal(r1.verdicts, undefined)
  assert.equal(q.items.some((i) => i.lane === 'fix'), false)
  assert.deepEqual(ledger.clips, {}); assert.equal(fs.existsSync(path.join(TMP_DIR, 'p01s1.wav')), false)
  assert.equal(selectPages(ledger, q, { set: 'clear' }).pages.length, 0)
  // 같은 날 다시 돌려도 보내지 않는다
  await withFetch(fake, () => run(q, ledger))
  assert.equal(fake.calls.tts, 1); assert.equal(fake.calls.listen, 1)
  // 다음 날에는 다시 만들어 검증한다
  const NEXT = new Date(NOW.getTime() + 24 * 3600e3)
  await withFetch(fakeFetch(), () => runDay(q, ledger, cfg, { now: () => NEXT, save: () => {}, log: () => {}, env }))
  assert.equal(r1.state, 'done'); assert.equal(r1.unverified, undefined); assert.ok(ledger.clips[s1.key])
})

// 10차(2026-12-23) — 같은 날 다시 보내기 · 생산·고침 몫 한 줄
const runWith = (q, c, o = {}) => runDay(q, { clips: {}, pages: {} }, c, { now: () => NOW, save: () => {}, log: () => {}, env, ...o })

test('10차 같은 날 다시: 실패 문장 고침 요청을 바로 뒤에 보내고, 같은 문장은 하루 두 번까지', async () => {
  const c2 = { ...cfg, budget: { production: 2, fix: 2, test: 0 } }
  const q = emptyQueue()
  enqueue(q, [req('r1', [seg('p01s1', 0), seg('p01s2', 1)]), req('r2', [seg('p01s3', 2)])], 't')
  q.items.forEach((i) => { i.approved = true })
  const texts = []
  const fake = fakeFetch({ mishear: new Set([TEXTS.p01s2]) })
  const spy = { fn: async (u, i) => { if (String(u).endsWith('/interactions')) texts.push(JSON.parse(i.body).input[0].content.map((c) => c.text.replace(cfg.pause_mark, '').trim()).join(' | ')); return fake.fn(u, i) }, calls: fake.calls }
  await withFetch(spy, () => runWith(q, c2, { retryMax: 2 }))
  // r1 → 실패한 p01s2 고침을 바로 다시(오늘 두 번째) → 또 실패 → 세 번째는 안 보냄 → r2
  assert.deepEqual(texts, [`${TEXTS.p01s1} | ${TEXTS.p01s2}`, TEXTS.p01s2, TEXTS.p01s3])
  const retried = q.items.filter((i) => i.history.some((h) => h.event === 'retry_same_day'))
  assert.equal(retried.length, 1)
  assert.equal(retried[0].lane, 'fix')
  const waiting = q.items.filter((i) => i.state === 'queued')
  assert.equal(waiting.length, 1, '세 번째 시도는 다음 날')
  assert.equal(waiting[0].segments[0].text, TEXTS.p01s2)
  assert.equal(waiting[0].history.some((h) => h.event === 'retry_same_day'), false)
})

test('10차 같은 날 다시: retryMax 가 없으면 옛 동작(고침은 다음 날)', async () => {
  const c2 = { ...cfg, budget: { production: 2, fix: 2, test: 0 } }
  const q = emptyQueue()
  enqueue(q, [req('r1', [seg('p01s1', 0), seg('p01s2', 1)]), req('r2', [seg('p01s3', 2)])], 't')
  q.items.forEach((i) => { i.approved = true })
  const fake = fakeFetch({ mishear: new Set([TEXTS.p01s2]) })
  await withFetch(fake, () => runWith(q, c2))
  assert.equal(fake.calls.tts, 2)
  assert.equal(q.items.filter((i) => i.state === 'queued' && i.lane === 'fix').length, 1)
})

test('10차 몫 한 줄: 고침 몫이 없으면 생산 몫으로 고침 요청을 보낸다(하루 합은 그대로)', async () => {
  const c2 = { ...cfg, budget: { production: 2, fix: 0, test: 0 } }
  const q = emptyQueue()
  enqueue(q, [req('f1', [seg('p01s1', 0)], { lane: 'fix' }), req('f2', [seg('p01s2', 1)], { lane: 'fix' }), req('f3', [seg('p01s3', 2)], { lane: 'fix' })], 't')
  q.items.forEach((i) => { i.approved = true })
  const fake = fakeFetch()
  await withFetch(fake, () => runWith(q, c2, { share: true }))
  assert.equal(fake.calls.tts, 2)
  assert.deepEqual(q.days[quotaDay(NOW, cfg.reset_hour_kst)].tts_calls, { production: 2, fix: 0, test: 0 })
  assert.equal(q.items.filter((i) => i.history.some((h) => h.budget === 'production')).length, 2)
  const q2 = emptyQueue()
  enqueue(q2, [req('g1', [seg('p01s1', 0)], { lane: 'fix' })], 't')
  q2.items.forEach((i) => { i.approved = true })
  const fake2 = fakeFetch()
  await withFetch(fake2, () => runWith(q2, c2))
  assert.equal(fake2.calls.tts, 0, 'share 없으면 고침 몫 0 이면 못 보낸다')
})
