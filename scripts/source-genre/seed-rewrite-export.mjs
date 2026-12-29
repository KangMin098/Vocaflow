// scripts/source-genre/seed-rewrite-export.mjs
//
// 재작업 길(P4R) ① 내보내기 — 씨앗 카드 + 자리 규격(source_slot_spec 한 행: 길이 창 · 구조 요건 · 띠)을 묶어 집필 청크로.
// 카드 한 장 = 글 한 편. 청크에 원문 · 원천 주소를 넣지 않는다(카드의 주제 · 개념어 · 뼈대 「종류」만).
// 이미 같은 자리로 보유에 들어간 카드(library_articles source_id = original:seed-<카드>-<띠>-<유형>)는 건너뛴다.
// 폴더가 있으면 멈춘다(덮지 않음). DB 는 읽기만.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/seed-rewrite-export.mjs --run seed-rewrite-01 \
//     --band top --type blank [--demand-source learning_map] [--limit 50] [--size 5] [--rights B,C]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, requireRunId, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { WRITE_RULES, chunkItem, sourceIdOf, specRules } from './_seed-rewrite.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const band = arg('band')
const itemType = arg('type')
const demandSource = arg('demand-source') ?? 'learning_map'
const limit = Number(arg('limit') ?? 50)
const size = Number(arg('size') ?? 5)
const rights = (arg('rights') ?? 'A,B,C').split(',').map((s) => s.trim()).filter(Boolean)
if (!band || !itemType) { console.error('--band <hak1|hak2|top|below> --type <유형> 가 필요하다'); process.exit(2) }
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (fs.existsSync(dir)) { console.error(`이미 있음(덮지 않음): ${dir}`); process.exit(2) }

const db = await serviceDb()
const { data: specs, error: se } = await db.from('source_slot_spec').select('*')
  .eq('demand_source', demandSource).eq('band', band).eq('item_type', itemType)
if (se) throw se
const spec = specs?.[0]
if (!spec) { console.error(`자리 규격 없음: ${demandSource}.${band}.${itemType}`); process.exit(2) }
const rules = specRules(spec)
if (!rules) { console.error(`자리 규격에 length_window 가 없다: ${demandSource}.${band}.${itemType}`); process.exit(2) }

const { data: cards, error: ce } = await db.from('source_seed_card')
  .select('id, origin_ref, rights_bundle, topic, key_terms, thesis_skeleton, mode, register, field, closeness')
  .in('rights_bundle', rights).order('closeness', { ascending: false }).order('id')
if (ce) throw ce
const held = new Set()
const ids = cards.map((c) => sourceIdOf(c.id, spec))
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_articles').select('source_id').eq('source', 'original').in('source_id', ids.slice(i, i + 100))
  if (error) throw error
  for (const r of data ?? []) held.add(r.source_id)
}
const picked = cards.filter((c) => !held.has(sourceIdOf(c.id, spec))).slice(0, limit)

fs.mkdirSync(dir, { recursive: true })
const chunks = []
for (let i = 0; i < picked.length; i += size) chunks.push(picked.slice(i, i + size))
chunks.forEach((part, i) => {
  const n = String(i + 1).padStart(2, '0')
  writeJson(path.join(dir, `chunk-${n}.json`), {
    run, chunk: i + 1, kind: 'seed_rewrite', route: 'P4R', rules: WRITE_RULES, slot: rules,
    spec_ref: { demand_source: demandSource, band, item_type: itemType },
    out: { file: `chunk-${n}.out.json`, shape: '{ passages: [{ card_id, title, content, structure_notes }] }' },
    items: part.map((c) => chunkItem(c, spec)),
  })
})
console.log(JSON.stringify({ run, slot: rules.slot, words: rules.words, structure_req: rules.structure_req, cards: cards.length, held: held.size, picked: picked.length, chunks: chunks.length, dir }))
