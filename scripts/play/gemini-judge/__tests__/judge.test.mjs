// scripts/play/gemini-judge/__tests__/judge.test.mjs
// Gemini 판정기 — 네트워크 없이: 요청 조립 · 열쇠는 헤더에만 · 오류·기록에 열쇠 없음 · 출력 모양 검사 · 일치율 셈.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildRequest, generate, inlineBytes, pickFlash, preparedImagePart, redact, resolveModel, runRecord, sha256, toGeminiSchema, validate } from '../gemini.mjs'
import { ART_ITEMS, artPrompt, artSchema, judgeCriteria, textPicturePrompt, textPictureSchema } from '../tables.mjs'
import { agreement, agreementMarkdown, pickBoth } from '../agreement.mjs'
import { collectResults, judgeArt, judgeBook } from '../judge.mjs'

const KEY = 'AIzaTESTKEY_0123456789abcdefghijklmn'
const noSleep = async () => {}

/** 가짜 fetch: 부른 것을 적고, 차례대로 응답을 낸다. */
function fakeFetch(responses) {
  const calls = []
  const fn = async (url, init = {}) => {
    calls.push({ url, init })
    const r = responses[Math.min(calls.length - 1, responses.length - 1)]
    return { ok: r.status === 200, status: r.status, json: async () => r.body }
  }
  fn.calls = calls
  return fn
}
const reply = (obj) => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 }, modelVersion: 'gemini-9-flash' } })
const noAlphaSharp = () => ({ metadata: async () => ({ hasAlpha: false }) })

const deepHas = (o, k) => o && typeof o === 'object' && (k in o || Object.values(o).some((v) => deepHas(v, k)))

test('responseSchema: additionalProperties 빠지고 type 은 대문자 · enum 에 STRING', () => {
  const g = toGeminiSchema(textPictureSchema)
  assert.equal(deepHas(g, 'additionalProperties'), false)
  assert.equal(g.type, 'OBJECT')
  assert.equal(g.properties.text_picture.properties.verdict.type, 'STRING')
  assert.deepEqual(g.properties.text_picture.properties.verdict.enum, ['pass', 'fail'])
  assert.equal(g.properties.premeet.items.type, 'OBJECT')
  assert.deepEqual(g.required, textPictureSchema.required)
})

test('요청 본문: 글 + inline 그림 + JSON 강제, 열쇠 없음', () => {
  const body = buildRequest({ prompt: '판정', images: [{ inline_data: { mime_type: 'image/png', data: Buffer.from('abc').toString('base64') } }], schema: artSchema })
  assert.equal(body.contents[0].parts[0].text, '판정')
  assert.equal(body.contents[0].parts[1].inline_data.mime_type, 'image/png')
  assert.equal(body.generationConfig.responseMimeType, 'application/json')
  assert.equal(body.generationConfig.temperature, 0)
  assert.ok(body.generationConfig.responseSchema.properties.items)
  assert.equal(inlineBytes(body), 3)
  assert.ok(!JSON.stringify(body).includes(KEY))
})

test('generate: 열쇠는 x-goog-api-key 헤더에만 · URL·본문에 없음', async () => {
  const f = fakeFetch([reply({ verdict: 'pass' })])
  const r = await generate({ key: KEY, model: 'gemini-9-flash', body: { contents: [] }, fetchImpl: f, sleep: noSleep })
  assert.deepEqual(r.json, { verdict: 'pass' })
  const c = f.calls[0]
  assert.equal(c.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-9-flash:generateContent')
  assert.ok(!c.url.includes(KEY) && !/key=/.test(c.url))
  assert.equal(c.init.headers['x-goog-api-key'], KEY)
  assert.ok(!c.init.body.includes(KEY))
})

test('generate: 429 는 다시 · 400 은 멈춤 · 오류 글에 열쇠가 섞여도 가린다', async () => {
  const ok = await generate({ key: KEY, model: 'm1', body: { contents: [] }, fetchImpl: fakeFetch([{ status: 429, body: {} }, reply({ a: 1 })]), sleep: noSleep })
  assert.deepEqual(ok.json, { a: 1 })
  const bad = fakeFetch([{ status: 400, body: { error: { message: `API key ${KEY} invalid ?key=${KEY}` } } }])
  await assert.rejects(generate({ key: KEY, model: 'm1', body: { contents: [] }, fetchImpl: bad, sleep: noSleep }), (e) => {
    assert.ok(!e.message.includes(KEY), e.message)
    assert.match(e.message, /HTTP 400/)
    return true
  })
  assert.equal(bad.calls.length, 1)
  const thrown = async () => { throw new Error(`connect fail https://x?key=${KEY}`) }
  await assert.rejects(generate({ key: KEY, model: 'm1', body: { contents: [] }, fetchImpl: thrown, sleep: noSleep, retries: 0 }), (e) => !e.message.includes(KEY))
})

test('generate: 열쇠 없음 · 이상한 모델 이름 · 너무 큰 그림은 부르기 전에 멈춤', async () => {
  const f = fakeFetch([reply({})])
  await assert.rejects(generate({ key: '', model: 'm', body: { contents: [] }, fetchImpl: f }), /GEMINI_API_KEY/)
  await assert.rejects(generate({ key: KEY, model: 'm/../x?key=1', body: { contents: [] }, fetchImpl: f }), /모델 이름/)
  const big = { contents: [{ parts: [{ inline_data: { mime_type: 'image/png', data: 'A'.repeat(20 * 1024 * 1024) } }] }] }
  await assert.rejects(generate({ key: KEY, model: 'm', body: big, fetchImpl: f }), /너무 크다/)
  assert.equal(f.calls.length, 0)
})

test('응답: 막힘·빈 응답·JSON 아님은 throw', async () => {
  for (const body of [{ promptFeedback: { blockReason: 'SAFETY' } }, { candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] }, { candidates: [{ content: { parts: [{ text: 'not json' }] } }] }]) {
    await assert.rejects(generate({ key: KEY, model: 'm', body: { contents: [] }, fetchImpl: fakeFetch([{ status: 200, body }]), sleep: noSleep }))
  }
})

test('기본 모델: gemini-<판>-flash 중 판이 가장 큰 것(lite·tts·latest 제외, 3.10 > 3.8)', async () => {
  assert.equal(pickFlash(['models/gemini-3.8-flash', 'gemini-3.10-flash', 'gemini-3.8-flash-lite', 'gemini-flash-latest', 'gemini-3.8-flash-tts', 'gemini-2.5-flash']), 'gemini-3.10-flash')
  assert.equal(pickFlash(['gemini-pro-latest']), null)
  const f = fakeFetch([{ status: 200, body: { models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-4-flash', supportedGenerationMethods: ['embedContent'] }] } }])
  assert.equal(await resolveModel({ key: KEY, fetchImpl: f }), 'gemini-3.8-flash')
  assert.ok(!f.calls[0].url.includes(KEY))
  await assert.rejects(resolveModel({ key: KEY, model: 'gemini-x', fetchImpl: f }), /목록에 없음/)
})

test('redact · runs.jsonl 줄에 열쇠 없음', () => {
  assert.equal(redact(`a ${KEY} b`, KEY), 'a [REDACTED] b')
  assert.equal(redact('u?key=SECRET&x=1'), 'u?key=[REDACTED]&x=1')
  const rec = runRecord({ mode: 'art-intake', model: 'm', id: 'ship', sha256: 'ab', ok: false, error: `bad ${KEY}`, at: 't', key: KEY }, KEY)
  assert.ok(!JSON.stringify(rec).includes(KEY))
  assert.equal('key' in rec, false)
  assert.deepEqual(Object.keys(rec), ['at', 'mode', 'model', 'id', 'sha256', 'ok', 'seconds', 'error'])
})

test('출력 검사: Codex 모양은 통과 · 정의 밖 칸·enum 밖·없는 칸은 걸림', () => {
  const good = { bookId: 'b', pages_seen: 3, title_pages: { verdict: 'agree', note: '' }, text_picture: { verdict: 'pass', note: '' }, question: { verdict: 'agree', note: '' }, usage: { verdict: 'agree', bands: ['3-4'], mode: 'together', note: '' }, premeet: [{ word: 'cat', verdict: 'agree', note: '' }], names: { verdict: 'agree', note: '' } }
  assert.deepEqual(validate(good, textPictureSchema), [])
  assert.ok(validate({ ...good, extra: 1 }, textPictureSchema).length)
  assert.ok(validate({ ...good, text_picture: { verdict: 'ok', note: '' } }, textPictureSchema).length)
  const { names, ...noNames } = good
  assert.ok(validate(noNames, textPictureSchema).some((e) => e.includes('names')))
  assert.ok(validate({ ...good, usage: { ...good.usage, bands: ['7-8'] } }, textPictureSchema).length)
  assert.ok(validate({ verdict: 'pass', items: { shows: true }, note: '' }, artSchema).length)
})

test('글그림 판정표는 r17 Codex 출력 모양과 같다(파일이 있을 때)', (t) => {
  const f = 'D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r17/judge/codex-schema.json'
  if (!fs.existsSync(f)) { t.skip('codex-schema.json 없음'); return }
  assert.deepEqual(textPictureSchema, JSON.parse(fs.readFileSync(f, 'utf8')))
})

test('프롬프트: 낱말·보여야 할 것 · 첫 판정자 초안 · JUDGE.md Criteria 만', () => {
  const p = artPrompt({ id: 'ship', must_show: ['one red ship'] })
  assert.match(p, /낱말: "ship"/)
  assert.match(p, /one red ship/)
  for (const k of ART_ITEMS) assert.ok(p.includes(`- ${k}:`), k)
  assert.equal(judgeCriteria('head\nCriteria:\n- a\nRules:\n- r'), 'Criteria:\n- a')
  const book = { bookId: 'b1', title: 'T', island: 4, course: 'c', band: 'da', adds: ['ra_sea'], pages: [{ illustration: 0, text: 'Hi', image: '/x/0.png' }, { illustration: 1, text: '', image: null }] }
  const tp = textPicturePrompt(book, { title_pages: [], text_picture: { verdict: 'pass' }, question: {}, usage: {}, premeet: [], names: { final: ['Ann'] } }, 'Criteria: x')
  assert.match(tp, /열린 바다/)
  assert.match(tp, /\[0\] \(그림 0\.png — 붙인 그림 중 1번째\) Hi/)
  assert.match(tp, /\[1\] \(그림 없음\) \(글 없음\)/)
  assert.match(tp, /"Ann"/)
  assert.match(tp, /Criteria: x/)
})

test('judgeArt: sha 가 다르면 부르지 않음 · 같으면 page 판정 JSON', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gj-'))
  const img = path.join(dir, 'ship.webp')
  fs.writeFileSync(img, Buffer.from('fake-webp'))
  const f = fakeFetch([reply({ verdict: 'pass', items: Object.fromEntries(ART_ITEMS.map((k) => [k, true])), seen: ['ship'], note: '배' })])
  const deps = { key: KEY, model: 'gemini-9-flash', fetchImpl: f, sleep: noSleep, now: () => '2026-12-25T00:00:00.000Z', sharp: noAlphaSharp }
  await assert.rejects(judgeArt({ id: 'ship', sha256: '0'.repeat(64), must_show: ['x'] }, img, deps), /sha_mismatch/)
  assert.equal(f.calls.length, 0)
  const { out } = await judgeArt({ id: 'ship', image: 'pics/ship.webp', sha256: sha256(Buffer.from('fake-webp')), must_show: ['one red ship'] }, img, deps)
  assert.equal(out.verdict, 'pass')
  assert.equal(out._meta.model, 'gemini-9-flash')
  assert.equal(out._meta.consistent, true)
  assert.equal(out._meta.flattened_on_white, false)
  assert.ok(!JSON.stringify(out).includes(KEY))
  const sent = JSON.parse(f.calls[0].init.body)
  assert.equal(sent.contents[0].parts[1].inline_data.mime_type, 'image/webp')
  // results.json 모양(claude.json 과 같은 칸)
  fs.writeFileSync(path.join(dir, 'ship.json'), JSON.stringify(out))
  const res = collectResults(dir, { entries: [{ id: 'ship', sha256: out.sha256 }, { id: 'none', sha256: 'x' }] }, 'gemini-9-flash', '2026-12-25')
  assert.deepEqual(Object.keys(res), ['judge', 'model', 'date', 'results'])
  assert.deepEqual(Object.keys(res.results[0]), ['id', 'sha256', 'verdict', 'items', 'note'])
  assert.equal(res.results.length, 1)
})

test('투명 그림은 흰 바탕 PNG 로 · 투명 없으면 원본', async () => {
  const calls = []
  const fake = (b) => ({
    metadata: async () => ({ hasAlpha: String(b) === 'alpha' }),
    flatten: (o) => { calls.push(o); return { png: () => ({ toBuffer: async () => Buffer.from('flat') }) } },
  })
  const a = await preparedImagePart('x.webp', Buffer.from('alpha'), { sharp: fake })
  assert.equal(a.flattened, true)
  assert.equal(a.part.inline_data.mime_type, 'image/png')
  assert.equal(Buffer.from(a.part.inline_data.data, 'base64').toString(), 'flat')
  assert.deepEqual(calls[0], { background: '#ffffff' })
  const b = await preparedImagePart('x.webp', Buffer.from('opaque'), { sharp: fake })
  assert.equal(b.flattened, false)
  assert.equal(b.part.inline_data.mime_type, 'image/webp')
  await assert.rejects(preparedImagePart('x.webp', Buffer.from('a'), { sharp: null }), /sharp/)
})

test('judgeBook: bookId·premeet 낱말 차례가 다르면 결과를 쓰지 않음', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gj-'))
  const img = path.join(dir, '0.png')
  fs.writeFileSync(img, Buffer.from('png'))
  const book = { bookId: 'b1', title: 'T', island: 4, course: 'c', band: 'da', adds: [], pages: [{ illustration: 0, text: 'A cat.', image: img }] }
  const draft = { bookId: 'b1', title_pages: [], text_picture: { verdict: 'pass', note: '' }, question: {}, usage: {}, premeet: [{ word: 'cat', point_illustration: 0 }], names: { final: [] } }
  const good = { bookId: 'b1', pages_seen: 1, title_pages: { verdict: 'agree', note: '' }, text_picture: { verdict: 'pass', note: '' }, question: { verdict: 'agree', note: '' }, usage: { verdict: 'agree', bands: ['3-4'], mode: 'together', note: '' }, premeet: [{ word: 'cat', verdict: 'agree', note: '' }], names: { verdict: 'agree', note: '' } }
  const deps = { key: KEY, model: 'm', sleep: noSleep, sharp: noAlphaSharp }
  assert.deepEqual((await judgeBook(book, draft, '', { ...deps, fetchImpl: fakeFetch([reply(good)]) })).out, good)
  await assert.rejects(judgeBook(book, draft, '', { ...deps, fetchImpl: fakeFetch([reply({ ...good, bookId: 'other' })]) }), /bookId/)
  await assert.rejects(judgeBook(book, draft, '', { ...deps, fetchImpl: fakeFetch([reply({ ...good, premeet: [] })]) }), /premeet/)
})

test('일치율: 짝·세 모델·항목별·전체(분자/분모) · Codex 없는 칸은 세지 않음', () => {
  const T = Object.fromEntries(ART_ITEMS.map((k) => [k, true]))
  const packet = { commit: 'c'.repeat(40), entries: [
    { id: 'a', sha256: 's1', codex: { verdict: 'pass', items: { cell: true, style: true, 'no-text': true } } },
    { id: 'b', sha256: 's2', codex: { verdict: 'pass', items: { cell: true, style: true, 'no-text': true } } },
  ] }
  const claude = { results: [{ id: 'a', sha256: 's1', verdict: 'pass', items: T }, { id: 'b', sha256: 's2', verdict: 'fail', items: { ...T, word_from_picture: false } }] }
  const gemini = { results: [{ id: 'a', sha256: 's1', verdict: 'pass', items: T }, { id: 'b', sha256: 's2', verdict: 'fail', items: { ...T, word_from_picture: false, style: false } }] }
  const r = agreement({ ids: ['a', 'b'], packet, claude, gemini })
  assert.deepEqual(r.table.verdict['claude-codex'], { n: 1, d: 2 })
  assert.deepEqual(r.table.verdict['claude-gemini'], { n: 2, d: 2 })
  assert.deepEqual(r.table.verdict.all3, { n: 1, d: 2 })
  assert.deepEqual(r.table.shows['claude-codex'], { n: 0, d: 0 })
  assert.deepEqual(r.table.style['codex-gemini'], { n: 1, d: 2 })
  assert.deepEqual(r.total['claude-gemini'], { n: 13, d: 14 })
  assert.deepEqual(r.total['claude-codex'], { n: 5, d: 6 })
  // sha 가 다른 판정은 쓰지 않음
  const r2 = agreement({ ids: ['a'], packet, claude, gemini: { results: [{ ...gemini.results[0], sha256: 'zz' }] } })
  assert.deepEqual(r2.table.verdict['claude-gemini'], { n: 0, d: 0 })
  const md = agreementMarkdown(r, { title: 't', unit: 'u', pick: 'p', models: { claude: 'c', codex: 'x', gemini: 'g' }, decision: 'd' })
  assert.match(md, /\| verdict \| 1\/2 \(50\.0%\) \| 2\/2 \(100\.0%\) \|/)
})

test('pickBoth: 장부에 둘 다 있는 그림만 · 고정 차례', () => {
  const packet = { entries: [{ id: 'a', sha256: 's1' }, { id: 'b', sha256: 's2' }, { id: 'c', sha256: 's3' }] }
  const ledger = { shas: { s1: { codex: {}, claude: {} }, s2: { codex: {} }, s3: { codex: {}, claude: {} } } }
  const ids = pickBoth(packet, ledger, 5)
  assert.deepEqual([...ids].sort(), ['a', 'c'])
  assert.deepEqual(pickBoth(packet, ledger, 5), ids)
  assert.equal(pickBoth(packet, ledger, 1).length, 1)
})
