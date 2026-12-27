// scripts/play/own-stories/known-ratio.mjs
// 섬 1 자체 이야기 새 본문(열리는 책 3차 · 2026-12-21) — 「그 유닛을 마친 섬 1 아이」 기준 아는 낱말 비율.
// 아는 낱말 = 소리 섬(sound-island) 유닛을 코스 차례대로 그 유닛까지 누적한 wordIds + 그 유닛들 코스·퀴즈 안의 word/answer 낱말
//   (precheck 빌더의 「가르친 낱말」과 같은 계산 방식) + 기본 굴절(-s/-es) 맞춤 + 그 편이 선언한 사이트 워드(넷까지).
// 섬 1 은 사이트 워드를 가르치지 않는다(sight-words.json 비어 있음 · 섬 1 코스 낱말 74개 모두 내용어) — 그래서 문장 책은
// 사이트 워드를 선언해야만 95% 에 닿는다. 선언 목록과 「사이트 워드 빼면」 비율을 함께 낸다(사용자 결정 거리로 보고).
// 비율 = 아는 토큰 수 / 전체 토큰 수(되풀이 낱말은 여러 번 센다 — 아이가 듣는 양 기준). 숫자·문장부호는 세지 않는다.
//   node scripts/play/own-stories/known-ratio.mjs <unit-id> [--sight i,see,a] "<text>"   → 한 글
//   node scripts/play/own-stories/known-ratio.mjs --file <stories.json>                   → stories[].{id, unit, sight_words, pages[].text} 전부
//   node scripts/play/own-stories/known-ratio.mjs --known <unit-id>                       → 그 유닛까지의 아는 낱말 목록
// 읽기만 · 재실행 안전.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../..')
const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/kids/letter-island/letter-island-release.bundle.json'), 'utf8'))

const wordsIn = (v, out) => {
  if (Array.isArray(v)) { v.forEach((x) => wordsIn(x, out)); return }
  if (!v || typeof v !== 'object') return
  for (const [k, x] of Object.entries(v)) {
    if ((k === 'word' || k === 'answer') && typeof x === 'string' && /^[a-z]+$/.test(x)) out.add(x)
    else wordsIn(x, out)
  }
}

/** 소리 섬 유닛 차례(레벨 순서 → 레벨 안 unitIds 순서). */
export const ISLAND1_UNITS = bundle.islands.find((i) => i.id === 'sound-island').levels.slice().sort((a, b) => a.order - b.order).flatMap((l) => l.unitIds)

/** 새 본문이 고를 수 있는 사이트 워드(편마다 SIGHT_MAX 까지). */
export const SIGHT_ALLOWED = ['i', 'a', 'the', 'see', 'is', 'my', 'it', 'can', 'like', 'look', 'here', 'and', 'in', 'on', 'this', 'we', 'you', 'have', 'go', 'to']
export const SIGHT_MAX = 4

/** 그 유닛까지 누적한 아는 낱말(소문자). */
export function knownThrough(unitId) {
  const at = ISLAND1_UNITS.indexOf(unitId)
  if (at < 0) throw new Error(`소리 섬 유닛이 아님: ${unitId}`)
  const acc = new Set()
  for (const id of ISLAND1_UNITS.slice(0, at + 1)) {
    const u = bundle.units.find((x) => x.id === id)
    if (!u) continue
    for (const w of u.wordIds) acc.add(w.toLowerCase())
    for (const c of bundle.courses.filter((c) => u.courseIds.includes(c.id))) wordsIn(c, acc)
    for (const q of bundle.quizzes.filter((q) => q.id === u.quizId)) wordsIn(q, acc)
  }
  return acc
}

// 앎 판정 낱말 — apps/web/src/lib/play-content/word-tokens.ts 의 knowledgeWords 를 그대로 옮긴 것(.mjs 는 TS 를 부를 수 없다).
// 고치면 그 파일과 함께 고친다 — 앱 read-aloud-fit 이 같은 규칙으로 고른다. 굽은 따옴표(’ ‘ ʼ)는 곧은 '로,
// 줄임꼴은 기능어가 아니라 풀어서 따로 본다(사용자 결정 2026-12-24): don't → do + not · it's → it + is · Pip's → pip.
const WHOLE = { "can't": ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'], "ain't": ['is', 'not'], "let's": ['let', 'us'], "y'all": ['you', 'all'] }
const S_IS = new Set(['it', 'he', 'she', 'that', 'this', 'what', 'where', 'there', 'here', 'who', 'how', 'when', 'why'])
const SUFFIX = [["n't", 'not'], ["'re", 'are'], ["'ve", 'have'], ["'ll", 'will'], ["'m", 'am'], ["'d", 'would']]
export function expandContraction(word) {
  let rest = word
  const tail = []
  for (;;) {
    if (WHOLE[rest]) return [...WHOLE[rest], ...tail]
    const hit = SUFFIX.find(([suffix]) => rest.endsWith(suffix) && rest.length > suffix.length)
    if (hit) { rest = rest.slice(0, -hit[0].length); tail.unshift(hit[1]); continue }
    if (rest.endsWith("'s") && rest.length > 2) { const head = rest.slice(0, -2); return S_IS.has(head) ? [head, 'is', ...tail] : [head, ...tail] }
    return [rest, ...tail]
  }
}
export const tokens = (text) => (String(text).replace(/[‘’ʼ]/g, "'").toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []).flatMap(expandContraction)
const isKnown = (w, known) => known.has(w) || (w.endsWith('es') && known.has(w.slice(0, -2))) || (w.endsWith('s') && known.has(w.slice(0, -1)))

/** { ratio, total, known, unknown: [낱말…](고유) } — sight 는 그 편이 선언한 사이트 워드(SIGHT_ALLOWED 안 · 넷까지). */
export function knownRatio(unitId, text, sight = []) {
  const s = sight.map((w) => w.toLowerCase())
  const bad = s.filter((w) => !SIGHT_ALLOWED.includes(w))
  if (bad.length) throw new Error(`사이트 워드 목록 밖: ${bad.join(',')}`)
  if (new Set(s).size > SIGHT_MAX) throw new Error(`사이트 워드는 ${SIGHT_MAX}개까지`)
  const known = new Set([...knownThrough(unitId), ...s])
  const t = tokens(text)
  const unknown = t.filter((w) => !isKnown(w, known))
  return { ratio: t.length ? (t.length - unknown.length) / t.length : 0, total: t.length, known: t.length - unknown.length, unknown: [...new Set(unknown)] }
}

/** 읽어 주기 기능어(정본 보완 2026-12-22 · 40개 이내 · 파일 하나로 정함). */
export const READ_ALOUD_FUNCTION_WORDS = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/read-aloud-function-words.json'), 'utf8')).words)
if (READ_ALOUD_FUNCTION_WORDS.size > 40) throw new Error(`읽어 주기 기능어는 40개 이내: ${READ_ALOUD_FUNCTION_WORDS.size}`)

/**
 * 읽어 주기 적합도(구간 가·나 읽어 줄 책) — 기능어 목록을 뺀 뜻 낱말에서 아는 비율. 사이트 워드 선언은 쓰지 않는다.
 * 혼자 읽기·같이 읽기 적합도는 knownRatio(모든 낱말)를 그대로 쓴다.
 * premeet = 그 책의 「미리 만나기」 가르치는 낱말(편당 셋까지 · 보완 2026-12-22 아침 1) — 그 책에서 아는 낱말로 센다.
 */
export const PREMEET_MAX = 3
export function readAloudRatio(unitId, text, premeet = []) {
  if (premeet.length > PREMEET_MAX) throw new Error(`미리 만나기 낱말은 ${PREMEET_MAX}개까지`)
  const known = new Set([...knownThrough(unitId), ...premeet.map((w) => w.toLowerCase())])
  const t = tokens(text).filter((w) => !READ_ALOUD_FUNCTION_WORDS.has(w))
  const unknown = t.filter((w) => !isKnown(w, known))
  return { ratio: t.length ? (t.length - unknown.length) / t.length : 0, total: t.length, known: t.length - unknown.length, unknown: [...new Set(unknown)] }
}

function main() {
  const a = process.argv.slice(2)
  if (a[0] === '--known') { console.log([...knownThrough(a[1])].sort().join(' ')); return }
  if (a[0] === '--file') {
    const j = JSON.parse(fs.readFileSync(a[1], 'utf8'))
    const pm = a.includes('--premeet') ? JSON.parse(fs.readFileSync(a[a.indexOf('--premeet') + 1], 'utf8')).stories : {}
    for (const s of j.stories) {
      if (!s.pages) continue
      const text = s.pages.map((p) => p.text).join(' ')
      const r = knownRatio(s.unit, text, s.sight_words ?? [])
      const bare = knownRatio(s.unit, text)
      const ra = readAloudRatio(s.unit, text, pm[s.id] ?? [])
      console.log(`${s.id}\t${s.unit}\t${(r.ratio * 100).toFixed(1)}%\t${r.known}/${r.total}\t사이트워드 빼면 ${(bare.ratio * 100).toFixed(1)}%\t읽어 주기(뜻 낱말) ${(ra.ratio * 100).toFixed(1)}% ${ra.known}/${ra.total}\t모름: ${r.unknown.join(',')}${ra.unknown.length ? `\t뜻 낱말 모름: ${ra.unknown.join(',')}` : ''}`)
    }
    return
  }
  const si = a.indexOf('--sight')
  const sight = si >= 0 ? a[si + 1].split(',').filter(Boolean) : []
  const rest = si >= 0 ? a.filter((_, i) => i !== si && i !== si + 1) : a
  if (rest.length < 2) { console.error('사용: known-ratio.mjs <unit-id> [--sight a,b] "<text>" | --file <json> | --known <unit-id>'); process.exit(2) }
  console.log(JSON.stringify(knownRatio(rest[0], rest.slice(1).join(' '), sight)))
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main()
