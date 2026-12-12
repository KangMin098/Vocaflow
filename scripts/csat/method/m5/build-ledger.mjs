// scripts/csat/method/m5/build-ledger.mjs
// M5 원장 기입(INBOX 2026-12-06 16:05 §1): 관문 통과 기준 v2.2(docs 작업본)에서 학습자 칸만 걷어 빌드 원장을 만든다.
//   입력  docs/csat-learner/method/criteria-v2.2.json · docs/csat-learner/method/takeaway-v2.json(가져갈 한 줄 — INBOX 17:55) · docs/csat-learner/method/analysis-overlay/*.json(README · schema 제외)
//   출력  apps/web/src/lib/csat/method/ledger/criteria.json · apps/web/src/lib/csat/method/ledger/overlay.json
//   남기는 칸: essence.text · entry.{text, alt.text, branches[].{ask, then_method_index}, otherwise.then_method_index}
//             · method[].{step, say, group} · conditions[].{when, then} · lure_questions[].{ask, group} · myths[].{myth, verdict}
//             · neighbor.{types, split} · provisional(extra.provisional)
//             · takeaway.{core, method, line, but, ask, fill?, provisional?, shown_as?}(takeaway-v2.json — line = core + ' ' + method 를 여기서 짓는다)
//   버리는 칸(내부 전용 — SURFACE_MAP 「원장 위치」): n · pct · ids · basis · v1 · v2 · weak · why_changed · roots · extra · myths[].numbers/note
//             · dropped/absorbed_conditions · from_conditions · count_basis
//   재실행 안전: 같은 입력이면 같은 출력(키 순서 고정). `--check` 는 파일을 쓰지 않고 다르면 exit 1.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../..')
const SRC = 'docs/csat-learner/method/criteria-v2.2.json'
const OVERLAY_DIR = 'docs/csat-learner/method/analysis-overlay'
const OUT_DIR = 'apps/web/src/lib/csat/method/ledger'
const TAKEAWAY_SRC = 'docs/csat-learner/method/takeaway-v2.json'

const raw = fs.readFileSync(path.join(ROOT, SRC), 'utf8')
const src = JSON.parse(raw)
const takeawayRaw = fs.readFileSync(path.join(ROOT, TAKEAWAY_SRC), 'utf8')
const takeawaySrc = JSON.parse(takeawayRaw).types ?? {}
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const arr = (v) => (Array.isArray(v) ? v : [])
const idx = (v) => arr(v).filter((n) => Number.isInteger(n) && n >= 0)

// 학습자 칸에 내부 표지(번호 · 표본 · 관문 · 문항 id)가 새면 빌드를 멈춘다(_meta.learner_fields 검사와 같은 뜻)
const LEAK = [/\d+\s*\/\s*\d+/, /%/, /\b[RMX]\d+\b/, /\b(?:R|X)-[A-Z]+/, /반례|표본|관문|holdout/i, /\d{4}#\d+/]
const leaks = []
const learner = (where, v) => {
  const s = str(v)
  if (s) for (const re of LEAK) if (re.test(s)) leaks.push(`${where}: ${s}`)
  return s
}

// 가져갈 한 줄(takeaway-v2 · INBOX 18:15 ⓐ) — 본질 20음절 안팎(24 이하) · 방법 25음절 안팎(30 이하) · 틀 낱말 · 분석 용어 금지
//   · 「단,」 은 조건문 · ask(오답은 이 물음으로)는 한 문장 물음 · 비울 낱말은 한 줄에 한 번씩
//   · provisional(표본 0) 유형은 shown_as 형제 유형이 있어야 한다 — 화면은 형제 한 줄을 쓴다
const TAKEAWAY_MAX = { core: 24, method: 30 }
const JARGON = /역접|축|성분|층위|대응 문장|표지/
const takeawayProblems = []
function takeawayOf(id) {
  const t = takeawaySrc[id]
  const core = learner(`${id}.takeaway.core`, t?.core)
  const method = learner(`${id}.takeaway.method`, t?.method)
  const but = learner(`${id}.takeaway.but`, t?.but)
  const ask = learner(`${id}.takeaway.ask`, t?.ask)
  if (!core || !method || !but || !ask) {
    takeawayProblems.push(`${id}: takeaway core · method · but · ask 중 빈 칸`)
    return null
  }
  const line = `${core} ${method}`
  for (const [k, part] of [['core', core], ['method', method]]) {
    if (part.replace(/[^가-힣]/g, '').length > TAKEAWAY_MAX[k]) takeawayProblems.push(`${id}: ${k} 가 ${TAKEAWAY_MAX[k]}음절을 넘는다 — ${part}`)
    if (/기준|누적/.test(part)) takeawayProblems.push(`${id}: 틀 낱말 — ${part}`)
  }
  for (const part of [core, method, but, ask]) if (JARGON.test(part)) takeawayProblems.push(`${id}: 분석 용어 — ${part}`)
  if (!/(면|도), /.test(but)) takeawayProblems.push(`${id}: 「단,」 이 조건문이 아니다 — ${but}`)
  if (!ask.endsWith('?') || ask.slice(0, -1).includes('?')) takeawayProblems.push(`${id}: ask 는 물음 한 문장 — ${ask}`)
  const out = { core, method, line, but, ask }
  if (t.provisional === true) {
    const sib = str(t.shown_as)
    if (!sib || !takeawaySrc[sib] || takeawaySrc[sib].provisional) takeawayProblems.push(`${id}: 잠정 유형에 쓸 형제(shown_as)가 없다`)
    else Object.assign(out, { provisional: true, shown_as: sib })
  }
  if (t.fill) {
    const holes = arr(t.fill.holes).map(str)
    if (holes.length !== 2 || !holes[0] || !holes[1]) takeawayProblems.push(`${id}: fill.holes 는 두 개`)
    else {
      if (!core.includes(holes[0]) || !method.includes(holes[1])) takeawayProblems.push(`${id}: 비울 낱말 자리(본질 · 방법)`)
      for (const h of holes) if (line.split(h).length !== 2) takeawayProblems.push(`${id}: 비울 낱말 「${h}」 이 한 줄에 한 번이 아니다`)
    }
    const decoys = arr(t.fill.decoys).flatMap((d, i) => {
      const text = learner(`${id}.takeaway.fill.decoys[${i}].text`, d?.text)
      const why = learner(`${id}.takeaway.fill.decoys[${i}].why`, d?.why)
      return text && why ? [{ text, why }] : []
    })
    if (decoys.length < 2) takeawayProblems.push(`${id}: 틀린 조각 둘 이상`)
    out.fill = { holes, decoys }
  }
  return out
}

const SAY_JARGON = /성분|축|역접|대조|부정 말|대응|층위|표지|모양/
const sayProblems = []
const types = {}
for (const id of Object.keys(src.types).sort()) {
  const t = src.types[id]
  const essence = learner(`${id}.essence`, t.essence?.text)
  const entryText = learner(`${id}.entry`, t.entry?.text)
  if (!essence || !entryText) throw new Error(`${id}: 본질 또는 들머리가 비었다`)
  const entry = { text: entryText }
  const alt = learner(`${id}.entry.alt`, t.entry?.alt?.text)
  if (alt) entry.alt = { text: alt }
  const branches = arr(t.entry?.branches).flatMap((b, i) => {
    const ask = learner(`${id}.entry.branches[${i}]`, b?.ask)
    return ask ? [{ ask, then_method_index: idx(b.then_method_index) }] : []
  })
  if (branches.length) {
    entry.branches = branches
    entry.otherwise = { then_method_index: idx(t.entry?.otherwise?.then_method_index) }
  }
  const out = {
    essence: { text: essence },
    entry,
    method: arr(t.method).flatMap((m, i) => {
      const step = learner(`${id}.method[${i}]`, m?.step)
      if (!step) return []
      // 말하는 꼴(say · INBOX 19:25 ⓑ1) — 걸음 제목. 빈 값 · 분석 용어 · 유형 안 중복은 빌드를 멈춘다
      const say = learner(`${id}.method[${i}].say`, m?.say)
      if (!say) sayProblems.push(`${id}.method[${i}]: say 가 비었다`)
      else if (SAY_JARGON.test(say)) sayProblems.push(`${id}.method[${i}]: say 분석 용어 — ${say}`)
      else if (arr(t.method).some((o, j) => j < i && str(o?.say) === say)) sayProblems.push(`${id}.method[${i}]: say 중복 — ${say}`)
      return [{ step, say: say ?? '', ...(str(m.group) ? { group: str(m.group) } : {}) }]
    }),
    conditions: arr(t.conditions).flatMap((c, i) => {
      const when = learner(`${id}.conditions[${i}].when`, c?.when)
      const then = learner(`${id}.conditions[${i}].then`, c?.then)
      return when && then ? [{ when, then }] : []
    }),
    lure_questions: arr(t.lure_questions).flatMap((q, i) => {
      const ask = learner(`${id}.lure_questions[${i}]`, q?.ask)
      return ask ? [{ ask, ...(str(q.group) ? { group: str(q.group) } : {}) }] : []
    }),
    myths: arr(t.myths).flatMap((m) => (str(m?.myth) && str(m?.verdict) ? [{ myth: str(m.myth), verdict: str(m.verdict) }] : [])),
  }
  if (str(t.neighbor?.split)) out.neighbor = { types: arr(t.neighbor.types).filter((x) => typeof x === 'string'), split: str(t.neighbor.split) }
  out.takeaway = takeawayOf(id)
  // 조건 갈래별 맺음(M5 권고 · 2026-12-06) — conditions · absorbed_conditions 의 but_line. 문항 fit.condition(= when)으로 고른다
  const branchLines = [...arr(t.conditions), ...arr(t.absorbed_conditions)].flatMap((c, i) => {
    const when = learner(`${id}.conditions*[${i}].when`, c?.when)
    const but = learner(`${id}.conditions*[${i}].but_line`, c?.but_line)
    if (!when || !but) return []
    if (!/(면|도), /.test(but)) takeawayProblems.push(`${id}: but_line 이 조건문이 아니다 — ${but}`)
    if (JARGON.test(but)) takeawayProblems.push(`${id}: but_line 분석 용어 — ${but}`)
    return [{ when, but }]
  })
  if (branchLines.length && out.takeaway) out.takeaway.branches = branchLines
  if (t.extra?.provisional === true) out.provisional = true
  types[id] = out
}
if (sayProblems.length) {
  console.error(`걸음 say ${sayProblems.length}곳:\n${sayProblems.join('\n')}`)
  process.exit(1)
}
if (takeawayProblems.length) {
  console.error(`가져갈 한 줄 ${takeawayProblems.length}곳:\n${takeawayProblems.join('\n')}`)
  process.exit(1)
}
if (leaks.length) {
  console.error(`학습자 칸에 내부 표지 ${leaks.length}곳:\n${leaks.join('\n')}`)
  process.exit(1)
}

const ledger = {
  _meta: {
    version: str(src._meta?.version) ?? 'unknown',
    from: SRC,
    from_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    takeaway_from: TAKEAWAY_SRC,
    takeaway_sha256: crypto.createHash('sha256').update(takeawayRaw).digest('hex'),
    script: 'scripts/csat/method/m5/build-ledger.mjs',
    note: '빌드 생성물 — 손으로 고치지 않는다. 내부 칸(n · pct · ids · basis · weak · extra · myths 수치)은 걷어 냈다.',
  },
  types,
}

// overlay — 근거(basis) 있는 줄만, 파일 이름 순 · 줄 순(뒤 줄이 이긴다)
const entries = []
const odir = path.join(ROOT, OVERLAY_DIR)
for (const f of fs.readdirSync(odir).filter((f) => f.endsWith('.json') && f !== 'schema.json').sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(odir, f), 'utf8'))
  for (const e of arr(j.entries)) {
    if (str(e?.item_id) && str(e?.field) && str(e?.basis) && 'value' in e) entries.push({ item_id: e.item_id, field: e.field, value: e.value, basis: e.basis })
  }
}
const overlay = { version: ledger._meta.version, entries }

const files = [
  [path.join(ROOT, OUT_DIR, 'criteria.json'), JSON.stringify(ledger, null, 1) + '\n'],
  [path.join(ROOT, OUT_DIR, 'overlay.json'), JSON.stringify(overlay, null, 1) + '\n'],
]
const check = process.argv.includes('--check')
let stale = 0
for (const [p, body] of files) {
  const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null
  if (cur === body) continue
  stale++
  if (!check) {
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, body)
  }
}
console.log(`원장 v${ledger._meta.version} · 유형 ${Object.keys(types).length} · overlay ${entries.length}줄 · ${check ? (stale ? `낡음 ${stale}` : '최신') : `씀 ${stale}`}`)
if (check && stale) process.exit(1)
