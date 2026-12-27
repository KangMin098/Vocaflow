// scripts/play-world-c/audit.mjs
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'

const admin = '44261b1942eff23a5d2b16693564b5995c076d3b'
const art = '922441f6103d21e7f525372c951828a9192663c2'
const root = 'scripts/play/open-books/'
const show = (ref, path) => execFileSync('git', ['show', ref + ':' + path], { maxBuffer: 16000000 })
const read = (path) => JSON.parse(show(admin, root + path))
export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const canonical = (v) =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(v[k])])
        )
      : v
function hashBundle(elements) {
  const copy = { ...elements }
  for (const k of ['series', 'word_count', 'word_count_basis', 'narration_sets', 'listen_read'])
    delete copy[k]
  return sha(JSON.stringify(canonical(copy)))
}

// Board 4, admin reply 24. Page and SHA prefix are independent cross-checks.
export const requests = {
  numbers: { 3: '6a885934fe0f' },
  animals: { 3: '2d1bd07f50d9' },
  breakfast: { 1: '7eb71aa198ce' },
  'hands-help': { 1: 'f11556dee8af' },
  colors: { 4: '7196b84ea864', 5: '0952f334e982' },
  'feet-go': { 1: 'af33a4593226', 6: 'f1b0056e6af1' },
  'sky-things': { 1: 'c969eec97f09', 2: '3b57f8001595', 5: 'e92142d6a6b1' },
  'my-room': { 1: '788a1f9703c4', 3: 'ab50a4c538b9', 4: '55c3b939d634' },
  'body-friends': {
    1: 'eba554646764',
    3: 'c9cfc9a0f44f',
    4: '712b9bed0ca7',
    5: '48e927e7cc4b',
    6: 'af9e62e09089',
  },
}
// Read-only dev snapshot, 2026-12-27. No URLs or credentials are persisted.
// Bind even the three books outside the r23 swap to live narration_v2.
const snapshot = {
  animals: 'b67c0efe1a4e822b8448dd4ade0dde9865e1ffb317499606fd4bd09bad1e44ca',
  'body-friends': '8a903e056bde5472fa0b3d8b099d6e4bb3b47b7fa56c95b5809fa21de3216bc3',
  breakfast: '1d4dcbe383132cdc49f235ec7d3a30daedb338363fa49e16a74f17c14204fa51',
  colors: '7282fc06954a02ba69c8cefa1ece0a862bbab0e0b63b09227c3f58624a76fb4c',
  'feet-go': '044351a9970d0930e6fa57aa6f5befc8df792a3431fbb201776f95faefae0609',
  'hands-help': '44cf454c021b51ea6fb7e70af4c237348804437aee8f6740bf3037f60d56d112',
  'my-room': 'dcb4aec6afe21b1e0488e69153d37cba0090f7d13409b728a07cc780c5786241',
  numbers: '7a2b75f571943dc27c429bb051af1dfa518daaedb57c9cc1cd73ec470146333e',
  'sky-things': '0871c64cbfaa412eb9324945e7d00bd447d7c180d81ea1e759e206b45256026c',
}
const dir = 'reviews/r23/isl1-story-motion/'
const tables = read(dir + 'timetable.json').stories
const rows = read(dir + 'rows.json').rows
const swaps = read('reviews/r23/isl1-swap/swap-plan.json').swaps
const manifest = JSON.parse(show(art, 'art-src/game/story/manifest.json'))
export function evidence(unit) {
  const id = 'unit-fit-' + unit
  const t = tables.find((x) => x.story_id === id)
  return {
    unit,
    t,
    row: rows.find((x) => x.story_id === id),
    swap: swaps.find((x) => x.story === id),
    audit: t.r14_ok ? read('audit-records/' + t.bundle_id + '.json') : null,
    pages: manifest.filter((x) => x.story_id === id),
  }
}
export function verify({ unit, t, row, swap, audit: a, pages }) {
  assert(
    Object.hasOwn(requests, unit) ||
      ['big-small', 'move-together', 'dress-up', 'feelings', 'warm-cold'].includes(unit)
  )
  assert(t.usable && t.r14_ok && row.bundle.stored_sha_ok)
  assert.equal(t.story_id, 'unit-fit-' + unit)
  assert.deepEqual(
    [t.book_id, t.bundle_id, t.revision, t.elements_sha256],
    [row.book_id, row.bundle.id, row.bundle.revision, row.bundle.elements_sha256],
    'edition'
  )
  assert.deepEqual(
    [a.schema, a.book_id, a.bundle_id],
    ['narration-audit/1', t.book_id, t.bundle_id]
  )
  assert(
    a.runner_model &&
      a.served_models.length &&
      [a.model, ...a.served_models].every(
        (m) =>
          typeof m === 'string' &&
          m.trim() &&
          !/gemini-3\.8-flash|flash-latest/i.test(m) &&
          m.trim().toLowerCase() !== a.runner_model.trim().toLowerCase()
      ),
    'runner'
  )
  assert.deepEqual(a.meaning_changes, [])
  assert.deepEqual(a.sets, ['clear'])
  const n = pages.length
  assert(
    n &&
      [t.sentences.length, t.totals.sentences, a.heard, a.clips, row.art.new_pages].every(
        (k) => k === n
      ),
    'coverage'
  )
  if (swap) {
    const b = swap.bundle
    assert.equal(swap.bookId, t.book_id)
    assert.equal(b.expectedRevision + 1, t.revision)
    assert.equal(hashBundle(b.elements), a.elements_sha256, 'R14 content')
    assert.equal(
      hashBundle({ ...b.elements, release: row.bundle.release }),
      t.elements_sha256,
      'release'
    )
    assert.equal(b.elements.narration_v2.sentences.length, n)
  } else assert.equal(a.elements_sha256, t.elements_sha256)
  const live = t.sentences.map((s) => [
    s.id,
    s.page,
    s.text,
    s.clear.sha256,
    s.clear.seconds,
    s.clear.url.split('/clear/')[1],
  ])
  if (requests[unit])
    assert.equal(
      sha(JSON.stringify([unit, t.book_id, t.bundle_id, t.revision, t.elements_sha256, live])),
      snapshot[unit],
      'dev narration_v2'
    )
  const clips = []
  let ms = 0
  for (const [i, s] of t.sentences.entries()) {
    const p = pages[i],
      c = s.clear,
      r = row.art.page_detail[i]
    assert.deepEqual(
      [p.story_id, p.page, p.text, p.verdict, r.kind, r.page, r.sha256],
      [t.story_id, i + 1, s.text, 'pass', 'current', i + 1, p.webp_sha256]
    )
    assert.equal(
      sha(show(art, 'apps/web/public/kids/papercut/story/' + t.story_id + '/p' + p.page + '.webp')),
      p.webp_sha256
    )
    assert.equal(s.id, 'p' + String(i + 1).padStart(2, '0') + 's1')
    assert(
      s.page === i + 1 && !s.story && c?.seconds > 0 && c.start === 0 && c.end === c.seconds,
      'sentence'
    )
    assert.equal(s.seq_clear.start, ms / 1000)
    ms += Math.round(c.seconds * 1000)
    assert.equal(s.seq_clear.end, ms / 1000)
    if (swap) {
      const v = swap.bundle.elements.narration_v2.sentences[i]
      assert.deepEqual(
        [v.id, v.page, v.text, v.clear.sha256, v.clear.seconds, v.clear.url],
        [s.id, s.page, s.text, c.sha256, c.seconds, c.url],
        'narration_v2'
      )
      assert(!v.story)
    }
    clips.push([s.id, 'clear', c.sha256])
  }
  for (const [p, h] of Object.entries(requests[unit] ?? {}))
    assert(t.sentences[p - 1].clear.sha256.startsWith(h), 'reply 24')
  assert.equal(sha(JSON.stringify(clips)), a.clips_sha, 'clips_sha')
}
export async function audio(c) {
  const u = new URL(c.url)
  assert(
    u.protocol === 'https:' &&
      u.hostname === 'jajenrevcbmrpaliomxv.supabase.co' &&
      u.pathname.endsWith('/clear/' + c.sha256 + '.wav')
  )
  const res = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(15000) })
  assert.equal(res.status, 200)
  const bytes = Buffer.from(await res.arrayBuffer())
  assert.equal(sha(bytes), c.sha256, 'audio SHA')
  return bytes
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const unit of Object.keys(requests)) {
    try {
      const e = evidence(unit)
      verify(e)
      await Promise.all(e.t.sentences.map((s) => audio(s.clear)))
      console.log(
        unit,
        e.t.book_id,
        e.t.bundle_id,
        'r' + e.t.revision,
        e.pages.length,
        e.audit.served_models
      )
    } catch (err) {
      console.error(
        unit,
        err.message.slice(0, 110),
        err.stack.split('\n').find((x) => x.includes('audit.mjs'))
      )
      process.exitCode = 1
    }
  }
}
