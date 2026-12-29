// scripts/csat/j07/c-bundle.mjs
//
// J07 C 묶음 단계 러너 — docs/final/review/ACCEPTANCE-APPROVAL-BUNDLE-20261110.md §C · J07-r5-minimal-acceptance-20261110.md §3 ①~⑤.
// 대상: apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json(세트 r5-central-meaning.v4.2 · 파일 SHA 결속) 의 8문항.
//
//   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage <s>            # DRY-RUN(기본 · DB 접속 없음)
//   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage <s> --commit   # 실제 RPC 호출
//   --set teach1-v4.3 — 교체 보충 1문항(r5-central-meaning.teach1-v4.3.json · r5-cm-teach-1-v43). 상한 register 1 · human 1 · qualify 1 · release 1.
//
// 단계 · 상한(행): register authored_item 8 · human content_human_decision ≤14(rights 8 + gold 6) · qualify content_qualification 8 ·
//   release content_release_approval ≤14(public 8 + assessment 6). 순서 register → human → qualify → release. 각 단계는 사용자 승인 뒤 한 번.
// 인증: 사용자 세션(signInWithPassword)만. service_role 은 쓰지 않는다.
//   register · qualify · release = 개발 검수 계정 VFC_STORY_DEV_REVIEWER_EMAIL/PASSWORD(파일 경로로 dotenv 로드 · 값 출력 없음)
//   human = 사람 본인 계정 J07_HUMAN_EMAIL / J07_HUMAN_PASSWORD(프로세스 환경) · VFC_STORY_DEV_* 계정이면 거부 · p_attest 'human-reviewed'
// 재실행 안전: 이미 기록된 항목은 건너뛴다(등록 ref · 결정(kind, ref, revision, subject) · 자격(ref, revision, annotation, 같은 축) · 승인(자격, scope)).
// 자격 축: j07QualificationAxes — 근거 id 가 있는 축만 pass. 교수 역할 D(교수 적합성)는 --teaching-fit <id>=<근거 id>[,…] 로만 들어온다
//   (DB 사람 결정 종류는 rights · gold 뿐이다). 현재 자격의 축이 계획과 다르면 p_supersedes 로 대체 행 1개(content_qualification_record ·
//   unique(supersedes) — 행마다 한 번). qualify --commit · release --commit 은 fq_role_ok 미러(fqRoleOk)가 하나라도 거부하면 쓰기 전에 멈춘다.
// 삭제 없음. 잘못된 결정은 content_human_decision_revoke 로 철회 행(별도 승인) — 이 러너는 철회도 하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { config as dotenv } from 'dotenv'
import {
  DEV_ACCOUNT_EMAIL, STAGES, STAGE_CAPS, fqRoleOk, j07Target, releaseBlockers, sameAxes, scopeItems, stageCalls,
} from '../../../apps/web/src/lib/csat/authored/j07-c-bundle.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const DEV_ACCOUNTS = 'D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local'
const APP_ENV = path.join(ROOT, 'apps/web/.env.local')
const TAG = '[j07-c-bundle]'

const argv = process.argv.slice(2)
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined }
const stage = opt('--stage')
const commit = argv.includes('--commit')
const note = opt('--note') ?? null
let target
try { target = j07Target(opt('--set')) } catch (e) { console.error(`[j07-c-bundle] ${e.message}`); process.exit(1) }
/** --teaching-fit r5-cm-teach-1=<근거 id>,r5-cm-guided-1=<근거 id> — 실제 교수 적합성 검수 기록이 있을 때만 */
const teachingFitArg = Object.fromEntries((opt('--teaching-fit') ?? '').split(',').filter(Boolean).map((kv) => {
  const i = kv.indexOf('=')
  if (i <= 0 || !kv.slice(i + 1).trim()) { console.error('[j07-c-bundle] --teaching-fit 형식: <문항 id>=<근거 id>'); process.exit(1) }
  return [`authored:${kv.slice(0, i).trim()}`, kv.slice(i + 1).trim()]
}))

function fail(msg) { console.error(`${TAG} ${msg}`); process.exit(1) }

async function main() {
  if (!STAGES.includes(stage)) fail(`--stage ${STAGES.join('|')} 필요`)
  const bytes = fs.readFileSync(path.join(ROOT, target.packPath))
  const fileSha = createHash('sha256').update(bytes).digest('hex')
  if (fileSha !== target.fileSha256) fail(`팩 파일 SHA ${fileSha} ≠ 결속 ${target.fileSha256} — 결정 뒤 바뀐 바이트는 실행하지 않는다`)
  const set = JSON.parse(bytes.toString('utf8'))
  // --only <ref,…> — 범위를 그 문항으로 줄인다(2026-11-12 사용자 결정: 평가 6문항만 발행)
  // --withhold <ref,…> — qualify 에서 근거 없는 축을 unknown 으로 둔 「발행 불가」 대체 행을 허용한다(무근거 pass 를 바로잡는 용도)
  const only = new Set((opt('--only') ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith('authored:') ? x : `authored:${x}`)))
  const withhold = new Set((opt('--withhold') ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => (x.startsWith('authored:') ? x : `authored:${x}`)))
  const all = scopeItems(set, target)
  for (const r of [...only, ...withhold]) if (!all.some((x) => x.ref === r)) fail(`${r}: 범위의 문항이 아니다`)
  const items = only.size ? all.filter((x) => only.has(x.ref)) : all
  const { table } = STAGE_CAPS[stage]
  const cap = Math.min(STAGE_CAPS[stage].cap, target.caps[stage])
  console.log(`${TAG} stage=${stage} · ${commit ? 'COMMIT' : 'DRY-RUN'} · target ${target.id} · set ${target.setRevision} · file ${fileSha} · 문항 ${items.length} · 상한 ${table} ≤${cap}`)

  for (const ref of Object.keys(teachingFitArg)) if (!items.some((s) => s.ref === ref && !s.assess)) fail(`--teaching-fit ${ref}: 범위의 교수 문항이 아니다`)
  if (!commit) {
    for (const s of items) console.log(`  ${s.ref} ${s.item.role} revision=${s.revision} gold_hash=${s.goldHash}`)
    const plan = stageCalls(stage, items, { teachingFit: teachingFitArg }, note, target)
    for (const c of plan) console.log(`\n# ${c.key}\n${c.rpc}(${JSON.stringify(c.args, null, 2)})`)
    console.log(`\n${TAG} DRY-RUN — DB 접속 없음. 계획 ${plan.length}행 ≤ 상한 ${cap}`)
    // dry-run 에는 결정 id 가 없어 E · F 도 unknown 으로 보인다 — 커밋 때는 조회한 결정 id 로 채워진다. D 는 --teaching-fit 이 없으면 커밋 때도 unknown
    if (stage === 'qualify') for (const b of releaseBlockers(plan)) console.log(`${TAG} 근거 없는 필수 축: ${b.ref} ${b.role} ${b.missing.join(',')}`)
    return
  }

  // ── 커밋: 환경(값은 출력하지 않는다) ──
  dotenv({ path: opt('--app-env') ?? APP_ENV, quiet: true })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) fail('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 없음(--app-env 로 파일 지정)')
  const dev = fs.existsSync(DEV_ACCOUNTS) ? dotenv({ path: DEV_ACCOUNTS, processEnv: {}, quiet: true }).parsed ?? {} : {}
  const devEmails = new Set(Object.entries(dev).filter(([k]) => /^VFC_STORY_DEV_.*_EMAIL$/.test(k)).map(([, v]) => String(v).trim().toLowerCase()))
  const devUids = new Set(Object.entries(dev).filter(([k]) => /^VFC_STORY_DEV_.*_USER_ID$/.test(k)).map(([, v]) => String(v).trim()))
  let email, password
  if (stage === 'human') {
    email = process.env.J07_HUMAN_EMAIL; password = process.env.J07_HUMAN_PASSWORD
    if (!email || !password) fail('human 단계는 J07_HUMAN_EMAIL / J07_HUMAN_PASSWORD(사람 본인 관리자·큐레이터 계정)가 필요하다')
    if (devEmails.has(email.trim().toLowerCase()) || DEV_ACCOUNT_EMAIL.test(email)) fail('human 단계에 개발 검수(VFC_STORY_DEV_*) 계정은 쓸 수 없다')
  } else {
    email = dev.VFC_STORY_DEV_REVIEWER_EMAIL; password = dev.VFC_STORY_DEV_REVIEWER_PASSWORD
    if (!email || !password) fail(`VFC_STORY_DEV_REVIEWER_EMAIL / _PASSWORD 없음(${DEV_ACCOUNTS})`)
  }
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await db.auth.signInWithPassword({ email, password })
  if (login.error || !login.data.user) fail(`로그인 실패: ${login.error?.message ?? 'no user'}`)
  const uid = login.data.user.id
  if (stage === 'human' && devUids.has(uid)) fail('human 단계 로그인 계정이 개발 검수 계정이다 — 거부')
  console.log(`${TAG} 로그인 uid=${uid}`)

  const refs = items.map((s) => s.ref)
  const sel = async (q) => { const r = await q; if (r.error) fail(`조회 실패: ${r.error.message}`); return r.data ?? [] }
  const count = async () => {
    const q = db.from(table).select('*', { count: 'exact', head: true })
    const r = await (table === 'authored_item' ? q.in('ref', refs) : table === 'content_release_approval' ? q : q.in('artifact_ref', refs))
    if (r.error || r.count == null) fail(`${table} 개수 조회 실패: ${r.error?.message ?? 'count null'}`)
    return r.count
  }

  // 런타임 조회 — 기존 기록(재실행 안전) + 앞 단계 산출 id
  const registered = new Set((await sel(db.from('authored_item').select('ref').in('ref', refs))).map((r) => r.ref))
  const decRows = await sel(db.from('content_human_decision').select('id, kind, artifact_ref, artifact_revision, subject_hash').eq('artifact_kind', 'authored_item').in('artifact_ref', refs))
  const revoked = new Set((await sel(db.from('content_human_decision_revocation').select('decision_id').in('decision_id', decRows.map((d) => d.id).concat(['00000000-0000-0000-0000-000000000000'])))).map((r) => r.decision_id))
  const decisions = {}
  for (const s of items) {
    const live = decRows.filter((d) => d.artifact_ref === s.ref && d.artifact_revision === s.revision && !revoked.has(d.id))
    const rights = live.find((d) => d.kind === 'rights' && d.subject_hash === s.revision)?.id
    const gold = live.find((d) => d.kind === 'gold' && d.subject_hash === s.goldHash)?.id
    decisions[s.ref] = { rights, gold }
  }
  const qRows = await sel(db.from('content_qualification').select('id, artifact_ref, artifact_revision, annotation_hash, role, axes').eq('artifact_kind', 'authored_item').in('artifact_ref', refs))
  const superseded = new Set((await sel(db.from('content_qualification').select('supersedes').in('supersedes', qRows.map((q) => q.id).concat(['00000000-0000-0000-0000-000000000000'])))).map((r) => r.supersedes))
  const qualifications = {}
  const currentQ = {}
  for (const s of items) {
    const q = qRows.find((r) => r.artifact_ref === s.ref && r.artifact_revision === s.revision && r.annotation_hash === s.goldHash && !superseded.has(r.id))
    if (q) { qualifications[s.ref] = q.id; currentQ[s.ref] = q }
  }
  const approvals = new Set((await sel(db.from('content_release_approval').select('qualification_id, scope').in('qualification_id', Object.values(qualifications).concat(['00000000-0000-0000-0000-000000000000'])))).map((a) => `${a.scope}:${a.qualification_id}`))

  // 선행 조건 — 앞 단계가 8문항 전부 끝났어야 한다
  const missing = (pred) => items.filter((s) => !pred(s)).map((s) => s.ref)
  const pre = {
    register: [],
    human: missing((s) => registered.has(s.ref)),
    qualify: missing((s) => decisions[s.ref].rights && (!s.assess || decisions[s.ref].gold)),
    release: missing((s) => qualifications[s.ref]),
  }[stage]
  if (pre.length) fail(`선행 단계 미완료: ${pre.join(', ')}`)

  // qualify: 현재 자격과 축이 같으면 건너뛰고, 다르면 그 행을 대체(p_supersedes — 정체성(종류 · ref · TASK · 역할)이 같아야 DB 가 받는다)
  const supersedes = {}
  if (stage === 'qualify') {
    for (const c of stageCalls(stage, items, { decisions, teachingFit: teachingFitArg }, note, target)) {
      const cur = currentQ[c.ref]
      if (cur && !sameAxes(cur.axes, c.args.p_axes)) supersedes[c.ref] = cur.id
    }
  }
  const calls = stageCalls(stage, items, { decisions, qualifications, teachingFit: teachingFitArg, supersedes }, note, target)
  const done = (c) => {
    if (stage === 'register') return registered.has(c.ref)
    if (stage === 'human') return Boolean(c.key.startsWith('gold:') ? decisions[c.ref].gold : decisions[c.ref].rights)
    if (stage === 'qualify') return Boolean(currentQ[c.ref]) && sameAxes(currentQ[c.ref].axes, c.args.p_axes)
    return approvals.has(`${c.args.p_scope}:${c.args.p_qualification}`)
  }
  const todo = calls.filter((c) => !done(c))
  // fq_role_ok 미러 — release 가 거부할 자격은 쓰지 않고, 거부될 자격에는 승인을 시도하지 않는다(부분 기록 방지)
  if (stage === 'qualify') {
    const blocked = releaseBlockers(todo).filter((b) => !withhold.has(b.ref))
    if (blocked.length) fail(`qualify 거부 — release 에서 'required axes not pass' 가 될 행: ${blocked.map((b) => `${b.ref}(${b.role}: ${b.missing.join(',')} 근거 없음)`).join(' · ')}`)
  }
  if (stage === 'release') {
    const bad = items.filter((s) => !fqRoleOk(currentQ[s.ref]?.axes, s.item.role)).map((s) => `${s.ref}(${s.item.role})`)
    if (bad.length) fail(`release 거부 — 현재 자격 축이 역할 필수를 못 채운다: ${bad.join(' · ')} — 근거를 갖춰 qualify 로 대체 행을 먼저 쓴다`)
  }
  if (todo.length > cap) fail(`실행 ${todo.length}행 > 상한 ${cap} — 중단`)
  const before = await count()
  console.log(`${TAG} ${table} before=${before} · 계획 ${calls.length} · 건너뜀(기록됨) ${calls.length - todo.length} · 실행 ${todo.length}`)

  for (const c of todo) {
    // RPC 이름은 리터럴로 부른다(rpc-call-sites 권한 감사가 수집한다)
    const r = c.rpc === 'authored_item_register' ? await db.rpc('authored_item_register', c.args)
      : c.rpc === 'content_human_decision_record' ? await db.rpc('content_human_decision_record', c.args)
        : c.rpc === 'content_qualification_record' ? await db.rpc('content_qualification_record', c.args)
          : await db.rpc('content_release_approve', c.args)
    if (r.error) fail(`${c.key} ${c.rpc} 실패: ${r.error.message} — 앞선 행은 유지됨(삭제 없음) · 재실행하면 이어서 진행`)
    console.log(`  ✓ ${c.key}${c.args.p_supersedes ? ` (supersedes ${c.args.p_supersedes})` : ''} →${typeof r.data === 'string' ? r.data : JSON.stringify(r.data)}`)
  }
  const after = await count()
  console.log(`${TAG} ${table} after=${after} (Δ ${after - before} · 상한 ${cap})`)
  if (after - before > cap) fail(`증가 ${after - before} > 상한 ${cap} — 즉시 보고할 것`)
  await db.auth.signOut()
}

main().catch((e) => fail(e?.message ?? String(e)))
