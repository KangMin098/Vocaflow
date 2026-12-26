// scripts/source-genre/seed-card-export.mjs
//
// 씨앗 카드 ② 내보내기 — 공개 범위가 있는(public_scope ≠ none · 주소 있음) 씨앗 원천의 주소 목록만 work/<run>/chunk-NN.json 으로.
// 청크에 원문을 넣지 않는다 — 판정자가 주소를 정당한 길(출판사 미리보기 · 저자 공개 · 열린 접근)로 직접 열어 읽고 카드만 쓴다.
// 가까움(closeness) 큰 원천부터. 이미 카드가 있는 원천은 건너뜀(--include-carded 로 포함). 폴더가 있으면 멈춘다(덮지 않음). 읽기만 한다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/seed-card-export.mjs --run seed-card-01 [--limit 50] [--size 5] [--include-carded]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, flag, requireRunId, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { GENRE_VALUES } from './_genre.mjs'
import { LIMITS, MAX_RUN_WORDS, SKELETON_ROLES } from './_seed.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const limit = Number(arg('limit') ?? 50)
const size = Number(arg('size') ?? 5)
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (fs.existsSync(dir)) { console.error(`이미 있음(덮지 않음): ${dir}`); process.exit(2) }

const db = await serviceDb()
const { data: origins, error } = await db.from('source_seed_origin')
  .select('id, title, authors, publisher, year, source_url, public_scope, closeness, closeness_tier, field, source_kind')
  .neq('public_scope', 'none').not('source_url', 'is', null).order('closeness', { ascending: false }).order('id')
if (error) throw error
let carded = new Set()
if (!flag('include-carded')) {
  const { data, error: e } = await db.from('source_seed_card').select('origin_ref')
  if (e) throw e
  carded = new Set(data.map((r) => r.origin_ref))
}
const picked = origins.filter((o) => !carded.has(o.id)).slice(0, limit)
const RULES = [
  '주소를 직접 열어 읽는다 — 출판사 미리보기 · 저자 공개 · 열린 접근만. 무단 사본 사이트로 돌아가지 않는다.',
  '카드에 원문 문장을 넣지 않는다: 한 칸 안에 끊김 없이 8낱말 이상 이어지면 · 마침표가 2개 이상이면 import 가 거부한다.',
  'topic = 주제 한 구(≤120자) · key_terms = 핵심 개념어(1~20개 · 각 ≤40자) · thesis_skeleton = [{ role, kind }] 1~8칸(kind = 그 단계의 「종류」 ≤80자 — 예: 「역사 일화」 「실험 결과」 「통념 반박」).',
  '고유한 사례 · 비유 · 수치 배열은 적지 않는다(종류만). 한 원천에 카드 여러 장 가능(장 · 절마다).',
]
fs.mkdirSync(dir, { recursive: true })
const chunks = []
for (let i = 0; i < picked.length; i += size) chunks.push(picked.slice(i, i + size))
chunks.forEach((part, i) => {
  const n = String(i + 1).padStart(2, '0')
  writeJson(path.join(dir, `chunk-${n}.json`), {
    run, chunk: i + 1, kind: 'seed_card', rules: RULES,
    values: { mode: GENRE_VALUES.mode, register: GENRE_VALUES.register, field: GENRE_VALUES.field, role: SKELETON_ROLES, closeness: [0, 1, 2, 3, 4, 5] },
    limits: { ...LIMITS, max_run_words: MAX_RUN_WORDS },
    out: { file: `chunk-${n}.out.json`, shape: '{ cards: [{ origin_id, source_url, topic, key_terms, thesis_skeleton, mode, register, field, closeness }] }' },
    items: part.map((o) => ({ origin_id: o.id, title: o.title, authors: o.authors, publisher: o.publisher, year: o.year, source_url: o.source_url, public_scope: o.public_scope, closeness: o.closeness })),
  })
})
console.log(JSON.stringify({ run, public_origins: origins.length, carded: carded.size, picked: picked.length, chunks: chunks.length, dir }))
