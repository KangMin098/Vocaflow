// scripts/csat/work-f/a2-sample.mjs
//
// **작업 F · A-2 — 분석 근거 200문항 층화 표본과 검수 입력 묶음을 만든다(조회만).**
//
// 대상 = 문항마다 **최신 발행 판본**(`csat_item_analyses` status='published' 중 version 최대 —
// 학습자 화면 `loadCsatItemExplain` 이 고르는 판본과 같다). 평가원·학평 모두.
// 단서 = 그 판본의 `solve_procedure`(step · on_fail) + 같은 판본에 묶인 열린 힌트
// (`csat_cause_probe` kind='hint' · state='open' · analysis_version = 그 판본).
//
// 층화 — 유형(type_id)마다 같은 몫(200 ÷ 유형 수)을 주고, 문항이 몫보다 적은 유형은 전부 넣고 남은 몫을
// 다시 나눈다(물 채우기). 유형 안에서는 ① 현재 판본 힌트가 있는 문항을 몫의 1/3 까지 먼저(힌트는 전체의
// 7% 남짓이라 무작위로는 거의 안 뽑힌다) ② 나머지를 평가원·학평 크기 비례로(둘 다 있으면 각 1 이상).
// 같은 층 안의 순서는 sha256(씨앗 + item_id) — 씨앗이 같고 모집단이 같으면 같은 표본이 나온다.
// 모집단 지문(fingerprint)을 manifest 에 남긴다 — 다시 돌렸을 때 표본이 달라졌다면 DB 가 바뀐 것이다.
//
// 결함률을 전체로 옮길 때는 층 가중치(manifest.strata[].weight = 층 모집단 ÷ 층 표본)를 곱한다.
// 표본은 유형을 고르게 뽑았으므로 단순 비율은 작은 유형을 과대 대표한다.
//
// 자동 검사(auto_flags) — 사람이 읽기 전에 기계로 잡히는 것만 표시한다(판정이 아니다, 검수자가 확인).
// `--scan-all` 은 같은 검사를 모집단 전부에 돌려 코드별 건수를 낸다(전수 검색의 기계 부분).
//
// 실행(저장소 루트):
//   node scripts/csat/work-f/a2-sample.mjs                         (표본 + 묶음 10개)
//   node scripts/csat/work-f/a2-sample.mjs --scan-all               (모집단 전수 자동 검사 집계)
//   node scripts/csat/work-f/a2-sample.mjs --rule-scan              (확정 결함 규칙 a2-rules.mjs 로 전수 검색 → rule-scan.json)
//   옵션: --out <폴더>(기본 D:/workspace/projects/_workspace-materials/work-f-data/research/a2) · --seed <문자열> · --n <표본 수> · --per <묶음 크기>
//
// 쓰기 없음 — select 만 한다. 재실행 안전(같은 폴더의 출력 파일을 새로 쓴다).

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { autoFlags } from './a2-checks.mjs'
import { ruleHits } from './a2-rules.mjs'

const argv = process.argv.slice(2)
const opt = (name, dflt) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}
const OUT = path.resolve(opt('out', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2'))
const SEED = opt('seed', 'work-f-a2-20261117')
const N = Number(opt('n', '200'))
const PER = Number(opt('per', '20'))
const SCAN_ALL = argv.includes('--scan-all')
const RULE_SCAN = argv.includes('--rule-scan')
const HAK = 'H'

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv('apps/web/.env.local')
const db = createScriptClient({ quiet: false })

const hash = (s) => crypto.createHash('sha256').update(s).digest('hex')
const rank = (id) => hash(`${SEED}\u0000${id}`)

// 페이지는 OFFSET 이 아니라 키 커서로 넘긴다(저장소 가드 `offset-paging-budget` · scripts/lib/scan-offset-paging.mjs).
async function keyset(build, key, label, size = 1000) {
  const out = []
  let last = null
  for (;;) {
    let q = build().order(key).limit(size)
    if (last !== null) q = q.gt(key, last)
    const { data, error } = await q
    if (error) throw new Error(`${label}: ${error.message}`)
    out.push(...(data ?? []))
    if (!data || data.length < size) break
    last = data[data.length - 1][key]
  }
  return out
}
/** 키 묶음 조회 — 한 묶음의 행이 상한에 닿으면 잘린 것이므로 던진다(조용히 자르지 않는다) */
async function inChunks(ids, build, label, size = 100, cap = 1000) {
  const out = []
  for (let i = 0; i < ids.length; i += size) {
    const { data, error } = await build(ids.slice(i, i + size)).limit(cap)
    if (error) throw new Error(`${label}: ${error.message}`)
    if ((data ?? []).length >= cap) throw new Error(`${label}: 한 묶음이 ${cap}행에 닿았다 — 묶음 크기를 줄여야 한다`)
    out.push(...(data ?? []))
  }
  return out
}

// ── 1. 모집단: 문항별 최신 발행 판본 ─────────────────────────────────
const pubRows = await keyset(() => db.from('csat_item_analyses').select('id,item_id,version').eq('status', 'published'), 'id', '발행 분석 목록')
const latest = new Map()
for (const r of pubRows) {
  const cur = latest.get(r.item_id)
  if (!cur || r.version > cur.version) latest.set(r.item_id, r)
}
const itemIds = [...latest.keys()].sort()
const items = await inChunks(itemIds, (part) => db.from('csat_items').select('id,exam_id,no,type_id,section').in('id', part).order('id'), '문항')
const itemById = new Map(items.map((i) => [i.id, i]))
const hints = await keyset(() => db.from('csat_cause_probe').select('probe_id,item_id,analysis_version,probe_rev,content,review').eq('kind', 'hint').eq('state', 'open'), 'probe_id', '열린 힌트')
const hintByItem = new Map()
for (const h of hints) {
  const a = latest.get(h.item_id)
  if (a && a.version === h.analysis_version && !hintByItem.has(h.item_id)) hintByItem.set(h.item_id, h)
}

const population = itemIds
  .filter((id) => itemById.get(id)?.type_id)
  .map((id) => ({ id, version: latest.get(id).version, analysis_id: latest.get(id).id, type_id: itemById.get(id).type_id, set: id.startsWith(HAK) ? 'hakpyeong' : 'kice', hint: hintByItem.has(id) }))
const fingerprint = hash(population.map((p) => `${p.id}:${p.version}:${p.hint ? 1 : 0}`).join('\n'))
console.log(`모집단 ${population.length}문항(최신 발행 판본) · 유형 ${new Set(population.map((p) => p.type_id)).size} · 현재 판본 힌트 ${hintByItem.size} · 지문 ${fingerprint.slice(0, 12)}`)

// ── 상세 읽기(표본 또는 전수) ────────────────────────────────────────
async function loadDetails(ids) {
  const aIds = ids.map((id) => latest.get(id).id)
  const an = await inChunks(aIds, (part) => db.from('csat_item_analyses').select('id,item_id,version,measured_ability,design_intent,answer_locus,choice_analysis,solve_procedure,answer_unknown,source,analyst_run').in('id', part).order('id'), '분석 상세', 50)
  const it = await inChunks(ids, (part) => db.from('csat_items').select('id,exam_id,no,type_id,section,stem,passage,choices,answer,answers,points').in('id', part).order('id'), '문항 상세', 50)
  const exIds = [...new Set(it.map((i) => i.exam_id))]
  const ex = await inChunks(exIds, (part) => db.from('csat_exams').select('id,label,kind,organizer,grade,year,month').in('id', part).order('id'), '시험', 100)
  const types = (await db.from('csat_types').select('id,name')).data ?? []
  return {
    an: new Map(an.map((a) => [a.item_id, a])),
    it: new Map(it.map((i) => [i.id, i])),
    ex: new Map(ex.map((e) => [e.id, e])),
    tn: new Map(types.map((t) => [t.id, t.name])),
  }
}

function record(id, d) {
  const a = d.an.get(id)
  const it = d.it.get(id)
  const e = d.ex.get(it.exam_id) ?? {}
  const h = hintByItem.get(id) ?? null
  const rec = {
    item_id: id,
    analysis_id: a.id,
    analysis_version: a.version,
    exam: { id: it.exam_id, label: e.label ?? it.exam_id, organizer: e.organizer ?? null, grade: e.grade ?? null },
    no: it.no,
    type_id: it.type_id,
    type_name: d.tn.get(it.type_id) ?? null,
    section: it.section,
    points: it.points,
    stem: it.stem,
    passage: it.passage,
    choices: it.choices,
    answer: it.answer,
    answers: it.answers,
    analysis: {
      measured_ability: a.measured_ability,
      design_intent: a.design_intent,
      answer_locus: a.answer_locus,
      choice_analysis: a.choice_analysis,
      solve_procedure: a.solve_procedure,
      answer_unknown: a.answer_unknown,
    },
    hint: h ? { probe_id: h.probe_id, probe_rev: h.probe_rev, steps: h.content?.steps ?? [] } : null,
  }
  rec.auto_flags = autoFlags(rec)
  return rec
}

// ── --rule-scan: 확정 결함 규칙 전수 검색 ─────────────────────────────
if (RULE_SCAN) {
  fs.mkdirSync(OUT, { recursive: true })
  const ids = population.map((p) => p.id)
  const hits = []
  for (let i = 0; i < ids.length; i += 400) {
    const part = ids.slice(i, i + 400)
    const d = await loadDetails(part)
    for (const id of part) {
      if (!d.an.get(id) || !d.it.get(id)) continue
      const r = record(id, d)
      for (const h of ruleHits(r)) hits.push({ item_id: id, analysis_version: r.analysis_version, analysis_id: r.analysis_id, type_id: r.type_id, set: id.startsWith(HAK) ? 'hakpyeong' : 'kice', ...h })
    }
    console.log(`  … ${Math.min(i + 400, ids.length)}/${ids.length}`)
  }
  const byRule = {}
  for (const h of hits) {
    byRule[h.rule] ??= { hits: 0, items: new Set() }
    byRule[h.rule].hits += 1
    byRule[h.rule].items.add(h.item_id)
  }
  const summary = Object.fromEntries(Object.entries(byRule).map(([k, v]) => [k, { hits: v.hits, items: v.items.size }]))
  const outFile = path.join(OUT, opt('scan-name', 'rule-scan.json'))
  fs.writeFileSync(outFile, JSON.stringify({ population: ids.length, fingerprint, summary, hits }, null, 2))
  console.log('규칙별 후보:', JSON.stringify(summary))
  console.log(`→ ${outFile}`)
  process.exit(0)
}

// ── --scan-all: 전수 자동 검사 ───────────────────────────────────────
if (SCAN_ALL) {
  fs.mkdirSync(OUT, { recursive: true })
  const ids = population.map((p) => p.id)
  const counts = {}
  const byType = {}
  const hits = []
  for (let i = 0; i < ids.length; i += 400) {
    const part = ids.slice(i, i + 400)
    const d = await loadDetails(part)
    for (const id of part) {
      if (!d.an.get(id) || !d.it.get(id)) continue
      const r = record(id, d)
      for (const f of r.auto_flags) {
        counts[f.code] = (counts[f.code] ?? 0) + 1
        byType[r.type_id] ??= {}
        byType[r.type_id][f.code] = (byType[r.type_id][f.code] ?? 0) + 1
        hits.push({ item_id: id, analysis_version: r.analysis_version, type_id: r.type_id, ...f })
      }
    }
    console.log(`  … ${Math.min(i + 400, ids.length)}/${ids.length}`)
  }
  const outFile = path.join(OUT, 'scan-all.json')
  fs.writeFileSync(outFile, JSON.stringify({ population: ids.length, fingerprint, counts, by_type: byType, hits }, null, 2))
  console.log('자동 검사 코드별 건수:', counts)
  console.log(`→ ${outFile}`)
  process.exit(0)
}

// ── 2. 층화 배분 ────────────────────────────────────────────────────
const byType = new Map()
for (const p of population) {
  if (!byType.has(p.type_id)) byType.set(p.type_id, [])
  byType.get(p.type_id).push(p)
}
const types = [...byType.keys()].sort()
const quota = new Map()
let left = N
let open = [...types]
while (open.length) {
  const share = Math.floor(left / open.length)
  const small = open.filter((t) => byType.get(t).length <= share)
  if (!small.length) {
    // 몫을 나누고 나머지는 큰 유형부터 하나씩(동률은 type_id 순)
    const rest = left - share * open.length
    const order = [...open].sort((x, y) => byType.get(y).length - byType.get(x).length || x.localeCompare(y))
    for (const t of open) quota.set(t, share)
    for (const t of order.slice(0, rest)) quota.set(t, share + 1)
    break
  }
  for (const t of small) {
    quota.set(t, byType.get(t).length)
    left -= byType.get(t).length
  }
  open = open.filter((t) => !small.includes(t))
}

const picked = []
const strata = []
for (const t of types) {
  const q = quota.get(t)
  const pool = [...byType.get(t)].sort((x, y) => rank(x.id).localeCompare(rank(y.id)))
  const chosen = []
  const take = (xs, k) => {
    for (const x of xs) {
      if (k <= 0) break
      if (chosen.includes(x)) continue
      chosen.push(x)
      k -= 1
    }
  }
  take(pool.filter((p) => p.hint), Math.floor(q / 3))
  const rest = q - chosen.length
  const kice = pool.filter((p) => p.set === 'kice' && !chosen.includes(p))
  const hak = pool.filter((p) => p.set === 'hakpyeong' && !chosen.includes(p))
  let kq = kice.length + hak.length ? Math.round((rest * kice.length) / (kice.length + hak.length)) : 0
  if (kice.length && hak.length && rest >= 2) kq = Math.min(Math.max(kq, 1), rest - 1)
  kq = Math.min(kq, kice.length)
  take(kice, kq)
  take(hak, q - chosen.length)
  take(pool, q - chosen.length)
  picked.push(...chosen)
  strata.push({
    type_id: t,
    population: pool.length,
    population_hint: pool.filter((p) => p.hint).length,
    population_kice: pool.filter((p) => p.set === 'kice').length,
    sample: chosen.length,
    sample_hint: chosen.filter((p) => p.hint).length,
    sample_kice: chosen.filter((p) => p.set === 'kice').length,
    weight: chosen.length ? +(pool.length / chosen.length).toFixed(4) : null,
  })
}
console.log(`표본 ${picked.length}문항 · 힌트 포함 ${picked.filter((p) => p.hint).length} · 평가원 ${picked.filter((p) => p.set === 'kice').length}`)

// ── 3. 상세 → 묶음 ──────────────────────────────────────────────────
const d = await loadDetails(picked.map((p) => p.id))
const recs = picked.map((p) => record(p.id, d)).sort((x, y) => rank(`packet\u0000${x.item_id}`).localeCompare(rank(`packet\u0000${y.item_id}`)))
fs.mkdirSync(path.join(OUT, 'packets'), { recursive: true })
const packets = []
for (let i = 0; i < recs.length; i += PER) {
  const no = String(i / PER + 1).padStart(2, '0')
  const part = recs.slice(i, i + PER)
  const body = { packet: `a2-${no}`, seed: SEED, fingerprint, items: part }
  fs.writeFileSync(path.join(OUT, 'packets', `packet-${no}.json`), JSON.stringify(body, null, 2))
  fs.writeFileSync(path.join(OUT, 'packets', `packet-${no}.md`), renderMd(body))
  packets.push({ packet: `a2-${no}`, items: part.map((r) => r.item_id), sha256: hash(JSON.stringify(body)) })
}

const manifest = {
  tool: 'scripts/csat/work-f/a2-sample.mjs',
  seed: SEED,
  n: recs.length,
  per_packet: PER,
  population: population.length,
  population_fingerprint: fingerprint,
  basis: "문항별 최신 발행 판본(csat_item_analyses status='published' max(version)) · 힌트 = 같은 판본의 열린 csat_cause_probe kind='hint'",
  strata,
  packets,
  auto_flag_counts: recs.flatMap((r) => r.auto_flags).reduce((m, f) => ((m[f.code] = (m[f.code] ?? 0) + 1), m), {}),
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(`묶음 ${packets.length}개 → ${path.join(OUT, 'packets')}`)
console.log('표본 자동 표시:', manifest.auto_flag_counts)

// ── 읽기용 마크다운 ─────────────────────────────────────────────────
function renderMd(body) {
  const circled = ['①', '②', '③', '④', '⑤']
  const L = [`# 검수 묶음 ${body.packet}`, '', `씨앗 ${body.seed} · 모집단 지문 ${body.fingerprint.slice(0, 12)} · ${body.items.length}문항`, '', '출력은 `review-output.schema.json` 형식으로, 판정 기준은 `REVIEW_GUIDE.md`.', '']
  body.items.forEach((r, k) => {
    const a = r.analysis
    L.push(`---`, '', `## ${k + 1}. ${r.item_id} (분석 v${r.analysis_version})`, '')
    L.push(`- 시험: ${r.exam.label} ${r.no}번 · 유형 ${r.type_id}${r.type_name ? ` ${r.type_name}` : ''} · ${r.points ?? '?'}점`)
    L.push(`- 정답: ${(r.answers?.length ? r.answers : [r.answer]).map((n) => circled[n - 1] ?? n).join(', ')}`)
    if (r.auto_flags.length) L.push(`- 자동 표시(확인 필요): ${r.auto_flags.map((f) => `${f.code} ${f.where}`).join(' · ')}`)
    L.push('', `**발문** ${r.stem ?? ''}`, '', '**지문**', '', '```text', (r.passage ?? '').trim(), '```', '', '**선지**', '')
    ;(Array.isArray(r.choices) ? r.choices : []).forEach((c, j) => L.push(`${circled[j]} ${typeof c === 'string' ? c : JSON.stringify(c)}`))
    L.push('', '**정답 근거(answer_locus)**', '', `- quote: ${a.answer_locus?.quote ?? '(없음)'}`, `- reasoning: ${a.answer_locus?.reasoning ?? '(없음)'}`)
    if (a.answer_locus?.sentence_index) L.push(`- sentence_index: ${JSON.stringify(a.answer_locus.sentence_index)}`)
    L.push('', `**재는 능력** ${a.measured_ability ?? ''}`, '', `**출제 의도** ${a.design_intent ?? ''}`, '', '**선지 해설(choice_analysis)**', '')
    for (const c of a.choice_analysis ?? []) {
      if (c.verdict === 'correct') L.push(`- ${circled[c.n - 1] ?? c.n} 정답 — why_correct: ${c.why_correct ?? '(없음)'}`)
      else L.push(`- ${circled[c.n - 1] ?? c.n} 오답 [${c.trap ?? '-'}] — why_tempting: ${c.why_tempting ?? '(없음)'} / how_to_reject: ${c.how_to_reject ?? '(없음)'}`)
    }
    L.push('', '**풀이 단계(solve_procedure)**', '')
    ;(a.solve_procedure ?? []).forEach((s, j) => L.push(`${j + 1}. ${s.step ?? ''}${s.on_fail ? ` — 막히면: ${s.on_fail}` : ''}`))
    if (r.hint) {
      L.push('', `**힌트(${r.hint.probe_id})**`, '')
      for (const s of r.hint.steps) L.push(`${s.n}. ${s.text}`)
    } else L.push('', '**힌트** 없음(이 판본에 묶인 열린 힌트 없음 — H 코드는 풀이 단계만 본다)')
    L.push('')
  })
  return L.join('\n')
}
