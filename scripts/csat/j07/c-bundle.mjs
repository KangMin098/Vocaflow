// scripts/csat/j07/c-bundle.mjs
//
// J07 C 묶음 단계 러너 — docs/final/review/ACCEPTANCE-APPROVAL-BUNDLE-20261110.md §C · J07-r5-minimal-acceptance-20261110.md §3 ①~⑤.
// 대상: apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json(세트 r5-central-meaning.v4.2 · 파일 SHA 결속) 의 8문항.
//
//   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage <s>            # DRY-RUN(기본 · DB 접속 없음)
//   TSX_TSCONFIG_PATH=apps/web/tsconfig.json node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --stage <s> --commit   # 실제 RPC 호출
//
// 단계 · 상한(행): register authored_item 8 · human content_human_decision ≤14(rights 8 + gold 6) · qualify content_qualification 8 ·
//   release content_release_approval ≤14(public 8 + assessment 6). 순서 register → human → qualify → release. 각 단계는 사용자 승인 뒤 한 번.
// 인증: 사용자 세션(signInWithPassword)만. service_role 은 쓰지 않는다.
//   register · qualify · release = 개발 검수 계정 VFC_STORY_DEV_REVIEWER_EMAIL/PASSWORD(파일 경로로 dotenv 로드 · 값 출력 없음)
//   human = 사람 본인 계정 J07_HUMAN_EMAIL / J07_HUMAN_PASSWORD(프로세스 환경) · VFC_STORY_DEV_* 계정이면 거부 · p_attest 'human-reviewed'
// 재실행 안전: 이미 기록된 항목은 건너뛴다(등록 ref · 결정(kind, ref, revision, subject) · 자격(ref, revision, annotation) · 승인(자격, scope)).
// 삭제 없음. 잘못된 결정은 content_human_decision_revoke 로 철회 행(별도 승인) — 이 러너는 철회도 하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { config as dotenv } from 'dotenv'
import {
  DEV_ACCOUNT_EMAIL, J07_FILE_SHA256, J07_SET_REVISION, STAGES, STAGE_CAPS, scopeItems, stageCalls,
} from '../../../apps/web/src/lib/csat/authored/j07-c-bundle.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PACK = path.join(ROOT, 'apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json')
const DEV_ACCOUNTS = 'D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local'
const APP_ENV = path.join(ROOT, 'apps/web/.env.local')
const TAG = '[j07-c-bundle]'

const argv = process.argv.slice(2)
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined }
const stage = opt('--stage')
const commit = argv.includes('--commit')
const note = opt('--note') ?? null

function fail(msg) { console.error(`${TAG} ${msg}`); process.exit(1) }

async function main() {
  if (!STAGES.includes(stage)) fail(`--stage ${STAGES.join('|')} 필요`)
  const bytes = fs.readFileSync(PACK)
  const fileSha = createHash('sha256').update(bytes).digest('hex')
  if (fileSha !== J07_FILE_SHA256) fail(`팩 파일 SHA ${fileSha} ≠ 사람 결정 결속 ${J07_FILE_SHA256} — 결정 뒤 바뀐 바이트는 실행하지 않는다`)
  const set = JSON.parse(bytes.toString('utf8'))
  const items = scopeItems(set)
  const { table, cap } = STAGE_CAPS[stage]
  console.log(`${TAG} stage=${stage} · ${commit ? 'COMMIT' : 'DRY-RUN'} · set ${J07_SET_REVISION} · file ${fileSha} · 문항 ${items.length} · 상한 ${table} ≤${cap}`)

  if (!commit) {
    for (const s of items) console.log(`  ${s.ref} ${s.item.role} revision=${s.revision} gold_hash=${s.goldHash}`)
    for (const c of stageCalls(stage, items, {}, note)) console.log(`\n# ${c.key}\n${c.rpc}(${JSON.stringify(c.args, null, 2)})`)
    console.log(`\n${TAG} DRY-RUN — DB 접속 없음. 계획 ${stageCalls(stage, items, {}, note).length}행 ≤ 상한 ${cap}`)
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
  const qRows = await sel(db.from('content_qualification').select('id, artifact_ref, artifact_revision, annotation_hash').eq('artifact_kind', 'authored_item').in('artifact_ref', refs))
  const superseded = new Set((await sel(db.from('content_qualification').select('supersedes').in('supersedes', qRows.map((q) => q.id).concat(['00000000-0000-0000-0000-000000000000'])))).map((r) => r.supersedes))
  const qualifications = {}
  for (const s of items) {
    const q = qRows.find((r) => r.artifact_ref === s.ref && r.artifact_revision === s.revision && r.annotation_hash === s.goldHash && !superseded.has(r.id))
    if (q) qualifications[s.ref] = q.id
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

  const calls = stageCalls(stage, items, { decisions, qualifications }, note)
  const done = (c) => {
    const s = items.find((x) => x.ref === c.ref)
    if (stage === 'register') return registered.has(c.ref)
    if (stage === 'human') return Boolean(c.key.startsWith('gold:') ? decisions[c.ref].gold : decisions[c.ref].rights)
    if (stage === 'qualify') return Boolean(qualifications[s.ref])
    return approvals.has(`${c.args.p_scope}:${c.args.p_qualification}`)
  }
  const todo = calls.filter((c) => !done(c))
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
    console.log(`  ✓ ${c.key} → ${typeof r.data === 'string' ? r.data : JSON.stringify(r.data)}`)
  }
  const after = await count()
  console.log(`${TAG} ${table} after=${after} (Δ ${after - before} · 상한 ${cap})`)
  if (after - before > cap) fail(`증가 ${after - before} > 상한 ${cap} — 즉시 보고할 것`)
  await db.auth.signOut()
}

main().catch((e) => fail(e?.message ?? String(e)))
