// scripts/source-genre/genre-shortfall.mjs
//
// 갈래별 모자람 표(② 뒷부분) — 자리(띠 × 유형)마다:
//   필요   = 자리표 「확정 기준」 필요량(DEMAND_SOURCES + admin_source_demand_plans_v2 확정분 + reuse_rule · 화면과 같은 totalNeeded)
//            × 기출 기준(csat_item_genre · 평가원 in_scope) 그 유형의 갈래 묶음 비율. 유형 대응 = bank FACTORY_TYPE(공장 유형 → 평가원 type_id).
//            띠(hak1 · hak2)에도 평가원 비율을 쓴다(학평 갈래 기준은 아직 없음).
//   보유   = 그 자리 원장 구간(잣대 2.1 · in/edge · 해시 일치 · 아직 안 씀 · 유형은 as_type 대응 · 어휘 · 어법은 띠 안 전체 — 자리표와 같은 셈)의
//            지금 genre 를 _ledger-map 으로 옮긴 묶음 수. ⚠ 유형 적합 표시(source_span_fit)는 아직 반영하지 않는다.
//   보정   = --confusion <json>({ 지금 genre: { 판정 묶음: 수 } } · ledger-sample-compare --bundle-confusion 출력)을 주면 보유를 그 비율로 나눈다.
//            source_span_register 에 해시가 같은 판정이 있는 구간은 혼동 보정 대신 그 register 로 바로 묶는다(양쪽 모두).
//            보정 전(기본 대응)과 보정 후를 함께 내고 md 머리에 두 합 · 묶음별 · 큰 자리 다섯을 적는다.
// 묶음: 도표 · 실용 · 전기 · 서사·이야기 · 기사 · 에세이(설명·논증) · 설명·학술(_shortfall.mjs · 기출 · 판정 모두 register 로 가름).
// 읽기만 한다(DB 쓰기 없음). 출력: --out <dir>(기본 scripts/source-genre/work/shortfall) 에 shortfall.json · shortfall.md.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main · '@/' 경로 때문에 tsconfig 를 준다):
//   pnpm dlx tsx --tsconfig D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/apps/web/tsconfig.json D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/genre-shortfall.mjs [--confusion <json>] [--out <dir>]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, readJson, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { AS_TYPE_TO_FIT } from '../source-fit/_fit.mjs'
import { baselineRatios, BUNDLE_LABEL, BUNDLES, haveByBundle, registerBundle, shortByBundle, shortfallMarkdown, slotShortfall } from './_shortfall.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const web = (p) => import(pathToFileURL(path.join(ROOT, 'apps/web/src', p)).href)
const D = await web('lib/factory/source-slots/definition.ts')
const { totalNeeded } = await web('lib/factory/source-slots/demand.ts')
const { DEMAND_SOURCES } = await web('lib/factory/source-slots/demand-sources.ts')
const { applyPlans, parseReuseRule } = await web('lib/factory/source-slots/view.ts')
const { FACTORY_TYPE } = await web('lib/csat/map/v5/bank.ts')

const outDir = path.resolve(arg('out') ?? path.join(ROOT, 'scripts/source-genre/work/shortfall'))
const confusion = arg('confusion') ? readJson(path.resolve(arg('confusion'))) : null
const db = await serviceDb()
const rpc = async (fn) => { const { data, error } = await db.rpc(fn); if (error) throw new Error(`${fn}: ${error.message}`); return data }
const pages = async (build) => {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}

// 1) 필요량 — 화면과 같은 길(확정 기준)
const plans = await rpc('admin_source_demand_plans_v2')
const settings = await rpc('admin_source_slot_settings')
const reuse = parseReuseRule(settings.find((r) => r.key === 'reuse_rule')?.value).mode
const sources = applyPlans(DEMAND_SOURCES, plans, 'confirmed')

// 2) 기출 기준 비율(평가원 in_scope)
const exams = new Set((await pages(() => db.from('csat_exams').select('id').eq('organizer', 'kice').order('id'))).map((e) => e.id))
const genreRows = (await pages(() => db.from('csat_item_genre').select('item_id, mode, register, csat_items!inner(type_id, exam_id, in_scope)').eq('csat_items.in_scope', true).order('item_id')))
  .filter((r) => exams.has(r.csat_items.exam_id)).map((r) => ({ type_id: r.csat_items.type_id, mode: r.mode, register: r.register }))
const ratios = baselineRatios(genreRows)

// 3) 보유 — 원장 구간 지금 genre 묶음
const used = new Set((await pages(() => db.from('bank_item').select('sid:review_summary->source->>span_id').not('review_summary->source->>span_id', 'is', null).order('item_id'))).map((r) => r.sid))
const bandRows = await pages(() => db.from('source_ledger_span_band').select('span_id, exam_band, as_type, span_content_sha256').eq('ruler_version', 'exam-band-2.1').in('band_fit', ['in', 'edge']).order('span_id').order('exam_band'))
const spanIds = [...new Set(bandRows.map((b) => b.span_id))]
const spans = new Map()
for (let i = 0; i < spanIds.length; i += 200) {
  const { data, error } = await db.from('source_ledger_span').select('id, genre, span_content_sha256').in('id', spanIds.slice(i, i + 200))
  if (error) throw error
  for (const s of data) spans.set(s.id, s)
}
// 3') register 다시 붙이기(source_span_register)가 있는 구간은 그 값(+ 지금 genre 의 mode)으로 묶음을 바로 정한다 — 해시가 같을 때만.
//     없는 구간만 혼동 보정(또는 기본 대응)으로 센다.
const regRows = await pages(() => db.from('source_span_register').select('span_id, span_content_sha256, register').order('span_id'))
const reg = new Map(regRows.map((r) => [r.span_id, r]))
const typed = new Map() // band|type → { 지금 genre: n }  (register 없는 구간)
const all = new Map()
const typedDirect = new Map() // band|type → { 묶음: n }  (register 있는 구간)
const allDirect = new Map()
const add = (m, k, g) => { const row = m.get(k) ?? {}; row[g] = (row[g] ?? 0) + 1; m.set(k, row) }
let skippedHash = 0, registerUsed = 0, registerStale = 0
for (const b of bandRows) {
  const s = spans.get(b.span_id)
  if (!s || s.span_content_sha256 !== b.span_content_sha256) { skippedHash++; continue }
  if (used.has(b.span_id)) continue
  const t = AS_TYPE_TO_FIT[b.as_type]
  const r = reg.get(b.span_id)
  if (r && r.span_content_sha256 !== s.span_content_sha256) registerStale++
  const direct = r && r.span_content_sha256 === s.span_content_sha256 ? registerBundle(s.genre, r.register) : null
  if (direct) {
    registerUsed++
    add(allDirect, b.exam_band, direct)
    if (t) add(typedDirect, `${b.exam_band}|${t}`, direct)
  } else {
    add(all, b.exam_band, s.genre)
    if (t) add(typed, `${b.exam_band}|${t}`, s.genre)
  }
}

// 4) 자리마다 표 — 보정 전(기본 대응) · 보정 후(혼동표가 있을 때)
const build = (conf) => {
  const slots = []
  for (const band of D.SLOT_BANDS) for (const type of D.SLOT_TYPES) {
    const kice = FACTORY_TYPE[type] ?? null
    const ratio = kice ? ratios[kice]?.ratio ?? null : null
    const tot = totalNeeded(sources, band, type, undefined, reuse)
    const any = D.ANY_PASSAGE_TYPES.has(type)
    const byGenre = any ? all.get(band) ?? {} : typed.get(`${band}|${type}`) ?? {}
    const direct = any ? allDirect.get(band) ?? {} : typedDirect.get(`${band}|${type}`) ?? {}
    const have = haveByBundle(byGenre, conf)
    for (const [k, v] of Object.entries(direct)) have[k] = (have[k] ?? 0) + v
    const rows = slotShortfall({ needed: tot.needed, ratio, have })
    slots.push({
      band, type, kice_type: kice, needed: tot.needed, unset_sources: tot.unsetSources, baseline_items: kice ? ratios[kice]?.judged ?? 0 : 0,
      have_total: Object.values(byGenre).reduce((s, v) => s + v, 0) + Object.values(direct).reduce((s, v) => s + v, 0), have_register: Object.values(direct).reduce((s, v) => s + v, 0), have_unknown: have.unknown, rows,
      short_total: rows.every((r) => r.short == null) ? null : rows.reduce((s, r) => s + (r.short ?? 0), 0),
    })
  }
  return slots
}
const target = (slots) => slots.filter((s) => s.band !== 'below' && s.needed)
const before = build(null)
const after = confusion ? build(confusion) : null
const final = after ?? before
const sum = (slots) => target(slots).reduce((s, x) => s + (x.short_total ?? 0), 0)
const summary = {
  before: { total: sum(before), by_bundle: shortByBundle(target(before)) },
  after: after ? { total: sum(after), by_bundle: shortByBundle(target(after)) } : null,
}
const top5 = target(final).flatMap((s) => s.rows.map((r) => ({ band: s.band, type: s.type, ...r }))).filter((r) => r.short).sort((a, b) => b.short - a.short).slice(0, 5)
const result = {
  at: new Date().toISOString(), plan_view: 'confirmed', reuse, confusion: arg('confusion') ?? null, bundles: BUNDLES,
  baseline_items: genreRows.length, ledger_band_rows: bandRows.length, skipped_hash_mismatch: skippedHash, used_spans: used.size, register_rows: regRows.length, register_used: registerUsed, register_stale: registerStale,
  note: '보유는 유형 적합 표시(source_span_fit) 미반영 · 학평 띠도 평가원 갈래 비율 · 묶음 비율 분모는 묶음이 서는 기출 문항 · 보정 = 표본 판정 혼동표(지금 genre → 판정 묶음) 비율',
  summary, top5, slots: final, slots_before: after ? before : undefined,
}
fs.mkdirSync(outDir, { recursive: true })
writeJson(path.join(outDir, 'shortfall.json'), result)
const L = (o) => BUNDLES.map((b) => `${BUNDLE_LABEL[b]} ${o.by_bundle[b]}`).join(' · ')
const head = [
  `<!-- genre-shortfall.mjs ${result.at} · 확정 기준 · reuse ${reuse} · 칸 = 모자람 (보유/필요) · · = 0 -->`,
  `- 보정 전(원장 genre 기본 대응) 모자람 합 **${summary.before.total}** — ${L(summary.before)}`,
  summary.after ? `- 보정 후(표본 판정 혼동표 ${path.basename(arg('confusion'))}) 모자람 합 **${summary.after.total}** — ${L(summary.after)}` : '- 보정 후: 혼동표 없음',
  `- register 다시 붙이기(source_span_register) 반영 구간 ${registerUsed} · 해시 다름 ${registerStale} — 이 구간은 혼동 보정 대신 판정 값`,
  `- 큰 자리 다섯(${after ? '보정 후' : '보정 전'}): ${top5.map((r) => `${r.band}·${r.type}·${BUNDLE_LABEL[r.bundle]} ${r.short}(${r.have}/${r.need})`).join(' · ')}`,
  '',
]
fs.writeFileSync(path.join(outDir, 'shortfall.md'), `${head.join('\n')}${shortfallMarkdown(target(final))}\n`)
console.log(JSON.stringify({ out: outDir, slots: final.length, with_need: target(final).length, summary, top5, skipped_hash_mismatch: skippedHash }))
