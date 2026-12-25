// scripts/kids/voice/queue/__tests__/publish-v2.test.mjs
// V2: 문장 클립 내용 해시 올리기 · narration_v2 · page_words · 색인 sha256 맵 — 장부만으로 같은 결과(재실행 안전).
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'

import { bundleSha256, clipPath, indexSha256, nextElementsV2, numberIndexClips, planPublish, publish, sameDirection, selectPages, selectSentenceClips } from '../publish.mjs'
import { NUMBER_WORDS } from '../../voice-rules.mjs'

test('V5 수 클립 색인: 통과 count/1-<n>(1~20)만 항목으로, 기존 차례 유지, 같은 sha 는 다시 안 씀', () => {
  const L = { clips: {
    x: { id: 'count/1-3', sha256: H('a'), seconds: 2.1, voice: 'Sulafat', request: 'N1' },
    y: { id: 'count/1-21', sha256: H('b'), seconds: 9, voice: 'Sulafat', request: 'N1' },
    z: { id: 'count/1-20', sha256: H('c'), seconds: 14, voice: 'Sulafat', request: 'N2' },
  } }
  const q = { items: [{ id: 'N2', state: 'fix', segments: [{ id: 'count/1-20' }], verdicts: [{ id: 'count/1-20', pass: false }] }] }
  assert.equal(NUMBER_WORDS.length, 20)
  const r = numberIndexClips({ clips: { 'expansion/blue': { sha256: H('2') } } }, L, q, NUMBER_WORDS)
  assert.deepEqual(Object.keys(r.clips), ['expansion/blue', 'count/1-3'])
  assert.deepEqual(r.clips['count/1-3'], { text: 'One, two, three.', role: 'model', voice: 'Sulafat', seconds: 2.1, sha256: H('a') })
  assert.equal(numberIndexClips({ clips: r.clips }, L, q, NUMBER_WORDS).added, 0)
  assert.equal(indexSha256({ clips: r.clips }, { clips: {} }, q).sha256['count/1-3'], H('a'))
})

const H = (c) => c.repeat(64)
const direction = {
  schema: 'vocaflow/play-narration@2', book_id: 'B', title: 'T', island: 1, bundle_revision: 3,
  sentences: [
    { id: 'p01s1', page: 1, text: 'Where do you sleep?', speaker: 'narrator' },
    { id: 'p01s2', page: 1, text: 'I sleep in a tree.', speaker: 'c1' },
    { id: 'p02s1', page: 2, text: 'Where do you sleep?', speaker: 'narrator', refrain_of: 'p01s1' },
  ],
}
const clip = (sid, set, sha, request = 'R1') => ({ id: `narr/B/${sid}-${set}`, aliases: [], out: `/kids/media/narr/B/${sid}-${set}.wav`, sha256: sha, seconds: 1.5, model: 'm', voice: 'Sulafat', style: 'S', made: '2026-12-16', request, book_id: 'B', set, sentence: sid })
const ledgerOf = () => ({
  clips: {
    a: clip('p01s1', 'clear', H('a')), b: clip('p01s2', 'clear', H('b')), c: clip('p01s1', 'story', H('c'), 'R2'),
  },
  pages: { 'B/clear/1': { out: '/p1.wav', sha256: H('d'), seconds: 3, sentences: ['p01s1', 'p01s2'], starts: [0, 1.6], request: 'R1', model: 'm', style: 'S' } },
})

test('재시도한 문장만 있거나 연출표 순서와 다른 쪽은 올리지 않는다', () => {
  const ledger = ledgerOf()
  const pick = () => selectPages(ledger, { items: [] }, { directions: [direction] })
  assert.equal(pick().pages.length, 1)
  const page = ledger.pages['B/clear/1']
  page.sentences.reverse()
  assert.deepEqual(pick().skipped[0].why, ['page_sentence_mismatch'])
  page.sentences.pop()
  page.starts.pop()
  assert.deepEqual(pick().skipped[0].why, ['page_sentence_mismatch'])
})

test('V2 고르기: 통과 클립만, 되풀이 구절은 첫 클립, 실패·파일 어긋남은 빠짐', () => {
  const { clips } = selectSentenceClips(ledgerOf(), { items: [] }, direction)
  assert.deepEqual([...clips.keys()], ['p01s1', 'p01s2', 'p02s1'])
  assert.equal(clips.get('p02s1').clear.sha256, H('a'))
  assert.equal(clips.get('p01s1').story.path, clipPath('B', 'story', H('c')))
  const failed = selectSentenceClips(ledgerOf(), { items: [{ id: 'R2', state: 'fix', segments: [{ id: 'narr/B/p01s1-story' }], verdicts: [{ id: 'narr/B/p01s1-story', pass: false }] }] }, direction)
  assert.equal(failed.clips.get('p01s1').story, undefined)
  assert.deepEqual(failed.skipped, [{ id: 'narr/B/p01s1-story', why: 'clip_failed' }, { id: 'narr/B/p01s1-story', why: 'clip_failed' }])
  const bad = selectSentenceClips(ledgerOf(), { items: [] }, direction, { fileSha: () => null })
  assert.equal(bad.clips.size, 0)
})

test('V2 꾸러미: narration_v2 계약 모양 · 시작 시각 · page_words · 다른 벌 보존 · 재실행 같은 sha', () => {
  const L = ledgerOf()
  const { clips } = selectSentenceClips(L, { items: [] }, direction)
  const { pages } = selectPages(L, { items: [] })
  const prevStory = { url: 'u', sha256: H('e'), seconds: 1, model: 'm', voice: 'Puck', style: 'S', made_at: 'x' }
  const elements = { level: 1, page_words: [{ page: 1, text: 'old', words: ['keep'] }, { page: 9, text: 'z', words: [] }], narration_v2: { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [{ id: 'p01s2', page: 1, text: 'x', speaker: 'c1', story: prevStory }] } }
  const e = nextElementsV2(elements, direction, clips, pages, 'https://h.example')
  const n = e.narration_v2
  assert.equal(n.schema, 'vocaflow/play-narration@2')
  assert.equal(n.direction.island, undefined)
  assert.equal(n.direction.bundle_revision, undefined)
  const s1 = n.sentences[0]
  assert.deepEqual(s1.clear, { url: `https://h.example/storage/v1/object/public/play-book-audio/B/clear/${H('a')}.wav`, sha256: H('a'), seconds: 1.5, model: 'm', voice: 'Sulafat', style: 'S', made_at: '2026-12-16' })
  assert.equal(s1.start, 0)
  assert.equal(n.sentences[1].start, 1.6)
  assert.deepEqual(n.sentences[1].story, prevStory) // 이번에 없는 벌은 이전 값
  assert.equal(n.sentences[2].clear.url, s1.clear.url) // 되풀이 구절 = 같은 주소
  assert.deepEqual(e.page_words, [
    { page: 1, text: 'Where do you sleep? I sleep in a tree.', words: ['keep'] },
    { page: 2, text: 'Where do you sleep?', words: ['where', 'do', 'you', 'sleep'] },
    { page: 9, text: 'z', words: [] },
  ])
  // 재실행: 결과를 다시 넣어도 같은 값
  assert.equal(bundleSha256(nextElementsV2(e, direction, clips, pages, 'https://h.example')), bundleSha256(e))
})

test('V2 계획: 쪽 없이 문장 클립만 있어도 계획 · 같은 바이트는 한 번만 올림 · 두 번째는 변화 없음', () => {
  const { clips } = selectSentenceClips(ledgerOf(), { items: [] }, direction)
  const elements = { level: 1 }
  const row = { id: 'X', book_id: 'B', revision: 1, status: 'draft', elements, elements_sha256: bundleSha256(elements) }
  const v2 = new Map([['B', { direction, clips }]])
  const [p] = planPublish([], [row], 'o', { v2 })
  assert.deepEqual(p.clipUploads.map((u) => u.path), [clipPath('B', 'clear', H('a')), clipPath('B', 'clear', H('b')), clipPath('B', 'story', H('c'))])
  assert.equal(p.diff.v2_after, 5) // 되풀이 구절도 두 벌
  assert.equal(p.unchanged, false)
  const [again] = planPublish([], [{ ...row, elements: p.elements, elements_sha256: p.sha }], 'o', { v2 })
  assert.equal(again.unchanged, true)
})

test('V2 publish: COMMIT 은 쪽·문장 클립을 올리고 해시 조건으로 꾸러미를 쓴다', async () => {
  const bytes = Buffer.from('wav-bytes')
  const sha = createHash('sha256').update(bytes).digest('hex')
  const L = ledgerOf()
  for (const c of Object.values(L.clips)) c.sha256 = sha
  L.pages['B/clear/1'].sha256 = sha
  const elements = { level: 1 }
  const calls = []
  const q = { eq: (k, v) => { calls.push([k, v]); return q }, in: (k, v) => { calls.push([k, v]); return q }, select: async () => ({ data: [{ id: 'X' }], error: null }) }
  const rows = [{ id: 'X', book_id: 'B', revision: 1, status: 'draft', elements, elements_sha256: bundleSha256(elements) }]
  let written
  const db = {
    from: () => ({ select: () => ({ in: () => ({ is: (key, value) => {
      assert.deepEqual([key, value], ['edition_id', null])
      return { order: async () => ({ data: rows, error: null }) }
    } }) }), update: (v) => { written = v.elements; return q } }),
    storage: { from: () => ({ upload: async (p) => { calls.push(['upload', p]); return { error: null } } }) },
  }
  const deps = { log: () => {}, connect: async () => ({ origin: 'o', db }), fileSha: () => sha, readFile: () => bytes, env: { VOICE_PUBLISH_APPROVED: '1' } }
  const res = await publish({ ledger: L, queue: { items: [] }, bookIds: ['B'], commit: true, directions: [direction] }, deps)
  assert.equal(res.written, 1)
  assert.deepEqual(calls.filter((c) => c[0] === 'upload').map((c) => c[1]), [`B/clear/page-01-${sha.slice(0, 12)}.wav`, `B/clear/${sha}.wav`, `B/story/${sha}.wav`])
  assert.equal(written.narration_v2.sentences.length, 3)
  assert.equal(written.page_words.length, 2)
  assert.deepEqual(calls.find(c => c[0] === 'status'), ['status', ['draft', 'in_review']])
  rows.unshift({ ...rows[0], id: 'Y', status: 'approved', revision: 2 })
  calls.length = 0
  const blocked = await publish({ ledger: L, queue: { items: [] }, bookIds: ['B'], commit: true, directions: [direction] }, deps)
  assert.equal(blocked.written, 0)
  assert.equal(blocked.plans[0].skip, 'no_editable_bundle')
  assert.deepEqual(calls, [])
})

test('색인 sha256 맵: 기존 맵 + 색인 clips + 장부 통과 클립, 실패는 빼고 키 정렬', () => {
  const index = { sha256: { 'old/x': H('1') }, clips: { 'expansion/blue': { sha256: H('2') }, 'bad': { sha256: 'no' } } }
  const queue = { items: [{ id: 'R2', state: 'fix', segments: [{ id: 'narr/B/p01s1-story' }], verdicts: [{ id: 'narr/B/p01s1-story', pass: false }] }] }
  const { sha256, added } = indexSha256(index, ledgerOf(), queue)
  assert.deepEqual(Object.keys(sha256), ['expansion/blue', 'narr/B/p01s1-clear', 'narr/B/p01s2-clear', 'old/x'])
  assert.equal(added, 3)
  assert.equal(indexSha256({ ...index, sha256 }, ledgerOf(), queue).added, 0)
})

test('10차: 별칭 없이 다른 책에서 만든 같은 열쇠 클립을 쓴다 — 최신 시도가 실패면 쓰지 않는다', () => {
  const other = { id: 'narr/A/p09s1-clear', aliases: [], out: '/kids/media/narr/A/p09s1-clear.wav', sha256: H('e'), seconds: 1.2, model: 'm', voice: 'Sulafat', style: 'S', made: '2026-12-23', request: 'RA', book_id: 'A', set: 'clear', sentence: 'p09s1' }
  const L = { clips: { ...ledgerOf().clips, KEYX: other }, pages: {} }
  delete L.clips.b // p01s2 는 이 책 클립이 없다
  const keys = new Map([['p01s2', { clear: 'KEYX' }]])
  assert.equal(selectSentenceClips(L, { items: [] }, direction).clips.get('p01s2'), undefined)
  const got = selectSentenceClips(L, { items: [] }, direction, { keys }).clips.get('p01s2').clear
  assert.equal(got.sha256, H('e'))
  assert.equal(got.path, `B/clear/${H('e')}.wav`) // 이 책 주소로 올린다
  const failed = { items: [{ id: 'RA2', state: 'fix', segments: [{ id: 'narr/A/p09s1-clear' }], verdicts: [{ id: 'narr/A/p09s1-clear', pass: false }] }] }
  assert.equal(selectSentenceClips(L, failed, direction, { keys }).clips.get('p01s2'), undefined)
})

test('10차: 꾸러미 연출표와 문장이 다르면 narration_v2 를 쓰지 않는다(없으면 쓴다)', () => {
  assert.equal(sameDirection(undefined, direction), true)
  assert.equal(sameDirection({ sentences: [] }, direction), true)
  assert.equal(sameDirection({ sentences: direction.sentences.map((s) => ({ ...s, speaker: 'x' })) }, direction), true)
  assert.equal(sameDirection({ sentences: [{ ...direction.sentences[0], text: 'Other.' }, ...direction.sentences.slice(1)] }, direction), false)
  assert.equal(sameDirection({ sentences: direction.sentences.slice(0, 2) }, direction), false)
  const { clips } = selectSentenceClips(ledgerOf(), { items: [] }, direction)
  const row = (dir) => { const elements = { narration: [], ...(dir ? { narration_v2: { direction: dir } } : {}) }; return { id: 'X', book_id: 'B', revision: 1, status: 'draft', elements, elements_sha256: bundleSha256(elements) } }
  const v2 = new Map([['B', { direction, clips }]])
  assert.equal(planPublish([], [row({ sentences: [{ id: 'p01s1', page: 1, text: 'Changed.' }] })], 'o', { v2 })[0].skip, 'direction_mismatch')
  assert.equal(planPublish([], [row(null)], 'o', { v2 })[0].skip, undefined)
})
