// scripts/play/sound/r37/build-override.mjs
// 37차 OpenAI cedar 연결 표(feat/play-method-admin scripts/play/sound/r37/map/map-*.json) → 앱 덮어쓰기 색인
// apps/web/src/lib/play-content/voice-openai-r37.json (주소 · 초 · 해시만, 소리 파일은 복사하지 않는다).
// - swap: 앱 경로 → 클립 id(주소 = base + id + .wav) · 코스(c3~c6)와 낭독(n4~n6) 모두.
// - narr: 책 → 문장 id → [클립, 초, file_sha256, 글] — 쪽 소리는 이 문장 클립을 차례로 잇는다(새 파일 없음).
// - silent: missing_list 의 앱 경로 — 조용한 자리(Gemini 로 돌아가지 않는다).
// - role(배역 · 59차): 지도 줄의 role 칸(teacher · tier1~3 · open-sea-N)을 받는다. castProblems 로 「책 한 권 = 낭독자 하나」를 검사하고
//   어긋나면 멈춘다. role 이 있는 책만 narr_role 에 싣는다 — role 없는 지금 지도는 색인이 그대로다(앱 동작 변화 없음).
// - 60차: 배역 검사는 assertCast 로 모든 지도(g12 포함)에서 강제 — 어긋나면 색인을 쓰지 않고 멈춘다.
//   g12 의 cedar 밖 주소(예: cedar-rt Realtime 보충)는 cedar 에 같은 클립이 없으므로 색인에서 빼고 outside_cedar 에 적는다(개발에서도 옛 소리 그대로).
// 재실행 안전: 같은 표면 같은 결과. 실행: node scripts/play/sound/r37/build-override.mjs [--ref feat/play-method-admin]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { assertCast, bookRoles, splitByBase } from '../../../../apps/web/src/lib/play-content/voice-cast.mjs'

const ref = process.argv.includes('--ref') ? process.argv[process.argv.indexOf('--ref') + 1] : 'feat/play-method-admin'
const GROUPS = ['c3', 'c4', 'c5', 'c6', 'n4', 'n5', 'n6']
const BASE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/'
const read = g => JSON.parse(execFileSync('git', ['show', `${ref}:scripts/play/sound/r37/map/map-${g}.json`], { maxBuffer: 1 << 30 }).toString())

/** missing_list 의 키 → 앱 경로(표의 다른 줄과 같은 규칙). */
export function missingPaths(key) {
  const narr = /^narr\/([^/]+)\/(p\d{2}s\d+-clear)$/.exec(key)
  if (narr) return [`/kids/media/narr/${narr[1]}/${narr[2]}.wav`]
  const word = /^word\/(.+)$/.exec(key)
  if (word) return [`/kids/media/voice-g1/word/${word[1]}.wav`]
  const isl = /^(phonics-island|word-island|sentence-island|story-island)-(words-)?(.+)$/.exec(key)
  if (isl) return [`/kids/media/${isl[1]}/${isl[2] ? 'words/' : ''}${isl[3]}.wav`]
  throw new Error(`앱 경로를 모르는 빠짐 키: ${key}`)
}

const swap = {}, seconds = {}, narr = {}, silent = new Set(), counts = {}, narrRole = {}
let model = null, voice = null
for (const g of GROUPS) {
  const map = read(g)
  assertCast(g, map.entries)
  Object.assign(narrRole, bookRoles(map.entries))
  let paths = 0
  for (const e of map.entries) {
    if (!e.url || !e.url.startsWith(BASE) || e.url !== `${BASE}${e.clip}.wav`) throw new Error(`${g} ${e.key}: 주소가 cedar 경로가 아니다`)
    if (e.source?.provider !== 'openai') throw new Error(`${g} ${e.key}: 출처가 openai 가 아니다`)
    model ??= e.source.model; voice ??= e.source.voice
    seconds[e.clip] = e.seconds
    for (const p of e.app_paths) { swap[p] = e.clip; paths++ }
    const n = /^narr\/([^/]+)\/(p\d{2}s\d+)-clear$/.exec(e.key)
    if (n) (narr[n[1]] ??= {})[n[2]] = [e.clip, e.seconds, e.source.file_sha256, e.text]
  }
  const miss = []
  for (const m of map.missing_list ?? []) {
    // 낱말 하나인 빠짐은 그 섬의 words/<낱말>.wav 자리도 조용히(코스 낱말 단추가 같은 소리를 쓴다)
    const island = { c3: 'phonics-island', c4: 'word-island', c5: 'sentence-island', c6: 'story-island' }[g]
    const extra = island && /^[a-z']+$/i.test(m.text) ? [`/kids/media/${island}/words/${m.text.toLowerCase().replace(/'/g, '_')}.wav`] : []
    for (const p of [...missingPaths(m.key), ...extra]) if (!swap[p] && !miss.includes(p)) { silent.add(p); miss.push(p) }
    const n = /^narr\/([^/]+)\/(p\d{2}s\d+)-clear$/.exec(m.key)
    if (n) (narr[n[1]] ??= {})[n[2]] = [null, 0, null, m.text]
  }
  counts[g] = { clips: map.entries.length, app_paths: paths, missing: (map.missing_list ?? []).length, silent_paths: miss.length }
}
for (const p of silent) if (swap[p]) silent.delete(p)
const out = {
  revision: 'r37', audio_source: 'openai_tts', provider: 'openai', model, voice, from: `${ref} scripts/play/sound/r37/map`,
  base: BASE, counts, swap, seconds, narr, silent: [...silent].sort(),
  ...(Object.keys(narrRole).length ? { narr_role: narrRole } : {}),
}
const file = resolve(process.cwd(), 'apps/web/src/lib/play-content/voice-openai-r37.json')
writeFileSync(file, JSON.stringify(out) + '\n')
console.log(JSON.stringify({ file, counts, swap: Object.keys(swap).length, books: Object.keys(narr).length, silent: out.silent }, null, 1))

// ── 섬 1·2 지금 앱 소리 바꾸기(게시판 §92 · map-g12) → voice-openai-g12.json(개발 · 시험 환경 전용).
// 운영(isProductionNodeEnv)은 이 색인을 읽지 않는다 — 발행된 섬 1 코스는 새 판 전까지 지금 소리 그대로.
// missing_list(받아 적기 못 넘은 줄)는 색인에 넣지 않는다 — 개발에서도 옛 소리를 그대로 튼다(섬 3~6 의 조용한 자리와 다르다).
{
  const map = read('g12')
  assertCast('g12', map.entries)
  const { inside, outside } = splitByBase(map.entries, BASE)
  const dev = {}, devSeconds = {}, prefixes = {}
  for (const e of inside) {
    if (e.source?.provider !== 'openai') throw new Error(`g12 ${e.key}: 출처가 openai 가 아니다`)
    for (const p of e.app_paths) {
      if (!p.startsWith('/kids/media/') || swap[p]) continue // 앱 경로만 · 섬 3~6 색인이 먼저
      dev[p] = e.clip; devSeconds[e.clip] = e.seconds
      const k = p.split('/')[3]; prefixes[k] = (prefixes[k] ?? 0) + 1
    }
  }
  const g12 = {
    revision: 'r37-g12', audio_source: 'openai_tts', scope: 'dev', from: `${ref} scripts/play/sound/r37/map/map-g12.json`, base: BASE,
    counts: { clips: map.entries.length, app_paths: Object.keys(dev).length, missing_kept_old: (map.missing_list ?? []).length, outside_cedar: outside.length, prefixes },
    outside_cedar: outside.map(e => ({ key: e.key, url: e.url, text: e.text })),
    swap: dev, seconds: devSeconds,
  }
  const f = resolve(process.cwd(), 'apps/web/src/lib/play-content/voice-openai-g12.json')
  writeFileSync(f, JSON.stringify(g12) + '\n')
  console.log(JSON.stringify({ file: f, counts: g12.counts }, null, 1))
}

// ── 63차 배역 지도(scripts/play/sound/cast/map · 이 작업 폴더) → voice-openai-cast.json. teacher = marin · 섬 1~3 이야기꾼(tier1) = coral.
// map-teacher-tier1(앱 경로 swap) + map-friends-tier1(말벗 한마디 · 등대지기 대사 — 키로 찾는 lines). assertCast 와 목소리 검사가 어긋나면 멈춘다.
// 앱은 아직 이 색인을 읽지 않는다(PLAY_FRIENDS 뒤 연결 전 · 운영 동작 변화 없음).
{
  const VOICE = { teacher: 'marin', tier1: 'coral' }
  const CAST_BASE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/openai/cast/'
  const swapC = {}, lines = {}, secondsC = {}, countsC = {}
  const scope = JSON.parse(readFileSync(resolve(process.cwd(), 'scripts/play/sound/cast/scope-friends.json'), 'utf8'))
  const islandOf = Object.fromEntries(scope.rows.map(r => [r.key, r.island]))
  for (const name of ['teacher-tier1', 'friends-tier1']) {
    const map = JSON.parse(readFileSync(resolve(process.cwd(), `scripts/play/sound/cast/map/map-${name}.json`), 'utf8'))
    assertCast(name, map.entries)
    for (const e of map.entries) {
      if (VOICE[e.role] !== e.source?.voice) throw new Error(`${name} ${e.key}: ${e.role} 목소리가 ${VOICE[e.role]} 가 아니다(${e.source?.voice})`)
      if (e.url !== `${CAST_BASE}${e.source.voice}/${e.clip}.wav`) throw new Error(`${name} ${e.key}: 주소가 cast 경로가 아니다`)
      secondsC[e.clip] = e.seconds
      if (/^(friend|keeper)\//.test(e.key)) lines[e.key] = { clip: e.clip, voice: e.source.voice, role: e.role, island: islandOf[e.key] ?? null, seconds: e.seconds }
      for (const p of e.app_paths ?? []) swapC[p] = `${e.source.voice}/${e.clip}`
    }
    countsC[name] = { clips: map.entries.length, missing: map.missing ?? (map.missing_list ?? []).length }
  }
  const castIdx = { revision: 'r63-cast', audio_source: 'openai_tts', scope: 'dev', base: CAST_BASE, voices: VOICE, counts: countsC, swap: swapC, lines, seconds: secondsC }
  const f = resolve(process.cwd(), 'apps/web/src/lib/play-content/voice-openai-cast.json')
  writeFileSync(f, JSON.stringify(castIdx) + '\n')
  console.log(JSON.stringify({ file: f, counts: countsC, swap: Object.keys(swapC).length, lines: Object.keys(lines).length }, null, 1))
}
