// apps/web/scripts/csat-cause-probe/load.mts
//
// **검수를 통과한 미니 문항 · 힌트를 `csat_cause_probe` 에 싣는다(S6 §1-3).** 개발 DB · 서비스 키. 기본은 dry-run, `--commit` 일 때만 쓴다.
//
//   npx tsx scripts/csat-cause-probe/load.mts --dir <_s/cause-evidence 폴더> --work <묶음 폴더> --group <묶음 이름> --batch <배치 이름> --rev <probe-N> [--items a,b] [--exclude <기록 id,…>] [--close-failed] [--commit]
//   [--exclude] 검수 기록 id(예: hint|H2410G3#38)를 싣지 않는다 — 검수 뒤 규칙이 바뀌어 더는 만들지 않는 기록을 뺄 때(작업 F · probe-7)
//
// 싣는 것(재실행 안전 — **이미 있는 probe_id 는 덮어쓰지 않고 건너뛴다**(수 출력 · 작업 F). 새 행만 insert):
//   · 낱말 · 문장 · 대조 · 지칭 · 힌트: **문항별 3 검수에서 3명 모두 통과로 본 것만**(review.method per_item_3 · S8 §0-1 — 그 전에는 2명 이상)
//   · 발문: 문항별 검수 없이 싣되, 그 묶음의 **표본 검수 통과율이 95% 이상일 때만 연다**(review.method batch_sample). 미만이면 묶음 전체를 state closed 로 싣는다
//   · [--close-failed] 검수에서 떨어진 것(문항별 3명 모두 통과가 아님 · 발문 표본 미통과)을 지우지 않고 state closed · review.pass false 로 싣는다(판정: src/lib/csat/cause-probe/load-plan.ts)
//   · 근거(닫힌 종류)는 싣지 않는다. 표시(flags)는 전부 reviewed:false — 판정에 쓰지 않는다(S6 §0-7)
//   · 요지형 유형의 힌트가 5단계로 만들어져 있으면(probe-2 때 만든 것) 4단계까지만 싣는다(S6 §0-2)
// 분석 판본은 **지금 발행 판본**과 같은 것만 싣는다(다르면 건너뛰고 수를 출력).
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb } from '../csat-lecture/env.mts'
import { decideLoad, splitExisting } from '../../src/lib/csat/cause-probe/load-plan'
import { CLOSED_KINDS, EVIDENCE_IS_ANSWER_TYPES, HINT_MIN_STEPS, trimLeakyHint, type ProbeKind } from '../../src/lib/csat/cause-probe/build'

type Rec = { id: string; group: string; what: 'mini' | 'hint'; kind: string; mini?: { stem: string; options: string[]; answer: number; target?: Record<string, unknown> }; steps?: { n: number; text: string }[]; flags?: Record<string, unknown>; stem_sampled?: boolean; item: { item_id: string; type: string; analysis_version?: number | null; choices?: unknown[]; answer?: number | null } }
const need = (k: string) => { const v = arg(k); if (!v) throw new Error(`--${k} 이 필요하다`); return v }
const root = path.resolve(need('dir'))
const work = path.join(root, need('work'))
const group = need('group')
const batch = need('batch')
const rev = need('rev')
const only = arg('items') ? new Set(arg('items')!.split(',')) : null
const exclude = new Set((arg('exclude') ?? '').split(',').filter(Boolean))
const commit = process.argv.includes('--commit')
const closeFailed = process.argv.includes('--close-failed')
const GIST = new Set(['R-PURPOSE', 'R-MOOD', 'R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE'])
const MINI_KEYS = ['unique', 'no_leak', 'single_cause']
const HINT_KEYS = ['escalates', 'no_early_leak', 'no_answer_named']
const MODELS = { a: 'claude-opus', b: 'claude-sonnet', c: 'claude-haiku' }

// 세 검수자의 판정(review-NN.<a|b|c>.json) — 통과 = 항목이 모두 참
const votes = new Map<string, number>()
for (const f of fs.readdirSync(work).filter((x) => /^review-\d+\.json$/.test(x))) {
  const inp = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as { id: string; what: string }[]
  const got = ['a', 'b', 'c'].map((j) => {
    const p = path.join(work, f.replace('.json', `.${j}.json`))
    if (!fs.existsSync(p)) throw new Error(`${f} ${j}: 검수 출력 없음`)
    return new Map((JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>[]).map((o) => [String(o.id), o]))
  })
  for (const r of inp) {
    const keys = r.what === 'hint' ? HINT_KEYS : MINI_KEYS
    let n = 0
    for (const g of got) { const o = g.get(r.id); if (!o || keys.some((k) => typeof o[k] !== 'boolean')) throw new Error(`${f}: ${r.id} 판정 칸이 빠졌다`); if (keys.every((k) => o[k] === true)) n += 1 }
    votes.set(r.id, n)
  }
}

const filled = (JSON.parse(fs.readFileSync(path.join(work, 'filled.json'), 'utf8')) as Rec[]).filter((r) => r.group === group && (!only || only.has(r.item.item_id)) && !exclude.has(r.id))
const db = await serviceDb()
// 지금 발행 판본 — 문항 페이지가 읽는 것과 같은 값(csat_item_analyses 의 published 가운데 가장 큰 version)
const ids = [...new Set(filled.map((r) => r.item.item_id))]
// 보류 관문(S14) — 보류 중인 시험의 문항에는 미니 문항 · 단서를 싣지 않는다. 판정을 못 하면 멈춘다
{
  const held = await db.rpc('csat_ec_embargoed_exams', { p_exams: [...new Set(ids.map((x) => x.split('#')[0]))] })
  if (held.error || !Array.isArray(held.data)) throw new Error(`보류 판정 실패: ${held.error?.message ?? '배열이 아님'}`)
  if (held.data.length) throw new Error(`보류 중인 시험의 문항은 싣지 않는다: ${held.data.join(', ')}`)
}
const current = new Map<string, number | null>()
for (let i = 0; i < ids.length; i += 100) {
  const r = await db.from('csat_item_analyses').select('item_id, version').eq('status', 'published').in('item_id', ids.slice(i, i + 100)).limit(5000)
  if (r.error) throw new Error(`판본 조회 실패: ${r.error.message}`)
  for (const x of r.data as { item_id: string; version: number }[]) current.set(x.item_id, Math.max(current.get(x.item_id) ?? 0, x.version))
}

// 발문 묶음 표본 — 표본에 든 것 가운데 통과(2명 이상) 비율
const stems = filled.filter((r) => r.kind === 'stem')
const stemSampled = stems.filter((r) => votes.has(r.id))
const stemPass = stemSampled.filter((r) => (votes.get(r.id) ?? 0) >= 2).length
const stemRate = stemSampled.length ? stemPass / stemSampled.length : null
const stemOpen = stemRate != null && stemRate >= 0.95

const skipped: Record<string, number> = {}
const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1 }
const rows: Record<string, unknown>[] = []
const seen = new Set<string>()
for (const r of filled) {
  const itemId = r.item.item_id
  if (r.kind !== 'hint' && CLOSED_KINDS.has(r.kind as ProbeKind)) { skip(`${r.kind} — 닫힌 종류`); continue }
  const av = current.get(itemId)
  if (av == null) { skip(`${r.kind} — 발행 판본 없음`); continue }
  if (r.item.analysis_version != null && r.item.analysis_version !== av) { skip(`${r.kind} — 만든 뒤 판본이 바뀜`); continue }
  const isStem = r.kind === 'stem'
  const n = votes.get(r.id)
  const decision = decideLoad({ kind: r.kind, votes: n ?? null, stemOpen, closeFailed })
  if (decision.action === 'skip') { skip(decision.reason); continue }
  const targetOption = r.kind === 'contrast' && typeof r.mini?.target?.option === 'number' ? (r.mini.target.option as number) : null
  const probeId = `${itemId}|${r.kind}|${targetOption ?? '-'}`
  if (seen.has(probeId)) { skip(`${r.kind} — 같은 자리 중복`); continue }
  seen.add(probeId)
  let content: Record<string, unknown>
  const flags: Record<string, unknown> = { ...(r.flags ?? {}), reviewed: false }
  if (r.what === 'hint') {
    let steps = (r.steps ?? []).map((s) => ({ n: s.n, text: s.text }))
    if (GIST.has(r.item.type) && steps.length > 4) { steps = steps.slice(0, 4); flags.last_step = 4; flags.relation = null; flags.truncated_from = 5 }
    // probe-4: 근거 문장이 곧 정답인 유형은 3단계까지 · 그 밖은 마지막 단계가 정답 선지를 다시 말하면 버린다(검수 꾸러미에서 이미 걸렀어도 한 번 더)
    // (옛 판 probe-3 묶음을 다시 실을 때는 손대지 않는다 — 이미 실린 행을 바꾸지 않게)
    if (rev === 'probe-3') { /* 옛 규칙 그대로 */ }
    else if (EVIDENCE_IS_ANSWER_TYPES.has(String(r.item.type)) && steps.length > 3) { flags.truncated_from = steps.length; steps = steps.slice(0, 3); flags.last_step = 3; flags.relation = null }
    else {
      const correct = Array.isArray(r.item.choices) && typeof r.item.answer === 'number' ? String(r.item.choices[r.item.answer - 1] ?? '') : ''
      const t = trimLeakyHint(steps, correct)
      if (t.trimmedFrom != null) { steps = t.steps; flags.auto_trimmed_from = t.trimmedFrom; flags.last_step = steps.length; if (t.trimmedFrom === 5) flags.relation = null }
    }
    if (steps.length < (rev === 'probe-3' ? 4 : HINT_MIN_STEPS) || steps.length > 5) { skip('hint — 단계 수'); continue }
    content = { steps, last_step: steps.length }
  } else {
    // 화면 · 채점에 쓰는 것만 — 글 채우기 지시문(want · flag · dictionary)과 본 문항 해설 메모(howToReject)는 싣지 않는다
    const t = r.mini!.target ?? {}
    const keep = ['word', 'sentence', 'option', 'expr', 'sentence_index', 'antecedent_sentence_index', 'evidence_sentence', 'polarity', 'demand']
    content = { stem: r.mini!.stem, options: r.mini!.options, target: Object.fromEntries(keep.filter((k) => t[k] != null).map((k) => [k, t[k]])) }
  }
  const review = isStem
    ? { method: 'batch_sample', reviewer: 'ai', models: Object.values(MODELS), pass: decision.pass, batch, sample_n: stemSampled.length, sample_pass: stemPass, in_sample: n != null }
    : { method: 'per_item_3', reviewer: 'ai', models: Object.values(MODELS), pass: decision.pass, batch, votes: n }
  rows.push({
    probe_id: probeId, item_id: itemId, analysis_version: av, probe_rev: rev, kind: r.kind, state: decision.action, content,
    answer: r.what === 'hint' ? null : r.mini!.answer, target_option: targetOption, flags, gen: isStem ? 'auto' : 'authored', review, batch,
  })
}

// 기존 행 보호 — 같은 probe_id 가 이미 있으면 싣지 않는다(dry-run 에서도 같은 수를 보인다)
const have = new Set<string>()
const pids = rows.map((x) => String(x.probe_id))
for (let i = 0; i < pids.length; i += 100) {
  const r = await db.from('csat_cause_probe').select('probe_id').in('probe_id', pids.slice(i, i + 100)).limit(1000)
  if (r.error) throw new Error(`기존 행 조회 실패: ${r.error.message}`)
  for (const x of r.data as { probe_id: string }[]) have.add(x.probe_id)
}
const split = splitExisting(rows as (Record<string, unknown> & { probe_id: string })[], have)
const already = split.existing.reduce<Record<string, number>>((m, x) => { const k = String(x.kind); m[k] = (m[k] ?? 0) + 1; return m }, {})
const fresh = split.fresh
const by = (state: string) => fresh.filter((x) => x.state === state).reduce<Record<string, number>>((m, x) => { const k = String(x.kind); m[k] = (m[k] ?? 0) + 1; return m }, {})
const itemsWithMini = new Set(fresh.filter((x) => x.state === 'open' && x.kind !== 'hint').map((x) => x.item_id)).size
const summary = { batch, rev, group, made: filled.length, items: ids.length, load_open: by('open'), load_closed: by('closed'), existing_skipped: already, close_failed: closeFailed, items_with_open_mini: itemsWithMini, stem_sample: { total: stems.length, sampled: stemSampled.length, pass: stemPass, rate: stemRate, open: stemOpen }, skipped, commit }
if (commit) {
  for (let i = 0; i < fresh.length; i += 200) {
    // insert — 조회와 쓰기 사이에 같은 probe_id 가 생기면 덮어쓰지 않고 실패한다
    const r = await db.from('csat_cause_probe').insert(fresh.slice(i, i + 200))
    if (r.error) throw new Error(`적재 실패: ${r.error.message}`)
  }
}
fs.writeFileSync(path.join(work, `load-summary.${batch}.json`), JSON.stringify(summary, null, 1))
console.log(JSON.stringify(summary))
