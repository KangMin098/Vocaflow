// scripts/kids/voice/queue/__tests__/queue.test.mjs
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'

import { FALLBACK, mergeConfig } from '../config.mjs'
import { assemble, dedupe, requestBody, segmentKey, voiceGroups } from '../assemble.mjs'
import { blockedReason, textCheck, numberTargets } from '../targets.mjs'
import { cutOnSilence, joinPage, rangesFromTimes, parseTimes } from '../split.mjs'
import { parseNumbered, judgeSegment, drift } from '../verify.mjs'
import { canSend, day, emptyQueue, enqueue, halve, pickToday, projection, quotaDay, recordCall, stopFor429, enqueueFixes } from '../queue.mjs'
import { buildScope, emptyLedger } from '../cli.mjs'
import { loadConfig } from '../config.mjs'

const cfg = mergeConfig(null, null)
const seg = (id, o = {}) => ({ id, out: `/x/${id}.wav`, group: 'guide', kind: 'guide_line', lane: 'production', priority: 1, lang: 'en', text: `Hello ${id}.`, voice: 'Sulafat', style: 'S', model: 'm', order: 0, ...o })

test('설정: quota-defaults 가 출발값을 고치고 cast.quota 가 그 위에 온다', () => {
  assert.equal(cfg.request_max_seconds, 360)
  const real = mergeConfig(null, JSON.parse(fs.readFileSync(new URL('../../quota-defaults.json', import.meta.url), 'utf8')))
  assert.equal(real.request_max_seconds, 180)
  assert.equal(real.sentences_per_request_max, 14)
  assert.deepEqual(real.silence_fallback_seconds, [0.5, 0.8])
  assert.equal(real.max_voices_per_request, 2)
  assert.equal(real.spacing_ms, 7000)
  assert.ok(real.sources.quota_defaults.includes('request_max_seconds'))
  const c = mergeConfig({ quota: { silence_seconds: 0.5 } }, { defaults: { silence_seconds: 0.7, words_per_request: 20, budget: { test: 5 } } })
  assert.equal(c.silence_seconds, 0.5)
  assert.equal(c.words_per_request, 20)
  assert.deepEqual(c.budget, { ...FALLBACK.budget, test: 5 })
  assert.throws(() => mergeConfig(null, { budget: { production: 95 } }))
})

test('막힘: 한국어·글자 낱소리·챈트는 대기열에 못 들어간다', () => {
  assert.equal(blockedReason(seg('a', { lang: 'ko' })), 'korean_voice_blocked')
  assert.equal(blockedReason(seg('b', { text: '안녕' })), 'korean_voice_blocked')
  assert.equal(blockedReason(seg('c', { kind: 'letter_phoneme' })), 'letter_phoneme_blocked')
  assert.equal(blockedReason(seg('d', { kind: 'chant' })), 'chant_blocked')
  assert.throws(() => assemble([seg('e', { kind: 'chant' })], cfg))
  const q = emptyQueue()
  const r = enqueue(q, [{ id: 'r1', lane: 'production', priority: 1, segments: [seg('k', { lang: 'ko' })] }], 't')
  assert.equal(r.blocked, 1)
  assert.equal(pickToday(q, '2026-12-16', cfg).length, 0)
})

test('글 검사: 표시·빈 글·이렇게 읽기 미적용을 잡는다', () => {
  assert.deepEqual(textCheck(seg('a')), [])
  assert.ok(textCheck(seg('b', { text: 'Hi <long pause> there' })).includes('markup_in_text'))
  assert.ok(textCheck(seg('c', { text: '' })).includes('empty'))
  assert.ok(textCheck(seg('d', { text: 'I read it.' }), { sayAs: [{ word: 'read', say: 'red' }] }).includes('say_as_unapplied:read'))
})

test('해시 장부: 같은 글+목소리+말투+모델은 다시 만들지 않는다', () => {
  const a = seg('a', { text: 'Same.' }), b = seg('b', { text: 'Same.' }), c = seg('c', { text: 'Same.', style: 'Other' })
  assert.notEqual(segmentKey(a), segmentKey(c))
  const { fresh, reused } = dedupe([a, b, c], {})
  assert.equal(fresh.length, 2)
  assert.deepEqual(fresh[0].aliases, ['b'])
  const again = dedupe([a, c], { [segmentKey(a)]: { out: 'x' } })
  assert.equal(again.fresh.length, 1)
  assert.equal(again.reused.length, 1)
})

test('담기: 낱말 25개 상한·길이 상한·조각 번호', () => {
  const words = Array.from({ length: 60 }, (_, i) => seg(`w${i}`, { kind: 'word', group: 'word', text: `cat${i}`.replace(/\d/g, 'x'), order: i }))
  const reqs = assemble(dedupe(words.map((w, i) => ({ ...w, text: `word ${i}` }))).fresh, cfg)
  assert.deepEqual(reqs.map((r) => r.segments.length).sort((a, b) => b - a), [25, 25, 10])
  assert.deepEqual(reqs[0].segments.map((s) => s.n).slice(0, 3), [1, 2, 3])
  const long = Array.from({ length: 200 }, (_, i) => seg(`l${i}`, { group: 'narration', kind: 'narration_clear', set: 'clear', book_id: 'B', text: `This is a fairly long sentence number ${i} for the book.`, order: i }))
  for (const r of assemble(dedupe(long).fresh, cfg)) assert.ok(r.seconds <= cfg.request_max_seconds)
})

test('목소리 둘 규칙: 낭독자+인물1, 인물2+인물3 으로 가르고 책 차례는 order 로 남는다', () => {
  assert.deepEqual(voiceGroups(['Puck', 'Sulafat', 'Leda', 'Zephyr'], 'Sulafat'), [['Sulafat', 'Puck'], ['Leda', 'Zephyr']])
  const voices = ['Sulafat', 'Puck', 'Leda', 'Zephyr', 'Sulafat']
  const segs = voices.map((v, i) => seg(`s${i}`, { group: 'narration', kind: 'narration_story', set: 'story', book_id: 'B', voice: v, narrator: 'Sulafat', order: i }))
  const reqs = assemble(dedupe(segs).fresh, cfg)
  assert.equal(reqs.length, 2)
  for (const r of reqs) assert.ok(r.voices.length <= 2)
  const body = requestBody(reqs.find((r) => r.voices.length === 2), cfg)
  assert.equal(body.generation_config.speech_config.length, 2)
  assert.ok(body.input[0].content.some((c) => c.text.includes(cfg.pause_mark)))
})

function tone(sec, rate = 8000) { const a = new Float32Array(Math.round(sec * rate)); for (let i = 0; i < a.length; i++) a[i] = 0.3 * Math.sin(i * 0.2); return a }
function concat(parts) { const n = parts.reduce((a, p) => a + p.length, 0), o = new Float32Array(n); let at = 0; for (const p of parts) { o.set(p, at); at += p.length } return o }

test('자르기: 무음에서 문장 수만큼, 모자라면 받아 적기 시각으로', () => {
  const rate = 8000, sil = (s) => new Float32Array(Math.round(s * rate))
  const audio = concat([tone(1), sil(0.8), tone(1.2), sil(0.2), tone(0.5), sil(0.9), tone(0.7)])
  const cut = cutOnSilence(audio, rate, 3, 0.15)
  assert.equal(cut.ok, true)
  assert.equal(cut.ranges.length, 3)
  assert.equal(cut.extra, 1) // 짧은 쉼(0.2초)은 고르지 않는다
  assert.ok(Math.abs(cut.ranges[1].start - 1.4) < 0.1)
  assert.equal(cutOnSilence(audio, rate, 6, 0.15).ok, false)
  const t = rangesFromTimes(parseTimes('x [{"n":1,"start":0.1,"end":1},{"n":2,"start":1.8,"end":3}] y'), 2, 4)
  assert.equal(t.ok, true)
  assert.equal(t.ranges[1].start, 1.4)
  assert.equal(rangesFromTimes([{ n: 2, start: 0, end: 1 }, { n: 1, start: 2, end: 3 }], 2, 4).ok, false)
  const page = joinPage([tone(1), tone(0.5)], rate, 0.35)
  assert.deepEqual(page.starts, [0, 1.35])
})

test('검증: 번호 받아 적기·판정·흔들림', () => {
  assert.deepEqual(parseNumbered('1: a cat\n2. the dog', 2), ['a cat', 'the dog'])
  assert.equal(parseNumbered('1: a\n1: b', 2), null)
  assert.equal(parseNumbered('1: a', 2), null)
  const m = { seconds: 1.5, perWord: 0.5, loudness: -20, pitch: 200, endRise: 2 }
  assert.equal(judgeSegment({ text: 'The cat sat.', kind: 'guide_line', m, heard: 'the cat sat' }, cfg).pass, true)
  assert.ok(judgeSegment({ text: 'The cat sat.', m, heard: 'the hat sat' }, cfg).reasons.includes('transcript_mismatch'))
  assert.ok(judgeSegment({ text: 'cat', kind: 'word', m: { ...m, seconds: 0.6 }, heard: 'cat' }, cfg).reasons.some((r) => r.startsWith('word_end_rise')))
  const d = drift([m, m, { ...m, loudness: -28 }], cfg)
  assert.ok(d[2][0].startsWith('drift_loudness'))
})

const req = (id, lane, priority = 1, n = 2) => ({ id, lane, priority, group: 'guide', seconds: 10, voices: ['Sulafat'], styles: ['S'], segments: Array.from({ length: n }, (_, i) => ({ ...seg(`${id}-${i}`), key: segmentKey(seg(`${id}-${i}`)), n: i + 1 })) })

test('대기열: 하루 몫·시험은 생산 몫을 못 쓴다·셈 = 실제 호출', () => {
  const q = emptyQueue(), key = '2026-12-16'
  enqueue(q, [...Array.from({ length: 80 }, (_, i) => req(`p${i}`, 'production', 1)), ...Array.from({ length: 15 }, (_, i) => req(`t${i}`, 'test', 3))], 't')
  const pick = pickToday(q, key, cfg)
  assert.equal(pick.filter((i) => i.lane === 'production').length, 70)
  assert.equal(pick.filter((i) => i.lane === 'test').length, 10)
  for (let i = 0; i < 10; i++) recordCall(q, key, 'test', cfg)
  assert.equal(canSend(q, key, 'test', cfg), false)
  assert.throws(() => recordCall(q, key, 'test', cfg))
  assert.equal(day(q, key).tts_calls.production, 0)
  assert.equal(day(q, key).tts_calls.test, 10)
})

test('대기열: 429 면 그날 멈춘다', () => {
  const q = emptyQueue(), key = '2026-12-16'
  enqueue(q, [req('a', 'production'), req('b', 'production')], 't')
  recordCall(q, key, 'production', cfg)
  stopFor429(q, key, q.items[0])
  assert.equal(canSend(q, key, 'production', cfg), false)
  assert.equal(pickToday(q, key, cfg).length, 0)
  assert.throws(() => recordCall(q, key, 'production', cfg))
  assert.equal(pickToday(q, '2026-12-17', cfg).length, 2)
})

test('대기열: 실패 요청 반으로 쪼개기·고침 묶음은 fix 길', () => {
  const q = emptyQueue()
  enqueue(q, [req('a', 'production', 1, 5)], 't')
  const parts = halve(q, q.items[0], 'HTTP 500', 't2')
  assert.deepEqual(parts.map((p) => p.segments.length), [3, 2])
  assert.equal(q.items[0].state, 'split')
  assert.deepEqual(halve(q, { ...req('one', 'production', 1, 1), tries: 0, history: [] }, 'x', 't'), [])
  q.items[1].state = 'fix' // run.mjs 처럼 원 항목을 fix 로 바꾼 뒤 고침을 넣는다(대기 중 열쇠는 다시 넣지 않는다)
  const r = enqueueFixes(q, q.items[1].segments, cfg, 't3')
  assert.equal(r.added, 1)
  assert.equal(q.items.at(-1).lane, 'fix')
})

test('한도 날은 한국 17시에 바뀌고 예상 끝나는 날을 낸다', () => {
  assert.equal(quotaDay(new Date('2026-12-16T07:59:00Z')), '2026-12-15') // 한국 16:59
  assert.equal(quotaDay(new Date('2026-12-16T08:00:00Z')), '2026-12-16') // 한국 17:00
  const q = emptyQueue()
  enqueue(q, Array.from({ length: 150 }, (_, i) => req(`p${i}`, 'production')), 't')
  assert.deepEqual(projection(q, '2026-12-16', cfg).finish, '2026-12-18')
})

test('계획: 시범 12권 범위가 생산 하루 몫 안에 들고 막힌 것이 없다', () => {
  const { cast, cfg: real } = loadConfig()
  const directions = [{ schema: 'x', book_id: 'B1', title: 'T', flavor: 'funny', line: 'Funny.', narrator: 'lively', pace: 'normal', characters: [], refrains: [], say_as: [], grade: 'B', status: 'draft', sentences: [{ id: 'p01s1', page: 1, text: 'A cat.', say_text: 'A cat.', kind: 'statement', speaker: 'narrator' }, { id: 'p01s2', page: 1, text: 'Is it big?', say_text: 'Is it big?', kind: 'yesno', speaker: 'narrator' }] }]
  const scope = buildScope({ cfg: real, cast, directions, guideLines: { clips: [{ id: 'B1-open', role: 'model', lang: 'en', text: 'Look!' }, { id: 'B1-pip-open', role: 'pip', lang: 'ko', text: '봐!' }] }, index: {}, ledger: emptyLedger() })
  assert.equal(scope.rejected.length, 0)
  assert.equal(numberTargets(cast, { model: 'm' })[19].text.endsWith('twenty.'), true)
  assert.ok(!scope.all.some((s) => s.lang !== 'en'))
  assert.deepEqual([...new Set(scope.requests.map((r) => r.group))].sort(), ['check', 'guide', 'narration', 'number'])
})

import { cutWithFallback } from '../split.mjs'
import { selectPages, planPublish, bundleSha256, publish } from '../publish.mjs'

test('담기: 문장 조각은 sentences_per_request_max 이하', () => {
  const c = { ...cfg, sentences_per_request_max: 20, request_max_seconds: 9999 }
  const long = Array.from({ length: 49 }, (_, i) => seg(`n${i}`, { group: 'narration', kind: 'narration_clear', set: 'clear', book_id: 'B', text: `Line number ${i} here.`, order: i }))
  const reqs = assemble(dedupe(long).fresh, c)
  assert.deepEqual(reqs.map((r) => r.segments.length).sort((a, b) => b - a), [20, 20, 9])
})

test('몸통: 문장 하나 = 글 칸 하나(끝 빼고 긴 쉼), 목소리 둘은 speaker·voice', () => {
  const r = { voices: ['Sulafat', 'Puck'], segments: [seg('a', { voice: 'Sulafat' }), seg('b', { voice: 'Puck', style: 'T' })] }
  const b = requestBody(r, cfg)
  const c = b.input[0].content
  assert.equal(c.length, 2)
  assert.ok(c[0].text.endsWith(cfg.pause_mark))
  assert.ok(!c[1].text.includes(cfg.pause_mark))
  assert.deepEqual(c[1].annotations[0], { type: 'speech_metadata', style: 'T', speaker: 'S2' })
  assert.deepEqual(b.generation_config.speech_config, [{ speaker: 'S1', voice: 'Sulafat' }, { speaker: 'S2', voice: 'Puck' }])
  assert.deepEqual(requestBody({ voices: ['Sulafat'], segments: [seg('a')] }, cfg).generation_config.speech_config, [{ voice: 'Sulafat' }])
})

test('자르기: 무음 값을 차례로 바꿔 조각 수가 맞는 값을 고른다', () => {
  const rate = 8000, sil = (s) => new Float32Array(Math.round(s * rate))
  const a = concat([tone(1), sil(0.55), tone(1), sil(0.55), tone(1)])
  const r = cutWithFallback(a, rate, 3, [0.6, 0.5, 0.8])
  assert.equal(r.ok, true)
  assert.equal(r.silence, 0.5)
  assert.equal(r.ranges.length, 3)
})

const ledgerOf = () => ({
  clips: {
    k1: { id: 'c1', request: 'R1', book_id: 'B', set: 'clear', sentence: 'p01s01' },
    k2: { id: 'c2', request: 'R1', book_id: 'B', set: 'clear', sentence: 'p01s02' },
    k3: { id: 'c3', request: 'R2', book_id: 'B', set: 'clear', sentence: 'p02s01' },
  },
  pages: {
    'B/clear/1': { out: '/p1.wav', sha256: 'a'.repeat(64), seconds: 3, sentences: ['p01s01', 'p01s02'], starts: [0, 1.5], request: 'R1', model: 'm', style: 'S' },
    'B/clear/2': { out: '/p2.wav', sha256: 'b'.repeat(64), seconds: 2, sentences: ['p02s01', 'p02s02'], starts: [0, 1], request: 'R2', model: 'm', style: 'S' },
  },
})

test('올리기: 실패 조각이 섞인 쪽·장부에 없는 조각의 쪽은 올리지 않는다', () => {
  const ok = selectPages(ledgerOf(), { items: [] })
  assert.deepEqual(ok.pages.map((p) => p.page), [1])
  assert.ok(ok.skipped[0].why.includes('clip_missing:p02s02'))
  const failed = selectPages(ledgerOf(), { items: [{ id: 'R1', lane: 'production', state: 'fix', segments: [{ id: 'c2' }], verdicts: [{ id: 'c1', pass: true }, { id: 'c2', pass: false }] }] })
  assert.equal(failed.pages.length, 0)
  const badFile = selectPages(ledgerOf(), { items: [] }, { fileSha: () => 'x' })
  assert.equal(badFile.pages.length, 0)
})

test('올리기: 꾸러미 낭독 칸 계획 — 저장 해시 조건·다른 쪽 보존', () => {
  const { pages } = selectPages(ledgerOf(), { items: [] })
  const elements = { level: 1, narration: [{ page: 1, audio: '/old.wav' }, { page: 3, audio: '/keep.wav' }] }
  const row = { id: 'X', book_id: 'B', revision: 2, status: 'draft', elements, elements_sha256: bundleSha256(elements) }
  const [p] = planPublish(pages, [row], 'https://h.example')
  assert.equal(p.expected_sha, row.elements_sha256)
  assert.equal(p.sha, bundleSha256(p.elements))
  assert.deepEqual(p.elements.narration.map((n) => n.audio), ['https://h.example/storage/v1/object/public/play-book-audio/B/clear/page-01-aaaaaaaaaaaa.wav', '/keep.wav'])
  assert.deepEqual(p.elements.narration[0].sentence_starts, [{ sentence: 'p01s01', start: 0 }, { sentence: 'p01s02', start: 1.5 }])
  assert.equal(planPublish(pages, [{ ...row, elements_sha256: 'f'.repeat(64) }], 'o')[0].skip, 'stored_sha_mismatch')
})

test('올리기: 기본 DRY-RUN 은 쓰지 않고, --commit 은 승인 변수 없으면 거부, 쓰기는 해시 조건', async () => {
  const elements = { level: 1 }
  const calls = []
  const q = { in: (k, v) => { calls.push([k, v]); return q }, eq: (k, v) => { calls.push([k, v]); return q }, select: async () => ({ data: [{ id: 'X' }], error: null }) }
  const db = {
    from: () => ({ select: () => ({ in: () => ({ is: () => ({ order: async () => ({ data: [{ id: 'X', book_id: 'B', revision: 1, status: 'draft', elements, elements_sha256: bundleSha256(elements) }], error: null }) }) }) }), update: (v) => { calls.push(['update', v.elements_sha256]); return q } }),
    storage: { from: () => ({ upload: async (p) => { calls.push(['upload', p]); return { error: null } } }) },
  }
  const deps = { log: () => {}, connect: async () => ({ origin: 'o', db }), fileSha: (out) => (out === '/p1.wav' ? 'a'.repeat(64) : 'b'.repeat(64)), env: {} }
  await assert.rejects(publish({ ledger: ledgerOf(), queue: { items: [] } }, deps), /책 목록/)
  await assert.rejects(publish({ ledger: ledgerOf(), queue: { items: [] }, bookIds: [] }, deps), /책 목록/)
  const dry = await publish({ ledger: ledgerOf(), queue: { items: [] }, bookIds: ['B'] }, deps)
  assert.equal(dry.written, 0)
  assert.equal(calls.length, 0)
  await assert.rejects(publish({ ledger: ledgerOf(), queue: { items: [] }, bookIds: ['B'], commit: true }, deps), /VOICE_PUBLISH_APPROVED/)
  const bytes = Buffer.from('wav')
  const sha = createHash('sha256').update(bytes).digest('hex')
  const L = ledgerOf(); L.pages['B/clear/1'].sha256 = sha
  const res = await publish({ ledger: L, queue: { items: [] }, bookIds: ['B'], commit: true }, { ...deps, env: { VOICE_PUBLISH_APPROVED: '1' }, fileSha: () => sha, readFile: () => bytes })
  assert.equal(res.written, 1)
  assert.deepEqual(calls.filter((c) => c[0] === 'upload').map((c) => c[1]), [`B/clear/page-01-${sha.slice(0, 12)}.wav`])
  assert.ok(calls.some((c) => c[0] === 'elements_sha256' && c[1] === bundleSha256(elements)))
})

test('낱말 하루 몫: quota-defaults 의 word_daily_max 를 읽고 pickToday·recordCall 이 지킨다', async () => {
  const { emptyQueue, pickToday, recordCall, canSend } = await import('../queue.mjs')
  const { loadConfig } = await import('../config.mjs')
  assert.equal(loadConfig().cfg.word_daily_max, 6)
  assert.ok(loadConfig().cfg.sources.quota_defaults.includes('word_daily_max'))
  const cfg = mergeConfig(null, { word_daily_max: 2 })
  assert.equal(cfg.budget.production + cfg.budget.fix + cfg.budget.test <= cfg.daily_limit, true)
  assert.equal(cfg.budget.fix, 20)
  assert.throws(() => mergeConfig(null, { word_daily_max: 71 }))
  const q = emptyQueue()
  const mk = (id, group, lane = 'production') => ({ id, group, lane, priority: 1, state: 'queued', added: 'a', segments: [] })
  q.items.push(mk('w1', 'word'), mk('w2', 'word'), mk('w3', 'word'), mk('n1', 'narration'), mk('f1', 'narration', 'fix'))
  assert.deepEqual(pickToday(q, '2026-12-17', cfg).map((i) => i.id).sort(), ['f1', 'n1', 'w1', 'w2'])
  assert.equal(pickToday(q, '2026-12-17', cfg).filter((i) => i.group === 'word').length, 2)
  recordCall(q, '2026-12-17', 'production', cfg, 'word'); recordCall(q, '2026-12-17', 'production', cfg, 'word')
  assert.equal(canSend(q, '2026-12-17', 'production', cfg, 'word'), false)
  assert.equal(canSend(q, '2026-12-17', 'production', cfg, 'narration'), true)
  assert.throws(() => recordCall(q, '2026-12-17', 'production', cfg, 'word'))
  assert.equal(pickToday(q, '2026-12-17', cfg).filter((i) => i.group === 'word').length, 0)
  assert.equal(mergeConfig(null, null).word_daily_max, null)
  const { projection } = await import('../queue.mjs')
  assert.equal(projection(q, '2026-12-17', cfg).days, 2) // 낱말 3요청 ÷ 하루 2
})

test('올리기 책 목록(7차): --book 쉼표·--books 파일(줄·JSON)을 합치고, 비면 거절', async () => {
  const { publishBookIds } = await import('../cli.mjs')
  assert.deepEqual(publishBookIds('a,b', null), ['a', 'b'])
  assert.deepEqual(publishBookIds(null, 'f', () => 'b\r\nc\n\n'), ['b', 'c'])
  assert.deepEqual(publishBookIds('a', 'f', () => '["a","d"]'), ['a', 'd'])
  assert.throws(() => publishBookIds(null, null), /책 목록/)
  assert.throws(() => publishBookIds(' , ', 'f', () => '\n'), /책 목록/)
})
