// scripts/csat/method/pilot/tally.mjs
//
// 학습자 시범 「오늘 할 수 있는 판」(LEARNER_PILOT §0) 기록 대조 — `/csat/pilot` 에서 내려받은 JSON 여러 개를 받아
// 원장과 문항 열쇠에 대어 갈래 × 전/후 표를 낸다. 화면에는 열쇠가 없고, 대조는 여기서만 한다.
//
//   node scripts/csat/method/pilot/tally.mjs <record.json> [record.json ...] [--json]
//
// 대는 것
//   · 열쇠 문장 — apps/web/src/lib/csat/items/<회차>.json 의 note.evidence(0-기반) + 1 을 화면 문장 번호(1-기반)로 쓴다.
//     구워 둔 골격(skeleton-data)의 정답 인용 자리와 다르면 인용 자리를 따르고 경고한다(LEARNER_PILOT §2-2 「인용에 대어 매긴 번호」).
//   · 오답 갈래 — apps/web/src/lib/csat/method/ledger/overlay.json 의 choice_analysis[n].trap(원장 오답 갈래 이름).
//     overlay 에 없으면 items 의 note.pairs.lures[n][].kind 를 ledger/lure-names.json 으로 갈래에 잇는다.
//     ledger/criteria.json 의 그 유형 lure_questions 에 그 갈래가 있는지도 표시한다(원장 물음 있음).
//   · 화면의 이유 선택지는 7개뿐이라 「차례 거꾸로 놓기」 · 「덩이 가르기」는 「받을 말 없이 잇기」로 합쳐 센다.
//     「겉모양으로 낚기」처럼 목록에 없는 갈래의 선지는 비교에서 빼고 「목록 밖」으로 센다.
//
// 이 표는 소수 참가자의 사용성 · 절차 점검 기록이다. 학습 효과 · 방향 신호로 읽지 않는다(LEARNER_PILOT §0).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const LIB = path.join(ROOT, 'apps/web/src/lib/csat')
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))

const criteria = readJson(path.join(LIB, 'method/ledger/criteria.json')).types
const overlay = readJson(path.join(LIB, 'method/ledger/overlay.json')).entries
const lureTable = readJson(path.join(LIB, 'method/ledger/lure-names.json'))
const BRANCHES = new Set(lureTable.branches)
const REASONS = ['방향·극성 뒤집기', '없는 서술 얹기', '지문 밖에서 끌어오기', '부분을 전체로 올리기', '한 성분 바꾸기', '받을 말 없이 잇기', '기타']
const FOLD = { '차례 거꾸로 놓기': '받을 말 없이 잇기', '덩이 가르기': '받을 말 없이 잇기' }
const fold = (b) => FOLD[b] ?? b
const BRANCH_NAME = { A: 'A 뜻을 옮김', B: 'B 이음을 맞춤', C: 'C 하나씩 맞댐', D: 'D 관계' }

const choiceByItem = new Map(overlay.filter((e) => e.field === 'choice_analysis').map((e) => [e.item_id, e.value]))
const examCache = new Map()
const exam = (dir, id) => {
  const k = `${dir}/${id}`
  if (!examCache.has(k)) {
    const p = path.join(LIB, dir, `${id}.json`)
    examCache.set(k, fs.existsSync(p) ? readJson(p) : null)
  }
  return examCache.get(k)
}

function lureFromSystems(kind) {
  if (!kind) return null
  if (BRANCHES.has(kind)) return kind
  for (const sys of Object.values(lureTable.systems)) if (sys[kind]) return sys[kind]
  return null
}

const warnings = []
const keyCache = new Map()
/** 문항 열쇠 — 열쇠 문장(1-기반) · 정답 번호 · 선지별 오답 갈래 */
function keyOf(itemId) {
  if (keyCache.has(itemId)) return keyCache.get(itemId)
  const ex = itemId.split('#')[0]
  const item = exam('items', ex)?.items?.[itemId]
  if (!item) throw new Error(`문항 열쇠 없음: ${itemId}`)
  const fromNote = (item.note?.evidence ?? []).map((n) => n + 1)
  const sk = exam('skeleton-data', ex)?.items?.find((x) => x.id === itemId)
  const fromQuote = sk ? sk.sentences.map((s, i) => (s.reveals.some((r) => r.anchorId === 'answer') ? i + 1 : 0)).filter(Boolean) : []
  let keySentences = fromNote
  if (fromQuote.length && fromNote.join() !== fromQuote.join()) {
    warnings.push(`${itemId}: note.evidence+1=[${fromNote}] 과 인용 자리=[${fromQuote}] 가 달라 인용 자리를 쓴다`)
    keySentences = fromQuote
  }
  const ca = choiceByItem.get(itemId)
  const lures = {}
  let answer = null
  for (let n = 1; n <= 5; n++) {
    const c = ca?.find((x) => x.n === n)
    if (c?.verdict === 'correct') { answer = n; continue }
    let b = c?.trap ?? null
    if (!b) {
      const kinds = item.note?.pairs?.lures?.[String(n)] ?? []
      b = kinds.map((k) => lureFromSystems(k.kind)).find(Boolean) ?? null
    }
    lures[n] = b
  }
  if (answer === null) {
    const wrong = Object.keys(item.note?.lureHow ?? {}).map(Number)
    const rest = [1, 2, 3, 4, 5].filter((n) => !wrong.includes(n))
    if (rest.length === 1) answer = rest[0]
  }
  const asked = new Set((criteria[item.type_id]?.lure_questions ?? []).map((q) => q.group))
  const out = { typeId: item.type_id, keySentences, answer, lures, asked }
  keyCache.set(itemId, out)
  return out
}

// ── 읽기 ──
const args = process.argv.slice(2)
const asJson = args.includes('--json')
const files = args.filter((a) => !a.startsWith('--'))
if (files.length === 0) {
  console.error('쓰기: node scripts/csat/method/pilot/tally.mjs <record.json> [...] [--json]')
  process.exit(2)
}
const records = files.map((f) => {
  const r = readJson(f)
  if (r.schema !== 'csat-pilot-v1' || !['pre', 'post'].includes(r.form) || !Array.isArray(r.items)) throw new Error(`시범 기록이 아님: ${f}`)
  return r
})

// ── 세기 ──
const cells = new Map()
const cell = (branch, form) => {
  const k = `${branch}|${form}`
  if (!cells.has(k)) cells.set(k, { branch, form, people: new Set(), items: 0, seen: 0, firstKey: 0, anyKey: 0, elims: 0, reasonMatch: 0, offList: 0, unknown: 0, elimAnswer: 0, noLure: 0, askedMatch: 0 })
  return cells.get(k)
}
const rows = []
for (const r of records) {
  for (const it of r.items) {
    const c = cell(it.branch, r.form)
    c.people.add(r.code)
    if (it.seen_before) { c.seen++; continue }
    const key = keyOf(it.item_id)
    c.items++
    const picks = [...it.evidence_picks].sort((a, b) => a.order - b.order).map((p) => p.sentence)
    const first = picks[0] ?? null
    const firstHit = first !== null && key.keySentences.includes(first)
    const anyHit = picks.some((p) => key.keySentences.includes(p))
    if (firstHit) c.firstKey++
    if (anyHit) c.anyKey++
    const elimRows = []
    for (const e of it.eliminated) {
      if (e.reason === '기타') c.unknown++
      if (e.option === key.answer) { c.elimAnswer++; elimRows.push(`${e.option}:정답을 거름`); continue }
      const lure = key.lures[e.option]
      if (!lure) { c.noLure++; elimRows.push(`${e.option}:원장 갈래 없음`); continue }
      const target = fold(lure)
      if (!REASONS.includes(target)) { c.offList++; elimRows.push(`${e.option}:목록 밖(${lure})`); continue }
      c.elims++
      const hit = e.reason === target
      if (hit) c.reasonMatch++
      if (hit && key.asked.has(lure)) c.askedMatch++
      elimRows.push(`${e.option}:${hit ? '같음' : '다름'}(${e.reason} / 원장 ${lure})`)
    }
    rows.push({ code: r.code, form: r.form, item: it.item_id, branch: it.branch, first, key: key.keySentences, firstHit, anyHit, elims: elimRows })
  }
}

const pct = (a, b) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : '—')
const order = ['A', 'B', 'C', 'D']
const table = []
for (const b of order) for (const f of ['pre', 'post']) {
  const c = cells.get(`${b}|${f}`)
  if (!c) continue
  table.push({
    갈래: BRANCH_NAME[b] ?? b,
    판: f === 'pre' ? '전' : '후',
    사람: c.people.size,
    문항기록: c.items,
    본적있음제외: c.seen,
    '첫 짚음=열쇠': pct(c.firstKey, c.items),
    '짚음 중 열쇠': pct(c.anyKey, c.items),
    '거른 이유=원장 갈래': pct(c.reasonMatch, c.elims),
    '기타 고름': c.unknown,
    '목록 밖 갈래': c.offList,
    '정답을 거름': c.elimAnswer,
  })
}

if (asJson) {
  console.log(JSON.stringify({ files: files.length, table, rows, warnings }, null, 2))
} else {
  console.log(`시범 기록 ${files.length}개 · 참가 코드 ${new Set(records.map((r) => r.code)).size}개 — 사용성 · 절차 점검 표(학습 효과 · 방향 신호 아님)\n`)
  const cols = Object.keys(table[0] ?? {})
  console.log(`| ${cols.join(' | ')} |`)
  console.log(`|${cols.map(() => '---').join('|')}|`)
  for (const t of table) console.log(`| ${cols.map((k) => t[k]).join(' | ')} |`)
  console.log('\n문항별')
  for (const r of rows) console.log(`- ${r.code} ${r.form} ${r.item}(${r.branch}) 첫 짚음 ${r.first ?? '없음'} / 열쇠 [${r.key}] ${r.firstHit ? '맞음' : '다름'} · 거른 선지 ${r.elims.join(' · ')}`)
  if (warnings.length) { console.log('\n경고'); for (const w of warnings) console.log(`- ${w}`) }
  console.log('\n주: 이유 목록 7개에 없는 「차례 거꾸로 놓기」 · 「덩이 가르기」는 「받을 말 없이 잇기」로 합쳐 셈. 「목록 밖 갈래」 선지는 비교에서 뺌. 답 맞힘은 지표가 아니다.')
}
