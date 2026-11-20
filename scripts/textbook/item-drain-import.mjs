// scripts/textbook/item-drain-import.mjs
//
// **문항 제작 드레인 ③/③ — Claude Code 가 쓴 선택지를 `csat_dcp_items` 에 넣는다.**
//
// ── 넣지 않는 것 ─────────────────────────────────────────────────────
// 선택지가 다섯이 아닌 것 · 정답 번호가 1~5 밖인 것 · **선택지가 서로 겹치는 것** ·
// 너무 짧은 것은 넣지 않는다. 겹치는 선택지는 답이 둘이 되어 **문항 자체가 틀린다** —
// 그런 것이 교재에 실리면 학습자가 자기 탓을 한다. 건너뛴 수와 이유를 반드시 찍는다.
//
// ⚠️ **빈칸(blank)은 지문에 `____` 가 있어야 한다.** 없으면 빈칸 없는 빈칸 문항이 된다.
//    요약(summary)은 `(A)`·`(B)` 가 든 요약문이, 함의(implication)는 지문에 그대로 있는
//    밑줄 구절이 있어야 한다. 유형마다 다른 이 조건을 여기서 막는다.
//
// 재실행 안전: 유일키가 `(kind, ref_id, type, paragraph_idx)` 다. 이미 있으면 건너뛴다 —
// 몇 번 돌려도 결과가 같다.
//
// ⚠️ 이 유형들은 **교재용**이다. `prescribe_today` 허용 목록(order·insert)에 넣지 않는다.
//
// 실행:
//   pnpm dlx tsx scripts/textbook/item-drain-import.mjs --type topic --band 3
//   pnpm dlx tsx scripts/textbook/item-drain-import.mjs --type topic --band 3 --commit

import fs from 'node:fs'
import path from 'node:path'

import { loadEnv, fetchAllIn } from './volume-pool.mjs'

loadEnv()
const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const commit = process.argv.includes('--commit')
// 은행 뼈대(K3 · F1 §3): `--bank-run <실행 id> --maker-model <claude|codex> --maker-session <세션> [--maker-batch <묶음>]` 이면
//   적재한 문항마다 bank_item 후보 행(state candidate · 만든 쪽 · 실행 id)을 함께 쓴다. 이 행은 checkDrainItem 을 통과한
//   문항에만 생기므로 review_summary.format = 'checkDrainItem' 으로 적는다(은행 관문 ③). 플래그가 없으면 예전과 같다.
const BANK_RUN = (() => { const i = process.argv.indexOf('--bank-run'); return i >= 0 ? process.argv[i + 1] : null })()
const MAKER_MODEL = (() => { const i = process.argv.indexOf('--maker-model'); return i >= 0 ? String(process.argv[i + 1]).toLowerCase() : null })()
const MAKER_SESSION = (() => { const i = process.argv.indexOf('--maker-session'); return i >= 0 ? process.argv[i + 1] : null })()
// --paragraph-idx <n>(기본 0): 같은 글 · 같은 원장 구간에 고쳐 쓴 판을 옛 문항을 지우지 않고 다른 문단 번호로 넣는다(유일 키 kind · ref_id · type · paragraph_idx · 2026-11-21).
const PIDX = (() => { const i = process.argv.indexOf('--paragraph-idx'); return i >= 0 ? Number(process.argv[i + 1]) : 0 })()
if (!Number.isInteger(PIDX) || PIDX < 0) { console.error('--paragraph-idx 는 0 이상 정수'); process.exit(2) }
const MAKER_BATCH = (() => { const i = process.argv.indexOf('--maker-batch'); return i >= 0 ? process.argv[i + 1] : null })()
if (BANK_RUN && (!/^[A-Za-z0-9-]{3,64}$/.test(BANK_RUN) || !MAKER_MODEL || !MAKER_SESSION)) {
  console.error('--bank-run 에는 --maker-model · --maker-session 이 함께 필요하다(실행 id 는 글자 · 숫자 · 하이픈)')
  process.exit(2)
}
// ⚠️ **--dir 만 주면 유형·학년이 기본값으로 들어간다.** 실제로 --dir .../main_point-v6
// 만 주고 돌렸다가 요지 9문항이 'topic'/V3 로 적혔다(2026-08-31). 중복 검사도 기본값
// 기준이라 "이미 있음 0" 을 내며 조용히 통과했다 — 잘못 꽂힌 줄은 아무도 안 본다.
// 그래서 **폴더 이름을 정본으로 삼는다.** <유형>-v<학년> 을 파싱해 채우고, 명시한
// 값과 어긋나면 넣기 전에 멈춘다.
// 은행의 역할 배정(bank-review-export)은 만든 모델을 claude · codex 둘로만 가른다 — 다른 글자가 들어오면 맡을 모델이 뒤집혀
// 검수 적재가 전부 거른다(S31 실측: 'claude-fable-5-2' 로 적어 48건이 걸렸다). 여기서 막는다.
if (BANK_RUN && !['claude', 'codex'].includes(MAKER_MODEL)) {
  console.error(`--maker-model 은 claude 또는 codex 여야 한다(받은 값 ${MAKER_MODEL}) — 모델 판 이름은 --maker-session 쪽에 적는다`)
  process.exit(2)
}
const dirArg = arg('dir')
const dirName = dirArg ? path.basename(path.resolve(dirArg)) : null
const fromDir = dirName ? /^(.+)-v([0-9]+)$/.exec(dirName) : null
if (dirArg && !fromDir) {
  console.error('❌ 폴더 이름이 <유형>-v<학년> 형태가 아니다: ' + dirName)
  console.error('   폴더에서 읽을 수 없으면 --type 과 --band 를 직접 준다.')
  process.exit(1)
}
const TYPE = arg('type') ?? fromDir?.[1] ?? 'topic'
const BAND = Number(arg('band') ?? fromDir?.[2] ?? 3)
if (fromDir && (fromDir[1] !== TYPE || Number(fromDir[2]) !== BAND)) {
  console.error('❌ 폴더와 인자가 어긋난다 — 폴더 ' + fromDir[1] + '/V' + fromDir[2] + ' vs 인자 ' + TYPE + '/V' + BAND)
  console.error('   둘 중 하나가 오타다. 맞춰서 다시 돌린다.')
  process.exit(1)
}
const DIR = path.resolve(dirArg ?? ('scripts/textbook/item-drain/' + TYPE + '-v' + BAND))
console.log('유형 ' + TYPE + ' · V' + BAND + ' · ' + path.basename(DIR))

// ⚠️ **관문 규칙은 여기 없다 — `item-gate.ts` 한 벌이다.**
//   DB 없이도 돌릴 수 있어야 집필 도중에 미리 잴 수 있고(`item-selfcheck.mjs`),
//   사본을 두면 둘이 갈린다. 실제로 갈렸다 — 손으로 짠 검사기가 "선택지 최소/최대
//   길이 비 ≥ 0.85" 라는 없는 규칙을 써서 멀쩡한 요약 문항 넷을 다시 쓰게 만들었다.

const { createClient } = await import('@supabase/supabase-js')
const { checkDrainItem, answerLengthBias, LONGEST_ANSWER_MAX } =
  await import('@vocaflow/library-pipeline')
const { pathToFileURL, fileURLToPath } = await import('node:url')
const LEDGER = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

if (!fs.existsSync(DIR)) {
  console.log(`청크 디렉터리가 없다: ${path.relative(process.cwd(), DIR)}`)
  process.exit(0)
}
const outFiles = fs.readdirSync(DIR).filter((f) => f.endsWith('.out.json')).sort()
if (!outFiles.length) {
  console.log(`채워진 청크(.out.json)가 없다: ${path.relative(process.cwd(), DIR)}`)
  process.exit(0)
}
const rows = []
for (const f of outFiles)
  rows.push(...JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).map((r) => ({ ...r, __file: f })))
console.log(`청크 ${outFiles.length}개 · 문항 ${rows.length}건`)

const skipped = []
const ok = []
for (const r of rows) {
  // 관문 한 벌. 밴드를 함께 넘긴다 — 안 넘기면 초등 몫을 고등 창으로 재게 된다.
  const v = checkDrainItem(r, TYPE, BAND)
  if (!v.ok) {
    skipped.push([r.source_title ?? r.article_id, v.reason])
    continue
  }
  // 원장 길(S38): 정답으로 되살린 지문이 원장 구간과 글자까지 같아야 한다(K1 ① 을 적재 때 미리 본다 — 판정은 bank-item-sync 가 다시 본다).
  //   지문을 고치지 않는 유형은 지문 그대로 · 빈칸은 정답 선지를 넣어 되살린다. 문장 넣기는 bank-insert-drain.mjs 가 따로 본다.
  if (r.ledger?.span_content_sha256 && TYPE !== 'insert') {
    const restored = LEDGER.ledgerRestoredPassage(TYPE, { passage: v.passage, choices: v.choices }, { answer: v.answer })
    if (restored == null) {
      skipped.push([r.source_title ?? r.article_id, `원장 길: 지문을 되살릴 수 없다(${TYPE === 'blank' ? '빈칸 표시가 하나가 아니거나 정답 선지가 비었다' : '이 유형은 원장 길에 없다'})`])
      continue
    }
    // 함축(S41): 밑줄 구절이 지문에 정확히 한 번 · 2~15낱말 · 문장 전체가 아님(화면은 처음 나오는 자리에 밑줄을 친다)
    if (TYPE === 'implication') {
      const why = LEDGER.implicationUnderlineProblem(v.passage, r.underline)
      if (why) {
        skipped.push([r.source_title ?? r.article_id, `원장 길(함축): ${why}`])
        continue
      }
    }
    if (LEDGER.sha256Hex(restored) !== r.ledger.span_content_sha256) {
      skipped.push([r.source_title ?? r.article_id, `원장 길: 정답으로 되살린 지문이 원장 구간과 다르다${TYPE === 'blank' ? '(정답 선지가 지운 말과 글자까지 같아야 한다)' : '(지문을 고쳤다)'}`])
      continue
    }
  }
  ok.push({ ...r, choices: v.choices, answer: v.answer, passage: v.passage })
}
console.log(`  넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 40)}: ${m}`)

// ── 배치 단위 길이 편향 ─────────────────────────────────────────────
// 문항마다 임계를 넘지 않아도 **한쪽으로 쏠려 있으면** 학습자는 그 규칙을 배운다.
// ⚠️ **양쪽을 다 본다.** 처음에는 "정답이 길다" 만 봤는데, 재작성 배치가 초안에서 정답이
//   **유일한 최단**이 된 문항을 스스로 잡아냈다. 짧은 쪽도 똑같이 단서다 — 학습자는
//   "가장 긴 것" 이든 "가장 짧은 것" 이든 규칙이 있으면 그것을 배운다.
const bias = answerLengthBias(ok)
if (bias.enough) {
  const show = (n, label) =>
    console.log(`  정답이 유일한 ${label} ${n}/${bias.n} = ${((100 * n) / bias.n).toFixed(1)}%  (우연이면 20%)`)
  show(bias.longest, '최장')
  show(bias.shortest, '최단')
  if (bias.worst > LONGEST_ANSWER_MAX) {
    console.log(
      `\n❌ **적재를 거부한다.** 길이 편향이 ${(100 * LONGEST_ANSWER_MAX).toFixed(0)}% 를 넘었다 —\n` +
        `   지문을 안 읽고 길이로 고르면 상당수가 맞는다. 문항이 아니라 길이 맞히기가 된다.\n` +
        `   선택지 길이를 고르게 다시 쓴 뒤 이 스크립트를 다시 돌린다.`,
    )
    process.exit(1)
  }
}

// ── 이미 있는 것 ────────────────────────────────────────────────────
const existing = new Set(
  (await fetchAllIn(db, 'csat_dcp_items', 'id, ref_id, type, kind, paragraph_idx', 'ref_id', ok.map((r) => r.article_id), ['ref_id', 'id'], (q) => q.eq('kind', 'article')))
    .filter((r) => r.kind === 'article' && r.type === TYPE && r.paragraph_idx === PIDX)
    .map((r) => r.ref_id),
)
const fresh = ok.filter((r) => !existing.has(r.article_id))

// ── **배치 안 중복** — DB 만 보면 못 본다 (실측 2026-09-08) ──────────
//
// 유일키가 `(kind, ref_id, type, paragraph_idx)` 이고 `paragraph_idx` 는 항상 0 이므로
// **한 원글에 이 유형은 하나뿐**이다. 그런데 위 검사는 DB 만 본다 — 같은 원글이 서로 다른
// 청크 둘에 들어가 있으면 둘 다 "새것" 으로 통과하고, insert 가 자기 자신과 부딪친다.
//
// 그 한 건이 **배치 전체를 되돌린다.** V6 심경 27문항을 넣을 때 실제로 그랬다 —
// 중복 3편 때문에 `duplicate key ... csat_dcp_items_kind_ref_id_type_paragraph_idx_key` 하나가
// 뜨고 **적재 0건**이 됐다. 멀쩡한 24문항이 오류 한 줄 뒤에 사라진 것이다.
//
// 뽑는 쪽이 DB 기준으로만 건너뛰기 때문에 이 중복은 계속 생긴다(채워 놓고 아직 안 넣은
// 청크를 export 가 못 본다). 그래서 **넣는 쪽에서 막는다** — 여기가 마지막 관문이다.
const seen = new Map()
const dupInBatch = []
const freshUnique = []
for (const r of fresh) {
  const prev = seen.get(r.article_id)
  if (prev) {
    dupInBatch.push({ keep: prev, drop: r })
    continue
  }
  seen.set(r.article_id, r)
  freshUnique.push(r)
}
if (dupInBatch.length) {
  console.log(`  ⚠ **한 원글에 두 번 쓴 것 ${dupInBatch.length}건** — 뒤엣것을 버린다(유일키가 원글당 하나만 받는다):`)
  for (const d of dupInBatch)
    console.log(
      `     ${String(d.drop.source_title ?? d.drop.article_id).slice(0, 46)} — ${d.drop.__file} (남긴 것 ${d.keep.__file})`,
    )
}

// ── 배치 단위 **정답 번호** 쏠림 ────────────────────────────────────
// ⚠️ **길이 편향은 막으면서 번호 편향은 열어 두고 있었다** (실측 2026-08-31).
//   초등 집필분을 다 넣고 나서 세어 보니 정답 1번이 이랬다:
//
//     topic 13/32 = 40.6%  ·  blank 11/31 = 35.5%  ·  title 8/24 = 33.3%   (우연이면 20%)
//
//   사람이 쓰면 근거를 먼저 적고 그것을 1번에 놓는 습관이 붙는다 — 길이 편향과 똑같이
//   **구조적**이라 지침만으로는 안 잡힌다. 그리고 이 쏠림은 길이보다 **더 싸게 악용된다**:
//   "모르면 1번" 하나로 3분의 1이 맞는다.
//
//   `item-health-report.mjs` 가 사후에 카이제곱으로 보긴 했지만, **넣고 나서 아는 것은
//   늦다** — 이미 재고에 들어간 뒤라 되돌리려면 번호를 다시 섞어야 한다. 그래서 길이
//   게이트와 **대칭으로** 여기서 막는다. 상한은 길이 쪽과 같은 40% 를 쓴다.
//
// ⚠️ **`ok` 가 아니라 `fresh` 를 본다 — 이번에 넣는 것만 판단한다.**
//   처음에는 `ok`(청크 파일 전부)로 쟀다. 그런데 import 는 폴더의 `.out.json` 을 **모두**
//   훑으므로, 이미 넣은 옛 청크의 번호가 통계를 지배한다. 실제로 DB 쪽 쏠림을 이미
//   풀어 놓은 뒤에도 옛 청크 파일의 값 때문에 45.0% 가 나와 새 4문항이 막혔다
//   (그 4문항은 1·1·1·1 로 고른 것이었다). **고칠 수 없는 것으로 막으면 게이트가 아니라
//   벽이다** — 청크 파일은 이미 적재된 과거의 기록이라 지금 와서 고칠 대상이 아니다.
const ANSWER_POS_MAX = 0.4
if (fresh.length >= 8) {
  const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((r) => r.answer === p).length)
  const worstPos = Math.max(...byPos) / fresh.length
  console.log(
    `  정답 번호 분포 ${byPos.join(' · ')} — 최다 ${(100 * worstPos).toFixed(1)}%  (우연이면 20%)`,
  )
  if (worstPos > ANSWER_POS_MAX) {
    console.log(
      `\n❌ **적재를 거부한다.** 정답 번호가 한쪽으로 ${(100 * ANSWER_POS_MAX).toFixed(0)}% 넘게 쏠렸다 —\n` +
        `   "모르면 그 번호" 하나로 상당수가 맞는다. 선택지 **순서만** 섞고 answer 를 맞춰 고친 뒤\n` +
        `   다시 돌린다(내용은 그대로여도 된다).`,
    )
    process.exit(1)
  }
}

console.log(`  이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${freshUnique.length}**`)

if (!commit) {
  console.log('\n--commit 을 붙이면 적재한다.')
  process.exit(0)
}

let inserted = 0
let bankInserted = 0
for (let i = 0; i < freshUnique.length; i += 100) {
  const chunk = freshUnique.slice(i, i + 100).map((r) => ({
    kind: 'article',
    ref_id: r.article_id,
    type: TYPE,
    item_role: 'practice',
    // 유형이 열이어도 모양은 하나다 — 렌더러·검사기를 공용으로 쓰기 위해서다.
    payload: {
      passage: r.passage,
      choices: r.choices,
      stem_ko: r.stem_ko ?? null,
      choice_language: r.choice_language ?? null,
      // 유형별로만 쓰는 것 — 없으면 null 로 남는다.
      underline: r.underline ?? null,
      summary_sentence: r.summary_sentence ?? null,
    },
    // 내용 일치(S47): 선지마다의 근거 줄은 정답 키에 둔다(풀이 전에는 보이지 않는다 · 채점 뒤 해설과 함께)
    answer_key: { answer: r.answer, rationale_ko: String(r.rationale_ko).trim(), ...(TYPE === 'content_match' && Array.isArray(r.evidence) ? { evidence: r.evidence.map((e) => String(e).trim()) } : {}) },
    paragraph_idx: PIDX,
    v_level: BAND,
  }))
  const { data: insertedRows, error } = await db.from('csat_dcp_items').insert(chunk).select('id, ref_id')
  if (error) {
    console.log(`  ✗ ${error.message}`)
    break
  }
  inserted += chunk.length
  if (BANK_RUN) {
    // 원장 길(S31): 과제에 구간 출처가 있으면 후보 행에 적는다 — 판정(bank-item-sync)이 이 출처로 원천 적격을 본다.
    const ledgerOf = new Map(freshUnique.filter((r) => r.ledger?.span_id).map((r) => [r.article_id, r.ledger]))
    const bankRows = (insertedRows ?? []).map((r) => ({
      item_id: r.id,
      state: 'candidate',
      source_article_id: r.ref_id,
      maker_model: MAKER_MODEL,
      maker_session: MAKER_SESSION,
      maker_batch: MAKER_BATCH ?? path.basename(DIR),
      review_summary: { format: 'checkDrainItem', ...(ledgerOf.has(r.ref_id) ? { source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } } : {}) },
      run_id: BANK_RUN,
    }))
    const { error: be } = await db.from('bank_item').insert(bankRows)
    if (be) {
      console.log(`  ✗ bank_item 후보 행: ${be.message}`)
      break
    }
    bankInserted += bankRows.length
  }
}

console.log(`\n적재 완료 ${inserted}건`)
if (BANK_RUN) console.log(`은행 후보 행 ${bankInserted}건(run ${BANK_RUN}) — 다음: bank-review-export.mjs --run ${BANK_RUN}`)
console.log('이어서 확인할 것:')
console.log('  pnpm dlx tsx scripts/textbook/coverage.mjs        (유형 커버리지)')
console.log('  pnpm dlx tsx scripts/textbook/item-health-report.mjs  (정답 번호 쏠림)')
