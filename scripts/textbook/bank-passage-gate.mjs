// scripts/textbook/bank-passage-gate.mjs
//
// **교재 은행 — 지문 관문(S34).** 문항을 만들기 전에, 문항을 쓰는 모델과 다른 모델(Codex)이 **지문만** 읽고 판정한다.
// 판정은 bank_passage_review(20261117213000)에 추가로 쌓인다. 규칙은 packages/.../textbook/passage-gate.ts.
//
//   ① --export --run <실행>  지문을 모아 <폴더>/passage/chunk-NN.passage.json 으로 낸다(지문 · 열쇠만 — 출처 · 다른 판정은 싣지 않는다).
//        지문을 고르는 길(여러 개 함께 줄 수 있다):
//          --spans <bank-ledger-select 의 목록 JSON>[,…]   원장 구간(지문 = 구간의 글자)
//          --items-run <은행 실행 id>[,…]                  그 실행의 은행 문항이 쓴 지문(원장 길은 구간 · 그 밖은 문항 지문)
//          --products <품목 id>[,…] | --open-products       품목에 실린 문항의 지문
//        [--tag <이름>] 각 지문에 꼬리표(집계용 · 관문 쪽에는 가지 않는다) · [--size 20]
//        이미 같은 지문(해시)에 판정이 있으면 건너뛴다(--again 이면 다시 낸다 — 같은 지문에 새 행이 쌓인다).
//        출처 목록은 <폴더>/manifest.json(관문 폴더 passage/ 밖)에 둔다.
//   ② Codex: bank-codex-review.mjs --run <실행> --dir <폴더> --chunk NN --persona passage --execute
//        (passage/ 폴더가 작업 폴더 · 그 폴더에는 지문 파일만 있다)
//   ③ --import --run <실행> [--commit]  passage/chunk-NN.passage.out.json → bank_passage_review. 꼴이 틀린 판정은 넣지 않고 사유를 찍는다.
//
// 재실행 안전: 내보내기는 읽기만(이미 판정된 지문은 건너뜀) · 적재는 유일 키(지문 해시 · 실행 · 세션)가 있으면 건너뛴다.
// 폴더: scripts/textbook/bank-passage/<실행>/ (저장소 밖으로 나가지 않는 작업 폴더 · .gitignore)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, requireRunId, selectIn, serviceDb, writeJson } from './_bank.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const G = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/passage-gate.ts')).href)

const RUN = requireRunId()
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-passage/${RUN}`)
const GATE = path.join(DIR, 'passage')
const list = (k) => String(arg(k) ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const db = await serviceDb()

if (flag('export')) {
  /** 열쇠(지문 해시) → { passage, article_id, span_id, tags:Set, sources:[] } */
  const found = new Map()
  const add = (passage, article_id, span_id, source) => {
    const text = String(passage ?? '').trim()
    if (!text) return
    const key = L.sha256Hex(text)
    const hit = found.get(key) ?? { key, passage: text, article_id, span_id: span_id ?? null, tags: new Set(), sources: [] }
    if (!hit.span_id && span_id) hit.span_id = span_id
    if (arg('tag')) hit.tags.add(arg('tag'))
    hit.sources.push(source)
    found.set(key, hit)
  }
  for (const f of list('spans')) for (const r of readJson(f)) add(r.passage, r.article_id, r.ledger?.span_id, { kind: 'span', file: path.basename(f), type: r.type })

  // S35 교차 판정: --recheck <앞 관문 실행> — 그 실행이 낸 지문 가운데 판정이 --recheck-verdicts(기본 reject,light_fix)인 것과
  //   --recheck-keys <지문 해시 목록 JSON> 을 다시 낸다(다른 모델이 따로 판정하게). 앞 실행의 판정은 지문 파일에 싣지 않는다.
  if (arg('recheck')) {
    const srcDir = path.resolve(`scripts/textbook/bank-passage/${arg('recheck')}`)
    const srcManifest = readJson(path.join(srcDir, 'manifest.json'))
    const texts = new Map()
    for (const f of fs.readdirSync(path.join(srcDir, 'passage')).filter((n) => /^chunk-\d+\.passage\.json$/.test(n))) for (const it of readJson(path.join(srcDir, 'passage', f)).items ?? []) texts.set(it.key, it.passage)
    const want = new Set(String(arg('recheck-verdicts') ?? 'reject,light_fix').split(','))
    const { data: prev, error } = await db.from('bank_passage_review').select('passage_sha256, verdict, created_at').eq('run_id', arg('recheck')).limit(1000)
    if (error) throw new Error(error.message)
    const keys = new Set(prev.filter((r) => want.has(r.verdict)).map((r) => r.passage_sha256))
    if (arg('recheck-keys')) for (const k of readJson(arg('recheck-keys'))) keys.add(String(k))
    for (const k of keys) {
      const m = srcManifest.passages[k]
      if (!texts.has(k) || !m) throw new Error(`앞 실행에 없는 지문: ${k}`)
      add(texts.get(k), m.article_id, m.span_id, { kind: 'recheck', run: arg('recheck'), verdict: prev.find((r) => r.passage_sha256 === k)?.verdict ?? null })
    }
  }

  // 은행 문항 → 지문. 원장 길이면 구간의 글자(문장 넣기 포함), 아니면 문항의 지문(payload.passage).
  const fromItems = async (bankRows) => {
    const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, type, ref_id, payload', 'id', bankRows.map((b) => b.item_id))).map((r) => [r.id, r]))
    const spanIds = [...new Set(bankRows.map((b) => b.review_summary?.source?.span_id).filter(Boolean))]
    const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', spanIds)).map((s) => [s.id, s]))
    const bodies = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(bankRows.map((b) => b.source_article_id))])).map((a) => [a.id, a.content]))
    let mismatch = 0
    for (const b of bankRows) {
      const it = items.get(b.item_id)
      if (!it) continue
      const span = spans.get(b.review_summary?.source?.span_id)
      if (span) {
        const text = L.ledgerSpanText(String(bodies.get(b.source_article_id) ?? ''), span)
        if (!text || L.sha256Hex(text) !== span.span_content_sha256) { mismatch++; continue }
        add(text, b.source_article_id, span.id, { kind: 'item', run: b.run_id, item_id: b.item_id, type: it.type, state: b.state })
      } else add(it.payload?.passage, b.source_article_id, null, { kind: 'item', run: b.run_id, item_id: b.item_id, type: it.type, state: b.state })
    }
    if (mismatch) console.log(`  ⚠ 구간 글자가 원장과 달라 뺀 문항 ${mismatch}`)
  }
  for (const run of list('items-run')) {
    const { data, error } = await db.from('bank_item').select('item_id, run_id, state, source_article_id, review_summary').eq('run_id', run).limit(1000)
    if (error) throw new Error(error.message)
    // --admitted-only: 은행에 든 문항의 지문만(바꿔 넣을 여분을 고를 때 · S35)
    await fromItems(flag('admitted-only') ? data.filter((b) => b.state === 'admitted') : data)
  }
  let productIds = list('products')
  if (flag('open-products')) {
    const { data, error } = await db.from('bank_product').select('id').eq('state', 'open')
    if (error) throw new Error(error.message)
    productIds = [...new Set([...productIds, ...data.map((p) => p.id)])]
  }
  if (productIds.length) {
    const units = await selectIn(db, 'bank_unit', 'id, product_id', 'product_id', productIds)
    const lessons = await selectIn(db, 'bank_lesson', 'id, unit_id', 'unit_id', units.map((u) => u.id))
    const li = await selectIn(db, 'bank_lesson_item', 'lesson_id, item_id, pos', 'lesson_id', lessons.map((l) => l.id), null)
    const bankRows = await selectIn(db, 'bank_item', 'item_id, run_id, state, source_article_id, review_summary', 'item_id', [...new Set(li.map((x) => x.item_id))], 'item_id')
    await fromItems(bankRows)
  }

  const already = new Set(flag('again') ? [] : (await selectIn(db, 'bank_passage_review', 'id, passage_sha256', 'passage_sha256', [...found.keys()])).map((r) => r.passage_sha256))
  // 이미 청크로 나가 있는 지문(아직 판정 전)도 다시 내지 않는다 — 한 실행에서 길을 나눠 여러 번 내보내도 겹치지 않게.
  fs.mkdirSync(GATE, { recursive: true })
  for (const f of fs.readdirSync(GATE).filter((n) => /^chunk-\d+\.passage\.json$/.test(n))) for (const it of readJson(path.join(GATE, f)).items ?? []) already.add(it.key)
  const todo = [...found.values()].filter((x) => !already.has(x.key)).sort((a, b) => a.key.localeCompare(b.key))
  const size = Number(arg('size') ?? 20)
  const used = fs.readdirSync(GATE).filter((f) => /^chunk-\d+\.passage\.json$/.test(f)).map((f) => Number(f.slice(6, 8)))
  const start = used.length ? Math.max(...used) + 1 : 1
  for (let i = 0; i < todo.length; i += size) {
    const nn = String(start + i / size).padStart(2, '0')
    writeJson(path.join(GATE, `chunk-${nn}.passage.json`), {
      run: RUN,
      note: '지문만 읽고 판정한다. 이 폴더 밖의 파일은 열지 않는다.',
      reviewer_model: '',
      reviewer_session: '',
      items: todo.slice(i, i + size).map((x) => ({ key: x.key, passage: x.passage, ...G.EMPTY_VERDICT })),
    })
  }
  const manifestFile = path.join(DIR, 'manifest.json')
  const old = fs.existsSync(manifestFile) ? readJson(manifestFile) : { run: RUN, passages: {} }
  for (const x of found.values()) {
    const prev = old.passages[x.key]
    old.passages[x.key] = { article_id: x.article_id, span_id: x.span_id ?? prev?.span_id ?? null, tags: [...new Set([...(prev?.tags ?? []), ...x.tags])], sources: [...(prev?.sources ?? []), ...x.sources] }
  }
  writeJson(manifestFile, old)
  console.log(`지문 ${found.size} · 이미 판정 ${found.size - todo.length} · **낼 것 ${todo.length}** → 청크 ${Math.ceil(todo.length / size)}개  ${path.relative(process.cwd(), GATE)}`)
  process.exit(0)
}

if (flag('import')) {
  const manifest = readJson(path.join(DIR, 'manifest.json'))
  const outs = fs.existsSync(GATE) ? fs.readdirSync(GATE).filter((f) => /^chunk-\d+\.passage\.out\.json$/.test(f)).sort() : []
  const rows = []
  const skipped = []
  for (const f of outs) {
    const file = readJson(path.join(GATE, f))
    const head = G.checkGateHead(file)
    if (head.length) { skipped.push(`${f}: ${head.join(' / ')}`); continue }
    for (const it of file.items ?? []) {
      const m = manifest.passages[it.key]
      const why = G.checkGateVerdict(it)
      if (!m) why.push('manifest 에 없는 지문')
      if (why.length) { skipped.push(`${f} ${String(it.key).slice(0, 8)}: ${why.join(' / ')}`); continue }
      rows.push({ passage_sha256: it.key, span_id: m.span_id, article_id: m.article_id, verdict: it.verdict, reasons: it.reasons ?? [], fix_note: it.verdict === 'light_fix' ? String(it.fix).trim() : null, checked: it.checked ?? [], reviewer_model: String(file.reviewer_model).toLowerCase(), reviewer_session: file.reviewer_session, run_id: RUN })
    }
  }
  const have = new Set((await selectIn(db, 'bank_passage_review', 'id, passage_sha256, run_id, reviewer_session', 'passage_sha256', rows.map((r) => r.passage_sha256))).map((r) => `${r.passage_sha256}|${r.run_id}|${r.reviewer_session}`))
  const fresh = rows.filter((r) => !have.has(`${r.passage_sha256}|${r.run_id}|${r.reviewer_session}`))
  const tally = fresh.reduce((m, r) => ((m[r.verdict] = (m[r.verdict] ?? 0) + 1), m), {})
  console.log(`판정 파일 ${outs.length} · 넣을 수 있는 판정 ${rows.length} · 이미 있음 ${rows.length - fresh.length} · **새로 넣을 것 ${fresh.length}** ${JSON.stringify(tally)} · **건너뛴 것 ${skipped.length}**`)
  for (const s of skipped) console.log(`    · ${s}`)
  if (!flag('commit')) { console.log('--commit 을 붙이면 적재한다.'); process.exit(0) }
  for (let i = 0; i < fresh.length; i += 200) {
    const { error } = await db.from('bank_passage_review').insert(fresh.slice(i, i + 200))
    if (error) throw new Error('bank_passage_review: ' + error.message)
  }
  console.log(`적재 ${fresh.length}건`)
  process.exit(0)
}

console.error('--export 또는 --import 가 필요하다')
process.exit(2)
