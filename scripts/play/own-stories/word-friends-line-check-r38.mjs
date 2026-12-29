// scripts/play/own-stories/word-friends-line-check-r38.mjs
// 말벗 세계 이야기(PLAY_WORD_FRIENDS_STORY.md) 의 영어 대사 검사 — 「그 자리까지 배운 낱말만」 쓰는지 본다(읽기만 · DB·네트워크 없음 · 재실행 안전).
// 문서의 `[EN <자리>] 말하는 이: "영어"` 줄을 모두 찾는다. 자리:
//   iN-open  = 섬 N-1 을 마친 아이 · iN-lK = 섬 N 의 K 번째 레벨(유닛 여섯)을 마친 아이 · iN-close = 섬 N 을 마친 아이
// 아는 낱말 = 그 자리까지의 learned_through 합
//   섬 2~3: unit-fit-steps-isl23.json · 섬 4: unit-fit-steps-isl4.json · 섬 5~6: unit-fit-steps-isl5-6.json
//   + unit-fit-steps-isl1-6.json(섬 4~6 의 자주 보는 말 a·the·and… 가 여기 new_words 로 들어 있다)
//   + 읽어 주기 기능어(read-aloud-function-words.json · 섬 3 검사와 같은 규칙) + 이름(아래 NAMES · {friend:…} · {hero} 자리)
// 굴절: -s/-es 는 늘 · -ing/-ed 는 섬 4 레벨 2(-ing·-ed 유닛) 뒤부터 · 비교 -er 는 섬 6 레벨 3 뒤부터. 줄임(I'm · don't · it's)은 풀어서 본다 · let's 는 섬 5 문형 「Let's ~.」 로 가르쳐 let 으로 본다. -ies → -y 복수도 허용.
// 문장 길이: 섬 3~4 문장당 8 낱말 · 섬 5 10 · 섬 6 12 (unit-fit-check-isl3 · isl5-6 과 같은 한도).
//   node scripts/play/own-stories/word-friends-line-check-r38.mjs [문서 경로] [--json]
import fs from 'node:fs'
import path from 'node:path'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const ROOT = path.resolve(HERE, '../../..')
const J = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'))
const all16 = J('unit-fit-steps-isl1-6.json').units
const s23 = J('unit-fit-steps-isl23.json').units
const s4 = J('unit-fit-steps-isl4.json').units
const s56 = J('unit-fit-steps-isl5-6.json').units
const FUNC = new Set(J('read-aloud-function-words.json').words)
export const NAMES = new Set(['pip', 'bix', 'ren', 'tam', 'gus', 'wen', 'lok', 'zin', 'dov', 'hum'])
const CONTRACT = { "i'm": ['i', 'am'], "don't": ['do', 'not'], "let's": ['let'], "it's": ['it', 'is'], "you're": ['you', 'are'], "we're": ['we', 'are'], "that's": ['that', 'is'], "can't": ['can', 'not'], "what's": ['what', 'is'] }

const levelNo = (island, k) => 5 * (island - 1) + k
const unitId = (island, k) => `i${island}-l${levelNo(island, k)}-u6`

/** 자리 → 마친 유닛 id(그 유닛까지 누적). */
export function unitAt(at) {
  const m = /^i([1-6])-(open|close|l([1-5]))$/.exec(at)
  if (!m) throw new Error(`자리 형식: ${at}`)
  const n = Number(m[1])
  if (m[2] === 'open') return unitId(n - 1, 5)
  if (m[2] === 'close') return unitId(n, 5)
  return unitId(n, Number(m[3]))
}
const islandOf = (uid) => Number(/^i(\d)/.exec(uid)[1])
const levelOf = (uid) => Number(/-l(\d+)-/.exec(uid)[1])

export function knownAt(at) {
  const uid = unitAt(at)
  const isl = islandOf(uid)
  const acc = new Set(FUNC)
  const src = isl <= 3 ? s23 : isl === 4 ? s4 : s56
  const u = src.find((x) => x.unit === uid)
  if (!u) throw new Error(`유닛 없음: ${uid}`)
  u.learned_through.forEach((w) => acc.add(w.toLowerCase()))
  const v = all16.find((x) => x.unit === uid)
  if (v) v.learned_through.forEach((w) => acc.add(w.toLowerCase()))
  return { uid, island: isl, level: levelOf(uid), known: acc }
}

function isKnown(w, k, level) {
  if (k.has(w) || NAMES.has(w)) return true
  if (w.endsWith('es') && k.has(w.slice(0, -2))) return true
  if (w.endsWith('s') && k.has(w.slice(0, -1))) return true
  if (w.endsWith('ies') && k.has(w.slice(0, -3) + 'y')) return true
  if (level >= 17) {
    for (const suf of ['ing', 'ed']) {
      if (!w.endsWith(suf)) continue
      const b = w.slice(0, -suf.length)
      if (k.has(b) || k.has(b + 'e') || (b.length > 2 && b.at(-1) === b.at(-2) && k.has(b.slice(0, -1))) || (suf === 'ed' && b.endsWith('i') && k.has(b.slice(0, -1) + 'y'))) return true
    }
    if (w.endsWith('d') && k.has(w.slice(0, -1))) return true
  }
  if (level >= 28 && w.endsWith('er')) {
    const b = w.slice(0, -2)
    if (k.has(b) || k.has(b + 'e') || (b.at(-1) === b.at(-2) && k.has(b.slice(0, -1))) || (b.endsWith('i') && k.has(b.slice(0, -1) + 'y'))) return true
  }
  return false
}

const MAXW = { 3: 8, 4: 8, 5: 10, 6: 12 }
const clean = (t) => t.replace(/\{[^}]+\}/g, ' ').replace(/[’]/g, "'")
const tokensOf = (t) => (clean(t).toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? []).flatMap((w) => CONTRACT[w] ?? [w])
const sentences = (t) => t.trim().split(/(?<=[.!?])\s+/).filter(Boolean)

export function checkLine(at, text) {
  const { uid, island, level, known } = knownAt(at)
  const toks = tokensOf(text)
  const unknown = [...new Set(toks.filter((w) => !isKnown(w, known, level)))]
  const long = sentences(text).filter((s) => tokensOf(s).length > (MAXW[island] ?? 12))
  return { at, uid, text, ok: unknown.length === 0 && long.length === 0, unknown, long: long.length }
}

function main() {
  const a = process.argv.slice(2)
  const file = a.find((x) => !x.startsWith('--')) ?? path.join(ROOT, 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORY.md')
  const md = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const re = /\[EN (i[1-6]-(?:open|close|l[1-5]))\][^"\n]*"([^"\n]+)"/g
  const rows = [...md.matchAll(re)].map((m) => checkLine(m[1], m[2]))
  if (a.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); return }
  for (const r of rows.filter((x) => !x.ok)) console.log(`FAIL\t${r.at}\t${r.uid}\t${r.text}\t모름: ${r.unknown.join(',')}${r.long ? `\t긴 문장 ${r.long}` : ''}`)
  const by = {}
  for (const r of rows) by[r.at.slice(0, 2)] = (by[r.at.slice(0, 2)] ?? 0) + 1
  console.log(`검사 ${rows.length}줄 · 통과 ${rows.filter((r) => r.ok).length} · 실패 ${rows.filter((r) => !r.ok).length} · 섬별 ${JSON.stringify(by)}`)
  if (rows.some((r) => !r.ok)) process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main()
