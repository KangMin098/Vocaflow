// scripts/textbook/prod-row-bundle.mjs
//
// 운영으로 옮길 교재 「행 이전」 묶음을 만든다 — 개발 DB 를 **읽기만** 한다(쓰기 0 · 운영 접속 0).
//   열린(state='open') 교재 품목 → 단원 → 꼭지 → 꼭지 문항 → 은행 문항 → 문항(csat_dcp_items) → 원장 구간 · 띠 · 지문 관문 → 원장 → 글(library_articles · 묶음 배치)
//   표마다 NDJSON 한 파일(넣는 순서) + MANIFEST.json(행 수 · sha256 · 넣는 순서 · 되돌리기 id 목록 · 참조 닫힘 검사).
// 재실행 안전: 같은 입력이면 같은 파일(행은 열쇠 순 · 열은 이름 순 · 시각 기록 없음).
// 실행(저장소 루트): NODE_OPTIONS=--tls-max-v1.2 pnpm dlx tsx scripts/textbook/prod-row-bundle.mjs [--basis kice3|g1|g2|all] [--out <dir>] [--with-map]
//   --with-map: 대응표(csat_skeleton_item_map)도 넣는다 — 기출 문항(csat_items)이 운영에 이미 있어야 한다 · 학평 행은 권리 결정 전이라 기본 제외.
// 설계 · 적용 방법: vocaflow-csat-redesign-20261114/_f/A_PROD_ROW_BUNDLE.md

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { arg, flag, serviceDb, selectIn, writeJson } from './_bank.mjs'

const BASIS = arg('basis') ?? 'kice3'
if (!['kice3', 'g1', 'g2', 'all'].includes(BASIS)) throw new Error(`--basis 는 kice3 · g1 · g2 · all: ${BASIS}`)
const OUT = arg('out') ?? `D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_f/prod-bundle/${BASIS}`
const WITH_MAP = flag('with-map')

const db = await serviceDb()
const uniq = (xs) => [...new Set(xs.filter((x) => x != null))].sort()
const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]))

// 1) 품목
let pq = db.from('bank_product').select('*').eq('state', 'open').order('id')
if (BASIS !== 'all') pq = pq.eq('basis', BASIS)
const { data: products, error: pe } = await pq
if (pe) throw new Error(pe.message)
if (!products.length) throw new Error(`열린 품목 0 (${BASIS})`)

// 2) 차례
const units = await selectIn(db, 'bank_unit', '*', 'product_id', products.map((p) => p.id))
const lessons = await selectIn(db, 'bank_lesson', '*', 'unit_id', units.map((u) => u.id))
const lessonItems = await selectIn(db, 'bank_lesson_item', '*', 'lesson_id', lessons.map((l) => l.id), null)
const external = lessonItems.filter((r) => r.item_id == null)

// 3) 문항
const bankItems = await selectIn(db, 'bank_item', '*', 'item_id', uniq(lessonItems.map((r) => r.item_id)), 'item_id')
const dcpItems = await selectIn(db, 'csat_dcp_items', '*', 'id', uniq(bankItems.map((b) => b.item_id)))

// 4) 원장 — 은행 문항의 review_summary.source.span_id 가 가리키는 구간 · 그 원장 · 그 띠 · 지문 관문
const spanIds = uniq(bankItems.map((b) => b.review_summary?.source?.span_id))
const spans = await selectIn(db, 'source_ledger_span', '*', 'id', spanIds)
const ledgers = await selectIn(db, 'source_ledger', '*', 'id', uniq(spans.map((s) => s.ledger_id)))
const bands = await selectIn(db, 'source_ledger_span_band', '*', 'span_id', spans.map((s) => s.id))
const passageReviews = await selectIn(db, 'bank_passage_review', '*', 'span_id', spans.map((s) => s.id))

// 5) 글 — 문항 · 원장 · 지문 관문이 가리키는 글 + adapted_from 사슬(자기 참조)을 끝까지
const artIds = new Set(uniq([
  ...bankItems.map((b) => b.source_article_id),
  ...ledgers.flatMap((l) => [l.article_id, l.representative_article_id]),
  ...passageReviews.map((r) => r.article_id),
]))
const articles = new Map()
let want = [...artIds]
while (want.length) {
  const got = await selectIn(db, 'library_articles', '*', 'id', want)
  for (const a of got) articles.set(a.id, a)
  want = uniq(got.map((a) => a.adapted_from_id)).filter((id) => !articles.has(id))
}
const articleRows = [...articles.values()]
const batchIds = uniq(articleRows.map((a) => a.compose_batch_id))
const batches = batchIds.length ? await selectIn(db, 'article_compose_batches', '*', 'id', batchIds) : []

// 6) 대응표(선택)
let mapRows = []
if (WITH_MAP) {
  // PostgREST 는 한 번에 1000행에서 자른다 — .range() 로 끝까지 페이징(대응표는 1,800행이 넘는다)
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('csat_skeleton_item_map').select('*').order('item_id').order('codebook_rev').range(from, from + 999)
    if (error) throw new Error(error.message)
    mapRows.push(...data)
    if (data.length < 1000) break
  }
}

// ── 넣는 순서(부모 → 자식) · 열쇠 ──
const TABLES = [
  { table: 'article_compose_batches', key: ['id'], rows: batches },
  { table: 'library_articles', key: ['id'], rows: articleRows },
  { table: 'source_ledger', key: ['id'], rows: ledgers },
  { table: 'source_ledger_span', key: ['id'], rows: spans },
  { table: 'source_ledger_span_band', key: ['id'], rows: bands },
  { table: 'bank_passage_review', key: ['id'], rows: passageReviews },
  { table: 'csat_dcp_items', key: ['id'], rows: dcpItems },
  { table: 'bank_item', key: ['item_id'], rows: bankItems },
  { table: 'bank_product', key: ['id'], rows: products },
  { table: 'bank_unit', key: ['id'], rows: units },
  { table: 'bank_lesson', key: ['id'], rows: lessons },
  { table: 'bank_lesson_item', key: ['lesson_id', 'pos'], rows: lessonItems },
  ...(WITH_MAP ? [{ table: 'csat_skeleton_item_map', key: ['item_id', 'codebook_rev'], rows: mapRows }] : []),
]
const keyOf = (t, r) => t.key.map((k) => String(r[k])).join('|')
for (const t of TABLES) t.rows = [...t.rows].sort((a, b) => (keyOf(t, a) < keyOf(t, b) ? -1 : keyOf(t, a) > keyOf(t, b) ? 1 : 0))

// ── 참조 닫힘 ──
const have = (table) => new Set(TABLES.find((t) => t.table === table)?.rows.map((r) => String(r[TABLES.find((t2) => t2.table === table).key[0]])) ?? [])
const FKS = [
  ['bank_unit', 'product_id', 'bank_product'],
  ['bank_lesson', 'unit_id', 'bank_unit'],
  ['bank_lesson_item', 'lesson_id', 'bank_lesson'],
  ['bank_lesson_item', 'item_id', 'bank_item'],
  ['bank_item', 'item_id', 'csat_dcp_items'],
  ['bank_item', 'source_article_id', 'library_articles'],
  ['source_ledger', 'article_id', 'library_articles'],
  ['source_ledger', 'representative_article_id', 'library_articles'],
  ['source_ledger_span', 'ledger_id', 'source_ledger'],
  ['source_ledger_span_band', 'span_id', 'source_ledger_span'],
  ['bank_passage_review', 'span_id', 'source_ledger_span'],
  ['bank_passage_review', 'article_id', 'library_articles'],
  ['library_articles', 'adapted_from_id', 'library_articles'],
  ['library_articles', 'compose_batch_id', 'article_compose_batches'],
]
const gaps = []
for (const [child, col, parent] of FKS) {
  const ct = TABLES.find((t) => t.table === child)
  if (!ct) continue
  const ps = have(parent)
  const miss = uniq(ct.rows.map((r) => r[col]).filter((v) => v != null && !ps.has(String(v))))
  if (miss.length) gaps.push({ child, col, parent, missing: miss.length, sample: miss.slice(0, 5) })
}
// 열쇠 없는 연결(FK 아님) — 은행 문항의 원장 구간 · 문항 ref_id
const softGaps = []
const spanSet = have('source_ledger_span')
const noSpan = bankItems.filter((b) => !b.review_summary?.source?.span_id).map((b) => b.item_id)
const badSpan = bankItems.filter((b) => b.review_summary?.source?.span_id && !spanSet.has(b.review_summary.source.span_id)).map((b) => b.item_id)
if (noSpan.length) softGaps.push({ what: 'bank_item.review_summary.source.span_id 없음(파일럿 문항 — 띠 「없음」)', n: noSpan.length, sample: noSpan.slice(0, 5) })
if (badSpan.length) softGaps.push({ what: 'span_id 가 묶음에 없음', n: badSpan.length, sample: badSpan.slice(0, 5) })
const artSet = have('library_articles')
const refOut = dcpItems.filter((d) => d.ref_id && !artSet.has(d.ref_id))
if (refOut.length) softGaps.push({ what: 'csat_dcp_items.ref_id 가 묶음의 글이 아님(FK 없음 · 운영에 그 행이 있어야 하는지 확인)', n: refOut.length, kinds: uniq(refOut.map((d) => d.kind)), sample: refOut.slice(0, 5).map((d) => d.ref_id) })
if (external.length) softGaps.push({ what: 'bank_lesson_item.external_ref(은행 밖 문항)', n: external.length, sample: uniq(external.map((r) => r.external_ref)).slice(0, 5) })

// ── 파일 ──
fs.mkdirSync(OUT, { recursive: true })
const files = []
TABLES.forEach((t, i) => {
  const name = `${String(i + 1).padStart(2, '0')}_${t.table}.ndjson`
  const body = t.rows.map((r) => JSON.stringify(sortKeys(r))).join('\n') + (t.rows.length ? '\n' : '')
  fs.writeFileSync(path.join(OUT, name), body)
  files.push({ order: i + 1, table: t.table, file: name, rows: t.rows.length, key: t.key, sha256: crypto.createHash('sha256').update(body).digest('hex') })
})
const rollback = [...TABLES].reverse().filter((t) => t.rows.length).map((t) => ({
  table: t.table,
  key: t.key,
  ids: t.rows.map((r) => (t.key.length === 1 ? r[t.key[0]] : Object.fromEntries(t.key.map((k) => [k, r[k]])))),
}))
const manifest = {
  bundle: 'vocaflow-textbook-prod-row-bundle',
  version: 1,
  basis: BASIS,
  with_map: WITH_MAP,
  source_project: 'jajenrevcbmrpaliomxv (dev · 읽기만)',
  products: products.map((p) => ({ id: p.id, basis: p.basis, title: p.title, item_types: p.item_types })),
  insert_order: files,
  conflict_policy: 'insert-only: INSERT … ON CONFLICT (key) DO NOTHING — 운영에 같은 열쇠가 있으면 건너뛰고 건너뛴 수를 센다(덮지 않는다)',
  must_exist_in_prod: [
    'migrations B_PROD_MIGRATION_PLAN 1~38 (37 → 36 순서) — 표 bank_* · source_ledger* · bank_passage_review · 함수',
    'public.library_articles · public.csat_dcp_items · public.article_compose_batches (표 구조)',
    ...(WITH_MAP ? ['public.csat_items 의 대응표 item_id 행 전부'] : []),
  ],
  closure: { fk_gaps: gaps, soft_links: softGaps, closed: gaps.length === 0 },
  rollback_reverse_order: rollback,
}
writeJson(path.join(OUT, 'MANIFEST.json'), manifest)
console.log(`basis=${BASIS} → ${OUT}`)
for (const f of files) console.log(`${String(f.order).padStart(2)} ${f.table.padEnd(26)} ${String(f.rows).padStart(6)}  ${f.sha256}`)
console.log(`FK 닫힘: ${gaps.length ? `틈 ${gaps.length}` : '닫힘'} · 열쇠 없는 연결 주의 ${softGaps.length}`)
for (const g of [...gaps, ...softGaps]) console.log(' ', JSON.stringify(g))
