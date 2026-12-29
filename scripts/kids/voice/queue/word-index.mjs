// scripts/kids/voice/queue/word-index.mjs
// 27차(2026-12-25): 낱말 클립 색인을 voice-g1.json 과 따로 쓰는 생성물 voice-g1-words.json 으로 만든다.
// voice-g1.json 은 다른 세션이 고치는 중이라 같은 파일에 word 맵을 넣으면 고침이 섞인다 — 그래서 파일을 가른다.
// 앱(lib/play-content/voice.ts)은 두 색인을 함께 읽는다(voice-g1.json 의 word 가 있으면 그쪽이 먼저).
//
//   node scripts/kids/voice/queue/word-index.mjs                 계획만(DRY-RUN): 넣을 수 · 빠진 까닭 · 결과 sha
//   VOICE_PUBLISH_APPROVED=1 node scripts/kids/voice/queue/word-index.mjs --commit --confirm-sha <sha>
//                                                                계획의 sha 가 같을 때만 voice-g1-words.json 을 쓴다.
//   --ledger <f> --queue <f> --public <dir> --out <f>            읽고 쓸 곳 바꾸기(기본 = 이 worktree 의 대기열 · public · 색인).
//
// 넣는 조건(publish.mjs indexSha256 과 같은 판정 + 파일 대조):
//   장부 클립 id(별칭 포함)가 word/ 로 시작 · 대기열 최신 시도가 그 장부 요청이고 통과 · 디스크 파일 바이트 sha256 = 장부 sha256.
// 재실행 안전: 장부·대기열·파일이 같으면 같은 결과(키 정렬) — 쓰기는 결과가 바뀔 때만.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { HERE, ROOT } from './config.mjs'
import { indexSha256 } from './publish.mjs'

export const WORD_INDEX_FILE = path.join(ROOT, 'apps/web/src/lib/play-content/voice-g1-words.json')
export const WORD_INDEX_VERSION = 1
const SHA = /^[0-9a-f]{64}$/

/** 결과 sha — 내용(revision · word · sha256)만, 만든 시각·근거 sha 는 넣지 않는다(같은 내용 = 같은 sha). */
export function wordIndexSha(index) {
  const canon = { revision: index.revision, word: index.word, sha256: index.sha256 }
  return crypto.createHash('sha256').update(JSON.stringify(canon)).digest('hex')
}

/**
 * 낱말 색인(순수). fileSha(out) → 디스크 파일 sha256 또는 null(없음).
 * 반환 { index:{ version, revision, word, sha256 }, sha, skipped:[{ id, why }] }.
 */
export function wordIndex(ledger, queue, { revision = 'voice-g1', fileSha = () => null } = {}) {
  const passed = indexSha256({}, ledger, queue).sha256 // 통과 판정은 publish 와 한 곳
  const outOf = new Map()
  for (const c of Object.values(ledger?.clips ?? {})) for (const id of [c.id, ...(c.aliases ?? [])]) if (!outOf.has(id)) outOf.set(id, c.out)
  const word = {}, sha256 = {}, skipped = []
  for (const c of Object.values(ledger?.clips ?? {})) {
    for (const id of [c.id, ...(c.aliases ?? [])]) {
      if (typeof id !== 'string' || !id.startsWith('word/') || word[id]) continue
      const want = passed[id]
      if (!want) { skipped.push({ id, why: 'not_passed' }); continue }
      const out = outOf.get(id)
      if (typeof out !== 'string' || !out.startsWith(`/kids/media/${revision}/`)) { skipped.push({ id, why: 'out_outside_revision' }); continue }
      const have = fileSha(out)
      if (!have) { skipped.push({ id, why: 'file_missing' }); continue }
      if (have !== want || !SHA.test(want)) { skipped.push({ id, why: 'sha_mismatch' }); continue }
      word[id] = out
      sha256[id] = want
    }
  }
  const sort = (m) => Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k]]))
  // audio_source — 소리 출처(apps/web/src/lib/play-factory/audio-provenance.ts · R34): 이 색인은 모두 Gemini TTS. 결과 sha 에는 넣지 않는다.
  const index = { version: WORD_INDEX_VERSION, revision, audio_source: 'gemini_tts', word: sort(word), sha256: sort(sha256) }
  const seen = new Set()
  const uniq = skipped.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true))).sort((a, b) => a.id.localeCompare(b.id))
  return { index, sha: wordIndexSha(index), skipped: uniq }
}

const fileSha256 = (file) => { try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') } catch { return null } }

/** 명령 — 기본 DRY-RUN. 쓰기는 --commit + --confirm-sha(계획 sha) + VOICE_PUBLISH_APPROVED=1. */
export function main(argv = process.argv.slice(2), { env = process.env, log = console.log } = {}) {
  const val = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }
  const flag = (k) => argv.includes(`--${k}`)
  const ledgerFile = val('ledger') ?? path.join(HERE, 'ledger.json')
  const queueFile = val('queue') ?? path.join(HERE, 'queue.json')
  const publicDir = val('public') ?? path.join(ROOT, 'apps/web/public')
  const outFile = val('out') ?? WORD_INDEX_FILE
  const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
  const ledger = read(ledgerFile), queue = read(queueFile)
  const { index, sha, skipped } = wordIndex(ledger, queue, { fileSha: (out) => fileSha256(path.join(publicDir, out)) })
  const why = {}
  for (const s of skipped) why[s.why] = (why[s.why] ?? 0) + 1
  let current = null
  try { current = read(outFile) } catch { /* 처음이면 없음 */ }
  const same = current && wordIndexSha(current) === sha
  log(`낱말 색인(${flag('commit') ? 'COMMIT' : 'DRY-RUN'}) — 넣음 ${Object.keys(index.word).length} · 빠짐 ${skipped.length} ${JSON.stringify(why)} · 결과 sha ${sha}${same ? ' · 지금 파일과 같음' : ''}`)
  log(`근거 — ledger ${fileSha256(ledgerFile)} · queue ${fileSha256(queueFile)}`)
  for (const s of skipped.filter((x) => x.why !== 'not_passed')) log(`  빠짐 ${s.id} ${s.why}`)
  if (!flag('commit')) return { index, sha, skipped, wrote: false }
  if (env.VOICE_PUBLISH_APPROVED !== '1') throw new Error('낱말 색인 쓰기 잠김: --commit 에는 VOICE_PUBLISH_APPROVED=1 필요')
  if (val('confirm-sha') !== sha) throw new Error(`결과 sha 가 다르다 — 지금 계획 ${sha}`)
  if (same) return { index, sha, skipped, wrote: false }
  fs.writeFileSync(outFile, JSON.stringify(index, null, 1) + '\n')
  return { index, sha, skipped, wrote: true }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main() } catch (e) { console.error(e.message); process.exit(2) }
}
