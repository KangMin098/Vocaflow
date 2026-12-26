// scripts/play/usage/merge-apply.mjs
// 쓰임 판정 개발 확정(보완 2) — 두 AI 답(J1·J2)을 합쳐 일치한 칸만 play_usage.ai_agreement 에 기록한다.
// 일치 = 두 판정이 모두 agree(+ 섬 1~2 읽어 주기 점검이 필요한 책의 aloud 는 두 aloud_fit.ok 모두 참). 갈린 칸은 disagreed 에 두 까닭을 함께.
// 사용자 확정(status confirmed)·초안 칸은 건드리지 않는다. 다른 curation_meta 키 보존.
//   계획만: node scripts/play/usage/merge-apply.mjs <chunks-dir> <j1-dir> <j1-model> <j2-dir> <j2-model> <plan.json>
//   쓰기:   node --tls-max-v1.2 --env-file=<repo>/apps/web/.env.local … --commit   (재실행 안전 — 같은 기록이면 건너뜀)
//   되돌리기: … --rollback <backup.jsonl> --commit (ai_agreement 를 쓰기 전 값으로)
// 쓰기 조건: 현재 play_usage.drafted_at 이 판정 때와 같을 때만(초안이 바뀌었으면 건너뜀) · 같은 조건으로 갱신(경합 시 0행 → 실패).
import fs from 'node:fs'
import path from 'node:path'

const KINDS = ['walk', 'aloud', 'read', 'play_edition']
const args = process.argv.slice(2)
const commit = args.includes('--commit')
const rbi = args.indexOf('--rollback')
const pos = args.filter((a, i) => !a.startsWith('--') && !(rbi >= 0 && i === rbi + 1))
const [chunksDir, j1Dir, j1Model, j2Dir, j2Model, planFile] = pos

const readDir = (d) => Object.fromEntries(fs.readdirSync(d).filter((f) => /^(chunk|answer)-\d+\.json$/.test(f)).map((f) => [f.match(/\d+/)[0], JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'))]))

export function needsAloudFit(b) { return b.island === 1 || (b.draft.aloud?.bands ?? []).includes('1-2') }

/** 한 책 합치기(순수). */
export function mergeBook(b, a1, a2, models, at) {
  const entries = {}, disagreed = []
  for (const k of KINDS) {
    if (!b.draft[k]) continue
    const v1 = a1?.kinds?.[k], v2 = a2?.kinds?.[k]
    let ok = v1?.verdict === 'agree' && v2?.verdict === 'agree'
    let why = [v1?.verdict !== 'agree' ? `J1: ${v1?.why ?? '답 없음'}` : '', v2?.verdict !== 'agree' ? `J2: ${v2?.why ?? '답 없음'}` : ''].filter(Boolean).join(' / ')
    if (ok && k === 'aloud' && needsAloudFit(b) && !(a1?.aloud_fit?.ok === true && a2?.aloud_fit?.ok === true)) {
      ok = false
      why = `읽어 주기 점검: ${[a1?.aloud_fit?.ok !== true ? `J1 ${a1?.aloud_fit?.why ?? '없음'}` : '', a2?.aloud_fit?.ok !== true ? `J2 ${a2?.aloud_fit?.why ?? '없음'}` : ''].filter(Boolean).join(' / ')}`
    }
    if (ok) entries[k] = { bands: b.draft[k].bands, ...(b.draft[k].mode ? { mode: b.draft[k].mode } : {}) }
    else disagreed.push({ kind: k, why: why.slice(0, 600) })
  }
  return { kind: 'ai_review', judges: models.map((m) => ({ model: m, at })), entries, ...(disagreed.length ? { disagreed } : {}), ...(b.drafted_at ? { drafted_at: b.drafted_at } : {}), at }
}

async function main() {
  if (!planFile) { console.error('사용: merge-apply.mjs <chunks> <j1-dir> <j1-model> <j2-dir> <j2-model> <plan.json> [--commit] [--rollback <backup>]'); process.exit(2) }
  const at = new Date().toISOString()
  let plan
  if (fs.existsSync(planFile) && !args.includes('--replan')) plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  else {
    const chunks = readDir(chunksDir), A1 = readDir(j1Dir), A2 = readDir(j2Dir)
    const rows = []
    for (const [n, c] of Object.entries(chunks)) {
      const m1 = new Map((A1[n]?.books ?? []).map((x) => [x.book_id, x])), m2 = new Map((A2[n]?.books ?? []).map((x) => [x.book_id, x]))
      for (const b of c.books) rows.push({ book_id: b.book_id, catalog_id: b.catalog_id, title: b.title, drafted_at: b.drafted_at, agreement: mergeBook(b, m1.get(b.book_id), m2.get(b.book_id), [j1Model, j2Model], at) })
    }
    plan = { made_at: at, judges: [j1Model, j2Model], rows }
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 1))
  }
  const sum = { books: plan.rows.length, withUse: plan.rows.filter((r) => Object.values(r.agreement.entries).some((e) => e.bands.length)).length }
  for (const k of KINDS) { const a = plan.rows.filter((r) => r.agreement.entries[k]).length, d = plan.rows.filter((r) => r.agreement.disagreed?.some((x) => x.kind === k)).length; if (a + d) sum[k] = { agreed: a, disagreed: d } }
  console.log(JSON.stringify(sum))
  if (!commit) { console.log('계획만(쓰기 없음) — --commit 으로 적용'); return }

  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const backupDir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'backup')
  fs.mkdirSync(backupDir, { recursive: true })
  const rollback = rbi >= 0 ? new Map(fs.readFileSync(args[rbi + 1], 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.catalog_id, r.before])) : null
  const backup = path.join(backupDir, `usage-ai-${at.replace(/[:.]/g, '-')}.jsonl`)
  const out = { write: 0, same: 0, skip_drafted_changed: 0, failed: [] }
  for (const r of plan.rows) {
    const { data, error } = await db.from('library_seed_catalog').select('id, curation_meta').eq('id', r.catalog_id).single()
    if (error || !data) { out.failed.push({ id: r.catalog_id, why: error?.message ?? 'no row' }); continue }
    const u = data.curation_meta?.play_usage
    if (!u || (u.drafted_at ?? null) !== (r.drafted_at ?? null)) { out.skip_drafted_changed++; continue }
    const next = rollback ? (rollback.has(r.catalog_id) ? rollback.get(r.catalog_id) : u.ai_agreement) : r.agreement
    if (JSON.stringify(u.ai_agreement ?? null) === JSON.stringify(next ?? null)) { out.same++; continue }
    const nu = { ...u }
    if (next == null) delete nu.ai_agreement
    else nu.ai_agreement = next
    fs.appendFileSync(backup, JSON.stringify({ catalog_id: r.catalog_id, before: u.ai_agreement ?? null }) + '\n')
    let q = db.from('library_seed_catalog').update({ curation_meta: { ...data.curation_meta, play_usage: nu } }).eq('id', r.catalog_id)
    q = r.drafted_at ? q.eq('curation_meta->play_usage->>drafted_at', r.drafted_at) : q
    const { data: up, error: e2 } = await q.select('id')
    if (e2 || !up?.length) out.failed.push({ id: r.catalog_id, why: e2?.message ?? '0행(경합)' })
    else out.write++
  }
  console.log(JSON.stringify({ ...out, backup }))
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main().catch((e) => { console.error(e.message); process.exit(1) })
