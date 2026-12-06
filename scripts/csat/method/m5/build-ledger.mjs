// scripts/csat/method/m5/build-ledger.mjs
// M5 원장 기입(INBOX 2026-12-06 16:05 §1): 관문 통과 기준 v2.2(docs 작업본)에서 학습자 칸만 걷어 빌드 원장을 만든다.
//   입력  docs/csat-learner/method/criteria-v2.2.json · docs/csat-learner/method/analysis-overlay/*.json(README · schema 제외)
//   출력  apps/web/src/lib/csat/method/ledger/criteria.json · apps/web/src/lib/csat/method/ledger/overlay.json
//   남기는 칸: essence.text · entry.{text, alt.text, branches[].{ask, then_method_index}, otherwise.then_method_index}
//             · method[].{step, group} · conditions[].{when, then} · lure_questions[].{ask, group} · myths[].{myth, verdict}
//             · neighbor.{types, split} · provisional(extra.provisional)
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

const raw = fs.readFileSync(path.join(ROOT, SRC), 'utf8')
const src = JSON.parse(raw)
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
      return step ? [{ step, ...(str(m.group) ? { group: str(m.group) } : {}) }] : []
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
  if (t.extra?.provisional === true) out.provisional = true
  types[id] = out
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
