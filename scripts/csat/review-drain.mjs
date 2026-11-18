// scripts/csat/review-drain.mjs
//
// **학평 분석 독립 검수 드레인** — 분석을 쓴 에이전트와 **다른** 검수 에이전트가 문항마다 쓰는 도구.
// DB 게이트(20260928141215_csat_hakpyeong_independent_review_gate)가 최종 판정한다. 이 스크립트는 그 절차를
// 사람·에이전트가 틀리지 않게 한 줄씩 부르는 창구일 뿐이다.
//
// ── 왜 따로 있나 ──────────────────────────────────────────────────────
// 2026-09-28 학평 드레인에서 분석 에이전트가 3인 검수를 스스로 적었고, 12문항 청크에서는 검수 소견을
// 틀로 찍었다(4문항+ 청크 42 중 40). 같은 주체가 쓰고 검수하면 어떤 검사도 형식만 맞춰 통과할 수 있다.
// 그래서 검수는 **다른 실행 주체**가, **정답·분석을 보기 전에 먼저 풀고**, DB 가 그 순서와 해시를 박제한다.
//
// ── 검수 에이전트의 한 문항 절차(순서가 곧 규칙이다) ─────────────────
//   1) start   --analysis <id> --persona <setter|analyst|tutor> --agent-run <내 실행 id>
//              → 원문·발문·선지만 준다. 정답·분석은 주지 않는다.
//      도표: visual-input --run <id> → 출력 PNG를 직접 열어 확인 → visual-ack --run <id>
//              --asset <UUID> --sha256 <이미지 해시> --note-file <UTF8 관찰 근거.txt> → solve.
//   2) solve   --run <run id> --item <문항 id> --answer <1-5> --note "<문항별 근거 20자 이상>"
//              → 독립 풀이 확정. 한 번만. 이 뒤에만 공개된다.
//   3) reveal  --run <run id>
//              → 공식 정답과 분석(해당 버전)을 준다.
//   4) submit  --run <run id> --verdict <pass|revise|fail> --findings '<json 배열>' --checked '<json 배열>'
//              → 판정 기록. DB 가 이 순간의 원문·정답·분석 해시와 시각을 박제한다.
//
// ── 분석만 바뀐 재검수(게이트 v2 · 20260928143924_csat_hakpyeong_rereview_link) ─────
//   rereview --analysis <새 분석 id> --persona <…> --agent-run <내 실행 id>
//              → 같은 문항·같은 페르소나의 **최초 블라인드 풀이**에 잇는 재검수 실행을 만들고 곧바로 공개한다.
//                새로 풀지 않는다(정답을 이미 본 검수를 블라인드로 기록할 길은 DB 가 막는다).
//                원문·선지·정답이 풀이 뒤에 바뀌었으면 쓸 수 없다 — 그때는 start 로 새 블라인드부터.
//              출력: 새 분석 · 최초 풀이(답·근거) · 그 블라인드 실행이 옛 분석에 남긴 소견 → 교정이 소견을 풀었는지 본다
//   다음: submit --run <run id> …(블라인드와 같다)
//
// ── 운영자 명령 ───────────────────────────────────────────────────────
//   export  [--size 8] [--limit N] [--items H2603G3#18,...]   독립 검수가 필요한 학평 분석을 청크로(작업 중 제외)
//   publish [--items ...]                                       독립 검수 3인이 모인 분석을 발행 시도(게이트가 판정)
//           export · publish 는 사용자 결정 전 출처(lib-held-sources.mjs — a2-fix-20261117 · a2-fix2-20261117 · a4-fill-20261117)를 기본으로 뺀다.
//           넣으려면 [--include-source <출처,…>](S39 · 작업 F R-6 — 집으면 열린 따라가 보기가 닫힌다)
//   precheck [--items ...] [--out] [--commit]                   옛 분석도 근거 단위(V9)·지칭 배제(V10)·특정 내부 수리 메모(V11) 검사 — 실패는 교정.
//                                                               --commit 은 결과를 csat_review_prechecks 에(관리자 화면 「검수 진행」)
//   ledger-import [--commit | --sql-out _ledger-*.sql]           원장 2종 원자적 upsert / 검증된 단일 DML 파일 출력(DB 쓰기 없음)
//   status                                                      학평 분석 상태·독립 검수 진행 요약
//   open-runs --before <ISO UTC 시각>                           지정 시각 이전 미제출 실행 목록(읽기 전용 · 삭제 없음)
//   visual-register --file <정본 증거.json> [--commit]            원문 PNG·PDF 해시/쪽·텍스트 해시·실제 확인 기록을 원자 등록
//
// 재실행 안전: start/rereview 는 같은 실행 주체의 미제출 실행을 재사용한다 · solve 는 두 번 부르면
// DB 가 거부 · reveal 은 몇 번 불러도 같은 값 · submit 은 (분석, 페르소나, 실행) 당 한 번 · publish 는 몇 번이든 안전.

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { loadCurrentUnits, unitsForAgent } from './lib-units-db.mjs'
import { precheckAnalysis, PRECHECK_VERSION, UNITS_VERSION } from './lib-evidence-units.mjs'
import { isKiceExam } from './lib-exam-id.mjs'
import { execFileSync } from 'node:child_process'
import { prepareReviewLedgers, reviewLedgerSql } from './lib-review-ledger.mjs'
import { blindProtocolViolation } from './lib-review-blind-protocol.mjs'
import { validateBlindSolutions } from './lib-review-solutions.mjs'
import { heldSummary, parseIncludeSources, splitHeldSources } from './lib-held-sources.mjs'
import { fileURLToPath } from 'node:url'
// 기록하는 커밋은 «실행한 스크립트»의 저장소 것 — 다른 워크트리 cwd 에서 돌려도 섞이지 않게
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))

const [cmd, ...rest] = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = rest.indexOf(`--${n}`)
  return i >= 0 ? rest[i + 1] : d
}
const has = (n) => rest.includes(`--${n}`)

function env(name) {
  if (process.env[name]) return process.env[name]
  for (const f of ['.env.local', '.env', 'apps/web/.env.local', 'apps/web/.env']) {
    if (!fs.existsSync(f)) continue
    const m = fs.readFileSync(f, 'utf8').match(new RegExp(`^${name}\\s*=\\s*(.+)$`, 'm'))
    if (m) return m[1].trim().replace(/^["']|["']$/g, '')
  }
  return null
}
const URL = env('NEXT_PUBLIC_SUPABASE_URL') ?? env('SUPABASE_URL')
const KEY = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SERVICE_KEY')
if (!URL || !KEY) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 를 못 찾았다')
const db = createClient(URL, KEY, { auth: { persistSession: false } })

const WORK = path.join(SCRIPT_DIR, 'review-drain-hakpyeong') // ignored, independent of the caller's cwd
// Validate output paths before creating a review run.
if (['start', 'rereview', 'reveal'].includes(cmd) && arg('out')) {
  const name = arg('out')
  if (path.basename(name) !== name || !name.startsWith('_out-') || !name.endsWith('.json')) throw new Error('--out 은 _out-*.json 파일명만 받는다')
  fs.mkdirSync(WORK, { recursive: true })
  fs.accessSync(WORK, fs.constants.W_OK)
}
const PERSONAS = ['setter', 'analyst', 'tutor']
/** 이 시간 안에 만들어졌는데 판정이 없는 실행은 «작업 중» 으로 보고 다시 배정하지 않는다 */
const CLAIM_HOURS = 3

/**
 * 검수자에게 보이는 분석 — 판정에 필요 없는 출처·운영 칸은 뺀다.
 * analyst_run 이 보이면 검수자가 «누가 썼나»(교정본·시험용 결함 심기 등)로 판정을 기울일 수 있다.
 */
const forReviewer = (a) => {
  if (!a) return a
  const { analyst_run, body_recovered, created_at, updated_at, ...rest } = a
  return rest
}
const out = (v) => {
  const json = JSON.stringify(v, null, 1)
  if (arg('out')) {
    const name = arg('out')
    if (path.basename(name) !== name || !name.startsWith('_out-') || !name.endsWith('.json')) die('--out 은 _out-*.json 파일명만 받는다(검수 작업 폴더에 저장)')
    fs.mkdirSync(WORK, { recursive: true })
    fs.writeFileSync(path.join(WORK, name), json + '\n')
    console.log(`저장: ${name}`)
  } else console.log(json)
}
const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1) }
const must = (v, name) => (v == null || v === '' ? die(`--${name} 가 필요하다`) : v)

async function all(q) {
  const rows = []
  for (let f = 0; ; f += 1000) {
    const { data, error } = await q().range(f, f + 999)
    if (error) die(error.message)
    rows.push(...data)
    if (data.length < 1000) break
  }
  return rows
}

/** 검수자에게 보이는 근거 단위 목록 — DB 의 **현재** 목록(csat_item_units)만. 없으면 null 과 사유 */
async function unitsView(itemId) {
  const u = (await loadCurrentUnits(db, [itemId])).get(itemId)
  return u ? { units_version: u.units_version, list: unitsForAgent(u.units), note: '분석의 sentence_index·[uN] 은 이 번호다 — 지문을 다시 세지 말고 이 목록으로 대조한다' }
    : { list: null, note: '근거 단위 목록 없음 — 번호 대조 불가(units-build 필요)' }
}

/** 분석 id → 사전 검사 결과(현재 근거 단위 목록 기준). 목록 없는 문항은 오류로 센다 */
async function precheckMany(analyses) {
  const out = new Map()
  const units = await loadCurrentUnits(db, analyses.map((a) => a.item_id))
  for (let i = 0; i < analyses.length; i += 200) {
    // 서술 필드 전부를 읽는다 — checkUnitRefs 는 받은 행 전체에서 [uN] 을 찾으므로 안 읽은 필드(풀이 절차 등)의 번호는 놓친다.
    // 검사한 입력의 해시를 «같은 읽기»에서 함께 잡는다 — 나중에 다시 읽으면 검사하지 않은 새 판에 옛 결과가 붙는다(Codex 리뷰)
    const { data, error } = await db.from('csat_item_analyses').select('id, item_id, answer_locus, choice_analysis, solve_procedure, measured_ability, design_intent, answer_unknown, csat_analysis_hash')
      .in('id', analyses.slice(i, i + 200).map((a) => a.id))
    if (error) die(error.message)
    for (const r of data) {
      const u = units.get(r.item_id)
      out.set(r.id, { ...precheckAnalysis(r, u?.units), analysisHash: r.csat_analysis_hash, unitsHash: u?.units_hash ?? '', inputHash: u?.input_hash ?? '', unitsVersion: u?.units_version ?? null })
    }
  }
  return out
}

/** Chart items with no image bound to their current text input. */
async function chartItems(itemIds, analyses = []) {
  const set = new Set()
  for (let i = 0; i < itemIds.length; i += 200) {
    const { data, error } = await db.from('csat_items').select('id').in('id', itemIds.slice(i, i + 200)).eq('type_id', 'R-CHART')
    if (error) die(error.message)
    for (const r of data) {
      const asset = await db.rpc('csat_current_chart_asset', {p_item:r.id})
      if (asset.error) {
        // Old deployments remain closed until the reviewed migration is approved/applied.
        if (asset.error.code === 'PGRST202' || asset.error.code === '42883') set.add(r.id)
        else die(asset.error.message)
      } else if (!asset.data) set.add(r.id)
      else {
        const analysis = analyses.find(a=>a.item_id===r.id)
        if (analysis) {
          const ready = await db.rpc('csat_chart_analysis_ready',{p_analysis:analysis.id})
          if (ready.error) die(ready.error.message)
          if (!ready.data) set.add(r.id)
        }
      }
    }
  }
  return set
}

/** 학평 문항별 최신 분석 */
async function latestHakpyeong() {
  const rows = await all(() => db.from('csat_item_analyses').select('id, item_id, version, status, analyst_run, source').like('item_id', 'H%').order('item_id').order('version', { ascending: false }))
  const latest = new Map()
  for (const r of rows) if (!latest.has(r.item_id)) latest.set(r.item_id, r)
  return [...latest.values()]
}

async function reviewItem(itemId) {
  const { data, error } = await db.from('csat_items').select('id, exam_id, no, type_id, stem, passage, choices').eq('id', itemId).single()
  if (error) die(error.message)
  return data
}

// Shared passages can disclose a pending item's answer through another analysis.
// Commit every blind solve in this execution before revealing any analysis.
async function assertExposureSafe(agentRun) {
  const pending = await all(() => db.from('csat_review_runs').select('id, item_id')
    .eq('agent_run', agentRun).eq('role', 'reviewer').eq('kind', 'blind')
    .is('solve_committed_at', null).order('id'))
  const excluded = new Set()
  for (let i = 0; i < pending.length; i += 200) {
    const { data, error } = await db.from('csat_review_followups').select('source')
      .in('source', pending.slice(i, i + 200).map((r) => `blind-invalid:${r.id}`))
    if (error) die(error.message)
    for (const r of data) excluded.add(r.source.slice('blind-invalid:'.length))
  }
  const active = pending.find((r) => !excluded.has(r.id))
  if (active) die(`미저장 blind 풀이 ${active.item_id} (${active.id}) — solve 저장 전에는 다른 분석도 공개하지 않는다`)
}

// Preserve disqualified evidence as an append-only followup, never erase its run.
async function assertBlindValid(runIds) {
  const ids = runIds.filter(Boolean)
  if (!ids.length) return
  const { data, error } = await db.from('csat_review_followups').select('source')
    .in('source', ids.map((id) => `blind-invalid:${id}`)).limit(1)
  if (error) die(error.message)
  if (data?.length) die(`독립 풀이 증거에서 제외된 실행 ${data[0].source} — 새 풀이로 덮거나 재검수 부모로 재사용하지 않는다`)
}

async function assertBlindSourceUnseen(run, before) {
  const history = await all(() => db.from('csat_review_runs')
    .select('id, item_id, role, agent_run, created_at, solve_committed_at, revealed_at')
    .eq('agent_run', run.agent_run).eq('role', 'reviewer').order('id'))
  const ids = [...new Set([run.item_id, ...history.map((r) => r.item_id)])]
  const items = new Map()
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('csat_items').select('id, exam_id, no, passage').in('id', ids.slice(i, i + 200))
    if (error) die(error.message)
    for (const item of data) items.set(item.id, item)
  }
  const exclusions = await all(() => db.from('csat_review_followups').select('source')
    .like('source', 'blind-invalid:%').order('source').order('item_id'))
  const invalid = new Set(exclusions.map((r) => r.source.slice('blind-invalid:'.length)))
  const violation = blindProtocolViolation(run, history, items, invalid, before)
  if (violation) die(`이미 공개되었거나 제외된 독립 풀이 근거 ${violation.item_id ?? run.item_id} (${violation.run_id}) — 같은 실행에서 새 blind로 대체하지 않는다`)
}

// A lost CLI response must not create another unsubmitted run. Same execution only.
async function reusableRun(analysis, persona, agentRun, kind, parentId = null, typeId = null) {
  let q = db.from('csat_review_runs')
    .select('id, solve_answer, solve_input_hash, solve_answer_hash, revealed_at, reveal_input_hash, reveal_answer_hash, reveal_analysis_hash, reveal_units_hash, csat_independent_reviews(id)')
    .eq('analysis_id', analysis.id).eq('persona', persona).eq('agent_run', agentRun)
    .eq('role', 'reviewer').eq('kind', kind)
    .is('csat_independent_reviews', null)
    .order('created_at', { ascending: false }).limit(1)
  if (parentId) q = q.eq('parent_run_id', parentId)
  const { data, error } = await q
  if (error) die(error.message)
  const run = data?.[0]
  if (!run) return null
  await assertBlindValid([run.id, parentId])
  if (kind === 'blind' && run.solve_answer == null && typeId === 'R-CHART') {
    const delivery = await db.from('csat_review_visual_deliveries').select('input_hash,units_hash').eq('run_id', run.id).maybeSingle()
    if (delivery.error) die(delivery.error.message)
    if (delivery.data) {
      const current = await db.rpc('csat_item_input_hash', {p_item:analysis.item_id})
      if (current.error) die(current.error.message)
      const units=await db.rpc('csat_current_units_hash',{p_item:analysis.item_id})
      if (units.error) die(units.error.message)
      if (delivery.data.input_hash !== current.data || delivery.data.units_hash !== units.data) die('전달된 도표 입력이 변경됐다. 이 실행을 다시 시작하지 않는다. 옛 기록과 blind-invalid 추적을 보존하고 새 독립 문맥·실행 ID에 재배정한다')
    }
  }
  if (run.revealed_at || (kind === 'blind' && run.solve_answer != null)) {
    const values = await Promise.all([
      db.rpc('csat_item_input_hash', { p_item: analysis.item_id }),
      db.rpc('csat_item_answer_hash', { p_item: analysis.item_id }),
      db.rpc('csat_current_units_hash', { p_item: analysis.item_id }),
    ])
    for (const r of values) if (r.error) die(r.error.message)
    const [inputHash, answerHash, unitsHash] = values.map((r) => r.data)
    if (kind === 'blind' && (run.solve_input_hash !== inputHash || run.solve_answer_hash !== answerHash)) return null
    if (run.revealed_at) {
      if (run.reveal_input_hash !== inputHash || run.reveal_answer_hash !== answerHash) return null
      if (run.reveal_analysis_hash !== analysis.csat_analysis_hash || (run.reveal_units_hash ?? '') !== (unitsHash ?? '')) {
        if (kind === 'blind') die(`기존 블라인드 풀이가 유효하다 — 새 풀이를 만들지 말고 rereview --analysis ${analysis.id} --persona ${persona} --agent-run ${agentRun} 로 이어야 한다`)
        return null
      }
    }
  }
  return run
}

switch (cmd) {
  case 'visual-register': {
    const file = must(arg('file'), 'file')
    const proof = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!/^H\d{4}G[123]#\d{2}$/.test(proof.item_id) || !Number.isInteger(proof.pdf_page) || proof.pdf_page < 1) die('학평 문항과 실제 PDF 쪽 번호가 필요하다')
    for (const field of ['source_input_hash','pdf_sha256','image_sha256']) if (!/^[a-f0-9]{64}$/.test(proof[field])) die(`${field}: SHA256이 필요하다`)
    if (typeof proof.inspected_by !== 'string' || proof.inspected_by.trim().length < 8 || typeof proof.inspection !== 'string' || proof.inspection.trim().length < 40 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffd]/.test(proof.inspection)) die('정본을 실제로 본 실행 ID와 읽을 수 있는 관찰 근거가 필요하다')
    const pdf = fs.readFileSync(proof.pdf_file)
    const png = fs.readFileSync(proof.png_file)
    const digest = bytes => createHash('sha256').update(bytes).digest('hex')
    if (!pdf.subarray(0,5).equals(Buffer.from('%PDF-')) || digest(pdf) !== proof.pdf_sha256) die('정본 PDF 해시가 다르다')
    if (png.length < 8 || png.length > 8388608 || !png.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) || digest(png) !== proof.image_sha256) die('정본 PNG 해시·형식·크기가 다르다')
    const hash = await db.rpc('csat_item_text_input_hash', {p_item:proof.item_id})
    if (hash.error) die(hash.error.message)
    if (hash.data !== proof.source_input_hash) die('현재 텍스트 입력이 정본 확인 뒤 바뀌었다')
    const head = await db.from('csat_review_visual_heads').select('asset_id').eq('item_id',proof.item_id).maybeSingle()
    if (head.error) die(head.error.message)
    if (!has('commit')) { out({mode:'preview',item_id:proof.item_id,image_sha256:proof.image_sha256,pdf_sha256:proof.pdf_sha256,pdf_page:proof.pdf_page,expected_asset:head.data?.asset_id ?? null,next:'비공개 정본 JSON의 expected_asset에 이 값을 명시한 뒤 --commit한다. 교체 사이 값이 바뀌면 다시 미리 보고 확인한다'}); break }
    if (!Object.hasOwn(proof,'expected_asset')) die('등록에는 expected_asset이 필요하다. 미리보기의 현재 UUID 또는 null을 정본 JSON에 명시하고 다시 확인한다')
    const result = await db.rpc('csat_review_visual_register', {p_item:proof.item_id,p_source_hash:proof.source_input_hash,p_pdf_sha256:proof.pdf_sha256,p_pdf_page:proof.pdf_page,p_image_base64:png.toString('base64'),p_inspected_by:proof.inspected_by,p_inspection:proof.inspection,p_expected_asset:proof.expected_asset ?? null})
    if (result.error) die(result.error.message)
    out({mode:'commit',item_id:proof.item_id,asset_id:result.data,image_sha256:proof.image_sha256,next:'단위 목록 재생성 → 이미지로 새 분석 → 새 독립 검수 3인'})
    break
  }
  case 'visual-input': {
    const run = must(arg('run'), 'run')
    if (!/^[a-f0-9-]{36}$/i.test(run)) die('검수 실행 UUID가 필요하다')
    fs.mkdirSync(WORK, {recursive:true})
    const result = await db.rpc('csat_review_visual_input', {p_run:run})
    if (result.error) die(result.error.message)
    const row = result.data?.[0]
    if (!row?.image_base64 || !/^[a-f0-9]{64}$/.test(row.image_sha256) || !/^[a-f0-9]{64}$/.test(row.input_hash) || !/^[a-f0-9]{64}$/.test(row.units_hash) || !row.item?.id || !Array.isArray(row.units?.list)) die('도표·텍스트·근거 단위를 묶은 입력이 없다')
    const png = Buffer.from(row.image_base64.replace(/\s/g,''),'base64')
    if (createHash('sha256').update(png).digest('hex') !== row.image_sha256 || !png.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) die('받은 이미지가 정본 해시와 다르다')
    const pngFile = path.join(WORK, `_visual-${run}.png`)
    const {image_base64,...meta} = row
    fs.writeFileSync(pngFile,png)
    fs.writeFileSync(path.join(WORK, `_visual-${run}.json`),JSON.stringify({run_id:run,...meta},null,1)+'\n')
    out({run_id:run,...meta,png_file:pngFile,next:'이 RPC가 함께 준 현재 텍스트·선지·근거 단위와 PNG를 직접 읽어 풀이한다. start의 옛 텍스트를 재사용하지 않는다. visual-ack로 문항별 관찰을 저장한다'})
    break
  }
  case 'visual-ack': {
    const run = must(arg('run'),'run')
    const asset = must(arg('asset'),'asset')
    const sha = must(arg('sha256'),'sha256')
    const note = fs.readFileSync(must(arg('note-file'),'note-file'),'utf8').trim()
    if (!/^[a-f0-9]{64}$/.test(sha) || note.length < 40 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffd]/.test(note)) die('관찰 이미지 해시와 읽을 수 있는 문항별 관찰 근거 40자 이상이 필요하다')
    const result = await db.rpc('csat_review_visual_ack',{p_run:run,p_asset:asset,p_sha256:sha,p_observation:note})
    if (result.error) die(result.error.message)
    out({run_id:run,asset_id:asset,observation_recorded:true,next:'solve --run <id> --item <문항 id> --answer <1-5> --note "<실제 풀이>"'})
    break
  }
  // ── 검수 에이전트 ───────────────────────────────────────────────────
  case 'start': {
    const analysisId = must(arg('analysis'), 'analysis')
    const persona = must(arg('persona'), 'persona')
    const agentRun = must(arg('agent-run'), 'agent-run')
    if (!PERSONAS.includes(persona)) die(`persona 는 ${PERSONAS.join('|')}`)
    const { data: a, error: ae } = await db.from('csat_item_analyses').select('id, item_id, analyst_run, csat_analysis_hash').eq('id', analysisId).single()
    if (ae) die(ae.message)
    if (a.analyst_run && a.analyst_run === agentRun) die('분석을 쓴 실행 주체는 그 분석을 검수할 수 없다')
    // 이 도구는 **학평(보조·검증 집합) 전용**이다 — 평가원 분석은 csat_analysis_reviews 규약을 따른다
    if (isKiceExam(a.item_id)) die(`${a.item_id}: 평가원 문항은 이 도구로 검수하지 않는다(학평 전용)`)
    const { data: it, error: ie } = await db.from('csat_items').select('id, exam_id, no, type_id, stem, passage, choices').eq('id', a.item_id).single()
    if (ie) die(ie.message)
    if (it.type_id === 'R-CHART') {
      const ready = await db.rpc('csat_chart_analysis_ready', {p_analysis:a.id})
      if (ready.error) die(ready.error.message)
      if (ready.data !== true) die('현재 도표 연결 뒤 새 단위·분석 재작성 먼저')
    }
    const existing = await reusableRun(a, persona, agentRun, 'blind', null, it.type_id)
    if (!existing || existing.solve_answer == null) {
      const { data: parent, error: pe } = await db.rpc('csat_rereview_parent', { p_item: a.item_id, p_persona: persona, p_analyst_run: a.analyst_run ?? '' })
      if (pe) die(pe.message)
      if (parent) die(`기존 블라인드 풀이가 유효하다 — rereview --analysis ${a.id} --persona ${persona} --agent-run ${agentRun} 로 이어야 한다`)
    }
    if (!existing) {
      const now = new Date().toISOString()
      await assertBlindSourceUnseen({ id: '', item_id: a.item_id, agent_run: agentRun, created_at: now }, now)
    }
    const { data: run, error: re } = existing ? { data: existing } : await db.from('csat_review_runs')
      .insert({ item_id: a.item_id, analysis_id: a.id, role: 'reviewer', agent_run: agentRun, persona }).select('id').single()
    if (re) die(re.message)
    // 정답(answer·answers)과 분석은 **주지 않는다** — solve 뒤 reveal 에서만
    out({ run_id: run.id, resumed: !!existing, item: it, units: await unitsView(a.item_id), next: existing?.solve_answer != null ? `reveal --run ${run.id}` : it.type_id === 'R-CHART' ? `visual-input --run ${run.id}` : `solve --run ${run.id} --item ${a.item_id} --answer <1-5> --note "<문항별 근거 20자 이상>"` })
    break
  }
  case 'solve': {
    const run = must(arg('run'), 'run')
    const answer = Number(must(arg('answer'), 'answer'))
    const note = must(arg('note'), 'note')
    const item = must(arg('item'), 'item')
    if (!Number.isInteger(answer) || !(answer >= 1 && answer <= 5)) die('answer 는 1~5 정수')
    const { data: meta, error: me } = await db.from('csat_review_runs')
      .select('id, item_id, agent_run, created_at, solve_committed_at').eq('id', run).single()
    if (me) die(me.message)
    validateBlindSolutions([{run_id:run,item_id:item,answer,note}], [{run_id:run,item_id:meta.item_id,kind:'blind'}])
    await assertBlindValid([run])
    await assertBlindSourceUnseen(meta, new Date().toISOString())
    const { error } = await db.rpc('csat_review_solve', { p_run: run, p_answer: answer, p_note: note })
    if (error) die(error.message)
    out({ run_id: run, solved: answer, next: `reveal --run ${run}` })
    break
  }
  case 'reveal': {
    const run = must(arg('run'), 'run')
    const { data: r, error: re } = await db.from('csat_review_runs')
      .select('id, agent_run, solve_answer, parent_run_id').eq('id', run).single()
    if (re) die(re.message)
    await assertExposureSafe(r.agent_run)
    await assertBlindValid([run, r.parent_run_id])
    const { data, error } = await db.rpc('csat_review_reveal', { p_run: run })
    if (error) die(error.message)
    const row = data?.[0]
    out({ run_id: run, official_answer: row?.answer, official_answers: row?.answers, your_solve: r?.solve_answer, matches: r?.solve_answer === row?.answer, analysis: forReviewer(row?.analysis),
      item: row?.analysis?.item_id ? await reviewItem(row.analysis.item_id) : null,
      units: row?.analysis?.item_id ? await unitsView(row.analysis.item_id) : null,
      next: `submit --run ${run} --verdict <pass|revise|fail> --findings '[...]' --checked '[...]'` })
    break
  }
  case 'submit': {
    const run = must(arg('run'), 'run')
    const verdict = must(arg('verdict'), 'verdict')
    if (!['pass', 'revise', 'fail'].includes(verdict)) die('verdict 는 pass|revise|fail')
    let findings, checked
    try { findings = JSON.parse(must(arg('findings'), 'findings')); checked = JSON.parse(arg('checked', '[]')) } catch (e) { die(`findings/checked 는 JSON 배열: ${e.message}`) }
    if (!Array.isArray(findings) || !findings.length) die('findings 는 비지 않은 배열 — 이 문항에서 실제로 본 것을 적는다')
    const { data: r, error: re } = await db.from('csat_review_runs').select('analysis_id, persona, revealed_at').eq('id', run).single()
    if (re) die(re.message)
    if (!r.revealed_at) die('reveal 전에는 판정을 기록하지 않는다 — solve → reveal → submit')
    const { error } = await db.from('csat_independent_reviews')
      .insert({ analysis_id: r.analysis_id, review_run_id: run, persona: r.persona, verdict, findings, checked })
    if (error) die(error.message)
    out({ run_id: run, recorded: verdict })
    break
  }

  case 'rereview': {
    const analysisId = must(arg('analysis'), 'analysis')
    const persona = must(arg('persona'), 'persona')
    const agentRun = must(arg('agent-run'), 'agent-run')
    await assertExposureSafe(agentRun)
    if (!PERSONAS.includes(persona)) die(`persona 는 ${PERSONAS.join('|')}`)
    const { data: a, error: ae } = await db.from('csat_item_analyses').select('id, item_id, analyst_run, csat_analysis_hash').eq('id', analysisId).single()
    if (ae) die(ae.message)
    if (a.analyst_run && a.analyst_run === agentRun) die('분석을 쓴 실행 주체는 그 분석을 검수할 수 없다')
    // parent 는 **지금 원문·정답 해시와 맞는** 가장 최근 blind 풀이(DB 함수 — 게이트와 같은 조건).
    // 예전에는 해시를 안 보고 가장 오래된 풀이를 골라, 원문 변경 뒤 새 blind 를 마쳐도 옛 풀이에 이어 게이트에서 계속 거부됐다(PR #126 리뷰 P2-7)
    const { data: parentId, error: pe } = await db.rpc('csat_rereview_parent', { p_item: a.item_id, p_persona: persona, p_analyst_run: a.analyst_run ?? '' })
    if (pe) die(pe.message)
    if (!parentId) die(`${a.item_id} ${persona}: 지금 원문·정답과 맞는 블라인드 풀이가 없다 — start 로 새 블라인드부터`)
    await assertBlindValid([parentId])
    const { data: parent, error: pe2 } = await db.from('csat_review_runs').select('id, solve_answer, solve_note').eq('id', parentId).single()
    if (pe2) die(pe2.message)
    const existing = await reusableRun(a, persona, agentRun, 'rereview', parent.id)
    const { data: run, error: re } = existing ? { data: existing } : await db.from('csat_review_runs')
      .insert({ item_id: a.item_id, analysis_id: a.id, role: 'reviewer', agent_run: agentRun, persona, kind: 'rereview', parent_run_id: parent.id }).select('id').single()
    if (re) die(re.message)
    const { data, error } = await db.rpc('csat_review_reveal', { p_run: run.id })
    if (error) die(error.message)
    const row = data?.[0]
    const { data: prior } = await db.from('csat_independent_reviews').select('verdict, findings').eq('review_run_id', parent.id)
    out({ run_id: run.id, resumed: !!existing, kind: 'rereview', parent_run: parent.id,
      original_solve: { answer: parent.solve_answer, note: parent.solve_note, matches: parent.solve_answer === row?.answer },
      prior_review_on_old_analysis: prior ?? [], official_answer: row?.answer, item: await reviewItem(a.item_id), analysis: forReviewer(row?.analysis), units: await unitsView(a.item_id),
      next: `submit --run ${run.id} --verdict <pass|revise|fail> --findings '[...]' --checked '[...]'` })
    break
  }

  // ── 운영자 ──────────────────────────────────────────────────────────
  case 'export': {
    const size = Number(arg('size', 8)) // 2026-09-29 시험: 8문항이 4문항보다 문항당 39.4% 싸고 심은 결함 검출은 같았다(확인한 결함 한정)
    const limit = arg('limit') ? Number(arg('limit')) : Infinity
    const only = arg('items') ? new Set(arg('items').split(',')) : null
    const pool = (await latestHakpyeong()).filter((a) => a.status !== 'published' && (!only || only.has(a.item_id)))
    // 사용자 결정 전 출처는 빼고 수를 말한다(S39 · R-6)
    const { kept: all0, held: heldSrc } = splitHeldSources(pool, parseIncludeSources(arg('include-source')))
    if (heldSrc.length) console.log(`  ${heldSummary(heldSrc)}`)
    // 도표는 이미지 없이 검수할 수 없다 — 청크에서 빼되 **보류 건수로 남긴다**(조용히 제외하지 않는다 · DB 게이트도 발행 거부)
    const chartHeld = await chartItems(all0.map((a) => a.item_id),all0)
    const latest0 = all0.filter((a) => !chartHeld.has(a.item_id))
    // 기계로 잡히는 번호 결함은 블라인드 검수에 보내지 않는다 — 검수 3인이 같은 결함을 세 번 적는 비용이다(2026-09-30 배치 4: 반려 4/4 가 V9 결함)
    const pre = await precheckMany(latest0)
    const fixFirst = latest0.filter((a) => pre.get(a.id)?.errors.length)
    const latest = latest0.filter((a) => !fixFirst.includes(a))
    const ids = latest.map((a) => a.id)
    const runs = []
    for (let i = 0; i < ids.length; i += 200) {
      runs.push(...(await all(() => db.from('csat_review_runs').select('id, analysis_id, persona, created_at').in('analysis_id', ids.slice(i, i + 200)))))
    }
    const reviews = []
    for (let i = 0; i < ids.length; i += 200) {
      reviews.push(...(await all(() => db.from('csat_independent_reviews').select('analysis_id, persona, verdict, review_run_id').in('analysis_id', ids.slice(i, i + 200)))))
    }
    const reviewedRuns = new Set(reviews.map((r) => r.review_run_id))
    const cutoff = Date.now() - CLAIM_HOURS * 3600e3
    const busy = new Set(runs.filter((r) => !reviewedRuns.has(r.id) && Date.parse(r.created_at) > cutoff).map((r) => r.analysis_id))
    // 이미 받은 승인은 **게이트와 같은 기준**(DB 함수 csat_valid_review_personas)으로만 센다. 예전에는 과거 pass 의
    // 페르소나를 그냥 세서, 원문 변경 등으로 무효가 된 승인이 재검수 배정을 막았다 — 발행은 거부되는데 청크에도 안
    // 들어가는 상태가 생겼다(PR #126 리뷰 P2-6)
    const passed = new Map()
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await db.rpc('csat_valid_review_personas_many', { p_analyses: ids.slice(i, i + 200) })
      if (error) die(error.message)
      for (const r of data ?? []) passed.set(r.analysis_id, new Set(r.personas ?? []))
    }
    const noRun = latest.filter((a) => !a.analyst_run)
    const todo = latest.filter((a) => a.analyst_run && !busy.has(a.id))
      .map((a) => ({ analysis_id: a.id, item_id: a.item_id, version: a.version, need: PERSONAS.filter((p) => !passed.get(a.id)?.has(p)) }))
      .filter((t) => t.need.length)
    fs.mkdirSync(WORK, { recursive: true })
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13)
    let n = 0
    for (let i = 0; i < todo.length && n < limit; i += size, n += 1) {
      const name = `rchunk-${stamp}-${String(n + 1).padStart(3, '0')}.json`
      fs.writeFileSync(path.join(WORK, name), JSON.stringify({ created_at: new Date().toISOString(), items: todo.slice(i, i + size) }, null, 1))
      console.log(`  ${name}  ${todo.slice(i, i + size).map((t) => t.item_id).join(' ')}`)
    }
    console.log(`  보류: 도표 이미지 없음 또는 현재 이미지로 분석 재작성 먼저 ${chartHeld.size} (검수 청크에서 뺐다 · 완료로 세지 않는다)`)
    console.log(`  교정 먼저: 사전 검사(V9) 실패 ${fixFirst.length}${fixFirst.length ? ' — ' + fixFirst.slice(0, 10).map((a) => a.item_id).join(' ') + (fixFirst.length > 10 ? ' …' : '') : ''}`)
    console.log(`  대상 ${latest.length} · 작업 중 ${busy.size} · analyst_run 없음 ${noRun.length} · 검수 필요 ${todo.length} · 새 청크 ${n}`)
    if (noRun.length) console.log('  ⚠ analyst_run 이 없는 분석은 게이트가 발행을 막는다 — 분석을 다시 적재할 때 analyst_run 을 적는다(백필 명령은 2026-10-01 할 일을 마치고 없앴다)')
    break
  }
  case 'publish': {
    const only = arg('items') ? new Set(arg('items').split(',')) : null
    const pool = (await latestHakpyeong()).filter((a) => a.status !== 'published' && (!only || only.has(a.item_id)))
    // 사용자 결정 전 출처는 발행하지 않는다 — --items 로 집어도 --include-source 없이는 뺀다(S39 · R-6)
    const { kept: candidates, held: heldSrc } = splitHeldSources(pool, parseIncludeSources(arg('include-source')))
    if (heldSrc.length) console.log(`  ${heldSummary(heldSrc)}`)
    const pre = await precheckMany(candidates)
    const latest = candidates.filter((a) => pre.has(a.id) && !pre.get(a.id).errors.length)
    // 발행은 서버 함수가 문항별 저장점으로 한다(csat_publish_hakpyeong) — 한 문항의 게이트 거부가 나머지를 막지 않고,
    // 스크립트가 행마다 PATCH 하지 않는다(단건 쓰기 예산). 게이트가 최종 판정한다.
    let ok = 0
    const refused = candidates.filter((a) => !pre.has(a.id) || pre.get(a.id).errors.length)
      .map((a) => `${a.item_id}: 사전 검사 거부 — ${pre.get(a.id)?.errors.join(' · ') ?? '검사 결과 없음'}`)
    for (let i = 0; i < latest.length; i += 200) {
      const { data, error } = await db.rpc('csat_publish_hakpyeong', { p_analyses: latest.slice(i, i + 200).map((a) => a.id) })
      if (error) die(error.message)
      for (const r of data ?? []) {
        if (r.ok) ok += 1
        else refused.push(`${r.item_id}: ${String(r.reason).slice(0, 100)}`)
      }
    }
    console.log(`  발행 ${ok} · 게이트 거부 ${refused.length}`)
    for (const r of refused.slice(0, 10)) console.log(`    · ${r}`)
    break
  }
  case 'precheck': {
    // 옛 분석도 현재 validator 의 번호 검사(V9)를 거친다 — 읽기만 한다(재실행 안전)
    const only = arg('items') ? new Set(arg('items').split(',')) : null
    const latest = (await latestHakpyeong()).filter((a) => (only ? only.has(a.item_id) : a.status !== 'published'))
    const pre = await precheckMany(latest)
    let bad = 0
    for (const a of latest) {
      const r = pre.get(a.id)
      if (!r?.errors.length) continue
      bad += 1
      if (only || bad <= 30) console.log(`  ✗ ${a.item_id} v${a.version} — ${r.errors.join(' · ')}`)
    }
    console.log(`  대상 ${latest.length} · 사전 검사 실패 ${bad} · 통과 ${latest.length - bad}`)
    // --out: 결과를 기록한다. **자동 검사 적발 후보**일 뿐이다 — 통과는 결함 없음도, 독립 검수 통과도 아니다
    if (has('commit')) {
      // 정본은 DB(csat_review_prechecks). 판정은 위 precheckAnalysis 그대로 — 화면은 이 기록을 읽기만 한다.
      // 키(분석·분석 해시·단위 해시·검사기 버전)가 같으면 같은 행을 갱신한다 — 재실행 안전.
      let commitSha = null
      try { commitSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', cwd: SCRIPT_DIR }).trim() } catch { /* git 없음 */ }
      const rows = latest.map((a) => ({
        analysis_id: a.id, item_id: a.item_id, analysis_hash: pre.get(a.id)?.analysisHash, units_hash: pre.get(a.id)?.unitsHash ?? '', input_hash: pre.get(a.id)?.inputHash ?? '',
        units_version: pre.get(a.id)?.unitsVersion ?? null, precheck_version: PRECHECK_VERSION, commit: commitSha,
        errors: pre.get(a.id)?.errors ?? [], warnings: pre.get(a.id)?.warnings ?? [], checked_at: new Date().toISOString(),
      })).filter((r) => r.analysis_hash)
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await db.from('csat_review_prechecks').upsert(rows.slice(i, i + 200), { onConflict: 'analysis_id,analysis_hash,units_hash,input_hash,precheck_version' })
        if (error) die(error.message)
      }
      console.log(`  DB 기록 ${rows.length}행(csat_review_prechecks · 검사기 v${PRECHECK_VERSION}${commitSha ? ' · ' + commitSha : ''})`)
    }
    if (has('out')) {
      const failed = latest.filter((a) => pre.get(a.id)?.errors.length)
      const hashes = new Map()
      for (let i = 0; i < failed.length; i += 200) {
        const { data, error } = await db.from('csat_item_analyses').select('id, csat_analysis_hash').in('id', failed.slice(i, i + 200).map((a) => a.id))
        if (error) die(error.message)
        for (const r of data) hashes.set(r.id, r.csat_analysis_hash)
      }
      const units = await loadCurrentUnits(db, failed.map((a) => a.item_id))
      let commit = null
      try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', cwd: SCRIPT_DIR }).trim() } catch { /* git 없음 */ }
      const rec = {
        kind: '자동 검사 적발 후보',
        caution: '검사 통과는 결함 없음이나 독립 검수 통과가 아니다. 적발 후보는 교정 후보이지 결함률이 아니다(의미 오류·「N번 문장」 서술은 못 잡는다).',
        generated_at: new Date().toISOString(),
        checker: { units_version: UNITS_VERSION, precheck_version: PRECHECK_VERSION, commit },
        scope: only ? 'items' : 'unpublished-latest',
        counts: { checked: latest.length, flagged: failed.length },
        items: failed.map((a) => ({ item_id: a.item_id, analysis_id: a.id, version: a.version, analysis_hash: hashes.get(a.id) ?? null,
          units_version: units.get(a.item_id)?.units_version ?? null, units_hash: units.get(a.item_id)?.units_hash ?? null,
          errors: pre.get(a.id).errors, warnings: pre.get(a.id).warnings })),
      }
      fs.mkdirSync(WORK, { recursive: true })
      const file = path.join(WORK, `_precheck-${rec.generated_at.slice(0, 10)}.json`)
      fs.writeFileSync(file, JSON.stringify(rec, null, 1))
      console.log(`  기록: ${path.relative(process.cwd(), file)} (gitignore — 학평 작업물)`)
    }
    break
  }
  case 'ledger-import': {
    // 로컬 원장(_metrics.jsonl · _followups.jsonl)을 DB 로 옮긴다 — 관리자 화면 「검수 진행」이 읽는다.
    // 자연키 upsert(배치 이름 / 문항·출처·소견 해시) — 몇 번을 돌려도 같은 행. 토큰이 없으면 null(「미기록」)
    const sqlOut = arg('sql-out')
    if (sqlOut && (has('commit') || path.basename(sqlOut) !== sqlOut || !/^_ledger-[A-Za-z0-9_-]+\.sql$/.test(sqlOut))) die('--sql-out 은 _ledger-*.sql 파일명이며 --commit 과 함께 쓸 수 없다')
    const readLedger = (name) => {
      const p = path.join(WORK, name)
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''
    }
    let batches, followups, notes
    try {
      ;({ batches, followups, notes } = prepareReviewLedgers(readLedger('_metrics.jsonl'), readLedger('_followups.jsonl'), new Date().toISOString()))
    } catch (e) { die(e.message) }
    if (notes) console.log(`  장부 주석 ${notes}줄은 배치가 아니라 건너뛰었다`)
    if (sqlOut) {
      fs.mkdirSync(WORK, { recursive: true })
      fs.writeFileSync(path.join(WORK, sqlOut), reviewLedgerSql({ batches, followups }), 'utf8')
      console.log(`  배치 ${batches.length} · 추적 ${followups.length} → ${sqlOut} (단일 DML · DB 쓰기 없음)`)
      break
    }
    const haveB = await all(() => db.from('csat_review_batches').select('batch').order('batch'))
    const haveF = await all(() => db.from('csat_review_followups').select('item_id, source, finding_key').order('item_id').order('source').order('finding_key'))
    const hb = new Set(haveB.map((r) => r.batch))
    const hf = new Set(haveF.map((r) => `${r.item_id}|${r.source}|${r.finding_key}`))
    const newB = batches.filter((b) => !hb.has(b.batch)).length
    const newF = followups.filter((f) => !hf.has(`${f.item_id}|${f.source}|${f.finding_key}`)).length
    console.log(`  배치 ${batches.length}(새 ${newB} · 갱신 ${batches.length - newB}) · 추적 ${followups.length}(새 ${newF} · 갱신 ${followups.length - newF})`)
    if (!has('commit')) { console.log('  미리보기 — 쓰려면 --commit'); break }
    const { error } = await db.rpc('csat_review_ledgers_import', { p_batches: batches, p_followups: followups })
    if (error) die(error.message)
    console.log('  기록 완료')
    break
  }
  case 'open-runs': {
    const before = must(arg('before'), 'before')
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(before) || !Number.isFinite(Date.parse(before))) die('before 는 ISO UTC 시각이어야 한다')
    const runs = await all(() => db.from('csat_review_runs')
      .select('id,item_id,analysis_id,persona,agent_run,kind,created_at,solve_committed_at,revealed_at,csat_independent_reviews(id)')
      .like('item_id', 'H%').lt('created_at', before).is('csat_independent_reviews', null).order('created_at').order('id'))
    out({ before, count: runs.length, runs: runs.map(({ csat_independent_reviews, ...run }) => run),
      recovery: '같은 analysis/persona/agent_run의 유효한 미제출 실행은 start/rereview로 재개한다. 해시가 바뀐 실행과 과거 기록은 삭제하지 않는다.' })
    break
  }
  case 'status': {
    const latest = await latestHakpyeong()
    const by = {}
    for (const a of latest) by[a.status] = (by[a.status] ?? 0) + 1
    const { count: runs } = await db.from('csat_review_runs').select('id', { count: 'exact', head: true })
    const { count: revs } = await db.from('csat_independent_reviews').select('id', { count: 'exact', head: true })
    const pending = latest.filter((a) => a.status !== 'published')
    const held = await chartItems(pending.map((a) => a.item_id), pending)
    out({ analyses: latest.length, by_status: by, held_chart_no_image: held.size, analyst_run_missing: latest.filter((a) => !a.analyst_run).length, review_runs: runs, independent_reviews: revs })
    break
  }
  default:
    console.log('usage: review-drain.mjs <start|visual-register|visual-input|visual-ack|solve|reveal|submit|rereview|precheck|ledger-import|export|publish|open-runs|status> …(머리 주석 참조)')
    process.exit(cmd ? 1 : 0)
}
